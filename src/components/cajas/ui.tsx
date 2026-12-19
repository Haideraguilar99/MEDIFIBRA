'use client'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { getCC } from '@/lib/classification'
import { MAX_BARRIO, MAX_NUMERO_CAJA, MAX_REFERENCIA, type Caja } from '@/lib/cajas'

/** Colores de las pantallas de cajas. Azul y rojo salen del logo de MEDIFIBRA. */
export function tema(dark: boolean): CSSProperties {
  const v = dark
    ? { mf: '30%', mt: '25%', bg: '#0c101b', s: '#141a28', s2: '#1c2435', b: '#2b3549', bi: '#64728a', t: '#f1f5f9', m: '#a8b3c4', p: '#3f5fe0', pt: '#a3b4ff', ps: '#232c4d', ok: '#6ee7a0', oks: '#0c2717', av: '#fcd34d', avs: '#2b2008', er: '#fca5a5', ers: '#341314' }
    : { mf: '12%', mt: '78%', bg: '#f3f5fa', s: '#ffffff', s2: '#f5f7fb', b: '#dfe4ee', bi: '#8290a6', t: '#0f172a', m: '#51607a', p: '#1b2a6b', pt: '#1b2a6b', ps: '#e9edfa', ok: '#15703a', oks: '#eafaf0', av: '#92400e', avs: '#fff7e0', er: '#b3231b', ers: '#fdeeed' }
  return { ...Object.fromEntries(Object.entries(v).map(([k, c]) => [`--c-${k}`, c])), color: 'var(--c-t)', colorScheme: dark ? 'dark' : 'light' } as CSSProperties
}

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-pt)]'
export const cTarjeta = 'rounded-xl border border-[var(--c-b)] bg-[var(--c-s)]'
export const cCampo = `h-11 w-full min-w-0 rounded-lg border border-[var(--c-bi)] bg-[var(--c-s)] px-3 text-base text-[var(--c-t)] placeholder:text-[var(--c-m)] xl:text-sm ${foco}`
const base = `inline-flex h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${foco}`
export const bPrimario = `${base} bg-[var(--c-p)] text-white hover:brightness-110`
export const bSecundario = `${base} border border-[var(--c-bi)] bg-[var(--c-s)] text-[var(--c-t)] hover:bg-[var(--c-s2)]`
export const bPeligro = `${base} bg-[#b3231b] text-white hover:brightness-110`

export function Estado({ cls }: { cls: string }) {
  const c = getCC(cls)
  return (
    <span className="inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold"
      style={{ backgroundColor: `color-mix(in srgb, ${c.border} var(--c-mf), var(--c-s))`, color: `color-mix(in srgb, ${c.border} var(--c-mt), var(--c-t))`, borderColor: `color-mix(in srgb, ${c.border} 45%, var(--c-s))` }}>{c.label}</span>
  )
}

export function Aviso({ tipo = 'er', children }: { tipo?: 'er' | 'av' | 'ok'; children: ReactNode }) {
  return (
    <div role={tipo === 'er' ? 'alert' : 'status'} className="rounded-lg px-3 py-2 text-sm font-medium"
      style={{ backgroundColor: `var(--c-${tipo}s)`, color: `var(--c-${tipo})` }}>{children}</div>
  )
}

export function ErrorCarga({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className={`${cTarjeta} flex flex-col items-center gap-4 px-6 py-12 text-center`}>
      <p className="text-base font-semibold text-[var(--c-er)]">{mensaje}</p>
      <button type="button" className={bSecundario} onClick={reintentar}>Reintentar</button>
    </div>
  )
}

/** Ventana nativa: atrapa el foco y cierra con Escape. En celular sube desde abajo. */
export function Ventana({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    d?.showModal()
    return () => d?.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={e => { e.preventDefault(); cerrar() }}
      onClick={e => { if (e.target === e.currentTarget) cerrar() }}
      className="m-0 mt-auto w-full max-w-none rounded-t-2xl border border-[var(--c-b)] bg-[var(--c-s)] p-0 text-[var(--c-t)] backdrop:bg-black/60 sm:m-auto sm:max-w-lg sm:rounded-2xl">
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--c-b)] py-3 pl-5 pr-3">
          <h3 className="text-lg font-bold">{titulo}</h3>
          <button type="button" aria-label="Cerrar" onClick={cerrar} className={`grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-[var(--c-s2)] ${foco}`}><X className="size-5" /></button>
        </div>
        <div className="min-h-0 overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  )
}

/** Envia JSON y devuelve los datos, o lanza un Error con el mensaje del servidor. */
export async function pedir<T>(url: string, metodo = 'GET', cuerpo?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(url, cuerpo === undefined ? { method: metodo } : { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
  } catch {
    throw new Error('No hay conexión. Revise internet e intente de nuevo.')
  }
  const d = await r.json().catch(() => null)
  if (r.status === 401) throw new Error('La sesión venció. Vuelva a iniciar sesión.')
  if (!r.ok || !d) throw new Error(d?.error ?? 'No se pudo completar la acción. Intente de nuevo.')
  return d as T
}

export const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error inesperado.')

/** Crear una caja (sin id) o corregir sus datos (con id). */
export function FormCaja({ caja, barrio = '', numero = '', listo, volver }: {
  caja?: Caja; barrio?: string; numero?: string; listo: (c: Caja) => void; volver: () => void
}) {
  const [f, setF] = useState({ numero: caja?.numero ?? numero, referencia: caja?.referencia ?? '', barrio: caja?.barrio ?? barrio })
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const guardar = async () => {
    setEnviando(true); setError('')
    try {
      const d = await pedir<{ caja: Caja }>(caja ? `/api/cajas/${caja.id}` : '/api/cajas', caja ? 'PUT' : 'POST', f)
      listo(d.caja)
    } catch (e) { setError(mensajeDe(e)); setEnviando(false) }
  }

  const campo = (k: keyof typeof f, etiqueta: string, max: number, ayuda: string, requerido: boolean) => (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{etiqueta}</span>
      <input className={`${cCampo} ${k === 'numero' ? 'uppercase' : ''}`} value={f[k]} maxLength={max} required={requerido} autoComplete="off"
        autoFocus={k === 'numero'} onChange={e => setF(p => ({ ...p, [k]: e.target.value }))} />
      <span className="mt-1 block text-sm text-[var(--c-m)]">{ayuda}</span>
    </label>
  )
  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!enviando) void guardar() }}>
      {campo('numero', 'Número de la caja', MAX_NUMERO_CAJA, 'Como está marcada en sitio. No se puede repetir.', true)}
      {campo('referencia', 'Referencia (opcional)', MAX_REFERENCIA, 'Poste, seña o frente a qué queda.', false)}
      {campo('barrio', 'Barrio', MAX_BARRIO, caja ? 'La ubicación en el mapa no cambia.' : 'Quedará sin ubicar hasta que un técnico la registre en sitio.', true)}
      {error && <Aviso>{error}</Aviso>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className={bSecundario} onClick={volver}>Cancelar</button>
        <button type="submit" className={bPrimario} disabled={enviando}>{enviando ? 'Guardando' : caja ? 'Guardar cambios' : 'Crear caja'}</button>
      </div>
    </form>
  )
}
