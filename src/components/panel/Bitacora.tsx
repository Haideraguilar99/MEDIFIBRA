'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, History } from 'lucide-react'
import { Aviso, ErrorCarga, bSecundario, cCampo, cTarjeta, mensajeDe, pedir } from '@/components/cajas/ui'
import { CATEGORIAS, ORIGENES, diaDe, fechaDe, tituloDia, type Movimiento } from '@/lib/movimientos'
import { Buscador, Cargando, Titulo, Vacio, orden } from './ui'
import { FilaMovimiento } from './FilaMovimiento'

type Filtros = { q: string; categoria: string; origen: string; desde: string; hasta: string }
const SIN: Filtros = { q: '', categoria: '', origen: '', desde: '', hasta: '' }
type Pagina = { movimientos: Movimiento[]; hay_mas: boolean }

/** Registro de todo lo que pasa en el sistema. Solo se lee: nada de aqui se puede editar ni borrar. */
export default function Bitacora({ version }: { version: number }) {
  const [f, setF] = useState<Filtros>(SIN)
  const [datos, setDatos] = useState<Pagina | null>(null)
  const [error, setError] = useState('')
  const [masError, setMasError] = useState('')
  const [cargandoMas, setCargandoMas] = useState(false)
  const [abierto, setAbierto] = useState<number | null>(null)
  const [intento, setIntento] = useState(0)
  const url = useCallback((antes?: number) => {
    const p = new URLSearchParams(Object.entries({ ...f, q: f.q.trim() }).filter(([, v]) => v))
    if (antes) p.set('antes', String(antes))
    return `/api/movimientos?${p}`
  }, [f])

  useEffect(() => {
    let vivo = true
    const t = setTimeout(async () => {
      try { const d = await pedir<Pagina>(url()); if (vivo) { setDatos(d); setError(''); setMasError('') } }
      catch (e) { if (vivo) setError(mensajeDe(e)) }
    }, f.q ? 350 : 0)
    return () => { vivo = false; clearTimeout(t) }
  }, [url, f.q, version, intento])

  const mas = async () => {
    if (!datos?.movimientos.length || cargandoMas) return
    setCargandoMas(true); setMasError('')
    try {
      const d = await pedir<Pagina>(url(datos.movimientos[datos.movimientos.length - 1].id))
      setDatos(p => p && { movimientos: [...p.movimientos, ...d.movimientos.filter(m => !p.movimientos.some(x => x.id === m.id))], hay_mas: d.hay_mas })
    } catch (e) { setMasError(mensajeDe(e)) } finally { setCargandoMas(false) }
  }

  const dias = useMemo(() => {
    const g: [string, Movimiento[]][] = []
    for (const m of datos?.movimientos ?? []) { const d = diaDe(fechaDe(m.creado_en)); if (g.at(-1)?.[0] === d) g.at(-1)![1].push(m); else g.push([d, [m]]) }
    return g
  }, [datos])
  const filtrado = Object.values(f).some(Boolean)
  const poner = (c: Partial<Filtros>) => setF(p => ({ ...p, ...c }))
  const etiqueta = 'mb-1 block text-[14px] font-semibold'

  return (
    <div className="space-y-4">
      <Titulo titulo="Bitácora" detalle="Todo lo que se hace en el sistema: qué cambió, quién lo hizo y cuándo. No se puede editar ni borrar." />
      <section aria-label="Filtros" className={`${cTarjeta} space-y-3 p-3.5`}>
        <Buscador texto="Buscar por cliente, técnico, caja, IP o acción" valor={f.q} cambiar={q => poner({ q })} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
          <label className="min-w-0"><span className={etiqueta}>Tema</span>
            <select className={cCampo} value={f.categoria} onChange={e => poner({ categoria: e.target.value })}><option value="">Todos</option>{Object.entries(CATEGORIAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label className="min-w-0"><span className={etiqueta}>Quién</span>
            <select className={cCampo} value={f.origen} onChange={e => poner({ origen: e.target.value })}><option value="">Todos</option>{Object.entries(ORIGENES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label className="min-w-0"><span className={etiqueta}>Desde</span><input type="date" className={cCampo} value={f.desde} max={f.hasta || undefined} onChange={e => poner({ desde: e.target.value })} /></label>
          <label className="min-w-0"><span className={etiqueta}>Hasta</span><input type="date" className={cCampo} value={f.hasta} min={f.desde || undefined} onChange={e => poner({ hasta: e.target.value })} /></label>
          <button type="button" className={`${bSecundario} col-span-2 lg:col-span-1`} disabled={!filtrado} onClick={() => setF(SIN)}>Quitar filtros</button>
        </div>
      </section>

      {error && !datos ? <ErrorCarga mensaje={error} reintentar={() => { setError(''); setIntento(n => n + 1) }} /> : !datos ? <Cargando /> : (
        <>
          {error && <Aviso>{error} Lo que ve puede estar desactualizado.</Aviso>}
          {!datos.movimientos.length && <section className={cTarjeta}><Vacio icono={History} titulo={filtrado ? 'Ningún movimiento coincide' : 'Aún no hay movimientos'} detalle={filtrado ? 'Cambie los filtros o lo que escribió.' : 'Desde ahora, cada cambio queda registrado aquí.'} /></section>}
          {dias.map(([dia, lista], i) => (
            <section key={dia} style={orden(i)} className={`${cTarjeta} mf-entra overflow-hidden`}>
              <h3 className="border-b border-[var(--c-b)] bg-[var(--c-s2)] px-4 py-2 text-[14.5px] font-bold">{tituloDia(dia)}</h3>
              <ul className="divide-y divide-[var(--c-b)]">
                {lista.map(m => {
                  const ver = abierto === m.id
                  return (
                    <li key={m.id}>
                      {m.cambios.length ? (
                        <button type="button" aria-expanded={ver} onClick={() => setAbierto(ver ? null : m.id)} className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--c-s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)]">
                          <FilaMovimiento m={m} /><ChevronDown aria-hidden className={`mt-1 size-4 shrink-0 text-[var(--c-m)] transition-transform ${ver ? 'rotate-180' : ''}`} />
                        </button>
                      ) : <div className="flex items-start gap-3 py-3 pl-4 pr-11"><FilaMovimiento m={m} /></div>}
                      {ver && (
                        <dl className="mf-aparece mx-4 mb-3 divide-y divide-[var(--c-b)] rounded-lg border border-[var(--c-b)] bg-[var(--c-s2)] px-3 text-[14.5px] sm:ml-[3.75rem]">
                          {m.cambios.map((c, k) => (
                            <div key={k} className="grid gap-x-4 py-2 sm:grid-cols-[11rem_minmax(0,1fr)]"><dt className="text-[var(--c-m)]">{c.campo}</dt>
                              <dd className="break-words"><span className="text-[var(--c-m)]">{c.antes || 'Vacío'}</span><span aria-label="cambió a"> → </span><b className="font-semibold">{c.despues || 'Vacío'}</b></dd></div>
                          ))}
                        </dl>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          {masError && <Aviso>{masError}</Aviso>}
          {datos.hay_mas && <button type="button" className={`${bSecundario} w-full`} disabled={cargandoMas} onClick={() => void mas()}>{cargandoMas ? 'Cargando' : 'Ver movimientos anteriores'}</button>}
        </>
      )}
    </div>
  )
}
