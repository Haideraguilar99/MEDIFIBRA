'use client'
import { ArrowRight } from 'lucide-react'
import { Estado, cTarjeta } from '@/components/cajas/ui'
import { getCC } from '@/lib/classification'
import { formatCurrency } from '@/lib/plans'
import type { ClassStat, Client, ReportData, Stats, TabKey } from './tipos'

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const mes = (m: string) => { const [a, n] = m.split('-'); return `${MESES[Number(n) - 1] ?? m} ${a}` }
const millones = (v: number) => `$${(Number(v || 0) / 1_000_000).toFixed(1)}M`

export default function Inicio({ stats, clases, clientes, reportes, cargando, verClase, ir, verCliente }: {
  stats: Stats; clases: ClassStat[]; clientes: Client[]; reportes: ReportData | null; cargando: boolean
  verClase: (c: string) => void; ir: (t: TabKey) => void; verCliente: (c: Client) => void
}) {
  const cifras = [
    { t: 'Clientes activos', v: stats.active ?? 0, n: `${stats.total} registrados en total` },
    { t: 'Suspendidos', v: stats.suspended ?? 0, n: 'Con el servicio detenido' },
    { t: 'Inhabilitados', v: Math.max(0, stats.total - (stats.active ?? 0) - (stats.suspended ?? 0)), n: 'Ya no tienen servicio' },
    { t: 'Ingreso mensual', v: millones(stats.monthly_income ?? 0), n: 'Suma de los planes activos' },
  ]
  const meses = (reportes?.byMonth ?? []).slice(-6)
  const mayor = Math.max(1, ...meses.map(m => Number(m.total)))

  return (
    <div className={`space-y-5 ${cargando ? 'animate-pulse' : ''}`} aria-busy={cargando}>
      <h2 className="text-2xl font-bold tracking-tight">Inicio</h2>
      <dl className={`${cTarjeta} grid grid-cols-2 overflow-hidden lg:grid-cols-4`}>
        {cifras.map((c, i) => (
          <div key={c.t} className={`flex flex-col border-[var(--c-b)] p-4 sm:p-5 ${i % 2 ? 'border-l' : ''} ${i > 1 ? 'border-t lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
            <dt className="text-sm font-medium text-[var(--c-m)]">{c.t}</dt>
            <dd className="mt-1 text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">{cargando ? '–' : c.v}</dd>
            <dd className="mt-1 text-[13px] text-[var(--c-m)]">{c.n}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className={cTarjeta}>
          <h3 className="border-b border-[var(--c-b)] px-5 py-4 text-lg font-bold">Estado de cartera</h3>
          <ul className="p-2">
            {clases.map(c => {
              const pct = stats.total ? (Number(c.n) / stats.total) * 100 : 0
              return (
                <li key={c.classification}>
                  <button type="button" onClick={() => verClase(c.classification)} title={`Ver clientes: ${getCC(c.classification).label}`}
                    className="grid min-h-11 w-full cursor-pointer grid-cols-[minmax(0,1fr)_3rem_3rem] items-center gap-3 rounded-lg px-3 py-1.5 text-left hover:bg-[var(--c-s2)] focus-visible:outline-2 focus-visible:outline-[var(--c-pt)] sm:grid-cols-[12rem_minmax(0,1fr)_3rem_3rem]">
                    <span className="truncate font-medium">{getCC(c.classification).label}</span>
                    <span className="hidden h-2 overflow-hidden rounded-full bg-[var(--c-ps)] sm:block"><span className="block h-full rounded-full bg-[var(--c-p)]" style={{ width: `${pct}%` }} /></span>
                    <b className="text-right tabular-nums">{c.n}</b>
                    <span className="text-right text-sm tabular-nums text-[var(--c-m)]">{pct > 0 && pct < 1 ? '<1' : Math.round(pct)} %</span>
                  </button>
                </li>
              )
            })}
            {!clases.length && <li className="px-3 py-8 text-center text-[var(--c-m)]">{cargando ? 'Cargando' : 'Sin datos de cartera'}</li>}
          </ul>
        </section>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          <section className={cTarjeta}>
            <div className="flex items-center justify-between border-b border-[var(--c-b)] px-5 py-2.5">
              <h3 className="text-lg font-bold">Recaudo por mes</h3>
              <button type="button" onClick={() => ir('payments')} className="inline-flex h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-[var(--c-pt)] hover:underline">Ver pagos<ArrowRight className="size-4" aria-hidden /></button>
            </div>
            <ul className="space-y-3 p-5">
              {meses.map(m => (
                <li key={m.month} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                  <span className="text-[var(--c-m)]">{mes(m.month)}</span>
                  <span className="h-3 overflow-hidden rounded bg-[var(--c-ps)]"><span className="block h-full rounded bg-[var(--c-p)]" style={{ width: `${(Number(m.total) / mayor) * 100}%` }} /></span>
                  <b className="tabular-nums" title={`${m.count} pagos`}>{formatCurrency(Number(m.total))}</b>
                </li>
              ))}
              {!meses.length && <li className="py-4 text-center text-[var(--c-m)]">{reportes ? 'Aún no hay pagos registrados' : 'Cargando'}</li>}
            </ul>
          </section>

          <section className={cTarjeta}>
            <div className="flex items-center justify-between border-b border-[var(--c-b)] px-5 py-2.5">
              <h3 className="text-lg font-bold">Clientes recientes</h3>
              <button type="button" onClick={() => ir('clients')} className="inline-flex h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-[var(--c-pt)] hover:underline">Ver todos<ArrowRight className="size-4" aria-hidden /></button>
            </div>
            <ul className="divide-y divide-[var(--c-b)]">
              {clientes.slice(0, 6).map(c => (
                <li key={c.id}>
                  <button type="button" onClick={() => verCliente(c)} className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-5 py-2.5 text-left hover:bg-[var(--c-s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)]">
                    <span className="min-w-0 flex-1"><b className="block truncate font-semibold">{c.name}</b><span className="block truncate text-sm text-[var(--c-m)]">{c.plan || 'Sin plan'}</span></span>
                    <Estado cls={c.classification} />
                  </button>
                </li>
              ))}
              {!clientes.length && <li className="px-5 py-8 text-center text-[var(--c-m)]">{cargando ? 'Cargando' : 'Sin clientes aún'}</li>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
