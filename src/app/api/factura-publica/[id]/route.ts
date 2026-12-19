import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { safeError } from '@/lib/errors'

export const dynamic = 'force-dynamic'

/** "Ana Maria Perez Gomez" -> "Ana P. G.": el cliente se reconoce sin publicar su nombre completo. */
function nombreReservado(v: string): string {
  const p = v.trim().split(/\s+/).filter(Boolean)
  return [p[0] ?? '', ...p.slice(1).map(x => `${x[0].toUpperCase()}.`)].join(' ')
}

/**
 * Datos de la factura que el cliente abre desde WhatsApp, sin iniciar sesion.
 * Como los enlaces llevan un numero consecutivo, al publico NO se le entregan
 * direccion, telefono ni correo. La oficina, con sesion, ve la factura completa.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const period = new URL(req.url).searchParams.get('period') ?? ''
  if (!/^[1-9]\d{0,8}$/.test(id) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
    return NextResponse.json({ error: 'Solicitud no válida' }, { status: 400 })
  }
  try {
    const [c, i, sesion] = await Promise.all([
      db.execute({
        sql: `SELECT id, name, email, phone, cellphone, address, city, neighborhood, commune, punto_referencia,
                     plan, plan_value, status, incluye_tv, puntos_tv FROM clients WHERE id = ?`,
        args: [id],
      }),
      db.execute({ sql: 'SELECT invoice_number, period, amount, due_date, status FROM invoices WHERE client_id = ? AND period = ? ORDER BY id DESC LIMIT 1', args: [id, period] }),
      getSession(),
    ])
    const cliente = c.rows[0]
    if (!cliente) return NextResponse.json({ error: 'Factura no encontrada' }, { status: 404 })
    const reservado = { name: nombreReservado(String(cliente.name ?? '')), email: '', phone: '', cellphone: '', address: '', city: '', neighborhood: '', commune: '', punto_referencia: '' }
    return NextResponse.json(
      { client: sesion ? cliente : { ...cliente, ...reservado }, invoice: i.rows[0] ?? null, reservado: !sesion },
      { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
    )
  } catch (e) {
    return NextResponse.json({ error: safeError(e) }, { status: 500 })
  }
}
