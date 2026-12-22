'use client'
import { Tv } from 'lucide-react'
import { cTarjeta } from '@/components/cajas/ui'
import { formatCurrency } from '@/lib/plans'
import { Titulo, orden } from './ui'
import type { Client, Plan } from './tipos'

export default function Planes({ planes, clientes, tv }: { planes: Plan[]; clientes: Client[]; tv: number }) {
  const potencial = clientes.filter(c => c.plan !== 'Sin plan').reduce((s, c) => s + Number(c.plan_value), 0)
  return (
    <div className="space-y-4">
      <Titulo titulo="Planes" detalle="Precio de cada plan y cuántos clientes lo tienen" />
      <section className={`${cTarjeta} overflow-hidden`}>
        <ul className="divide-y divide-[var(--c-b)]">
          {planes.map((p, i) => {
            const suyos = clientes.filter(c => c.plan === p.name)
            const pct = clientes.length ? Math.round((suyos.length / clientes.length) * 100) : 0
            const conTv = suyos.filter(c => Number(c.incluye_tv) > 0).length
            return (
              <li key={p.id} style={orden(i)} className="mf-entra grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-3 text-[15px] lg:grid-cols-[auto_13rem_minmax(0,1fr)_11rem]">
                <span className="grid size-10 place-items-center rounded-lg text-[16px] font-bold text-white" style={{ backgroundColor: p.color }}>{p.label}</span>
                <div className="min-w-0"><p className="font-semibold">{p.name}</p><p className="tabular-nums text-[var(--c-m)]">{formatCurrency(p.value)} al mes</p></div>
                <div className="order-last col-span-3 lg:order-none lg:col-span-1">
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--c-ps)]"><div className="mf-barra h-full rounded-full bg-[var(--c-p)]" style={{ ...orden(i), width: `${pct}%` }} /></div>
                  {conTv > 0 && <p className="mt-1 text-[13.5px] text-[var(--c-m)]">{conTv} con MediTV</p>}
                </div>
                <div className="text-right"><p className="font-bold tabular-nums">{suyos.length} <span className="font-normal text-[var(--c-m)]">({pct} %)</span></p><p className="text-[13.5px] tabular-nums text-[var(--c-ok)]">{formatCurrency(suyos.reduce((s, c) => s + Number(c.plan_value), 0))}</p></div>
              </li>
            )
          })}
          {!planes.length && <li className="px-5 py-12 text-center text-[var(--c-m)]">No se pudieron cargar los planes.</li>}
        </ul>
        <p className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[var(--c-b)] bg-[var(--c-s2)] px-4 py-3 text-[15px]"><span className="font-semibold">Ingreso mensual potencial</span><b className="text-base tabular-nums">{formatCurrency(potencial)}</b></p>
      </section>
      <section className={`${cTarjeta} flex items-center gap-3 p-4 text-[15px]`}>
        <Tv className="size-5 shrink-0 text-[var(--c-pt)]" aria-hidden />
        <div><h3 className="font-semibold">MediTV, televisión satelital</h3><p className="text-[var(--c-m)]">Cada punto: <b className="text-[var(--c-t)]">{formatCurrency(tv)}</b></p></div>
      </section>
    </div>
  )
}
