import { db } from '@/lib/db'
import { computeClassification } from '@/lib/classification'
import { NextRequest, NextResponse } from 'next/server'
import { safeError } from '@/lib/errors'
import { copiarAnulados } from '@/lib/anulados'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'
import { MEDIOS, limpiarMedio, nombreMedio } from '@/lib/medios'
import { pesos } from '@/lib/movimientos'
export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// MEDIFIBRA — Editar / borrar pago v11.2 (13-dic-2026)
//   - Reclasifica con el MAX(period) real de la DB (antes usaba body.period:
//     editar un pago viejo marcaba como moroso a un cliente al dia).
//   - DELETE ahora reclasifica al cliente (antes quedaba con estado viejo).
//   - Si el pago cambia de cliente, reclasifica a ambos.
//   - Sin broadcast SSE (prohibido por arquitectura).
// ─────────────────────────────────────────────────────────────────────────────

async function reclasificar(clientIdRaw: unknown): Promise<string | null> {
  const clientId = Number(clientIdRaw)
  if (Number.isFinite(clientId) === false) return null
  const row = await db.execute({
    sql:  'SELECT classification, dia_pago, created_at FROM clients WHERE id = ?',
    args: [clientId],
  })
  if (row.rows[0] == null) return null
  const lastPaid = await db.execute({
    sql:  `SELECT MAX(period) as lp FROM payments WHERE client_id = ? AND status = 'paid'`,
    args: [clientId],
  })
  const { classification } = computeClassification({
    currentClassification: String(row.rows[0].classification ?? ''),
    diaPago:               row.rows[0].dia_pago ? String(row.rows[0].dia_pago) : null,
    lastPaymentPeriod:     lastPaid.rows[0]?.lp ? String(lastPaid.rows[0].lp) : null,
    clientCreatedAt:       row.rows[0].created_at ? String(row.rows[0].created_at) : null,
  })
  await db.execute({
    sql:  'UPDATE clients SET classification = ? WHERE id = ?',
    args: [classification, clientId],
  })
  return classification
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    const body = await req.json()
    if (body.client_id == null || body.amount == null || body.period == null) {
      return NextResponse.json({ error: 'client_id, amount y period son requeridos' }, { status: 400 })
    }
    if (/^[0-9]{4}-[0-9]{2}$/.test(String(body.period).trim()) === false) {
      return NextResponse.json({ error: 'period debe tener formato YYYY-MM' }, { status: 400 })
    }
    const amount = Number(body.amount)
    if (Number.isFinite(amount) === false || amount <= 0) {
      return NextResponse.json({ error: 'amount debe ser un numero mayor a 0' }, { status: 400 })
    }
    const status = body.status === 'pending' ? 'pending' : 'paid'

    const prev = await db.execute({ sql: 'SELECT p.*, c.name AS cliente FROM payments p LEFT JOIN clients c ON c.id = p.client_id WHERE p.id = ?', args: [id] })
    if (prev.rows[0] == null) {
      return NextResponse.json({ error: 'Pago no encontrado' }, { status: 404 })
    }
    const p0 = prev.rows[0]
    const oldClientId = Number(p0.client_id)
    // Un medio antiguo se conserva; uno nuevo tiene que ser de la lista.
    const medio = body.method == null ? limpiarMedio(p0.method) : limpiarMedio(body.method)
    if (medio !== limpiarMedio(p0.method) && !(MEDIOS as readonly string[]).includes(medio)) {
      return NextResponse.json({ error: 'El medio de pago no es válido' }, { status: 400 })
    }
    const cambios = ([
      ['Valor', pesos(p0.amount), pesos(amount)], ['Ciclo', String(p0.period), String(body.period).trim()],
      ['Medio', nombreMedio(p0.method), nombreMedio(medio)], ['Estado', p0.status === 'paid' ? 'Recibido' : 'Pendiente', status === 'paid' ? 'Recibido' : 'Pendiente'],
      ['Cliente n.º', String(oldClientId), String(body.client_id)],
    ] as const).filter(([, a, d]) => a !== d).map(([campo, antes, despues]) => ({ campo, antes, despues }))
    const titulo = `Pago de ${pesos(amount)} corregido`, detalle = String(p0.cliente ?? '')

    await db.batch([{
      sql: `UPDATE payments SET client_id=?, amount=?, period=?, method=?, status=?, notes=? WHERE id=?`,
      args: [body.client_id, amount, String(body.period).trim(),
             medio, status, body.notes ?? '', id],
    }, movimiento({ categoria: 'pagos', accion: 'pago_corregido', titulo, detalle, quien, cliente: Number(body.client_id), ref: Number(id), cambios })], 'write')
    await avisar(titulo, detalle)

    await reclasificar(body.client_id)
    if (oldClientId !== Number(body.client_id)) await reclasificar(oldClientId)

    const updated = await db.execute({
      sql: `SELECT p.*, c.name as client_name, c.plan, c.cellphone
            FROM payments p LEFT JOIN clients c ON p.client_id = c.id WHERE p.id = ?`,
      args: [id],
    })
    const updatedClient = await db.execute({
      sql:  'SELECT * FROM clients WHERE id = ?',
      args: [body.client_id],
    })
    return NextResponse.json({ payment: updated.rows[0], client: updatedClient.rows[0] })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    const prev = await db.execute({ sql: 'SELECT p.*, c.name AS cliente FROM payments p LEFT JOIN clients c ON c.id = p.client_id WHERE p.id = ?', args: [id] })
    if (prev.rows[0] == null) {
      return NextResponse.json({ error: 'Pago no encontrado' }, { status: 404 })
    }
    const titulo = `Pago de ${pesos(prev.rows[0].amount)} anulado`
    const detalle = `${prev.rows[0].cliente ?? 'Cliente eliminado'}, ciclo ${prev.rows[0].period}, ${nombreMedio(prev.rows[0].method)}`
    // Regla: ningun pago se borra sin copiarlo antes. Las dos cosas van juntas o no van.
    await db.batch([
      { sql: copiarAnulados('id = ?'), args: ['Eliminado desde el panel', id] },
      { sql: 'DELETE FROM payments WHERE id = ?', args: [id] },
      movimiento({ categoria: 'pagos', accion: 'pago_anulado', titulo, detalle, quien, cliente: Number(prev.rows[0].client_id), ref: Number(id) }),
    ], 'write')
    await avisar(titulo, detalle)
    const nueva = await reclasificar(prev.rows[0].client_id)
    return NextResponse.json({ success: true, classification: nueva })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}
