import type { InStatement } from '@libsql/client'
import { cookies } from 'next/headers'
import { NextResponse, after } from 'next/server'
import webpush from 'web-push'
import { db } from '@/lib/db'
import { getSession } from '@/lib/auth'
import type { CambioCampo, Categoria, Movimiento, Origen } from '@/lib/movimientos'

export type Quien = { origen: Origen; usuario: string; autor: string; equipo?: string }
/** Nombre al azar de este navegador: sirve para no avisarle a alguien de lo que el mismo hizo. */
export const COOKIE_NAVEGADOR = 'mf_navegador'
export const navegador = async () => ((await cookies()).get(COOKIE_NAVEGADOR)?.value ?? '').slice(0, 40)
export const SISTEMA: Quien = { origen: 'sistema', usuario: 'sistema', autor: 'Automático' }
export const PUBLICO: Quien = { origen: 'publico', usuario: 'publico', autor: 'Formulario público' }

/** Quien hace el cambio desde el panel, o null si la sesion no es de la oficina. */
export async function quienOficina(): Promise<Quien | null> {
  const s = await getSession()
  return s && typeof s.username === 'string' && s.username ? { origen: 'oficina', usuario: `admin:${s.username}`, autor: s.username, equipo: await navegador() } : null
}
export const sinSesion = () => NextResponse.json({ error: 'No autorizado' }, { status: 401 })

type Nuevo = {
  categoria: Categoria; accion: string; titulo: string; detalle?: string; quien: Quien
  /** 'nuevo' toma el id de la fila insertada justo antes, en el mismo batch. */
  cliente?: number | 'nuevo' | null; ref?: number | 'nuevo' | null; cambios?: CambioCampo[]
}

/** Va en el MISMO batch del cambio: se guardan los dos o no se guarda ninguno. */
export function movimiento(m: Nuevo): InStatement {
  const args: (string | number | null)[] = [m.categoria, m.accion, m.titulo, m.detalle ?? '']
  const id = (v: Nuevo['cliente']) => { if (v === 'nuevo') return 'last_insert_rowid()'; args.push(v ?? null); return '?' }
  const cliente = id(m.cliente), ref = id(m.ref)
  args.push(m.quien.origen, m.quien.usuario, m.quien.autor, m.quien.equipo ?? '', JSON.stringify(m.cambios ?? []))
  return { sql: `INSERT INTO movimientos (categoria, accion, titulo, detalle, client_id, ref_id, origen, usuario, autor, equipo, cambios) VALUES (?,?,?,?,${cliente},${ref},?,?,?,?,?)`, args }
}

export function aMovimiento(f: Record<string, unknown>, este = ''): Movimiento {
  let cambios: CambioCampo[] = []
  try { const c = JSON.parse(String(f.cambios ?? '[]')); if (Array.isArray(c)) cambios = c } catch (e) { console.error('[bitacora] cambios ilegibles en', f.id, e) }
  return {
    id: Number(f.id), creado_en: String(f.creado_en), categoria: f.categoria as Categoria, accion: String(f.accion), titulo: String(f.titulo), detalle: String(f.detalle ?? ''),
    client_id: f.client_id == null ? null : Number(f.client_id), ref_id: f.ref_id == null ? null : Number(f.ref_id),
    origen: f.origen as Origen, autor: String(f.autor), cambios, propio: !!este && f.equipo === este,
  }
}

// ── Avisos push a los equipos de la oficina ─────────────────────────────────
// Sin SSE: el servidor avisa y termina; ningun panel mantiene una conexion abierta.

export const COOKIE_EQUIPO = 'mf_equipo'
export const clavePublica = () => process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''
export const avisosListos = () => !!(process.env.VAPID_EMAIL && clavePublica() && process.env.VAPID_PRIVATE_KEY)

export async function enviarAviso(titulo: string, detalle: string, donde: { solo?: number; excepto?: number }): Promise<{ enviados: number; fallidos: number }> {
  if (!avisosListos()) { console.error('[avisos] Faltan las variables VAPID en el servidor'); return { enviados: 0, fallidos: 0 } }
  webpush.setVapidDetails(process.env.VAPID_EMAIL!, clavePublica(), process.env.VAPID_PRIVATE_KEY!)
  // technician_id vacio = equipo de la oficina. Los tecnicos reciben solo sus ordenes.
  const r = await db.execute({
    sql: `SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE technician_id IS NULL AND ${donde.solo ? 'id = ?' : 'id <> ?'}`,
    args: [donde.solo ?? donde.excepto ?? 0],
  })
  const datos = JSON.stringify({ title: titulo, body: detalle })
  let enviados = 0
  const vencidos: number[] = []
  await Promise.all(r.rows.map(async s => {
    try {
      await webpush.sendNotification({ endpoint: String(s.endpoint), keys: { p256dh: String(s.p256dh), auth: String(s.auth) } }, datos, { TTL: 12 * 3600, timeout: 8000 })
      enviados++
    } catch (e) {
      const codigo = (e as { statusCode?: number }).statusCode
      if (codigo === 404 || codigo === 410) vencidos.push(Number(s.id))
      else console.error('[avisos] no se pudo avisar al equipo', Number(s.id), codigo ?? e)
    }
  }))
  if (vencidos.length) await db.execute({ sql: `DELETE FROM push_subscriptions WHERE id IN (${vencidos.map(() => '?').join(',')})`, args: vencidos })
  return { enviados, fallidos: r.rows.length - enviados }
}

/** Avisa a los demas equipos despues de responder. Un aviso que falla nunca dana el cambio ya guardado. */
export async function avisar(titulo: string, detalle = '') {
  const equipo = Number((await cookies()).get(COOKIE_EQUIPO)?.value) || 0
  after(async () => {
    try { await enviarAviso(titulo, detalle, { excepto: equipo }) } catch (e) { console.error('[avisos]', e) }
  })
}
