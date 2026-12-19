import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { errorServidor, exigirOficina, listarCajas } from '@/lib/cajas-server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  try {
    const [r, cajas] = await Promise.all([
      db.execute(`
        SELECT id, name, COALESCE(cedula,'') AS cedula, COALESCE(address,'') AS address,
               COALESCE(neighborhood,'') AS neighborhood, COALESCE(commune,'') AS commune,
               status, COALESCE(classification,'') AS classification,
               COALESCE(precinto,'') AS precinto, caja_id
        FROM clients ORDER BY name COLLATE NOCASE, id`),
      listarCajas(),
    ])
    return NextResponse.json({ clientes: r.rows, cajas })
  } catch (e) {
    return errorServidor(e, 'GET /api/precintos')
  }
}
