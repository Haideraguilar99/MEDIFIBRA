import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { errorServidor, exigirOficina, fallo, leerCuerpo } from '@/lib/cajas-server'
import { COOKIE_EQUIPO, avisosListos, clavePublica, enviarAviso } from '@/lib/movimientos-server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  if (!avisosListos()) return fallo('Los avisos no están configurados en el servidor: faltan las variables VAPID.', 503)
  return NextResponse.json({ clave: clavePublica() })
}

/** Registra este equipo. Con "probar" le envia un aviso real y dice si llego a salir. */
export async function POST(req: Request) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const b = await leerCuerpo(req)
  const keys = b?.keys as { p256dh?: unknown; auth?: unknown } | undefined
  if (typeof b?.endpoint !== 'string' || !b.endpoint.startsWith('https://') || b.endpoint.length > 1000 || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string')
    return fallo('El navegador no entregó los datos del aviso.', 400)
  try {
    const r = await db.execute({
      sql: `INSERT INTO push_subscriptions (endpoint, p256dh, auth, technician_id) VALUES (?,?,?,NULL)
            ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, technician_id = NULL RETURNING id`,
      args: [b.endpoint, keys.p256dh, keys.auth],
    })
    const id = Number(r.rows[0].id)
    if (b.probar === true) {
      const e = await enviarAviso('Avisos activados', 'Este equipo recibirá los movimientos de MEDIFIBRA.', { solo: id })
      if (!e.enviados) return fallo('El equipo quedó registrado, pero el aviso de prueba no salió. Intente de nuevo.', 502)
    }
    const res = NextResponse.json({ ok: true })
    res.cookies.set(COOKIE_EQUIPO, String(id), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 60 * 60 * 24 * 365, path: '/' })
    return res
  } catch (e) {
    return errorServidor(e, 'POST /api/avisos')
  }
}
