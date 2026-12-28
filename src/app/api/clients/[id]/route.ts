import { db } from '@/lib/db'
import { computeClassification } from '@/lib/classification'
import { copiarAnulados } from '@/lib/anulados'
import { NextRequest, NextResponse } from 'next/server'
import { safeError } from '@/lib/errors'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'
import { compararCliente } from '@/lib/movimientos'

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const r = await db.execute({ sql: 'SELECT * FROM clients WHERE id=?', args: [id] })
    if (!r.rows[0]) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
    return NextResponse.json({ client: r.rows[0] })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    const b = await req.json()
    // Leer estado actual — sin esto, campos ausentes llegan undefined y Turso falla
    const cur = await db.execute({ sql: 'SELECT * FROM clients WHERE id=?', args: [id] })
    if (!cur.rows[0]) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = cur.rows[0] as any
    // Si cambia el dia de pago o vuelve a estar activo, el estado de cobro se recalcula
    // en el momento. Si la oficina eligio un estado a mano, ese manda.
    let clase = String(b.classification ?? c.classification ?? 'AL_DIA')
    const eligioEstado = b.classification !== undefined && b.classification !== c.classification
    const cambioDia  = b.dia_pago !== undefined && String(b.dia_pago ?? '') !== String(c.dia_pago ?? '')
    const reactivado = b.status === 'active' && c.status !== 'active'
    if (!eligioEstado && (cambioDia || reactivado)) {
      const pago = await db.execute({ sql: `SELECT MAX(period) AS lp FROM payments WHERE client_id = ? AND status = 'paid'`, args: [id] })
      clase = computeClassification({
        // INHABILITADO se quita al reactivar; los demas estados protegidos se respetan.
        currentClassification: reactivado && clase === 'INHABILITADO' ? '' : clase,
        diaPago: String(b.dia_pago ?? c.dia_pago ?? ''),
        lastPaymentPeriod: pago.rows[0]?.lp ? String(pago.rows[0].lp) : null,
        clientCreatedAt: c.created_at ? String(c.created_at) : null,
      }).classification
    }
    const despues = { ...c, ...Object.fromEntries(Object.entries(b).filter(([, v]) => v != null)), classification: clase }
    const cambios = compararCliente(c, despues)
    const titulo = 'Ficha de cliente editada', detalle = `${despues.name}: ${cambios.map(x => x.campo.toLowerCase()).join(', ')}`
    await db.batch([{
      sql: `UPDATE clients SET
              name=?,email=?,phone=?,cellphone=?,address=?,city=?,neighborhood=?,commune=?,
              consumption_date=?,payment_date=?,plan=?,plan_value=?,reference=?,
              status=?,classification=?,notes=?,suspension_reason=?,
              cedula=?,punto_referencia=?,foto_fachada=?,telefono_alternativo=?,
              fecha_instalacion=?,incluye_tv=?,dia_pago=?,referido_nombre=?,referido_telefono=?,puntos_tv=?,ip_address=?
            WHERE id=?`,
      args: [
        b.name             ?? c.name             ?? '',
        b.email            ?? c.email            ?? '',
        b.phone            ?? c.phone            ?? '',
        b.cellphone        ?? c.cellphone        ?? '',
        b.address          ?? c.address          ?? '',
        b.city             ?? c.city             ?? '',
        b.neighborhood     ?? c.neighborhood     ?? '',
        b.commune          ?? c.commune          ?? '',
        b.consumption_date ?? c.consumption_date ?? '',
        b.payment_date     ?? c.payment_date     ?? '',
        b.plan             ?? c.plan             ?? '',
        b.plan_value       ?? c.plan_value       ?? 0,
        b.reference        ?? c.reference        ?? '',
        b.status           ?? c.status           ?? 'active',
        clase,
        b.notes            ?? c.notes            ?? '',
        b.suspension_reason ?? c.suspension_reason ?? '',
        b.cedula           ?? c.cedula           ?? '',
        b.punto_referencia     ?? c.punto_referencia     ?? '',
        b.foto_fachada         ?? c.foto_fachada         ?? '',
        b.telefono_alternativo ?? c.telefono_alternativo ?? '',
        b.fecha_instalacion    ?? c.fecha_instalacion    ?? '',
        b.incluye_tv !== undefined ? b.incluye_tv : (c.incluye_tv ?? 0),
        b.dia_pago         ?? c.dia_pago         ?? '',
        b.referido_nombre     ?? c.referido_nombre     ?? '',
        b.referido_telefono   ?? c.referido_telefono   ?? '',
        b.puntos_tv ?? c.puntos_tv ?? 0,
        b.ip_address ?? c.ip_address ?? '',
        id
      ]
    },
    ...(cambios.length ? [movimiento({ categoria: 'clientes', accion: 'cliente_editado', titulo, detalle, quien, cliente: Number(id), cambios })] : [])], 'write')
    if (cambios.length) await avisar(titulo, detalle)
    const updated = await db.execute({ sql: 'SELECT * FROM clients WHERE id=?', args: [id] })
    return NextResponse.json({ client: updated.rows[0] })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    // Verificar que el cliente existe
    const check = await db.execute({ sql: 'SELECT id, name, plan, (SELECT COUNT(*) FROM payments WHERE client_id = clients.id) AS pagos FROM clients WHERE id=?', args: [id] })
    if (!check.rows[0]) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
    const detalle = `${check.rows[0].name}, ${check.rows[0].plan || 'sin plan'}. Pagos copiados a anulados: ${check.rows[0].pagos}`
    // Borrar TODOS los registros relacionados antes del cliente
    // (Turso no ejecuta ON DELETE CASCADE automáticamente sin PRAGMA por conexión)
    // Todo o nada: si algo falla, no queda un cliente a medio borrar.
    await db.batch([
      { sql: copiarAnulados('client_id = ?'), args: ['Cliente eliminado desde el panel', id] },
      ...['notifications_log', 'invoices', 'payments', 'equipment_records', 'client_ratings', 'service_followup', 'tickets', 'equipment', 'streaming_accounts']
        .map(tabla => ({ sql: `DELETE FROM ${tabla} WHERE client_id = ?`, args: [id] })),
      { sql: 'DELETE FROM service_evidence WHERE work_order_id IN (SELECT id FROM work_orders WHERE client_id = ?)', args: [id] },
      { sql: 'DELETE FROM work_orders WHERE client_id = ?', args: [id] },
      { sql: 'DELETE FROM clients WHERE id = ?', args: [id] },
      movimiento({ categoria: 'clientes', accion: 'cliente_eliminado', titulo: 'Cliente eliminado', detalle, quien, cliente: Number(id) }),
    ], 'write')
    await avisar('Cliente eliminado', detalle)
    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}
