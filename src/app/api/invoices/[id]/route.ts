import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'

async function leer(id: string) {
  const r = await db.execute({ sql: 'SELECT i.client_id, i.period, i.status, i.invoice_number, c.name FROM invoices i LEFT JOIN clients c ON c.id = i.client_id WHERE i.id = ?', args: [id] })
  return r.rows[0] ?? null
}
const sinFactura = () => NextResponse.json({ error: 'Esa factura ya no existe' }, { status: 404 })

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    const { id } = await params
    const f = await leer(id)
    if (!f) return sinFactura()
    const detalle = `${f.name ?? 'Cliente eliminado'}, ${f.invoice_number ?? `ciclo ${f.period}`}`
    const { status, method, notes, paid_at } = await req.json()
    const now = new Date().toISOString()
    const paidDate = status === 'paid' ? (paid_at || now) : null
    const titulo = status === 'paid' ? 'Factura marcada como pagada' : 'Factura marcada como pendiente'
    await db.batch([{
      sql: `UPDATE invoices SET status=?, method=COALESCE(?,method), notes=COALESCE(?,notes), paid_at=? WHERE id=?`,
      args: [status, method||null, notes||null, paidDate, id]
    }, movimiento({ categoria: 'pagos', accion: 'factura_editada', titulo, detalle, quien, cliente: Number(f.client_id), ref: Number(id) })], 'write')
    await avisar(titulo, detalle)
    // El estado de cobro del cliente solo cambia con un pago registrado, no con la factura.
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Error al actualizar' }, { status: 500 })
  }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    const { id } = await params
    const f = await leer(id)
    if (!f) return sinFactura()
    const detalle = `${f.name ?? 'Cliente eliminado'}, ${f.invoice_number ?? `ciclo ${f.period}`}`
    await db.batch([{ sql: 'DELETE FROM invoices WHERE id=?', args: [id] }, movimiento({ categoria: 'pagos', accion: 'factura_eliminada', titulo: 'Factura eliminada', detalle, quien, cliente: Number(f.client_id), ref: Number(id) })], 'write')
    await avisar('Factura eliminada', detalle)
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Error al eliminar' }, { status: 500 })
  }
}
