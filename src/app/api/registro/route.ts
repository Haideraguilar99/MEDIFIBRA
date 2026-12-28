import { createHash } from 'crypto'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { errorServidor, fallo, leerCuerpo } from '@/lib/cajas-server'
import { PUBLICO, avisar, movimiento } from '@/lib/movimientos-server'
import { TELEFONO, validarSolicitud } from '@/lib/solicitudes'

export const dynamic = 'force-dynamic'
// En la base, no en memoria: Vercel usa varias copias del servidor y cada una tendria su propia cuenta.
const MAX_POR_ORIGEN = 8, MAX_TOTAL = 60

/** Formulario publico. Crea una solicitud para revisar, nunca un cliente. */
export async function POST(req: Request) {
  const b = await leerCuerpo(req)
  if (!b) return fallo('Solicitud no válida.', 400)
  // Casilla invisible para personas: si llega llena, es un robot.
  if (typeof b.sitio === 'string' && b.sitio) { console.warn('[registro] descartado por robot'); return NextResponse.json({ ok: true }, { status: 201 }) }
  const v = validarSolicitud(b)
  if ('error' in v) return NextResponse.json({ error: v.error, campo: v.campo }, { status: 400 })
  const d = v.datos
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || ''
  // Se guarda una huella, no la direccion de internet de la persona.
  const origen = ip ? createHash('sha256').update(`${process.env.JWT_SECRET}:${ip}`).digest('hex').slice(0, 24) : ''
  try {
    const [plan, cuenta, repetida] = await db.batch([
      { sql: 'SELECT name, price FROM plans WHERE name = ? AND active = 1', args: [d.plan] },
      { sql: `SELECT COUNT(*) AS total, COALESCE(SUM(origen_hash = ? AND origen_hash <> ''), 0) AS suyas FROM solicitudes WHERE creado_en >= datetime('now', '-1 hour')`, args: [origen] },
      { sql: `SELECT id FROM solicitudes WHERE cedula = ? AND direccion = ? COLLATE NOCASE AND plan = ? AND tv = ? AND estado IN ('nueva','contactada') LIMIT 1`, args: [d.cedula, d.direccion, d.plan, d.tv] },
    ], 'read')
    if (!plan.rows[0]) return NextResponse.json({ error: 'Ese plan ya no está disponible. Actualice la página y elija otro.', campo: 'plan' }, { status: 409 })
    // Doble toque o reenvio: ya esta recibida, no se crea otra.
    if (repetida.rows[0]) return NextResponse.json({ ok: true, numero: Number(repetida.rows[0].id) }, { status: 200 })
    if (Number(cuenta.rows[0].suyas) >= MAX_POR_ORIGEN || Number(cuenta.rows[0].total) >= MAX_TOTAL)
      return fallo(`Hay muchas solicitudes en este momento. Escríbanos por WhatsApp al ${TELEFONO}.`, 429)

    const valor = Number(plan.rows[0].price) + d.tv
    const titulo = 'Solicitud de instalación', detalle = `${d.nombre}, ${d.plan}${d.tv ? ' con MediTV' : ''}, ${d.barrio}`
    const [r] = await db.batch([
      {
        sql: `INSERT INTO solicitudes (nombre, cedula, celular, alternativo, correo, direccion, referencia, barrio, comuna, ciudad, plan, plan_valor, tv, autorizo_en, origen_hash)
              VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'),?)`,
        args: [d.nombre, d.cedula, d.celular, d.alternativo, d.correo, d.direccion, d.referencia, d.barrio, d.comuna, d.ciudad, d.plan, valor, d.tv, origen],
      },
      movimiento({ categoria: 'solicitudes', accion: 'solicitud_recibida', titulo, detalle, quien: PUBLICO, ref: 'nuevo' }),
    ], 'write')
    await avisar(titulo, detalle)
    return NextResponse.json({ ok: true, numero: Number(r.lastInsertRowid) }, { status: 201 })
  } catch (e) {
    return errorServidor(e, 'POST /api/registro')
  }
}
