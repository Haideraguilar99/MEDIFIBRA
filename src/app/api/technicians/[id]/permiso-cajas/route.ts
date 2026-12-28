import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'
import { errorServidor, exigirOficina, fallo, leerCuerpo, leerId } from '@/lib/cajas-server'

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const quien = await quienOficina()
  if (!quien) return sinSesion()
  const id = leerId((await params).id)
  const b = await leerCuerpo(req)
  if (!id || typeof b?.puede !== 'boolean') return fallo('Solicitud no válida.', 400)
  const puede = b.puede ? 1 : 0
  try {
    const t = await db.execute({ sql: 'SELECT name FROM technicians WHERE id = ?', args: [id] })
    if (!t.rows[0]) return fallo('Ese técnico ya no existe.', 404)
    const titulo = puede ? 'Permiso de cajas activado' : 'Permiso de cajas retirado', detalle = String(t.rows[0].name)
    await db.batch([
      { sql: 'UPDATE technicians SET puede_registrar_cajas = ? WHERE id = ?', args: [puede, id] },
      movimiento({ categoria: 'tecnicos', accion: 'permiso_cajas', titulo, detalle, quien, ref: id }),
    ], 'write')
    await avisar(titulo, detalle)
    return NextResponse.json({ puede_registrar_cajas: puede })
  } catch (e) {
    return errorServidor(e, 'PUT /api/technicians/[id]/permiso-cajas')
  }
}
