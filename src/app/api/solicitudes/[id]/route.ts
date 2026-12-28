import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { errorServidor, fallo, leerCuerpo, leerId } from '@/lib/cajas-server'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'

const ACCIONES = {
  contactada: { titulo: 'Solicitud contactada', desde: ['nueva'] },
  descartada: { titulo: 'Solicitud descartada', desde: ['nueva', 'contactada'] },
  nueva: { titulo: 'Solicitud reabierta', desde: ['contactada', 'descartada'] },
} as const

/** Cambia el estado. "Convertida" solo la pone la creacion del cliente. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const quien = await quienOficina()
  if (!quien) return sinSesion()
  const id = leerId((await params).id)
  const b = await leerCuerpo(req)
  const estado = String(b?.estado ?? '')
  if (!id || !Object.hasOwn(ACCIONES, estado)) return fallo('Solicitud no válida.', 400)
  const accion = ACCIONES[estado as keyof typeof ACCIONES]
  const motivo = typeof b?.motivo === 'string' ? b.motivo.replace(/\s+/g, ' ').trim() : ''
  if (estado === 'descartada' && (motivo.length < 4 || motivo.length > 200)) return fallo('Escriba en pocas palabras por qué se descarta.', 400)
  try {
    const r = await db.execute({ sql: 'SELECT nombre, plan, estado FROM solicitudes WHERE id = ?', args: [id] })
    const s = r.rows[0]
    if (!s) return fallo('Esa solicitud ya no existe. Actualice la lista.', 404)
    if (!(accion.desde as readonly string[]).includes(String(s.estado))) return fallo('Esa solicitud ya cambió de estado. Actualice la lista.', 409)
    const detalle = `${s.nombre}, ${s.plan}${motivo ? `. ${motivo}` : ''}`
    await db.batch([
      { sql: `UPDATE solicitudes SET estado = ?, motivo = ?, atendida_en = datetime('now'), atendida_por = ? WHERE id = ?`, args: [estado, motivo, quien.usuario, id] },
      movimiento({ categoria: 'solicitudes', accion: `solicitud_${estado}`, titulo: accion.titulo, detalle, quien, ref: id }),
    ], 'write')
    await avisar(accion.titulo, detalle)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return errorServidor(e, 'PUT /api/solicitudes/[id]')
  }
}
