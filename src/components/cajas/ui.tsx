'use client'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { getCC } from '@/lib/classification'
import { MAX_BARRIO, MAX_NUMERO_CAJA, MAX_REFERENCIA, type Caja } from '@/lib/cajas'

/** Colores de MEDIFIBRA: azul y rojo del logo. Unico lugar donde se cambian. */
export function tema(dark: boolean): CSSProperties {
  const v = dark
    ? { mf: '22%', mt: '25%', bg: '#0a0e18', s: '#121828', s2: '#1a2135', b: '#27304a', bi: '#3a4564', t: '#eef1f8', m: '#99a4bd', p: '#3c59d6', ph: '#4d69e4', pt: '#a9b8ff', ps: '#1f294b', r: '#ef4b45', rs: '#3a1719', ok: '#6ee7a0', oks: '#0f2a1b', av: '#fcd34d', avs: '#2d230b', er: '#fca5a5', ers: '#381719', so: '0 1px 2px rgb(0 0 0 / .4)', sg: '0 24px 48px -12px rgb(0 0 0 / .7)' }
    : { mf: '9%', mt: '82%', bg: '#f4f5f9', s: '#ffffff', s2: '#f6f7fb', b: '#e4e7ef', bi: '#cfd5e2', t: '#10162a', m: '#5d6780', p: '#1b2a6b', ph: '#263a8c', pt: '#1b2a6b', ps: '#e9edfa', r: '#c9302c', rs: '#fdeceb', ok: '#15703a', oks: '#e9f7ef', av: '#92400e', avs: '#fdf5e0', er: '#b3231b', ers: '#fdeeed', so: '0 1px 2px rgb(16 22 42 / .06)', sg: '0 24px 48px -12px rgb(16 22 42 / .28)' }
  return { ...Object.fromEntries(Object.entries(v).map(([k, c]) => [`--c-${k}`, c])), color: 'var(--c-t)', colorScheme: dark ? 'dark' : 'light' } as CSSProperties
}

export const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-pt)]'
export const cTarjeta = 'rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] shadow-[var(--c-so)]'
// 16 px en celular: con menos, el iPhone hace zoom al escribir.
export const cCampo = `mf-campo h-11 w-full min-w-0 rounded-lg border border-[var(--c-bi)] bg-[var(--c-s)] px-3 text-base text-[var(--c-t)] transition-[border-color,box-shadow] placeholder:text-[var(--c-m)] focus:border-[var(--c-pt)] focus:outline-none focus:ring-3 focus:ring-[var(--c-ps)] sm:text-[15px]`
const base = `inline-flex h-11 shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-[14.5px] font-semibold transition-all duration-150 active:scale-[.98] disabled:pointer-events-none disabled:opacity-45 ${foco}`
export const bPrimario = `${base} bg-[var(--c-p)] text-white shadow-[var(--c-so)] hover:bg-[var(--c-ph)]`
export const bSecundario = `${base} border border-[var(--c-bi)] bg-[var(--c-s)] text-[var(--c-t)] hover:bg-[var(--c-s2)]`
export const bPeligro = `${base} bg-[#b3231b] text-white hover:brightness-110`
export const bIcono = `inline-grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--c-m)] transition-all hover:bg-[var(--c-ps)] hover:text-[var(--c-pt)] active:scale-95 disabled:opacity-45 ${foco}`

export function Estado({ cls }: { cls: string }) {
  const c = getCC(cls)
  return (
    <span className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[13px] font-semibold"
      style={{ backgroundColor: `color-mix(in srgb, ${c.border} var(--c-mf), var(--c-s))`, color: `color-mix(in srgb, ${c.border} var(--c-mt), var(--c-t))`, borderColor: `color-mix(in srgb, ${c.border} 30%, var(--c-s))` }}>
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: `color-mix(in srgb, ${c.border} 70%, ${c.text})` }} />{c.label}
    </span>
  )
}

export function Aviso({ tipo = 'er', children }: { tipo?: 'er' | 'av' | 'ok'; children: ReactNode }) {
  return (
    <div role={tipo === 'er' ? 'alert' : 'status'} className="rounded-lg px-3 py-2 text-[16px] font-medium"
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
export function Ventana({ titulo, detalle, pie, ancha = false, fija = false, cerrar, children }: {
  titulo: string; detalle?: ReactNode; pie?: ReactNode; ancha?: boolean
  /** Con datos a medio escribir: tocar fuera no la cierra. */
  fija?: boolean
  cerrar: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    d?.showModal()
    return () => d?.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={e => { e.preventDefault(); cerrar() }}
      onMouseDown={e => { if (!fija && e.target === e.currentTarget) cerrar() }}
      className={`mf-ventana m-0 mt-auto w-full max-w-none rounded-t-2xl border border-[var(--c-b)] bg-[var(--c-s)] p-0 text-[var(--c-t)] shadow-[var(--c-sg)] backdrop:bg-[#0a0e18]/60 backdrop:backdrop-blur-[2px] sm:m-auto sm:rounded-2xl ${ancha ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
      <div className="flex max-h-[90dvh] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--c-b)] py-3.5 pl-5 pr-3">
          <div className="min-w-0"><h3 className="text-base font-bold leading-snug">{titulo}</h3>{detalle && <div className="mt-0.5 text-[15px] text-[var(--c-m)]">{detalle}</div>}</div>
          <button type="button" aria-label="Cerrar" onClick={cerrar} className={bIcono}><X className="size-[18px]" /></button>
        </div>
        <div className="min-h-0 overflow-y-auto p-5">{children}</div>
        {pie && <div className="flex flex-col-reverse gap-2 border-t border-[var(--c-b)] bg-[var(--c-s2)] px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">{pie}</div>}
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
      <span className="mb-1.5 block text-[16px] font-semibold">{etiqueta}</span>
      <input className={`${cCampo} ${k === 'numero' ? 'uppercase' : ''}`} value={f[k]} maxLength={max} required={requerido} autoComplete="off"
        autoFocus={k === 'numero'} onChange={e => setF(p => ({ ...p, [k]: e.target.value }))} />
      <span className="mt-1 block text-[16px] text-[var(--c-m)]">{ayuda}</span>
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
