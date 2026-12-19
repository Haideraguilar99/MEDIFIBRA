'use client'
import NextImage from 'next/image'
import { BarChart2, Calendar, CreditCard, DollarSign, LayoutDashboard, Map as MapIcon, Moon, Sun, Tag, Users, Wifi, Wrench, X, type LucideIcon } from 'lucide-react'
import type { EstadoDatos, TabKey } from './tipos'

type Item = { key: TabKey; label: string; icon: LucideIcon }
export const GRUPOS: { titulo: string; items: Item[] }[] = [
  { titulo: 'General', items: [{ key: 'dashboard', label: 'Inicio', icon: LayoutDashboard }] },
  { titulo: 'Clientes', items: [
    { key: 'clients', label: 'Clientes', icon: Users },
    { key: 'sin_fecha', label: 'Sin fecha de pago', icon: Calendar },
    { key: 'plans', label: 'Planes', icon: Wifi },
  ] },
  { titulo: 'Cartera', items: [
    { key: 'payments', label: 'Pagos', icon: CreditCard },
    { key: 'cobranzas', label: 'Cobranzas', icon: DollarSign },
    { key: 'reports', label: 'Reportes', icon: BarChart2 },
  ] },
  { titulo: 'Red y operación', items: [
    { key: 'tecnicos', label: 'Técnicos y órdenes', icon: Wrench },
    { key: 'precintos', label: 'Precintos y cajas', icon: Tag },
    { key: 'mapa', label: 'Mapa de zonas', icon: MapIcon },
  ] },
]
export const tituloDe = (t: TabKey) => GRUPOS.flatMap(g => g.items).find(i => i.key === t)?.label ?? 'Resultados'

const foco = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)]'

export default function Menu({ tab, ir, abierto, cerrar, conteos, estado, dark, cambiarTema }: {
  tab: TabKey; ir: (t: TabKey) => void; abierto: boolean; cerrar: () => void
  conteos: Partial<Record<TabKey, number>>; estado: EstadoDatos; dark: boolean; cambiarTema: () => void
}) {
  return (
    <aside aria-label="Menú principal" className={`fixed left-0 top-0 z-50 flex h-dvh w-[272px] flex-col border-r border-[var(--c-b)] bg-[var(--c-s)] transition-transform duration-200 lg:visible lg:translate-x-0 ${abierto ? 'translate-x-0' : 'invisible -translate-x-full'}`}>
      <div className="relative flex shrink-0 justify-center border-b border-[var(--c-b)] px-4 py-3">
        <NextImage src="/medifibra_sin_fondo_1050.png" alt="MEDIFIBRA" width={168} height={103} priority style={{ height: 'auto' }} />
        <button type="button" aria-label="Cerrar menú" onClick={cerrar} className={`absolute right-2 top-2 grid size-11 cursor-pointer place-items-center rounded-lg text-[var(--c-m)] hover:bg-[var(--c-s2)] lg:hidden ${foco}`}><X className="size-5" /></button>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {GRUPOS.map(g => (
          <div key={g.titulo} className="mb-3">
            <p className="px-3 pb-1 text-[13px] font-semibold text-[var(--c-m)]">{g.titulo}</p>
            {g.items.map(({ key, label, icon: Icono }) => {
              const activo = key === tab
              return (
                <button key={key} type="button" aria-current={activo ? 'page' : undefined} onClick={() => ir(key)}
                  className={`flex h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-[15px] ${foco} ${activo ? 'bg-[var(--c-p)] font-semibold text-white' : 'font-medium text-[var(--c-t)] hover:bg-[var(--c-s2)]'}`}>
                  <Icono className={`size-[18px] shrink-0 ${activo ? '' : 'text-[var(--c-m)]'}`} aria-hidden />
                  <span className="flex-1 truncate">{label}</span>
                  {!!conteos[key] && <span className={`text-[13px] font-semibold tabular-nums ${activo ? 'text-white' : 'text-[var(--c-m)]'}`}>{conteos[key]}</span>}
                </button>
              )
            })}
          </div>
        ))}
      </nav>
      <div className="shrink-0 space-y-2 border-t border-[var(--c-b)] p-3">
        <p role="status" className={`flex items-center gap-2 px-3 text-[13px] ${estado.ok === false ? 'font-semibold text-[var(--c-er)]' : 'text-[var(--c-m)]'}`}>
          <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: estado.ok === null ? 'var(--c-av)' : estado.ok ? '#16a34a' : '#dc2626' }} />
          {estado.ok === null ? 'Consultando datos' : estado.ok ? `Datos al día, ${estado.hora}` : 'Sin conexión con los datos'}
        </p>
        <button type="button" onClick={cambiarTema} className={`flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--c-b)] text-sm font-semibold hover:bg-[var(--c-s2)] ${foco}`}>
          {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}{dark ? 'Modo claro' : 'Modo oscuro'}
        </button>
      </div>
    </aside>
  )
}
