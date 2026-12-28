import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { safeError } from '@/lib/errors'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  try {
    const url    = new URL(req.url)
    const search = url.searchParams.get('search')?.trim() ?? ''
    const limit  = parseInt(url.searchParams.get('limit') ?? '0')

    if (search) {
      const q = '%' + search + '%'
      const result = await db.execute({
        sql: 'SELECT id, name, address, neighborhood, cellphone, status, classification, plan, plan_value, dia_pago, incluye_tv FROM clients WHERE name LIKE ? OR cellphone LIKE ? OR address LIKE ? ORDER BY name LIMIT ?',
        args: [q, q, q, limit || 20]
      })
      return NextResponse.json({ clients: result.rows })
    }

    const result  = await db.execute('SELECT * FROM clients ORDER BY created_at DESC')
    const stats   = await db.execute(`
      SELECT COUNT(*) as total,
        SUM(CASE WHEN status='active'    THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status='suspended' THEN 1 ELSE 0 END) as suspended,
        SUM(CASE WHEN status='active'    THEN plan_value ELSE 0 END) as monthly_income
      FROM clients`)
    const byClass = await db.execute(`
      SELECT classification, COUNT(*) as n
      FROM clients GROUP BY classification ORDER BY n DESC`)
    return NextResponse.json({ clients: result.rows, stats: stats.rows[0], byClassification: byClass.rows })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    // Validar Content-Type
    const ct = req.headers.get('content-type')
    if (!ct?.includes('application/json')) {
      return NextResponse.json({ error: 'Content-Type debe ser application/json' }, { status: 415 })
    }

    const b = await req.json()
    if (!String(b.name ?? '').trim() || !String(b.plan ?? '').trim()) {
      return NextResponse.json({ error: 'Nombre y plan son obligatorios' }, { status: 400 })
    }
    // Calcular clasificacion automatica segun dia_pago (ignora lo que mande el form)
    // Cliente nuevo: siempre AL_DIA — su primer cobro es un mes despues
    const autoClass = b.dia_pago ? 'AL_DIA' : 'SIN_FECHA'
    // Verificar celular duplicado solo si se proporcionó
    if (b.cellphone) {
      const dup = await db.execute({
        sql: 'SELECT id, name FROM clients WHERE cellphone = ? LIMIT 1',
        args: [b.cellphone]
      })
      if (dup.rows[0]) {
        return NextResponse.json({
          error: `El celular ya está registrado para: ${dup.rows[0].name}`
        }, { status: 409 })
      }
    }

    // Cliente que viene de una solicitud del formulario publico: se cierra en la misma operacion.
    const solicitud = Number(b.solicitud_id) || 0
    if (solicitud) {
      const s = await db.execute({ sql: 'SELECT estado FROM solicitudes WHERE id = ?', args: [solicitud] })
      if (!s.rows[0]) return NextResponse.json({ error: 'La solicitud ya no existe. Actualice la lista.' }, { status: 404 })
      if (s.rows[0].estado === 'convertida') return NextResponse.json({ error: 'Esta solicitud ya se convirtió en cliente.' }, { status: 409 })
    }
    const titulo = solicitud ? 'Solicitud convertida en cliente' : 'Cliente nuevo', detalle = `${b.name}, ${b.plan}`
    const [result] = await db.batch([{
      sql: `INSERT INTO clients
              (name,email,phone,cellphone,address,city,neighborhood,commune,
               consumption_date,payment_date,plan,plan_value,reference,status,classification,notes,
               cedula,punto_referencia,foto_fachada,telefono_alternativo,
               fecha_instalacion,incluye_tv,dia_pago,referido_nombre,referido_telefono,puntos_tv,suspension_reason)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      args: [
        b.name, b.email??'', b.phone??'', b.cellphone ?? '',
        b.address??'', b.city??'', b.neighborhood??'', b.commune??'',
        b.consumption_date??'', b.payment_date??'',
        b.plan, b.plan_value, b.reference??'',
        b.status??'active', autoClass, b.notes??'',
        b.cedula??'', b.punto_referencia??'', b.foto_fachada??'',
        b.telefono_alternativo??'', b.fecha_instalacion??'',
        b.incluye_tv ?? 0, b.dia_pago??'',
        b.referido_nombre??'', b.referido_telefono??'',
        b.puntos_tv ?? 0,
        b.suspension_reason ?? '',
      ]
    },
    ...(solicitud ? [{ sql: `UPDATE solicitudes SET estado='convertida', client_id=last_insert_rowid(), atendida_en=datetime('now'), atendida_por=? WHERE id=?`, args: [quien.usuario, solicitud] }] : []),
    movimiento({ categoria: solicitud ? 'solicitudes' : 'clientes', accion: 'cliente_creado', titulo, detalle, quien, cliente: 'nuevo', ref: solicitud || null })], 'write')
    const rowId = result.lastInsertRowid?.toString() ?? '0'
    const nc    = await db.execute({ sql: 'SELECT * FROM clients WHERE id=?', args: [rowId] })
    await avisar(titulo, detalle)
    return NextResponse.json({ client: nc.rows[0] }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}
