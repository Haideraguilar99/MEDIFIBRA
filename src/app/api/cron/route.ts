import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { computeClassification, isProtected } from '@/lib/classification'
export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// MEDIFIBRA — Cron de auto-clasificacion diaria v11.0
// Usa el motor central computeClassification — sin logica duplicada.
// Fuente de verdad: payments.period (YYYY-MM)
// Ejecutar:  GET /api/cron        con header Authorization: Bearer <CRON_SECRET>
// Simular:   GET /api/cron?dry=1  no escribe nada, devuelve el diff completo
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const dry = new URL(req.url).searchParams.get('dry') === '1'

  try {
    const db = getDb()

    const result = await db.execute(`
      SELECT
        c.id,
        c.name,
        c.classification,
        c.dia_pago,
        c.status,
        c.created_at,
        MAX(CASE WHEN p.status = 'paid' THEN p.period END) AS last_payment_period
      FROM clients c
      LEFT JOIN payments p ON p.client_id = c.id
      WHERE c.status = 'active'
      GROUP BY c.id
    `)

    const today = new Date()

    const updates: Array<{ id: number; name: string; dia: string | null; lp: string | null; from: string; to: string; reason: string }> = []
    const transitions: Record<string, number> = {}
    const finalState: Record<string, number> = {}
    const skipped: Array<{ id: number; classification: string }> = []
    const errors: string[] = []

    for (const row of result.rows) {
      const clientId          = Number(row.id)
      const clientName        = String(row.name ?? '')
      const current           = String(row.classification ?? '')
      const diaPago           = row.dia_pago ? String(row.dia_pago) : null
      const lastPaymentPeriod = row.last_payment_period ? String(row.last_payment_period) : null
      const clientCreatedAt   = row.created_at ? String(row.created_at) : null

      if (isProtected(current)) {
        skipped.push({ id: clientId, classification: current })
        finalState[current] = (finalState[current] ?? 0) + 1
        continue
      }

      try {
        const { classification: newClass, reason } = computeClassification({
          currentClassification: current,
          diaPago,
          lastPaymentPeriod,
          clientCreatedAt,
          today,
        })

        finalState[newClass] = (finalState[newClass] ?? 0) + 1

        if (newClass === current) continue

        const key = current + ' -> ' + newClass
        transitions[key] = (transitions[key] ?? 0) + 1
        updates.push({ id: clientId, name: clientName, dia: diaPago, lp: lastPaymentPeriod, from: current, to: newClass, reason })

        if (!dry) {
          await db.execute({
            sql:  'UPDATE clients SET classification = ? WHERE id = ?',
            args: [newClass, clientId],
          })
        }
      } catch (clientErr) {
        errors.push(`cliente ${clientId}: ${String(clientErr)}`)
      }
    }

    const summary = {
      ok:            true,
      dry_run:       dry,
      executed_at:   new Date().toISOString(),
      total_active:  result.rows.length,
      total_updated: updates.length,
      total_skipped: skipped.length,
      transitions,
      final_state:   finalState,
      updates,
      errors,
    }

    console.log(`[cron]${dry ? ' DRY' : ''} ${updates.length} actualizados, ${skipped.length} protegidos, ${errors.length} errores`)
    if (errors.length) console.error(`[cron] ${errors.length} errores — revisar Vercel logs`)

    return NextResponse.json(summary)
  } catch (e) {
    console.error('[cron] error fatal:', e)
    return NextResponse.json({ error: 'Error interno del cron' }, { status: 500 })
  }
}
