'use client'
import { useState } from 'react'
import { Calendar, Download, FileSpreadsheet, Loader2, Lock } from 'lucide-react'
import { Aviso, bPrimario, cTarjeta, foco } from '@/components/cajas/ui'
import { CabeceraTarjeta, Titulo, orden } from '@/components/panel/ui'

const MONTH_NAMES = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'
]

const START_YEAR  = 2026
const START_MONTH = 10

export default function ReportesTab() {
  const now   = new Date()
  const thisY = now.getFullYear()
  const thisM = now.getMonth() + 1
  const today = now.getDate()

  const prevY = thisM === 1 ? thisY - 1 : thisY
  const prevM = thisM === 1 ? 12 : thisM - 1
  const defaultP = String(prevY) + '-' + String(prevM).padStart(2,'0')

  const [selected,    setSelected]    = useState<string>(defaultP)
  const [downloading, setDownloading] = useState(false)
  const [error,       setError]       = useState<string | null>(null)

  type Month = { value:string; label:string; short:string; available:boolean; year:number }
  const allMonths: Month[] = []
  let y = START_YEAR
  let m = START_MONTH
  while (y < thisY || (y === thisY && m <= thisM)) {
    const v     = String(y) + '-' + String(m).padStart(2,'0')
    const isCur = y === thisY && m === thisM
    allMonths.push({
      value    : v,
      label    : MONTH_NAMES[m - 1] + ' ' + String(y),
      short    : MONTH_NAMES[m - 1].slice(0, 3),
      available: !isCur || today >= 4,
      year     : y,
    })
    m++
    if (m > 12) { m = 1; y++ }
  }

  const byYear = allMonths.reduce<Record<number, Month[]>>((acc, mo) => {
    if (!acc[mo.year]) acc[mo.year] = []
    acc[mo.year].push(mo)
    return acc
  }, {})
  const years = Object.keys(byYear).map(Number).sort()

  const info  = allMonths.find(mo => mo.value === selected)
  const canDl = info?.available ?? false

  const handleDownload = async () => {
    if (!canDl || downloading) return
    setDownloading(true)
    setError(null)
    try {
      const res  = await fetch('/api/reportes/mensual?period=' + selected)
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const blob = await res.blob()
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement('a')
      a.href     = url
      a.download = 'Reporte_Medifibra_' + (info ? info.label : selected) + '.xlsx'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (e: unknown) {
      setError('No se pudo generar: ' + (e instanceof Error ? e.message : 'Error'))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-4">
      <Titulo titulo="Reportes" detalle="Descargue el Excel de cada mes. Cada mes se habilita desde el día 4." />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className={cTarjeta}>
          <CabeceraTarjeta titulo="Elija el mes" icono={Calendar} />
          <div className="space-y-4 p-4">
            {years.map(yr => (
              <div key={yr}>
                <p className="mb-2 text-[13.5px] font-semibold text-[var(--c-r)]">{yr}</p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {byYear[yr].map((mo, i) => {
                    const isSel = mo.value === selected
                    return (
                      <button key={mo.value} type="button" aria-pressed={isSel} disabled={!mo.available} onClick={() => setSelected(mo.value)} style={orden(i)}
                        title={mo.available ? mo.label : 'Disponible desde el día 4'}
                        className={`mf-entra inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-[15px] font-semibold transition-all active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-45 ${foco} ${isSel ? 'border-[var(--c-p)] bg-[var(--c-p)] text-white' : 'border-[var(--c-b)] hover:border-[var(--c-pt)] hover:bg-[var(--c-s2)]'}`}>
                        {mo.short}{!mo.available && <Lock className="size-3" aria-hidden />}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            <div className="flex flex-col gap-3 border-t border-[var(--c-b)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[15px]"><b>{info?.label ?? 'Elija un mes'}</b>{info && <span className="block text-[13.5px] text-[var(--c-m)]">{canDl ? 'Listo para descargar' : 'Disponible desde el día 4'}</span>}</p>
              <button type="button" onClick={handleDownload} disabled={!canDl || downloading} className={bPrimario}>
                {downloading ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}{downloading ? 'Creando Excel' : 'Descargar Excel'}
              </button>
            </div>
            {error && <Aviso>{error}</Aviso>}
          </div>
        </section>
        <section className={cTarjeta}>
          <CabeceraTarjeta titulo="Qué trae el Excel" detalle="4 hojas" icono={FileSpreadsheet} />
          <ol className="divide-y divide-[var(--c-b)] text-[15px]">
            {[
              ['Resumen ejecutivo', 'Ingresos, tasa de éxito, deuda estimada y recaudo, con efectivo y transferencia por separado'],
              ['Clientes sin pago', 'Nombre, plan, valor mensual, clasificación y celular'],
              ['Faltante por plan', 'Cuánto falta cobrar en cada plan de internet'],
              ['Sin cobro enviado', 'Clientes activos sin mensaje de cobranza este mes'],
            ].map(([tit, det], i) => (
              <li key={tit} className="flex gap-3 px-4 py-2.5"><span className="grid size-6 shrink-0 place-items-center rounded-md bg-[var(--c-ps)] text-[13.5px] font-bold text-[var(--c-pt)]">{i + 1}</span><span><b className="font-semibold">{tit}</b><span className="block text-[13.5px] text-[var(--c-m)]">{det}</span></span></li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
