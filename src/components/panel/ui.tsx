'use client'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Search, type LucideIcon } from 'lucide-react'
import { cCampo, cTarjeta, foco } from '@/components/cajas/ui'

/** Escalona la animacion de entrada: style={orden(i)} junto a la clase mf-entra. */
export const orden = (i: number) => ({ '--i': Math.min(i, 12) }) as CSSProperties

/** Encabezado de cada pantalla: titulo, descripcion y acciones a la derecha. */
export function Titulo({ titulo, detalle, sobre, children }: { titulo: string; detalle?: ReactNode; sobre?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {sobre && <p className="mb-0.5 text-[13.5px] font-semibold text-[var(--c-r)] first-letter:uppercase">{sobre}</p>}
        <h2 className="text-[26px] font-bold tracking-tight">{titulo}</h2>
        {detalle && <p role="status" className="mt-0.5 text-[15px] text-[var(--c-m)]">{detalle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function CabeceraTarjeta({ titulo, detalle, icono: Icono, children }: { titulo: string; detalle?: string; icono?: LucideIcon; children?: ReactNode }) {
  return (
    <div className="flex min-h-[60px] items-center justify-between gap-3 border-b border-[var(--c-b)] px-4 py-2">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icono && <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--c-ps)] text-[var(--c-pt)]"><Icono className="size-4" aria-hidden /></span>}
        <div className="min-w-0"><h3 className="truncate text-[16px] font-bold">{titulo}</h3>{detalle && <p className="truncate text-[13.5px] text-[var(--c-m)]">{detalle}</p>}</div>
      </div>
      {children}
    </div>
  )
}

/** Cuenta hasta el valor al aparecer o cambiar. */
export function Cifra({ valor, formato = n => n.toLocaleString('es-CO') }: { valor: number; formato?: (n: number) => string }) {
  const [n, setN] = useState(0)
  const desde = useRef(0)
  useEffect(() => {
    const inicio = desde.current
    if (inicio === valor) return
    const dura = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650
    let t0 = 0, id = 0
    const paso = (t: number) => {
      t0 ||= t
      const k = dura ? Math.min(1, (t - t0) / dura) : 1
      const v = Math.round(inicio + (valor - inicio) * (1 - (1 - k) ** 3))
      desde.current = v
      setN(v)
      if (k < 1) id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    // Si la pestana esta oculta no hay cuadros: el valor final se pone igual.
    const seguro = setTimeout(() => { cancelAnimationFrame(id); desde.current = valor; setN(valor) }, dura + 400)
    return () => { cancelAnimationFrame(id); clearTimeout(seguro) }
  }, [valor])
  return <span className="tabular-nums">{formato(n)}</span>
}

type Tono = 'p' | 'ok' | 'av' | 'er'
export function Indicador({ titulo, valor, nota, icono: Icono, tono = 'p', destacado, formato, cargando, i = 0, ir }: {
  titulo: string; valor: number; nota: string; icono: LucideIcon; tono?: Tono; destacado?: boolean
  formato?: (n: number) => string; cargando?: boolean; i?: number; ir?: () => void
}) {
  const clase = `mf-entra relative overflow-hidden rounded-xl border p-4 text-left shadow-[var(--c-so)] ${destacado ? 'border-transparent bg-[#1b2a6b] text-white' : 'border-[var(--c-b)] bg-[var(--c-s)]'}`
  const cuerpo = (
    <>
      {destacado && <span aria-hidden className="absolute -right-1 -top-10 hidden h-40 w-2 rotate-[38deg] bg-[#c9302c] sm:block sm:w-3.5" />}
      <span className="relative flex items-center gap-2">
        {!destacado && <span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: `var(--c-${tono}s)`, color: `var(--c-${tono === 'p' ? 'pt' : tono})` }}><Icono className="size-[17px]" aria-hidden /></span>}
        <span className={`truncate text-[14px] font-semibold ${destacado ? 'text-white/80' : 'text-[var(--c-m)]'}`}>{titulo}</span>
      </span>
      <span className="relative mt-2 block text-[23px] font-bold leading-none sm:text-[28px] tracking-tight">{cargando ? <span className="mf-esqueleto block h-7 w-20" /> : <Cifra valor={valor} formato={formato} />}</span>
      <span className={`relative mt-1.5 block truncate text-[13.5px] ${destacado ? 'text-white/75' : 'text-[var(--c-m)]'}`}>{nota}</span>
    </>
  )
  return ir
    ? <button type="button" onClick={ir} style={orden(i)} className={`${clase} cursor-pointer transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[var(--c-pt)] hover:shadow-md ${foco}`}>{cuerpo}</button>
    : <div style={orden(i)} className={clase}>{cuerpo}</div>
}

/** Opciones excluyentes en una sola barra. */
export function Segmentos<V extends string>({ nombre, valor, cambiar, opciones }: { nombre: string; valor: V; cambiar: (v: V) => void; opciones: { valor: V; texto: string; n?: number }[] }) {
  return (
    <div role="group" aria-label={nombre} className="flex min-w-0 max-w-full gap-1 overflow-x-auto rounded-lg border border-[var(--c-b)] bg-[var(--c-s2)] p-1">
      {opciones.map(o => {
        const activo = o.valor === valor
        return (
          <button key={o.valor} type="button" aria-pressed={activo} onClick={() => cambiar(o.valor)}
            className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[14px] font-semibold transition-all ${foco} ${activo ? 'bg-[var(--c-p)] text-white shadow-[var(--c-so)]' : 'text-[var(--c-m)] hover:bg-[var(--c-s)] hover:text-[var(--c-t)]'}`}>
            {o.texto}{o.n !== undefined && <span className={`tabular-nums ${activo ? 'text-white/80' : ''}`}>{o.n}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function Buscador({ valor, cambiar, texto, className = '' }: { valor: string; cambiar: (v: string) => void; texto: string; className?: string }) {
  return (
    <div className={`relative min-w-0 ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-[var(--c-m)]" aria-hidden />
      <input type="search" aria-label={texto} placeholder={texto} value={valor} autoComplete="off" onChange={e => cambiar(e.target.value)} className={`${cCampo} !pl-10`} />
    </div>
  )
}

export function Vacio({ icono: Icono, titulo, detalle }: { icono: LucideIcon; titulo: string; detalle?: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-3 grid size-11 place-items-center rounded-xl bg-[var(--c-ps)] text-[var(--c-pt)]"><Icono className="size-5" aria-hidden /></span>
      <p className="text-[16px] font-bold">{titulo}</p>
      {detalle && <p className="mt-1 max-w-sm text-[15px] text-[var(--c-m)]">{detalle}</p>}
    </div>
  )
}

export function Cargando({ filas = 6 }: { filas?: number }) {
  return (
    <div role="status" aria-label="Cargando" className={`${cTarjeta} divide-y divide-[var(--c-b)]`}>
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5"><span className="mf-esqueleto h-3.5 w-1/3" /><span className="mf-esqueleto h-3.5 w-1/5" /><span className="mf-esqueleto ml-auto h-3.5 w-16" /></div>
      ))}
    </div>
  )
}

export const cTh = 'whitespace-nowrap px-4 py-2.5 text-left text-[13.5px] font-semibold text-[var(--c-m)]'
