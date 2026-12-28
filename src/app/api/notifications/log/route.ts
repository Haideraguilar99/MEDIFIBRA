import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { safeError } from '@/lib/errors'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const quien = await quienOficina()
    if (!quien) return sinSesion()
    // Validar Content-Type
    const ct = req.headers.get('content-type')
    if (!ct?.includes('application/json')) {
      return NextResponse.json({ error: 'Content-Type debe ser application/json' }, { status: 415 })
    }

    const b = await req.json()

    if (!b.client_id || !b.channel || !b.type) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios: client_id, channel, type' },
        { status: 400 }
      )
    }

    const c = await db.execute({ sql: 'SELECT name FROM clients WHERE id = ?', args: [b.client_id] })
    const titulo = b.type === 'cobro_enviado' ? 'Cobro enviado por WhatsApp' : 'Mensaje de WhatsApp abierto', detalle = String(c.rows[0]?.name ?? '')
    const [result] = await db.batch([{
      sql: `INSERT INTO notifications_log
              (client_id, channel, type, message, status, sent_at)
            VALUES (?, ?, ?, ?, ?, datetime('now'))`,
      args: [
        b.client_id,
        b.channel,
        b.type,
        b.message ?? '',
        b.status ?? 'sent',
      ],
    }, movimiento({ categoria: 'pagos', accion: 'mensaje', titulo, detalle, quien, cliente: Number(b.client_id) })], 'write')
    await avisar(titulo, detalle)

    return NextResponse.json({
      success: true,
      id: result.lastInsertRowid?.toString() ?? '0',
    })
  } catch (error) {
    console.error('[notifications/log] Error:', error)
    return NextResponse.json(
      { error: 'Error al registrar la notificación', detail: safeError(error) },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const result = await db.execute(`
      SELECT nl.*, c.name as client_name, c.cellphone
      FROM notifications_log nl
      LEFT JOIN clients c ON c.id = nl.client_id
      ORDER BY nl.sent_at DESC
      LIMIT 100
    `)
    return NextResponse.json({ logs: result.rows, total: result.rows.length })
  } catch (error) {
    console.error('[notifications/log] GET Error:', error)
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}
