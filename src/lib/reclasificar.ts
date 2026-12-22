import type { InStatement } from '@libsql/client'
import { db } from '@/lib/db'
import { computeClassification, isProtected } from '@/lib/classification'

export type Cambio = { id: number; name: string; dia: string | null; lp: string | null; from: string; to: string; reason: string }
export type Resultado = {
  total: number; cambios: Cambio[]; protegidos: number; errores: string[]
  transiciones: Record<string, number>; estadoFinal: Record<string, number>
}
const POR_LOTE = 50

/** Aplica el motor a todos los clientes activos. Con simular = true no escribe nada. */
export async function reclasificarActivos(simular: boolean): Promise<Resultado> {
  const filas = await db.execute(`
    SELECT c.id, c.name, c.classification, c.dia_pago, c.created_at,
           MAX(CASE WHEN p.status = 'paid' THEN p.period END) AS lp
    FROM clients c LEFT JOIN payments p ON p.client_id = c.id
    WHERE c.status = 'active' GROUP BY c.id`)
  const r: Resultado = { total: filas.rows.length, cambios: [], protegidos: 0, errores: [], transiciones: {}, estadoFinal: {} }
  const hoy = new Date()

  for (const f of filas.rows) {
    const from = String(f.classification ?? '')
    if (isProtected(from)) {
      r.protegidos++
      r.estadoFinal[from] = (r.estadoFinal[from] ?? 0) + 1
      continue
    }
    const dia = f.dia_pago ? String(f.dia_pago) : null
    const lp  = f.lp ? String(f.lp) : null
    try {
      const { classification: to, reason } = computeClassification({
        currentClassification: from, diaPago: dia, lastPaymentPeriod: lp,
        clientCreatedAt: f.created_at ? String(f.created_at) : null, today: hoy,
      })
      r.estadoFinal[to] = (r.estadoFinal[to] ?? 0) + 1
      if (to === from) continue
      r.transiciones[`${from} -> ${to}`] = (r.transiciones[`${from} -> ${to}`] ?? 0) + 1
      r.cambios.push({ id: Number(f.id), name: String(f.name ?? ''), dia, lp, from, to, reason })
    } catch (e) { r.errores.push(`cliente ${Number(f.id)}: ${String(e)}`) }
  }
  if (simular) return r

  for (let i = 0; i < r.cambios.length; i += POR_LOTE) {
    const lote = r.cambios.slice(i, i + POR_LOTE)
    // Si el estado cambio mientras tanto (un pago recien registrado), no se pisa.
    const sql = lote.map((c): InStatement => ({
      sql: `UPDATE clients SET classification = ? WHERE id = ? AND COALESCE(classification, '') = ?`, args: [c.to, c.id, c.from],
    }))
    try { await db.batch(sql, 'write') } catch (e) { r.errores.push(`clientes ${lote[0].id} a ${lote[lote.length - 1].id}: ${String(e)}`) }
  }
  return r
}
