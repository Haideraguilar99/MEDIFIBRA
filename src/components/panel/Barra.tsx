'use client'
import NextImage from 'next/image'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, LogOut, Menu as MenuIcon, Moon, Search, Sun } from 'lucide-react'
import { bIcono, foco } from '@/components/cajas/ui'
import { rutaDe } from './Menu'
import type { TabKey } from './tipos'

const USUARIO = 'Ana María Ibarguen'

export default function Barra({ tab, abrirMenu, menuAbierto, inicio, buscar, dark, cambiarTema, salir, children }: {
  tab: TabKey; abrirMenu: () => void; menuAbierto: boolean; inicio: () => void; buscar: (q: string) => void
  dark: boolean; cambiarTema: () => void; salir: () => void; children: ReactNode
}) {
  const [grupo, pantalla] = rutaDe(tab)
  const [cuenta, setCuenta] = useState(false)
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!cuenta) return
    const fuera = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setCuenta(false) }
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setCuenta(false) }
    document.addEventListener('pointerdown', fuera); document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla) }
  }, [cuenta])

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center gap-1.5 border-b border-[var(--c-b)] bg-[var(--c-s)] px-3 sm:px-5">
      <button type="button" aria-label="Abrir menú" aria-expanded={menuAbierto} onClick={abrirMenu} className={`${bIcono} !size-10 lg:!hidden`}><MenuIcon className="size-5" /></button>
      <button type="button" aria-label="Ir a Inicio" onClick={inicio} className={`mr-auto cursor-pointer rounded-lg sm:hidden ${foco}`}><NextImage src="/simbolo-medifibra.png" alt="MEDIFIBRA" width={36} height={30} /></button>
      <nav aria-label="Ubicación" className="hidden min-w-0 flex-1 items-center gap-1.5 text-[15px] sm:flex">
        {grupo && <><span className="text-[var(--c-m)]">{grupo}</span><ChevronRight className="size-3.5 shrink-0 text-[var(--c-m)]" aria-hidden /></>}
        <span className="truncate font-semibold">{pantalla}</span>
      </nav>

      <form role="search" className="relative hidden w-64 xl:block" onSubmit={e => { e.preventDefault(); if (q.trim()) { buscar(q.trim()); setQ('') } }}>
        <Search className="pointer-events-none absolute left-2.5 top-3 size-4 text-[var(--c-m)]" aria-hidden />
        <input type="search" aria-label="Buscar cliente y presionar Enter" placeholder="Buscar cliente y Enter" value={q} onChange={e => setQ(e.target.value)}
          className="h-10 w-full rounded-lg border border-[var(--c-b)] bg-[var(--c-s2)] pl-8 pr-3 text-[15px] placeholder:text-[var(--c-m)] focus:border-[var(--c-pt)] focus:outline-none" />
      </form>

      <button type="button" className={bIcono} onClick={cambiarTema} aria-label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} title={dark ? 'Modo claro' : 'Modo oscuro'}>{dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}</button>
      {children}

      <div ref={ref} className="relative ml-1">
        <button type="button" aria-haspopup="menu" aria-expanded={cuenta} aria-label={`Cuenta de ${USUARIO}`} onClick={() => setCuenta(v => !v)} className={`flex h-10 cursor-pointer items-center gap-2 rounded-lg px-1 transition-colors hover:bg-[var(--c-s2)] md:pr-2.5 ${foco}`}>
          <span className="grid size-9 place-items-center rounded-full bg-[#1b2a6b] text-[13.5px] font-bold text-white ring-2 ring-[#c9302c]/50">AI</span>
          <span className="hidden text-left leading-tight md:block"><span className="block text-[14px] font-semibold">{USUARIO}</span><span className="block text-[12.5px] text-[var(--c-m)]">Administradora</span></span>
        </button>
        {cuenta && (
          <div role="menu" className="mf-ventana absolute right-0 top-12 z-50 w-60 overflow-hidden rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] shadow-[var(--c-sg)]">
            <div className="border-b border-[var(--c-b)] px-4 py-3 text-[15px]"><p className="font-semibold">{USUARIO}</p><p className="text-[13.5px] text-[var(--c-m)]">Medifibra S.A.S., NIT 902060057-8</p></div>
            <button type="button" role="menuitem" onClick={salir} className="flex h-11 w-full cursor-pointer items-center gap-2.5 px-4 text-[15px] font-semibold text-[var(--c-er)] hover:bg-[var(--c-ers)]"><LogOut className="size-4" />Cerrar sesión</button>
          </div>
        )}
      </div>
    </header>
  )
}
