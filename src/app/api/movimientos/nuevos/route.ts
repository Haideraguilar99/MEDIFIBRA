import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { errorServidor, exigirOficina } from '@/lib/cajas-server'
import { aMovimiento, navegador } from '@/lib/movimientos-server'

export const dynamic = 'force-dynamic'
const MAXIMO = 30

/** Consulta pequena que reemplaza la recarga completa del panel. Sin "desde", trae los ultimos. */
export async function GET(req: Request) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const desde = Number(new URL(req.url).searchParams.get('desde')) || 0
  try {
    const r = await db.execute({ sql: 'SELECT * FROM movimientos WHERE id > ? ORDER BY id DESC LIMIT ?', args: [desde, MAXIMO] })
    const este = await navegador()
    return NextResponse.json({ movimientos: r.rows.map(f => aMovimiento(f, este)) })
  } catch (e) {
    return errorServidor(e, 'GET /api/movimientos/nuevos')
  }
}
