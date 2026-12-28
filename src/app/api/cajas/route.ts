import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server'
import { validarCaja } from '@/lib/cajas'
import { buscarCaja, errorServidor, esRepetido, exigirOficina, fallo, leerCuerpo, listarCajas } from '@/lib/cajas-server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  try {
    return NextResponse.json({ cajas: await listarCajas() })
  } catch (e) {
    return errorServidor(e, 'GET /api/cajas')
  }
}

/** Crea la caja "Sin ubicar"; un tecnico con permiso la ubica despues en sitio. */
export async function POST(req: Request) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const quien = await quienOficina()
  if (!quien) return sinSesion()
  const b = await leerCuerpo(req)
  if (!b) return fallo('Solicitud no válida.', 400)
  const v = validarCaja(b)
  if ('error' in v) return fallo(v.error, 400)
  const { numero, referencia, barrio } = v.datos
  try {
    const [r] = await db.batch([
      { sql: 'INSERT INTO cajas (numero, referencia, barrio, creada_por) VALUES (?,?,?,?)', args: [numero, referencia, barrio, s.usuario] },
      {
        sql: `INSERT INTO historial_cajas (entidad, entidad_id, accion, antes, despues, usuario) VALUES ('caja', last_insert_rowid(), 'crear', NULL, ?, ?)`,
        args: [JSON.stringify(v.datos), s.usuario],
      },
      movimiento({ categoria: 'red', accion: 'caja_creada', titulo: `Caja ${numero} creada`, detalle: barrio, quien }),
    ], 'write')
    await avisar(`Caja ${numero} creada`, barrio)
    return NextResponse.json({ caja: await buscarCaja(Number(r.lastInsertRowid)) }, { status: 201 })
  } catch (e) {
    if (esRepetido(e)) return fallo(`Ya existe una caja con el número ${numero}.`, 409)
    return errorServidor(e, 'POST /api/cajas')
  }
}
