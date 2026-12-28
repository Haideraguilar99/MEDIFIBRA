import { db } from '@/lib/db'
import { bogotaToday, computeClassification, nextPeriodToPay } from '@/lib/classification'
import { NextRequest, NextResponse } from 'next/server'
import { SISTEMA, avisar, movimiento } from '@/lib/movimientos-server'
import { nombreMedio } from '@/lib/medios'
import { pesos } from '@/lib/movimientos'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    // Validar Content-Type
    const ct = req.headers.get('content-type')
    if (!ct?.includes('application/json')) {
      return NextResponse.json({ error: 'Content-Type debe ser application/json' }, { status: 415 })
    }

    // Validar que N8N_WEBHOOK_SECRET esté configurado en el entorno
    if (!process.env.N8N_WEBHOOK_SECRET) {
      console.error('[webhook/payment] N8N_WEBHOOK_SECRET no configurado en variables de entorno')
      return NextResponse.json({ error: 'Webhook no configurado en servidor' }, { status: 503 })
    }

    // Verificar token de autorización
    const auth = req.headers.get('authorization')
    if (!auth || auth !== `Bearer ${process.env.N8N_WEBHOOK_SECRET}`) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const body = await req.json()
    const { client_ref, client_name, amount, method, period, notes } = body

    // Validaciones básicas de entrada
    if (!client_ref && !client_name) {
      return NextResponse.json({ error: 'Se requiere client_ref o client_name' }, { status: 400 })
    }

    // Buscar cliente por referencia, celular o nombre
    let clientRow = null

    if (client_ref) {
      const r = await db.execute({
        sql: 'SELECT * FROM clients WHERE reference=? OR cellphone=? LIMIT 1',
        args: [client_ref, client_ref]
      })
      clientRow = r.rows[0] ?? null
    }

    if (!clientRow && client_name) {
      const r = await db.execute({
        sql: "SELECT * FROM clients WHERE name LIKE ? AND status='active' LIMIT 2",
        args: [`%${client_name}%`]
      })
      // Con dos coincidencias no se adivina a quien aplicar el pago.
      clientRow = r.rows.length === 1 ? r.rows[0] : null
    }

    if (!clientRow) {
      return NextResponse.json(
        { error: 'Cliente no encontrado', hint: 'Verifica referencia o celular' },
        { status: 404 }
      )
    }

    // Validar amount
    const finalAmount = amount ?? clientRow.plan_value
    if (!finalAmount || Number(finalAmount) <= 0) {
      return NextResponse.json({ error: 'Monto de pago inválido' }, { status: 400 })
    }

    const dia  = clientRow.dia_pago ? String(clientRow.dia_pago) : null
    const alta = clientRow.created_at ? String(clientRow.created_at) : null
    const ultimo = async () => {
      const r = await db.execute({ sql: `SELECT MAX(period) AS lp FROM payments WHERE client_id = ? AND status = 'paid'`, args: [clientRow.id] })
      return r.rows[0]?.lp ? String(r.rows[0].lp) : null
    }
    const hoy = bogotaToday()
    const finalPeriod = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(period ?? '')) ? String(period)
      : nextPeriodToPay(dia, await ultimo(), alta) ?? `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`

    // Si n8n reintenta el mismo pago, no se registra dos veces.
    const repetido = await db.execute({
      sql: `SELECT id FROM payments WHERE client_id = ? AND status = 'paid' AND created_at >= datetime('now', '-10 minutes')`, args: [clientRow.id],
    })
    if (repetido.rows.length) return NextResponse.json({ error: 'Pago repetido en menos de 10 minutos' }, { status: 409 })
    const finalMethod = method ?? 'whatsapp'

    const titulo = `Pago de ${pesos(finalAmount)} por ${nombreMedio(finalMethod)}`, detalle = `${clientRow.name}, cubre ${finalPeriod}`
    const [result] = await db.batch([{
      sql: `INSERT INTO payments (client_id, amount, period, method, status, notes) VALUES (?,?,?,?,?,?)`,
      args: [clientRow.id, finalAmount, finalPeriod, finalMethod, 'paid', notes ?? 'Registrado via WhatsApp']
    }, movimiento({ categoria: 'pagos', accion: 'pago_registrado', titulo, detalle, quien: SISTEMA, cliente: Number(clientRow.id), ref: 'nuevo' })], 'write')

    const rowId = result.lastInsertRowid?.toString() ?? '0'

    // El estado lo decide el motor: puede seguir debiendo otro mes.
    const { classification } = computeClassification({ currentClassification: '', diaPago: dia, lastPaymentPeriod: await ultimo(), clientCreatedAt: alta })
    await db.execute({ sql: `UPDATE clients SET classification = ?, status = 'active' WHERE id = ?`, args: [classification, clientRow.id] })

    const newPayment = await db.execute({
      sql: `SELECT p.*, c.name as client_name, c.plan, c.cellphone
            FROM payments p LEFT JOIN clients c ON p.client_id = c.id WHERE p.id=?`,
      args: [rowId]
    })

    await avisar(titulo, detalle)
    return NextResponse.json({
      ok: true,
      payment: newPayment.rows[0],
      message: `Pago de ${clientRow.name} registrado correctamente`
    }, { status: 201 })

  } catch (error) {
    console.error('[webhook/payment] Error interno:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
