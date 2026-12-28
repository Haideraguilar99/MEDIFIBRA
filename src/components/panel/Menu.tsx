'use client'
import NextImage from 'next/image'
import { useState } from 'react'
import { BarChart2, Calendar, ChevronDown, ChevronsLeft, ChevronsRight, ClipboardList, CreditCard, History, ListChecks, DollarSign, LayoutDashboard, Map as MapIcon, Network, PackageOpen, Search, Tag, UserX, Users, Wallet, Wifi, Wrench, X, type LucideIcon } from 'lucide-react'
import { normalizar } from '@/lib/cajas'
import type { EstadoDatos, TabKey } from './tipos'

type Item = { key: TabKey; label: string; icon: LucideIcon; buscar?: string }
type Grupo = { titulo: string; icon: LucideIcon; items: Item[] }
const INICIO: Item = { key: 'dashboard', label: 'Inicio', icon: LayoutDashboard }
export const GRUPOS: Grupo[] = [
  { titulo: 'Clientes', icon: Users, items: [
    { key: 'clients', label: 'Todos los clientes', icon: Users },
    { key: 'solicitudes', label: 'Solicitudes', icon: ClipboardList, buscar: 'qr formulario registro instalacion nuevo enlace' },
    { key: 'suspendidos', label: 'Suspendidos', icon: UserX, buscar: 'pdf mora corte' },
    { key: 'recoger', label: 'Recoger equipo', icon: PackageOpen, buscar: 'retiro ont router pdf' },
    { key: 'sin_fecha', label: 'Sin fecha de pago', icon: Calendar },
    { key: 'plans', label: 'Planes', icon: Wifi },
  ] },
  { titulo: 'Cartera', icon: Wallet, items: [
    { key: 'payments', label: 'Pagos', icon: CreditCard, buscar: 'efectivo transferencia bancolombia nequi' },
    { key: 'cobranzas', label: 'Cobranzas', icon: DollarSign, buscar: 'factura whatsapp' },
    { key: 'reports', label: 'Reportes', icon: BarChart2, buscar: 'excel' },
  ] },
  { titulo: 'Red y operación', icon: Network, items: [
    { key: 'tecnicos', label: 'Técnicos y órdenes', icon: Wrench },
    { key: 'precintos', label: 'Precintos y cajas', icon: Tag },
    { key: 'mapa', label: 'Mapa de zonas', icon: MapIcon },
    { key: 'depuracion', label: 'Depuración de red', icon: ListChecks, buscar: 'ip mikrotik router inconsistencias corte' },
    { key: 'bitacora', label: 'Bitácora', icon: History, buscar: 'historial movimientos registro auditoria cambios quien' },
  ] },
]
const grupoDe = (t: TabKey) => GRUPOS.find(g => g.items.some(i => i.key === t))
/** Ruta de la pantalla para la barra superior: [grupo, pantalla]. */
export function rutaDe(t: TabKey): [string | null, string] {
  const g = grupoDe(t)
  return [g?.titulo ?? null, g?.items.find(i => i.key === t)?.label ?? (t === 'dashboard' ? 'Inicio' : 'Resultados')]
}

const foco = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)]'

export default function Menu({ tab, ir, abierto, cerrar, contraido, contraer, conteos, estado }: {
  tab: TabKey; ir: (t: TabKey) => void; abierto: boolean; cerrar: () => void; contraido: boolean; contraer: () => void
  conteos: Partial<Record<TabKey, number>>; estado: EstadoDatos
}) {
  // undefined: sigue la pantalla actual. null: todo cerrado.
  const [elegido, setElegido] = useState<string | null | undefined>(undefined)
  const [q, setQ] = useState('')
  const actual = grupoDe(tab)?.titulo ?? null
  const grupoAbierto = elegido === undefined ? actual ?? 'Clientes' : elegido
  const t = normalizar(q)
  const grupos = !t ? GRUPOS : GRUPOS.map(g => normalizar(g.titulo).includes(t) ? g : { ...g, items: g.items.filter(i => normalizar(`${i.label} ${i.buscar ?? ''}`).includes(t)) }).filter(g => g.items.length)
  const navegar = (k: TabKey) => { ir(k); setElegido(undefined); setQ('') }

  const contenido = (cajon: boolean) => {
    const riel = contraido && !cajon
    return (
      <div className="flex h-full flex-col">
        <div className={`relative flex shrink-0 items-center justify-center border-b border-[var(--c-b)] ${riel ? 'h-[68px]' : 'h-[116px]'}`}>
          <button type="button" aria-label="Ir a Inicio" onClick={() => navegar('dashboard')} className={`cursor-pointer rounded-lg transition-transform duration-200 hover:scale-[1.03] ${foco}`}>
            {riel ? <NextImage src="/simbolo-medifibra.png" alt="MEDIFIBRA" width={40} height={34} priority />
              : <NextImage src="/medifibra_sin_fondo_1050.png" alt="MEDIFIBRA" width={144} height={89} priority />}
          </button>
          {cajon && <button type="button" aria-label="Cerrar menú" onClick={cerrar} className={`absolute right-2 top-2 grid size-10 cursor-pointer place-items-center rounded-lg text-[var(--c-m)] hover:bg-[var(--c-s2)] ${foco}`}><X className="size-5" /></button>}
        </div>

        {!riel && (
          <div className="relative mx-3 mt-3">
            <Search className="pointer-events-none absolute left-2.5 top-3 size-4 text-[var(--c-m)]" aria-hidden />
            <input type="search" aria-label="Buscar en el menú" placeholder="Buscar en el menú" value={q} onChange={e => setQ(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') setQ(''); if (e.key === 'Enter' && t && grupos[0]) navegar(grupos[0].items[0].key) }}
              className="h-10 w-full rounded-lg border border-[var(--c-b)] bg-[var(--c-s2)] pl-8 pr-3 text-base placeholder:text-[var(--c-m)] focus:border-[var(--c-pt)] focus:outline-none sm:text-[15px]" />
          </div>
        )}

        <nav aria-label="Menú principal" className={`min-h-0 flex-1 space-y-1 overflow-y-auto py-3 ${riel ? 'px-2' : 'px-3'}`}>
          {!t && (
            <button type="button" title={riel ? INICIO.label : undefined} aria-label={INICIO.label} aria-current={tab === 'dashboard' ? 'page' : undefined} onClick={() => navegar('dashboard')}
              className={`flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg text-[15px] font-semibold transition-colors ${foco} ${riel ? 'justify-center' : 'px-2'} ${tab === 'dashboard' ? 'bg-[var(--c-p)] text-white' : 'hover:bg-[var(--c-s2)]'}`}>
              <span className="grid size-7 shrink-0 place-items-center"><LayoutDashboard className="size-[17px]" aria-hidden /></span>{!riel && INICIO.label}
            </button>
          )}
          {grupos.map(g => {
            const esActual = g.titulo === actual
            const ver = !!t || grupoAbierto === g.titulo
            return (
              <div key={g.titulo}>
                <button type="button" title={riel ? g.titulo : undefined} aria-label={g.titulo} aria-expanded={riel ? undefined : ver}
                  onClick={() => { if (riel) { contraer(); setElegido(g.titulo) } else setElegido(ver ? null : g.titulo) }}
                  className={`flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg text-[15px] font-semibold transition-colors hover:bg-[var(--c-s2)] ${foco} ${riel ? 'justify-center' : 'px-2'}`}>
                  <span className={`grid size-7 shrink-0 place-items-center rounded-md transition-colors ${esActual ? 'bg-[var(--c-p)] text-white' : 'text-[var(--c-m)]'}`}><g.icon className="size-[17px]" aria-hidden /></span>
                  {!riel && <><span className="flex-1 truncate text-left">{g.titulo}</span><ChevronDown className={`size-4 text-[var(--c-m)] transition-transform duration-200 ${ver ? 'rotate-180' : ''}`} aria-hidden /></>}
                </button>
                {!riel && (
                  <div inert={!ver} className={`grid transition-[grid-template-rows] duration-200 ease-out ${ver ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                    <ul className="ml-[21px] min-h-0 overflow-hidden border-l border-[var(--c-b)] pl-2.5">
                      {g.items.map(({ key, label }) => {
                        const activo = key === tab
                        return (
                          <li key={key} className="relative py-px">
                            {activo && <span aria-hidden className="absolute -left-[11px] top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-[var(--c-r)]" />}
                            <button type="button" aria-current={activo ? 'page' : undefined} onClick={() => navegar(key)}
                              className={`flex h-10 w-full cursor-pointer items-center gap-2 rounded-md px-2.5 text-left text-[15px] transition-colors ${foco} ${activo ? 'bg-[var(--c-ps)] font-semibold text-[var(--c-pt)]' : 'text-[var(--c-m)] hover:bg-[var(--c-s2)] hover:text-[var(--c-t)]'}`}>
                              <span className="flex-1 truncate">{label}</span>
                              {!!conteos[key] && <span className={`rounded-full px-1.5 text-[12.5px] font-semibold leading-[18px] tabular-nums ${key === 'solicitudes' || key === 'suspendidos' || key === 'recoger' || key === 'depuracion' ? 'bg-[var(--c-rs)] text-[var(--c-er)]' : 'bg-[var(--c-s2)]'}`}>{conteos[key]}</span>}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )
          })}
          {!grupos.length && <p className="px-3 py-6 text-center text-[15px] text-[var(--c-m)]">Sin coincidencias</p>}
        </nav>

        <div className={`flex h-12 shrink-0 items-center border-t border-[var(--c-b)] ${riel ? 'justify-center' : 'justify-between pl-5 pr-2'}`}>
          {!riel && (
            <p role="status" className={`flex min-w-0 items-center gap-2 text-[13.5px] ${estado.ok === false ? 'font-semibold text-[var(--c-er)]' : 'text-[var(--c-m)]'}`}>
              <span className={`size-2 shrink-0 rounded-full ${estado.ok === null ? 'animate-pulse' : ''}`} style={{ backgroundColor: estado.ok === null ? '#d97706' : estado.ok ? '#16a34a' : '#dc2626' }} />
              <span className="truncate">{estado.ok === null ? 'Consultando datos' : estado.ok ? `Datos al día, ${estado.hora}` : 'Sin conexión con los datos'}</span>
            </p>
          )}
          {!cajon && (
            <button type="button" onClick={contraer} aria-label={riel ? 'Expandir menú' : 'Contraer menú'} title={riel ? 'Expandir menú' : 'Contraer menú'} className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--c-m)] hover:bg-[var(--c-s2)] ${foco}`}>
              {riel ? <ChevronsRight className="size-[18px]" /> : <ChevronsLeft className="size-[18px]" />}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <aside className={`fixed inset-y-0 left-0 z-40 hidden border-r border-[var(--c-b)] bg-[var(--c-s)] transition-[width] duration-200 lg:block ${contraido ? 'w-[68px]' : 'w-[272px]'}`}>{contenido(false)}</aside>
      {abierto && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="mf-aparece absolute inset-0 bg-[#0a0e18]/60" onClick={cerrar} />
          <aside className="mf-cajon absolute inset-y-0 left-0 w-[84vw] max-w-[320px] bg-[var(--c-s)] shadow-[var(--c-sg)]">{contenido(true)}</aside>
        </div>
      )}
    </>
  )
}
