import { db } from '@/lib/db'
import { bogotaToday, isProtected, nextPeriodToPay, periodDueDate } from '@/lib/classification'
import { getSession } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { safeError } from '@/lib/errors'
export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  try {
    // Vence lo que diga el motor: el primer ciclo sin pagar. Asi no aparece quien ya pago
    // ese mes, y el dia 30 tambien avisa en febrero.
    const hoy = bogotaToday()
    const r = await db.execute(`
      SELECT c.id, c.name, c.cellphone, c.phone, c.plan, c.plan_value, c.dia_pago, c.neighborhood, c.address, c.status, c.classification,
             c.created_at, p.lp
      FROM clients c
      LEFT JOIN (SELECT client_id, MAX(period) AS lp FROM payments WHERE status = 'paid' GROUP BY client_id) p ON p.client_id = c.id
      WHERE c.status = 'active' AND c.dia_pago != '' ORDER BY c.name`)
    const clientsFound = r.rows.flatMap(({ created_at, lp, ...c }) => {
      if (isProtected(String(c.classification))) return []
      const dia = String(c.dia_pago)
      const ciclo = nextPeriodToPay(dia, lp ? String(lp) : null, created_at ? String(created_at) : null)
      if (!ciclo) return []
      const dias = Math.round((periodDueDate(ciclo, Number(dia)).getTime() - hoy.getTime()) / 86_400_000)
      return dias >= 0 && dias <= 5 ? [{ ...c, daysUntilPayment: dias, paymentDay: Number(dia) }] : []
    }).sort((x, y) => x.daysUntilPayment - y.daysUntilPayment)

    return NextResponse.json({
      clients: clientsFound,
      total: clientsFound.length,
      generatedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[upcoming-payments] Error:', error)
    return NextResponse.json(
      { error: 'Error al consultar los pagos próximos', detail: safeError(error) },
      { status: 500 }
    )
  }
}
