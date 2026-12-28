import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { bogotaToday, periodDueDate } from '@/lib/classification'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'

export async function POST(req: Request) {
  try {
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    // Con client_id crea solo la factura de ese cliente, aunque este suspendido.
    const { period, dia_pago, client_id } = await req.json()
    if (typeof period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return NextResponse.json({ error: 'Falta period (YYYY-MM)' }, { status: 400 })

    const hoy = bogotaToday()
    const mesEmision = `${hoy.getFullYear()}${String(hoy.getMonth() + 1).padStart(2, '0')}`
    const clients = client_id != null ? await db.execute({
      sql: `SELECT id, name, plan, plan_value, incluye_tv, dia_pago FROM clients WHERE id = ? AND status <> 'disabled'`, args: [Number(client_id)],
    }) : await db.execute({ sql: `
      SELECT c.id, c.name, c.plan, c.plan_value, c.incluye_tv, c.dia_pago
      FROM clients c
      WHERE c.status = 'active'
        AND c.classification NOT IN ('RECOGER_EQUIPO','USUARIO_PERDIDO','SUSPENDIDO')
        AND (c.dia_pago = ? OR (? = '' AND c.dia_pago != ''))
    `, args: [String(dia_pago ?? ''), String(dia_pago ?? '')] })

    let created = 0
    let skipped = 0

    for (const c of clients.rows) {
      const existing = await db.execute({
        sql: `SELECT id FROM invoices WHERE client_id=? AND period=?`,
        args: [c.id, period]
      })
      if (existing.rows.length > 0) { skipped++; continue }

      const dia = parseInt(c.dia_pago as string) || 30
      const due = periodDueDate(period, dia) // el dia 30 se ajusta al fin de mes
      const due_date = `${period}-${String(due.getDate()).padStart(2, '0')}`
      const invoice_number = `MF-${mesEmision}-${String(c.id).padStart(4,'0')}`

      await db.execute({
        sql: `INSERT INTO invoices (client_id, period, amount, due_date, plan, plan_value, incluye_tv, invoice_number, method, notes, status, created_at)
              VALUES (?,?,?,?,?,?,?,?,'efectivo','',  'pending', datetime('now'))`,
        args: [c.id, period, c.plan_value, due_date, c.plan, c.plan_value, c.incluye_tv, invoice_number]
      })
      created++
    }

    if (created) {
      const titulo = created === 1 ? 'Factura creada' : `${created} facturas creadas`
      const detalle = client_id != null ? `${clients.rows[0].name}, ciclo ${period}` : `Ciclo ${period}${dia_pago ? `, día de pago ${dia_pago}` : ''}`
      await db.execute(movimiento({ categoria: 'pagos', accion: 'factura_creada', titulo, detalle, quien, cliente: client_id != null ? Number(client_id) : null }))
      await avisar(titulo, detalle)
    }
    return NextResponse.json({ ok: true, created, skipped, period })
  } catch (e) {
    console.error('[POST /api/invoices/generar]', e)
    return NextResponse.json({ error: 'Error al generar' }, { status: 500 })
  }
}
