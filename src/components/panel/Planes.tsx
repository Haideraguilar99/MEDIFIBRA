'use client'
import { Tv } from 'lucide-react'
import { cTarjeta } from '@/components/cajas/ui'
import { formatCurrency } from '@/lib/plans'
import type { Client, Plan } from './tipos'

export default function Planes({ planes, clientes, tv }: { planes: Plan[]; clientes: Client[]; tv: number }) {
  const potencial = clientes.filter(c => c.plan !== 'Sin plan').reduce((s, c) => s + Number(c.plan_value), 0)
  return (
    <div className="space-y-5">
      <div><h2 className="text-2xl font-bold tracking-tight">Planes</h2><p className="text-[var(--c-m)]">Precio de cada plan y cuántos clientes lo tienen</p></div>
      <section className={`${cTarjeta} overflow-hidden`}>
        <ul className="divide-y divide-[var(--c-b)]">
          {planes.map(p => {
            const suyos = clientes.filter(c => c.plan === p.name)
            const pct = clientes.length ? Math.round((suyos.length / clientes.length) * 100) : 0
            const conTv = suyos.filter(c => Number(c.incluye_tv) > 0).length
            return (
              <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5 lg:grid-cols-[auto_13rem_minmax(0,1fr)_11rem]">
                <span className="grid size-14 place-items-center rounded-xl text-xl font-bold text-white" style={{ backgroundColor: p.color }}>{p.label}</span>
                <div className="min-w-0"><p className="font-semibold">{p.name}</p><p className="tabular-nums text-[var(--c-m)]">{formatCurrency(p.value)} al mes</p></div>
                <div className="order-last col-span-3 lg:order-none lg:col-span-1">
                  <div className="h-2.5 overflow-hidden rounded-full bg-[var(--c-ps)]"><div className="h-full rounded-full bg-[var(--c-p)]" style={{ width: `${pct}%` }} /></div>
                  {conTv > 0 && <p className="mt-1 text-sm text-[var(--c-m)]">{conTv} con MediTV</p>}
                </div>
                <div className="text-right"><p className="font-bold tabular-nums">{suyos.length} <span className="font-normal text-[var(--c-m)]">({pct} %)</span></p><p className="text-sm tabular-nums text-[var(--c-ok)]">{formatCurrency(suyos.reduce((s, c) => s + Number(c.plan_value), 0))}</p></div>
              </li>
            )
          })}
          {!planes.length && <li className="px-5 py-12 text-center text-[var(--c-m)]">No se pudieron cargar los planes.</li>}
        </ul>
        <p className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[var(--c-b)] bg-[var(--c-s2)] px-5 py-4"><span className="font-semibold">Ingreso mensual potencial</span><b className="text-xl tabular-nums">{formatCurrency(potencial)}</b></p>
      </section>
      <section className={`${cTarjeta} flex items-center gap-4 p-5`}>
        <Tv className="size-7 shrink-0 text-[var(--c-pt)]" aria-hidden />
        <div><h3 className="font-semibold">MediTV, televisión satelital</h3><p className="text-[var(--c-m)]">Cada punto: <b className="text-[var(--c-t)]">{formatCurrency(tv)}</b></p></div>
      </section>
    </div>
  )
}
