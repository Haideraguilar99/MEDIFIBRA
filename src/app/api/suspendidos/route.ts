import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { bogotaToday, nextPeriodToPay, periodDueDate } from '@/lib/classification'
import { errorServidor, exigirOficina } from '@/lib/cajas-server'
import { grupoSuspendido, type Suspendido } from '@/lib/suspendidos'

export const dynamic = 'force-dynamic'

const FILTRO = `(c.status = 'suspended' OR (c.status = 'active' AND c.classification IN ('SUSPENDIDO', 'SUSPENDIDO_TEMP')))`
const txt = (v: unknown) => (v == null ? '' : String(v).trim())
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Solo lee. El ciclo que se debe lo decide el motor de clasificacion, no esta ruta.
export async function GET() {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  try {
    const [clientes, pagos, facturas] = await Promise.all([
      db.execute(`SELECT c.* FROM clients c WHERE ${FILTRO} ORDER BY c.name COLLATE NOCASE, c.id`),
      // created_at se guarda en UTC; restar 5 horas da la fecha de Bogota.
      db.execute(`SELECT p.client_id, MAX(p.period) AS periodo, MAX(date(p.created_at, '-5 hours')) AS fecha
                  FROM payments p JOIN clients c ON c.id = p.client_id
                  WHERE p.status = 'paid' AND ${FILTRO} GROUP BY p.client_id`),
      db.execute(`SELECT i.client_id, i.period, i.invoice_number, date(i.created_at, '-5 hours') AS fecha
                  FROM invoices i JOIN clients c ON c.id = i.client_id
                  WHERE ${FILTRO} ORDER BY i.period, i.id`),
    ])
    const pagoDe = new Map(pagos.rows.map(r => [Number(r.client_id), { periodo: txt(r.periodo), fecha: txt(r.fecha) }]))
    const hoy = bogotaToday()

    const lista = clientes.rows.map((c): Suspendido => {
      const id = Number(c.id)
      const pago = pagoDe.get(id)
      const ciclo = nextPeriodToPay(txt(c.dia_pago), pago?.periodo, txt(c.created_at)) ?? ''
      const vence = ciclo ? periodDueDate(ciclo, Number(txt(c.dia_pago))) : null
      const vencido = !!vence && vence.getTime() <= hoy.getTime()
      const factura = ciclo ? facturas.rows.filter(f => Number(f.client_id) === id && txt(f.period) >= ciclo).at(-1) : undefined
      return {
        id, nombre: txt(c.name), cedula: txt(c.cedula), celular: txt(c.cellphone), direccion: txt(c.address), barrio: txt(c.neighborhood),
        precinto: txt(c.precinto), plan: txt(c.plan), valor: Number(c.plan_value) || 0, diaPago: txt(c.dia_pago), motivo: txt(c.suspension_reason),
        grupo: grupoSuspendido(txt(c.status), txt(c.classification))!,
        ciclo: vencido ? ciclo : '', vencio: vencido ? iso(vence) : '',
        mora: vencido ? Math.round((hoy.getTime() - vence.getTime()) / 86_400_000) : null,
        facturado: txt(factura?.fecha), factura: txt(factura?.invoice_number), ultimoPago: pago?.fecha ?? '',
      }
    })
    return NextResponse.json({ clientes: lista })
  } catch (e) {
    return errorServidor(e, 'GET /api/suspendidos')
  }
}
