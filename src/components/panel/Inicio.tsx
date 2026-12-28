'use client'
import { ArrowRight, Banknote, CreditCard, DollarSign, FileText, UserPlus, UserX, Users, Wrench, type LucideIcon } from 'lucide-react'
import { Estado, cTarjeta, foco } from '@/components/cajas/ui'
import { getCC } from '@/lib/classification'
import { formatCurrency } from '@/lib/plans'
import { CabeceraTarjeta, Indicador, Titulo, orden } from './ui'
import type { ClassStat, Client, ReportData, Stats, TabKey } from './tipos'

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const millones = (v: number) => `$${(v / 1_000_000).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M`
const BOGOTA = { timeZone: 'America/Bogota' } as const
function saludo() {
  const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', ...BOGOTA }).format(new Date()))
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

export default function Inicio({ stats, clases, clientes, suspendidos, reportes, cargando, verClase, ir, verCliente, nuevo }: {
  stats: Stats; clases: ClassStat[]; clientes: Client[]; suspendidos: number; reportes: ReportData | null; cargando: boolean
  verClase: (c: string) => void; ir: (t: TabKey) => void; verCliente: (c: Client) => void; nuevo: () => void
}) {
  const accesos: { t: string; icono: LucideIcon; hacer: () => void }[] = [
    { t: 'Registrar pago', icono: CreditCard, hacer: () => ir('payments') },
    { t: 'Nuevo cliente', icono: UserPlus, hacer: nuevo },
    { t: 'Cobranza', icono: DollarSign, hacer: () => ir('cobranzas') },
    { t: 'Suspendidos', icono: FileText, hacer: () => ir('suspendidos') },
    { t: 'Órdenes', icono: Wrench, hacer: () => ir('tecnicos') },
  ]
  const meses = (reportes?.byMonth ?? []).slice(-6)
  const mayor = Math.max(1, ...meses.map(m => Number(m.total)))
  const enlace = `inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-[14px] font-semibold text-[var(--c-pt)] hover:bg-[var(--c-ps)] ${foco}`

  return (
    <div className="space-y-4" aria-busy={cargando}>
      <Titulo sobre={new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...BOGOTA }).format(new Date())} titulo={saludo()} detalle="Así está la operación de MEDIFIBRA." />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Indicador destacado i={0} titulo="Ingreso mensual" valor={Number(stats.monthly_income ?? 0)} formato={millones} nota="De planes activos" icono={Banknote} cargando={cargando} />
        <Indicador i={1} titulo="Clientes activos" valor={Number(stats.active ?? 0)} nota={`${stats.total} registrados en total`} icono={Users} tono="ok" cargando={cargando} ir={() => ir('clients')} />
        <Indicador i={2} titulo="Suspendidos" valor={suspendidos} nota="Ver lista y descargar PDF" icono={UserX} tono="er" cargando={cargando} ir={() => ir('suspendidos')} />
        <Indicador i={3} titulo="Próximos a pagar" valor={clientes.filter(c => c.status === 'active' && c.classification === 'PROXIMO_PAGAR').length} nota="Vencen en 3 días o menos" icono={DollarSign} tono="av" cargando={cargando} ir={() => ir('cobranzas')} />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {accesos.map(({ t, icono: Icono, hacer }, i) => (
          <button key={t} type="button" onClick={hacer} style={orden(i + 3)}
            className={`mf-entra group flex h-14 cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] px-2.5 text-left text-[14.5px] font-semibold shadow-[var(--c-so)] transition-[transform,border-color] duration-200 last:col-span-2 hover:-translate-y-0.5 hover:border-[var(--c-pt)] sm:last:col-span-1 ${foco}`}>
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--c-ps)] text-[var(--c-pt)] transition-colors group-hover:bg-[var(--c-p)] group-hover:text-white"><Icono className="size-4" aria-hidden /></span>
            <span className="truncate">{t}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2">
        <section className={`${cTarjeta} mf-entra`} style={orden(6)}>
          <CabeceraTarjeta titulo="Estado de cartera" detalle="Toque un estado para ver sus clientes" />
          <ul className="p-2">
            {clases.map((c, i) => {
              const pct = stats.total ? (Number(c.n) / stats.total) * 100 : 0
              const color = getCC(c.classification).border
              return (
                <li key={c.classification}>
                  <button type="button" onClick={() => verClase(c.classification)}
                    className={`grid h-10 w-full cursor-pointer grid-cols-[minmax(0,1fr)_2.5rem_2.5rem] items-center gap-3 rounded-lg px-2.5 text-left text-[15px] transition-colors hover:bg-[var(--c-s2)] sm:grid-cols-[11.5rem_minmax(0,1fr)_2.5rem_2.5rem] ${foco}`}>
                    <span className="flex min-w-0 items-center gap-2"><span aria-hidden className="size-2 shrink-0 rounded-sm" style={{ backgroundColor: color }} /><span className="truncate font-medium">{getCC(c.classification).label}</span></span>
                    <span className="hidden h-1.5 overflow-hidden rounded-full bg-[var(--c-s2)] sm:block"><span className="mf-barra block h-full rounded-full" style={{ ...orden(i), width: `${pct}%`, backgroundColor: color }} /></span>
                    <b className="text-right tabular-nums">{c.n}</b>
                    <span className="text-right text-[13.5px] tabular-nums text-[var(--c-m)]">{pct > 0 && pct < 1 ? '<1' : Math.round(pct)} %</span>
                  </button>
                </li>
              )
            })}
            {!clases.length && <li className="px-3 py-8 text-center text-[15px] text-[var(--c-m)]">{cargando ? 'Cargando' : 'Sin datos de cartera'}</li>}
          </ul>
        </section>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <section className={`${cTarjeta} mf-entra`} style={orden(7)}>
            <CabeceraTarjeta titulo="Recaudo por mes" detalle="Pagos recibidos">
              <button type="button" onClick={() => ir('payments')} className={enlace}>Ver pagos<ArrowRight className="size-3.5" aria-hidden /></button>
            </CabeceraTarjeta>
            <ul className="space-y-2.5 p-4">
              {meses.map((m, i) => (
                <li key={m.month} className="grid grid-cols-[4.8rem_minmax(0,1fr)_7rem] items-center gap-3 text-[15px]">
                  <span className="text-[var(--c-m)]">{MESES[Number(m.month.slice(5)) - 1]} {m.month.slice(0, 4)}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-[var(--c-s2)]"><span className="mf-barra flex h-full" style={orden(i)}>
                    <span className="bg-[#16a34a]" style={{ width: `${(Number(m.efectivo) / mayor) * 100}%` }} /><span className="bg-[var(--c-p)]" style={{ width: `${(Number(m.transferencia) / mayor) * 100}%` }} /><span className="bg-[#d97706]" style={{ width: `${((Number(m.total) - Number(m.efectivo) - Number(m.transferencia)) / mayor) * 100}%` }} /></span></span>
                  <b className="text-right tabular-nums" title={`${m.count} pagos. Efectivo ${formatCurrency(Number(m.efectivo))}, transferencia ${formatCurrency(Number(m.transferencia))}`}>{formatCurrency(Number(m.total))}</b>
                </li>
              ))}
              {!!meses.length && <li className="flex flex-wrap gap-x-5 gap-y-1 border-t border-[var(--c-b)] pt-2.5 text-[13.5px] text-[var(--c-m)]">
                {([['Efectivo', '#16a34a'], ['Transferencia', 'var(--c-p)'], ...(meses.some(m => Number(m.total) > Number(m.efectivo) + Number(m.transferencia)) ? [['Sin clasificar', '#d97706']] : [])] as const).map(([t, c]) => <span key={t} className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: c }} />{t}</span>)}
              </li>}
              {!meses.length && <li className="py-4 text-center text-[15px] text-[var(--c-m)]">{reportes ? 'Aún no hay pagos registrados' : 'Cargando'}</li>}
            </ul>
          </section>

          <section className={`${cTarjeta} mf-entra overflow-hidden`} style={orden(8)}>
            <CabeceraTarjeta titulo="Clientes recientes">
              <button type="button" onClick={() => ir('clients')} className={enlace}>Ver todos<ArrowRight className="size-3.5" aria-hidden /></button>
            </CabeceraTarjeta>
            <ul className="divide-y divide-[var(--c-b)]">
              {clientes.slice(0, 5).map(c => (
                <li key={c.id}>
                  <button type="button" onClick={() => verCliente(c)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-[var(--c-s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)]">
                    <span className="min-w-0 flex-1"><b className="block truncate text-[15px] font-semibold">{c.name}</b><span className="block truncate text-[13.5px] text-[var(--c-m)]">{c.plan || 'Sin plan'}</span></span>
                    <Estado cls={c.classification} />
                  </button>
                </li>
              ))}
              {!clientes.length && <li className="px-4 py-8 text-center text-[15px] text-[var(--c-m)]">{cargando ? 'Cargando' : 'Sin clientes aún'}</li>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
