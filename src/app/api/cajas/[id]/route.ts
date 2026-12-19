import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { validarCaja } from '@/lib/cajas'
import { buscarCaja, errorServidor, esRepetido, exigirOficina, fallo, leerCuerpo, leerId } from '@/lib/cajas-server'

export const dynamic = 'force-dynamic'
type Ctx = { params: Promise<{ id: string }> }

export async function GET(_: Request, { params }: Ctx) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const id = leerId((await params).id)
  if (!id) return fallo('Solicitud no válida.', 400)
  try {
    const [caja, r] = await Promise.all([
      buscarCaja(id),
      db.execute({
        sql: `SELECT id, name, COALESCE(address,'') AS address, status,
                     COALESCE(classification,'') AS classification, COALESCE(precinto,'') AS precinto
              FROM clients WHERE caja_id = ?
              ORDER BY status = 'disabled', COALESCE(precinto,'') = '', precinto, name COLLATE NOCASE`,
        args: [id],
      }),
    ])
    if (!caja) return fallo('Esa caja ya no existe.', 404)
    return NextResponse.json({ caja, clientes: r.rows })
  } catch (e) {
    return errorServidor(e, 'GET /api/cajas/[id]')
  }
}

/** La oficina corrige numero, referencia y barrio. La ubicacion solo se toma en sitio. */
export async function PUT(req: Request, { params }: Ctx) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const id = leerId((await params).id)
  const b = await leerCuerpo(req)
  if (!id || !b) return fallo('Solicitud no válida.', 400)
  const v = validarCaja(b)
  if ('error' in v) return fallo(v.error, 400)
  const { numero, referencia, barrio } = v.datos
  try {
    const c = await buscarCaja(id)
    if (!c) return fallo('Esa caja ya no existe.', 404)
    const antes = { numero: c.numero, referencia: c.referencia, barrio: c.barrio }
    if (JSON.stringify(antes) !== JSON.stringify(v.datos)) {
      await db.batch([
        { sql: `UPDATE cajas SET numero=?, referencia=?, barrio=?, actualizado_en=datetime('now') WHERE id=?`, args: [numero, referencia, barrio, id] },
        {
          sql: `INSERT INTO historial_cajas (entidad, entidad_id, accion, antes, despues, usuario) VALUES ('caja',?,'editar',?,?,?)`,
          args: [id, JSON.stringify(antes), JSON.stringify(v.datos), s.usuario],
        },
      ], 'write')
    }
    return NextResponse.json({ caja: { ...c, ...v.datos } })
  } catch (e) {
    if (esRepetido(e)) return fallo(`Ya existe una caja con el número ${numero}.`, 409)
    return errorServidor(e, 'PUT /api/cajas/[id]')
  }
}
