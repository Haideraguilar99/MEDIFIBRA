import { db } from '@/lib/db'
import { computeClassification, getCycleKey, bogotaToday } from '@/lib/classification'
import { NextRequest, NextResponse } from 'next/server'
import { safeError } from '@/lib/errors'
export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// MEDIFIBRA — Registro de pagos v11.1
// Cambios v11.1:
//   - Eliminado broadcast SSE (prohibido por arquitectura desde v8.27)
//   - Eliminado el parche "paid -> AL_DIA directo": ya no hace falta porque el
//     motor v11 calcula bien el proximo vencimiento. El parche ocultaba deuda
//     cuando se registraba un pago de un periodo atrasado.
//   - Un pago manual es accion humana explicita: levanta al cliente de un
//     estado protegido (se pasa currentClassification vacio al motor).
//   - Guarda de duplicados sobre (client_id, period): responde 409 salvo force.
//   - Valida formato del periodo y devuelve el ciclo vigente del cliente.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET() {
  try {
    const result = await db.execute(`
      SELECT p.*, c.name as client_name, c.plan, c.cellphone
      FROM payments p
      LEFT JOIN clients c ON p.client_id = c.id
      ORDER BY p.created_at DESC`)
    const stats = await db.execute(`
      SELECT
        COUNT(*) as total,
        SUM(amount) as total_amount,
        SUM(CASE WHEN status='paid'    THEN amount ELSE 0 END) as paid_amount,
        SUM(CASE WHEN status='pending' THEN amount ELSE 0 END) as pending_amount
      FROM payments`)
    return NextResponse.json({ payments: result.rows, stats: stats.rows[0] })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const ct = req.headers.get('content-type') ?? ''
    if (ct.includes('application/json') === false) {
      return NextResponse.json({ error: 'Content-Type debe ser application/json' }, { status: 415 })
    }

    const body = await req.json()

    if (body.client_id == null || body.amount == null || body.period == null) {
      return NextResponse.json(
        { error: 'client_id, amount y period son requeridos' },
        { status: 400 }
      )
    }

    const period = String(body.period).trim()
    if (/^[0-9]{4}-[0-9]{2}$/.test(period) === false) {
      return NextResponse.json({ error: 'period debe tener formato YYYY-MM' }, { status: 400 })
    }

    const payStatus = body.status === 'pending' ? 'pending' : 'paid'

    const clientRow = await db.execute({
      sql: 'SELECT classification, dia_pago, created_at FROM clients WHERE id = ?',
      args: [body.client_id],
    })
    if (clientRow.rows[0] == null) {
      return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
    }
    const current         = String(clientRow.rows[0].classification ?? '')
    const diaPago         = clientRow.rows[0].dia_pago ? String(clientRow.rows[0].dia_pago).trim() : null
    const clientCreatedAt = clientRow.rows[0].created_at ? String(clientRow.rows[0].created_at) : null

    // Ciclo que realmente le corresponde al cliente hoy
    const cicloVigente = (diaPago !== null && /^[0-9]{1,2}$/.test(diaPago))
      ? getCycleKey(parseInt(diaPago, 10), bogotaToday())
      : null

    // Guarda de duplicados: mismo cliente, mismo periodo, ya pagado
    if (payStatus === 'paid' && body.force !== true) {
      const dup = await db.execute({
        sql: `SELECT id, amount, substr(created_at,1,10) AS fecha
              FROM payments WHERE client_id = ? AND period = ? AND status = 'paid'`,
        args: [body.client_id, period],
      })
      if (dup.rows.length > 0) {
        return NextResponse.json({
          error: 'duplicado',
          message: 'Este cliente ya tiene ' + dup.rows.length +
                   ' pago(s) registrado(s) del periodo ' + period,
          existing: dup.rows,
          hint: 'Reenviar con force: true si es un abono parcial o un segundo servicio',
        }, { status: 409 })
      }
    }

    const result = await db.execute({
      sql: `INSERT INTO payments (client_id, amount, period, method, status, notes)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        body.client_id,
        body.amount,
        period,
        body.method ?? 'efectivo',
        payStatus,
        body.notes ?? '',
      ],
    })
    const rowId = result.lastInsertRowid?.toString() ?? '0'

    const lastPaid = await db.execute({
      sql: `SELECT MAX(period) as lp FROM payments WHERE client_id = ? AND status = 'paid'`,
      args: [body.client_id],
    })
    const lastPaymentPeriod = lastPaid.rows[0]?.lp ? String(lastPaid.rows[0].lp) : null

    const { classification: newClass, reason } = computeClassification({
      currentClassification: payStatus === 'paid' ? '' : current,
      diaPago,
      lastPaymentPeriod,
      clientCreatedAt,
    })

    await db.execute({
      sql:  'UPDATE clients SET classification = ?, status = ? WHERE id = ?',
      args: [newClass, 'active', body.client_id],
    })

    const newPayment = await db.execute({
      sql: `SELECT p.*, c.name as client_name, c.plan, c.cellphone
            FROM payments p
            LEFT JOIN clients c ON p.client_id = c.id
            WHERE p.id = ?`,
      args: [rowId],
    })
    const updatedClient = await db.execute({
      sql:  'SELECT * FROM clients WHERE id = ?',
      args: [body.client_id],
    })

    return NextResponse.json({
      payment:               newPayment.rows[0],
      client:                updatedClient.rows[0],
      classification_reason: reason,
      periodo_registrado:    period,
      ciclo_vigente:         cicloVigente,
      periodo_coincide:      cicloVigente === null ? null : (period === cicloVigente),
    }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}
