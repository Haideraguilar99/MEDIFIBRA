import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { errorServidor, exigirOficina, fallo, leerCuerpo, leerId } from '@/lib/cajas-server'

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const id = leerId((await params).id)
  const b = await leerCuerpo(req)
  if (!id || typeof b?.puede !== 'boolean') return fallo('Solicitud no válida.', 400)
  const puede = b.puede ? 1 : 0
  try {
    const r = await db.execute({ sql: 'UPDATE technicians SET puede_registrar_cajas = ? WHERE id = ?', args: [puede, id] })
    if (!r.rowsAffected) return fallo('Ese técnico ya no existe.', 404)
    return NextResponse.json({ puede_registrar_cajas: puede })
  } catch (e) {
    return errorServidor(e, 'PUT /api/technicians/[id]/permiso-cajas')
  }
}
