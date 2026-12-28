import { db } from '@/lib/db'
import { computeClassification, nextPeriodToPay, bogotaToday } from '@/lib/classification'
import { NextRequest, NextResponse } from 'next/server'
import { safeError } from '@/lib/errors'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'
import { MEDIOS, limpiarMedio, nombreMedio } from '@/lib/medios'
import { pesos } from '@/lib/movimientos'
export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// MEDIFIBRA — Registro de pagos v11.2 (13-dic-2026)
//   - period 'auto' (o ausente): el SERVIDOR calcula el ciclo que cubre el pago
//     con nextPeriodToPay (primer ciclo impago = ultimo pago + 1 mes).
//     Corrige: pagos de clientes dia 15 hechos el 1..14 quedaban en el mes
//     anterior, el cliente seguia en PROXIMO_PAGAR y el pago no aparecia.
//   - Guarda de doble registro: otro pago del mismo cliente en los ultimos
//     10 minutos -> 409 'reciente' (salvo force).
//   - Guarda de duplicado por (client_id, period) -> 409 'duplicado' (salvo force).
//   - Pago manual levanta estados protegidos (accion humana explicita).
// ─────────────────────────────────────────────────────────────────────────────

const VENTANA_DOBLE_REGISTRO_MIN = 10

function periodoActualBogota(): string {
  const t = bogotaToday()
  return String(t.getFullYear()) + '-' + String(t.getMonth() + 1).padStart(2, '0')
}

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
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    const ct = req.headers.get('content-type') ?? ''
    if (ct.includes('application/json') === false) {
      return NextResponse.json({ error: 'Content-Type debe ser application/json' }, { status: 415 })
    }

    const body = await req.json()

    if (body.client_id == null || body.amount == null) {
      return NextResponse.json({ error: 'client_id y amount son requeridos' }, { status: 400 })
    }
    const amount = Number(body.amount)
    if (Number.isFinite(amount) === false || amount <= 0) {
      return NextResponse.json({ error: 'amount debe ser un numero mayor a 0' }, { status: 400 })
    }

    const payStatus = body.status === 'pending' ? 'pending' : 'paid'
    // El medio decide si cuenta como efectivo o transferencia: no se acepta uno desconocido.
    const medio = limpiarMedio(body.method ?? 'efectivo')
    if (!(MEDIOS as readonly string[]).includes(medio)) {
      return NextResponse.json({ error: 'El medio de pago no es válido' }, { status: 400 })
    }

    const clientRow = await db.execute({
      sql: 'SELECT name, classification, dia_pago, created_at FROM clients WHERE id = ?',
      args: [body.client_id],
    })
    if (clientRow.rows[0] == null) {
      return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
    }
    const current         = String(clientRow.rows[0].classification ?? '')
    const diaPago         = clientRow.rows[0].dia_pago ? String(clientRow.rows[0].dia_pago).trim() : null
    const clientCreatedAt = clientRow.rows[0].created_at ? String(clientRow.rows[0].created_at) : null

    const lastPaidBefore = await db.execute({
      sql: `SELECT MAX(period) as lp FROM payments WHERE client_id = ? AND status = 'paid'`,
      args: [body.client_id],
    })
    const lpBefore = lastPaidBefore.rows[0]?.lp ? String(lastPaidBefore.rows[0].lp) : null

    const rawPeriod = body.period == null ? 'auto' : String(body.period).trim()
    let period: string
    let periodoAuto = false
    if (rawPeriod === 'auto' || rawPeriod === '') {
      period = nextPeriodToPay(diaPago, lpBefore, clientCreatedAt) ?? periodoActualBogota()
      periodoAuto = true
    } else {
      if (/^[0-9]{4}-[0-9]{2}$/.test(rawPeriod) === false) {
        return NextResponse.json({ error: 'period debe ser YYYY-MM o auto' }, { status: 400 })
      }
      period = rawPeriod
    }

    if (payStatus === 'paid' && body.force !== true) {
      const reciente = await db.execute({
        sql: `SELECT id, amount, period, substr(datetime(created_at, '-5 hours'), 1, 16) AS fecha
              FROM payments
              WHERE client_id = ? AND status = 'paid' AND created_at >= datetime('now', ?)`,
        args: [body.client_id, '-' + VENTANA_DOBLE_REGISTRO_MIN + ' minutes'],
      })
      if (reciente.rows.length > 0) {
        return NextResponse.json({
          error: 'reciente',
          message: 'Este cliente ya tiene un pago registrado hace menos de ' +
                   VENTANA_DOBLE_REGISTRO_MIN + ' minutos. Posible doble registro.',
          existing: reciente.rows,
        }, { status: 409 })
      }

      const dup = await db.execute({
        sql: `SELECT id, amount, period, substr(datetime(created_at, '-5 hours'), 1, 16) AS fecha
              FROM payments WHERE client_id = ? AND period = ? AND status = 'paid'`,
        args: [body.client_id, period],
      })
      if (dup.rows.length > 0) {
        return NextResponse.json({
          error: 'duplicado',
          message: 'Este cliente ya tiene ' + dup.rows.length +
                   ' pago(s) del ciclo ' + period + '.',
          existing: dup.rows,
        }, { status: 409 })
      }
    }

    const titulo = `${payStatus === 'paid' ? 'Pago' : 'Pago pendiente'} de ${pesos(amount)} en ${nombreMedio(medio)}`
    const detalle = `${clientRow.rows[0].name}, cubre ${period}${body.force === true ? '. Registrado a pesar del aviso de pago repetido' : ''}`
    const [result] = await db.batch([{
      sql: `INSERT INTO payments (client_id, amount, period, method, status, notes)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        body.client_id,
        amount,
        period,
        medio,
        payStatus,
        body.notes ?? '',
      ],
    }, movimiento({ categoria: 'pagos', accion: 'pago_registrado', titulo, detalle, quien, cliente: Number(body.client_id), ref: 'nuevo' })], 'write')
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

    // Solo un pago recibido reactiva el servicio; uno pendiente no.
    await db.execute({
      sql:  payStatus === 'paid'
        ? `UPDATE clients SET classification = ?, status = 'active' WHERE id = ?`
        : 'UPDATE clients SET classification = ? WHERE id = ?',
      args: [newClass, body.client_id],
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

    await avisar(titulo, detalle)
    return NextResponse.json({
      payment:               newPayment.rows[0],
      client:                updatedClient.rows[0],
      classification_reason: reason,
      periodo_registrado:    period,
      periodo_auto:          periodoAuto,
    }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}
