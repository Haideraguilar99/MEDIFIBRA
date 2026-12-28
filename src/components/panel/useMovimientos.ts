'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Movimiento } from '@/lib/movimientos'

// Reemplaza la recarga completa cada 60 segundos: una consulta pequena y, solo si hubo
// movimientos, se recargan los datos. Con avisos push activos, el cambio llega al momento.
const REVISAR_MS = 60_000
const REVISAR_CON_AVISOS_MS = 180_000
const COMPLETA_MS = 15 * 60_000
const GUARDADOS = 60

export type EstadoAvisos = 'consultando' | 'activos' | 'inactivos' | 'bloqueados' | 'no_soportado'
const leer = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sin almacenamiento: solo se pierde la marca de leidos */ } }

async function mensajeError(r: Response, otro: string) {
  const d = await r.json().catch(() => null)
  return String(d?.error ?? otro)
}
const aBytes = (b64: string) => Uint8Array.from(atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const soportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** Nombre al azar para este navegador, sin datos de la persona. */
function nombrarNavegador() {
  if (/(?:^|; )mf_navegador=/.test(document.cookie)) return
  const n = Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join('')
  document.cookie = `mf_navegador=${n}; path=/; max-age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`
}

/** Registra este equipo en el servidor. Con probar, envia un aviso real. */
async function suscribir(probar: boolean) {
  const k = await fetch('/api/avisos')
  if (!k.ok) throw new Error(await mensajeError(k, 'No se pudieron preparar los avisos.'))
  const clave = aBytes((await k.json()).clave)
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  const actual = sub?.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null
  if (sub && actual && (actual.length !== clave.length || actual.some((b, i) => b !== clave[i]))) { await sub.unsubscribe(); sub = null }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave })
  const { endpoint, keys } = sub.toJSON()
  const r = await fetch('/api/avisos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint, keys, probar }) })
  if (!r.ok) throw new Error(await mensajeError(r, 'No se pudo registrar este equipo.'))
}

export function useMovimientos({ recargar, llegaron }: { recargar: () => Promise<boolean>; llegaron: (nuevos: Movimiento[]) => void }) {
  const [movimientos, setMovimientos] = useState<Movimiento[]>([])
  const [leido, setLeido] = useState(0)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [avisos, setAvisos] = useState<EstadoAvisos>('consultando')
  const ultimo = useRef<number | null>(null)
  const revisado = useRef(0), completa = useRef(0), ocupado = useRef(false), otraVez = useRef(false)
  const fn = useRef({ recargar, llegaron })
  useEffect(() => { fn.current = { recargar, llegaron } })

  const revisar = useCallback(async () => {
    if (ocupado.current) { otraVez.current = true; return }
    ocupado.current = true
    try {
      do {
        otraVez.current = false
        const primera = ultimo.current === null
        const r = await fetch(`/api/movimientos/nuevos?desde=${ultimo.current ?? 0}`, { cache: 'no-store' })
        if (r.status === 401) { window.location.assign('/login'); return }
        if (!r.ok) throw new Error(await mensajeError(r, 'No se pudieron consultar los movimientos.'))
        const nuevos: Movimiento[] = (await r.json()).movimientos
        revisado.current = Date.now()
        const maximo = nuevos[0]?.id ?? ultimo.current ?? 0
        if (primera) {
          completa.current = Date.now()
          // En un equipo nuevo no se marca todo como pendiente.
          const guardado = Number(leer('mf_mov_leido'))
          setLeido(guardado || maximo)
          if (!guardado) guardar('mf_mov_leido', String(maximo))
          setMovimientos(nuevos)
        } else if (nuevos.length || Date.now() - completa.current > COMPLETA_MS) {
          // Si la recarga falla no se avanza: la proxima revision lo intenta otra vez.
          if (!(await fn.current.recargar())) throw new Error('Hay cambios, pero no se pudieron traer los datos.')
          completa.current = Date.now()
          if (nuevos.length) {
            setMovimientos(p => [...nuevos, ...p.filter(m => !nuevos.some(n => n.id === m.id))].slice(0, GUARDADOS))
            fn.current.llegaron(nuevos)
            setVersion(v => v + 1)
          }
        }
        ultimo.current = maximo
        setError('')
      } while (otraVez.current)
    } catch (e) {
      console.error('[movimientos]', e)
      setError(e instanceof TypeError ? 'No hay conexión con el sistema.' : e instanceof Error ? e.message : 'No se pudieron consultar los movimientos.')
    } finally { ocupado.current = false }
  }, [])

  const cada = avisos === 'activos' ? REVISAR_CON_AVISOS_MS : REVISAR_MS
  useEffect(() => {
    nombrarNavegador()
    if (ultimo.current === null) void revisar()
    const tic = () => { if (document.visibilityState === 'visible') void revisar() }
    const id = setInterval(tic, cada)
    const volver = () => { if (document.visibilityState === 'visible' && Date.now() - revisado.current > 20_000) void revisar() }
    document.addEventListener('visibilitychange', volver)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', volver) }
  }, [cada, revisar])

  useEffect(() => {
    if (!soportado()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- solo el navegador sabe si admite avisos
      setAvisos('no_soportado')
      return
    }
    const oir = (e: MessageEvent) => { if (e.data?.tipo === 'movimiento' && document.visibilityState === 'visible') void revisar() }
    navigator.serviceWorker.addEventListener('message', oir)
    if (Notification.permission === 'granted' && leer('mf_avisos') === 'si') {
      // Una vez al dia basta para mantener vivo el registro de este equipo.
      const hoy = new Date().toDateString()
      if (leer('mf_avisos_dia') === hoy) navigator.serviceWorker.getRegistration().then(g => g?.pushManager.getSubscription()).then(s => setAvisos(s ? 'activos' : 'inactivos'), e => { console.error('[avisos]', e); setAvisos('inactivos') })
      else suscribir(false).then(() => { guardar('mf_avisos_dia', hoy); setAvisos('activos') }, e => { console.error('[avisos]', e); setAvisos('inactivos') })
    } else setAvisos(Notification.permission === 'denied' ? 'bloqueados' : 'inactivos')
    return () => navigator.serviceWorker.removeEventListener('message', oir)
  }, [revisar])

  /** Lanza un Error con el motivo si no se pudo. */
  const activarAvisos = useCallback(async () => {
    const permiso = await Notification.requestPermission()
    if (permiso !== 'granted') { setAvisos(permiso === 'denied' ? 'bloqueados' : 'inactivos'); throw new Error('El navegador no dio permiso para mostrar avisos.') }
    await suscribir(true)
    guardar('mf_avisos', 'si'); guardar('mf_avisos_dia', new Date().toDateString())
    setAvisos('activos')
  }, [])

  const marcarLeidos = useCallback(() => {
    const m = ultimo.current ?? 0
    setLeido(m); guardar('mf_mov_leido', String(m))
  }, [])

  return { movimientos, leido, sinLeer: movimientos.filter(m => m.id > leido && !m.propio).length, error, version, avisos, activarAvisos, marcarLeidos, revisar }
}
export type Movimientos = ReturnType<typeof useMovimientos>
