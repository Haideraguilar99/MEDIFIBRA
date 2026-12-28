import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { errorServidor, exigirOficina, fallo } from '@/lib/cajas-server'
import { aMovimiento } from '@/lib/movimientos-server'
import { CATEGORIAS, ORIGENES } from '@/lib/movimientos'

export const dynamic = 'force-dynamic'
const POR_PAGINA = 50
const DIA = /^\d{4}-\d{2}-\d{2}$/

/** Bitacora por paginas. Los dias se piden en hora de Bogota; la base guarda UTC. */
export async function GET(req: Request) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const p = new URL(req.url).searchParams
  const donde: string[] = [], args: (string | number)[] = []
  const categoria = p.get('categoria') ?? '', origen = p.get('origen') ?? '', desde = p.get('desde') ?? '', hasta = p.get('hasta') ?? ''
  if (categoria) { if (!Object.hasOwn(CATEGORIAS, categoria)) return fallo('La categoría no es válida.', 400); donde.push('categoria = ?'); args.push(categoria) }
  if (origen) { if (!Object.hasOwn(ORIGENES, origen)) return fallo('El origen no es válido.', 400); donde.push('origen = ?'); args.push(origen) }
  if ((desde && !DIA.test(desde)) || (hasta && !DIA.test(hasta))) return fallo('La fecha no es válida.', 400)
  if (desde) { donde.push(`creado_en >= datetime(?, '+5 hours')`); args.push(desde) }
  if (hasta) { donde.push(`creado_en < datetime(?, '+1 day', '+5 hours')`); args.push(hasta) }
  const q = (p.get('q') ?? '').trim().slice(0, 80)
  if (q) {
    const t = `%${q.replace(/[\\%_]/g, c => `\\${c}`)}%`
    donde.push(`(titulo LIKE ? ESCAPE '\\' OR detalle LIKE ? ESCAPE '\\' OR autor LIKE ? ESCAPE '\\')`); args.push(t, t, t)
  }
  const antes = Number(p.get('antes')) || 0
  if (antes) { donde.push('id < ?'); args.push(antes) }
  try {
    const r = await db.execute({ sql: `SELECT * FROM movimientos ${donde.length ? `WHERE ${donde.join(' AND ')}` : ''} ORDER BY id DESC LIMIT ${POR_PAGINA + 1}`, args })
    return NextResponse.json({ movimientos: r.rows.slice(0, POR_PAGINA).map(f => aMovimiento(f)), hay_mas: r.rows.length > POR_PAGINA })
  } catch (e) {
    return errorServidor(e, 'GET /api/movimientos')
  }
}
