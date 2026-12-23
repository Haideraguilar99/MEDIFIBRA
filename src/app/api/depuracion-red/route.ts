import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { errorServidor, exigirOficina, fallo } from '@/lib/cajas-server'
import { AVISO_MIGRACION, faltaMigracion, leerRed } from '@/lib/depuracion-red-server'

export const dynamic = 'force-dynamic'

/** Todo el modulo, o solo cuantos casos faltan con ?conteo=1 (para el menu). */
export async function GET(req: Request) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  try {
    if (new URL(req.url).searchParams.has('conteo')) {
      const r = await db.execute(`SELECT COUNT(*) AS n FROM red_casos WHERE estado = 'pendiente'`)
      return NextResponse.json({ pendientes: Number(r.rows[0].n) })
    }
    return NextResponse.json(await leerRed())
  } catch (e) {
    if (faltaMigracion(e)) return fallo(AVISO_MIGRACION, 503)
    return errorServidor(e, 'GET /api/depuracion-red')
  }
}
