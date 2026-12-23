import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { bogotaToday, getCycleKey, nextPeriodToPay, periodDueDate } from '@/lib/classification'
import { errorServidor, exigirOficina } from '@/lib/cajas-server'
import { grupoRecoger, type OrdenRetiro, type Recoger } from '@/lib/recoger'

export const dynamic = 'force-dynamic'

const FILTRO = `c.classification = 'RECOGER_EQUIPO'`
const txt = (v: unknown) => (v == null ? '' : String(v).trim())
const ciclosEntre = (a: string, b: string) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + m2 - m1 + 1 }

// Solo lee. El estado lo decide el motor o la oficina; las ordenes salen de Tecnicos y ordenes.
export async function GET() {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  try {
    const [clientes, pagos, ordenes, equipos] = await Promise.all([
      db.execute(`SELECT c.*, k.numero AS caja FROM clients c LEFT JOIN cajas k ON k.id = c.caja_id WHERE ${FILTRO} ORDER BY c.name COLLATE NOCASE, c.id`),
      db.execute(`SELECT p.client_id, MAX(p.period) AS periodo, MAX(date(p.created_at, '-5 hours')) AS fecha
                  FROM payments p JOIN clients c ON c.id = p.client_id WHERE p.status = 'paid' AND ${FILTRO} GROUP BY p.client_id`),
      db.execute(`SELECT w.id, w.client_id, w.order_number, w.status, w.tech_resultado, w.scheduled_date, w.scheduled_time, w.completion_notes,
                         date(w.completed_at, '-5 hours') AS terminada, t.name AS tecnico
                  FROM work_orders w JOIN clients c ON c.id = w.client_id LEFT JOIN technicians t ON t.id = w.technician_id
                  WHERE w.task_type = 'RETIRO_EQUIPOS' AND w.is_secondary = 0 AND ${FILTRO} ORDER BY w.id DESC`),
      db.execute(`SELECT e.* FROM equipment_records e JOIN clients c ON c.id = e.client_id WHERE ${FILTRO} ORDER BY e.id DESC`),
    ])
    const pagoDe = new Map(pagos.rows.map(r => [Number(r.client_id), { periodo: txt(r.periodo), fecha: txt(r.fecha) }]))
    const hoy = bogotaToday()

    const lista = clientes.rows.map((c): Recoger => {
      const id = Number(c.id), dia = txt(c.dia_pago), pago = pagoDe.get(id)
      const ciclo = nextPeriodToPay(dia, pago?.periodo, txt(c.created_at)) ?? ''
      const vence = ciclo ? periodDueDate(ciclo, Number(dia)) : null
      const vencido = !!vence && vence.getTime() <= hoy.getTime()
      const suyas = ordenes.rows.filter(o => Number(o.client_id) === id).map((o): OrdenRetiro => ({
        id: Number(o.id), numero: txt(o.order_number), estado: txt(o.status), resultado: txt(o.tech_resultado), tecnico: txt(o.tecnico),
        fecha: txt(o.scheduled_date), hora: txt(o.scheduled_time), terminada: txt(o.terminada), notas: txt(o.completion_notes),
      }))
      return {
        id, nombre: txt(c.name), cedula: txt(c.cedula), celular: txt(c.cellphone), alternativo: txt(c.telefono_alternativo),
        direccion: txt(c.address), referencia: txt(c.punto_referencia), barrio: txt(c.neighborhood), precinto: txt(c.precinto), caja: txt(c.caja), ip: txt(c.ip_address),
        plan: txt(c.plan), valor: Number(c.plan_value) || 0, tv: Number(c.incluye_tv) > 0, diaPago: dia, instalado: txt(c.fecha_instalacion), ultimoPago: pago?.fecha ?? '',
        situacion: txt(c.status), motivo: txt(c.suspension_reason), notas: txt(c.notes),
        ciclo: vencido ? ciclo : '', mora: vencido ? Math.round((hoy.getTime() - vence.getTime()) / 86_400_000) : null,
        meses: vencido ? Math.max(1, ciclosEntre(ciclo, getCycleKey(Number(dia), hoy))) : 0,
        equipos: [...new Set(equipos.rows.filter(e => Number(e.client_id) === id).map(e => [txt(e.equipment_type), txt(e.brand), txt(e.model), txt(e.serial) && `serial ${txt(e.serial)}`].filter(Boolean).join(' ')))],
        ...grupoRecoger(suyas),
      }
    })
    return NextResponse.json({ clientes: lista })
  } catch (e) {
    return errorServidor(e, 'GET /api/recoger')
  }
}
