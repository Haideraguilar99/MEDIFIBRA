'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Box, Check, ChevronDown, Download, MapPin, Plus, Search } from 'lucide-react'
import { MAX_PRECINTO, limpiarCodigo, normalizar, type Caja, type ClientePrecinto } from '@/lib/cajas'
import { Aviso, ErrorCarga, Estado, FormCaja, Ventana, bPeligro, bPrimario, bSecundario, cCampo, cTarjeta, mensajeDe, pedir, tema } from '@/components/cajas/ui'

type Borrador = { precinto: string; caja_id: number | null }
type Filtro = 'todos' | 'sin_precinto' | 'sin_caja' | 'completos'
type Resultado = { ok: boolean; texto: string }

const FILTROS: { key: Filtro; label: string }[] = [
  { key: 'todos', label: 'Todos' }, { key: 'sin_precinto', label: 'Sin precinto' },
  { key: 'sin_caja', label: 'Sin caja' }, { key: 'completos', label: 'Completos' },
]
const POR_PAGINA = 50
const REJILLA = 'xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.4fr)_9rem_10rem_9.5rem_6.5rem]'

// Fuera del componente: lo escrito sin guardar no se pierde al cambiar de pestaña.
let borradoresVivos: Record<number, Borrador> = {}

export default function PrecintosTab({ dark }: { dark: boolean }) {
  const [clientes, setClientes] = useState<ClientePrecinto[] | null>(null)
  const [cajas, setCajas] = useState<Caja[]>([])
  const [errorCarga, setErrorCarga] = useState('')
  const [q, setQ] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [barrio, setBarrio] = useState('')
  const [comuna, setComuna] = useState('')
  const [retirados, setRetirados] = useState(false)
  const [visibles, setVisibles] = useState(POR_PAGINA)
  const [borradores, setBorradores] = useState(borradoresVivos)
  const [resultados, setResultados] = useState<Record<number, Resultado>>({})
  const [guardando, setGuardando] = useState<Record<number, boolean>>({})
  const [fijos, setFijos] = useState<ReadonlySet<number>>(new Set())
  const [eligiendo, setEligiendo] = useState<ClientePrecinto | null>(null)
  const [confirmando, setConfirmando] = useState<ClientePrecinto | null>(null)
  const [exportando, setExportando] = useState(false)
  const [errorExcel, setErrorExcel] = useState('')

  const cargar = useCallback(async () => {
    try {
      const d = await pedir<{ clientes: ClientePrecinto[]; cajas: Caja[] }>('/api/precintos')
      setClientes(d.clientes); setCajas(d.cajas); setErrorCarga('')
    } catch (e) { setErrorCarga(mensajeDe(e)) }
  }, [])
  useEffect(() => { void cargar() }, [cargar])

  useEffect(() => { borradoresVivos = borradores }, [borradores])
  const pendientes = Object.keys(borradores).length
  useEffect(() => {
    if (!pendientes) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [pendientes])

  const cajaPorId = useMemo(() => new Map(cajas.map(c => [c.id, c])), [cajas])
  const base = useMemo(() => (clientes ?? []).filter(c => retirados || c.status !== 'disabled'), [clientes, retirados])
  const nRetirados = useMemo(() => (clientes ?? []).filter(c => c.status === 'disabled').length, [clientes])

  // Agrupa el mismo barrio escrito con o sin tildes y mayusculas.
  const opciones = useMemo(() => {
    const unir = (campo: 'neighborhood' | 'commune') => {
      const m = new Map<string, string>()
      for (const c of base) { const k = normalizar(c[campo]); if (k && !m.has(k)) m.set(k, c[campo].trim()) }
      return [...m].sort((a, b) => a[1].localeCompare(b[1], 'es', { numeric: true }))
    }
    return { barrios: unir('neighborhood'), comunas: unir('commune') }
  }, [base])

  const cuenta = useMemo(() => {
    const precinto = base.filter(c => c.precinto).length
    const caja = base.filter(c => c.caja_id).length
    return { total: base.length, precinto, caja, completos: base.filter(c => c.precinto && c.caja_id).length }
  }, [base])

  const filtrados = useMemo(() => {
    const t = normalizar(q)
    return base.filter(c => {
      if (barrio && normalizar(c.neighborhood) !== barrio) return false
      if (comuna && normalizar(c.commune) !== comuna) return false
      if (t && ![c.name, c.cedula, c.precinto, c.caja_id ? cajaPorId.get(c.caja_id)?.numero : ''].some(v => normalizar(v).includes(t))) return false
      if (fijos.has(c.id)) return true // recien guardado: no desaparece mientras se trabaja
      if (filtro === 'sin_precinto') return !c.precinto
      if (filtro === 'sin_caja') return !c.caja_id
      if (filtro === 'completos') return !!c.precinto && !!c.caja_id
      return true
    })
  }, [base, q, barrio, comuna, filtro, fijos, cajaPorId])

  const reiniciar = () => { setVisibles(POR_PAGINA); setFijos(new Set()) }

  const valorDe = (c: ClientePrecinto): Borrador => borradores[c.id] ?? { precinto: c.precinto, caja_id: c.caja_id }

  const editar = (c: ClientePrecinto, cambio: Partial<Borrador>) => {
    const n = { ...valorDe(c), ...cambio }
    setResultados(p => { const r = { ...p }; delete r[c.id]; return r })
    setBorradores(p => {
      const r = { ...p }
      if (limpiarCodigo(n.precinto) === c.precinto && n.caja_id === c.caja_id) delete r[c.id]
      else r[c.id] = n
      return r
    })
  }

  const guardar = async (c: ClientePrecinto, confirmado = false) => {
    const b = borradores[c.id]
    if (!b || guardando[c.id]) return
    const precinto = limpiarCodigo(b.precinto)
    if (!confirmado && ((c.precinto && !precinto) || (c.caja_id && !b.caja_id))) { setConfirmando(c); return }
    setConfirmando(null)
    setGuardando(p => ({ ...p, [c.id]: true }))
    try {
      const d = await pedir<{ cliente: { precinto: string; caja_id: number | null } }>(`/api/precintos/${c.id}`, 'PUT', {
        ...(precinto !== c.precinto && { precinto }), ...(b.caja_id !== c.caja_id && { caja_id: b.caja_id }),
      })
      setClientes(p => p && p.map(x => (x.id === c.id ? { ...x, ...d.cliente } : x)))
      if (c.status !== 'disabled') {
        setCajas(p => p.map(k => ({ ...k, clientes: k.clientes + (k.id === d.cliente.caja_id ? 1 : 0) - (k.id === c.caja_id ? 1 : 0) })))
      }
      setBorradores(p => { const r = { ...p }; delete r[c.id]; return r })
      setFijos(p => new Set(p).add(c.id))
      setResultados(p => ({ ...p, [c.id]: { ok: true, texto: 'Guardado' } }))
    } catch (e) {
      setResultados(p => ({ ...p, [c.id]: { ok: false, texto: mensajeDe(e) } }))
    } finally {
      setGuardando(p => ({ ...p, [c.id]: false }))
    }
  }

  const exportar = async () => {
    setExportando(true); setErrorExcel('')
    try {
      const r = await fetch('/api/precintos/excel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: filtrados.map(c => c.id) }) })
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'No se pudo crear el Excel.')
      const url = URL.createObjectURL(await r.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = `precintos-y-cajas-${new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })}.xlsx`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (e) { setErrorExcel(mensajeDe(e)) } finally { setExportando(false) }
  }

  if (!clientes) {
    return (
      <div style={tema(dark)}>
        {errorCarga ? <ErrorCarga mensaje={errorCarga} reintentar={() => { setErrorCarga(''); void cargar() }} />
          : <p role="status" className="py-16 text-center text-[var(--c-m)]">Cargando clientes</p>}
      </div>
    )
  }

  const avance = cuenta.total ? Math.floor((cuenta.completos / cuenta.total) * 100) : 0
  const datos = [
    { n: cuenta.total, t: 'Clientes' }, { n: cuenta.precinto, t: 'Con precinto' }, { n: cuenta.total - cuenta.precinto, t: 'Sin precinto' },
    { n: cuenta.caja, t: 'Con caja' }, { n: cuenta.total - cuenta.caja, t: 'Sin caja' },
  ]

  return (
    <div style={tema(dark)} className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Precintos y cajas</h2>
          <p className="mt-1 text-[var(--c-m)]">Asigne a cada cliente su precinto y la caja de la que sale su fibra.</p>
        </div>
        <button type="button" className={bSecundario} disabled={exportando || !filtrados.length} onClick={() => void exportar()}>
          <Download className="size-4" />{exportando ? 'Creando Excel' : `Exportar a Excel (${filtrados.length})`}
        </button>
      </div>
      {errorExcel && <Aviso>{errorExcel}</Aviso>}

      <section className={`${cTarjeta} p-4 sm:p-5`} aria-label="Avance">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-5">
          {datos.map((d, i) => (
            <div key={d.t} className={`flex flex-col-reverse ${i === 0 ? 'col-span-2 sm:col-span-1' : ''}`}>
              <dt className="text-sm text-[var(--c-m)]">{d.t}</dt>
              <dd className="text-3xl font-bold tabular-nums tracking-tight">{d.n}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex items-baseline justify-between gap-3 text-sm">
          <span className="font-semibold">Clientes completos</span>
          <span className="tabular-nums text-[var(--c-m)]">{cuenta.completos} de {cuenta.total} ({avance} %)</span>
        </div>
        <div role="progressbar" aria-label="Clientes completos" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--c-ps)]">
          <div className="h-full rounded-full bg-[var(--c-p)] transition-[width]" style={{ width: `${avance}%` }} />
        </div>
      </section>

      <section className="space-y-3" aria-label="Buscar y filtrar">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-[var(--c-m)]" />
          <input type="search" aria-label="Buscar cliente" placeholder="Nombre, cédula, precinto o caja" value={q}
            onChange={e => { setQ(e.target.value); reiniciar() }} className={`${cCampo} !pl-10`} />
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div role="group" aria-label="Filtro rápido" className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] p-1 sm:grid-cols-4">
            {FILTROS.map(f => (
              <button key={f.key} type="button" aria-pressed={filtro === f.key} onClick={() => { setFiltro(f.key); reiniciar() }}
                className={`h-10 cursor-pointer whitespace-nowrap rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--c-pt)] ${filtro === f.key ? 'bg-[var(--c-p)] text-white' : 'text-[var(--c-m)] hover:bg-[var(--c-s2)]'}`}>{f.label}</button>
            ))}
          </div>
          <div className="grid flex-1 grid-cols-2 gap-3">
            <select aria-label="Barrio" className={cCampo} value={barrio} onChange={e => { setBarrio(e.target.value); reiniciar() }}>
              <option value="">Todos los barrios</option>{opciones.barrios.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
            <select aria-label="Comuna" className={cCampo} value={comuna} onChange={e => { setComuna(e.target.value); reiniciar() }}>
              <option value="">Todas las comunas</option>{opciones.comunas.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-sm text-[var(--c-m)]">
          <span role="status" className="tabular-nums">{filtrados.length} {filtrados.length === 1 ? 'cliente' : 'clientes'}{pendientes > 0 && <b className="text-[var(--c-av)]"> · {pendientes} sin guardar</b>}</span>
          {nRetirados > 0 && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2">
              <input type="checkbox" className="size-4 accent-[var(--c-p)]" checked={retirados} onChange={e => { setRetirados(e.target.checked); reiniciar() }} />
              Incluir retirados ({nRetirados})
            </label>
          )}
        </div>
      </section>

      <div>
        <div aria-hidden className={`hidden gap-4 px-4 pb-2 text-sm font-semibold text-[var(--c-m)] xl:grid ${REJILLA}`}>
          <span>Nombre y cédula</span><span>Dirección y barrio</span><span>Precinto</span><span>Caja</span><span>Estado</span><span />
        </div>
        <ul className="space-y-3 xl:space-y-0 xl:divide-y xl:divide-[var(--c-b)] xl:rounded-xl xl:border xl:border-[var(--c-b)] xl:bg-[var(--c-s)]">
          {filtrados.slice(0, visibles).map(c => {
            const v = valorDe(c)
            const caja = v.caja_id ? cajaPorId.get(v.caja_id) : undefined
            const r = resultados[c.id]
            const sucio = !!borradores[c.id]
            return (
              <li key={c.id} className="rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] p-4 xl:rounded-none xl:border-0 xl:bg-transparent xl:py-3">
                <form className={`grid grid-cols-2 items-center gap-x-3 gap-y-3 xl:gap-4 ${REJILLA}`} onSubmit={e => { e.preventDefault(); void guardar(c) }}>
                  <div className="col-span-2 min-w-0 xl:col-span-1">
                    <p className="break-words font-semibold leading-snug">{c.name}</p>
                    <p className="text-sm tabular-nums text-[var(--c-m)]">{c.cedula ? `C.C. ${c.cedula}` : 'Sin cédula'}{c.status === 'disabled' && <b className="text-[var(--c-er)]"> · Retirado</b>}</p>
                  </div>
                  <div className="col-span-2 min-w-0 text-sm xl:col-span-1">
                    <p className="truncate" title={c.address}>{c.address || 'Sin dirección'}</p>
                    <p className="truncate text-[var(--c-m)]">{c.neighborhood || 'Sin barrio'}</p>
                  </div>
                  <label className="min-w-0">
                    <span className="mb-1 block text-sm font-semibold xl:sr-only">Precinto</span>
                    <input className={`${cCampo} font-semibold uppercase placeholder:font-normal placeholder:normal-case`} placeholder="Sin precinto" maxLength={MAX_PRECINTO} autoComplete="off" spellCheck={false}
                      aria-invalid={r?.ok === false} value={v.precinto} onChange={e => editar(c, { precinto: e.target.value })} />
                  </label>
                  <div className="min-w-0">
                    <span className="mb-1 block text-sm font-semibold xl:sr-only">Caja</span>
                    <button type="button" aria-label={`Caja de ${c.name}: ${caja?.numero ?? 'sin caja'}. Cambiar`} onClick={() => setEligiendo(c)}
                      className={`${cCampo} flex cursor-pointer items-center justify-between gap-2 text-left hover:bg-[var(--c-s2)]`}>
                      <span className={`truncate ${caja ? 'font-semibold' : 'text-[var(--c-m)]'}`}>{caja?.numero ?? 'Sin caja'}</span>
                      <ChevronDown className="size-4 shrink-0 text-[var(--c-m)]" />
                    </button>
                  </div>
                  <div className="min-w-0"><Estado cls={c.classification} /></div>
                  <div className="flex justify-end">
                    {r?.ok && !sucio
                      ? <span role="status" className="inline-flex h-11 items-center gap-1.5 text-sm font-semibold text-[var(--c-ok)]"><Check className="size-4" />Guardado</span>
                      : <button type="submit" aria-label={`Guardar a ${c.name}`} className={`${bPrimario} w-full xl:w-auto xl:!px-3`} disabled={!sucio || guardando[c.id]}>{guardando[c.id] ? 'Guardando' : 'Guardar'}</button>}
                  </div>
                  {r && !r.ok && <div className="col-span-full"><Aviso>{r.texto}</Aviso></div>}
                </form>
              </li>
            )
          })}
        </ul>
        {!filtrados.length && (
          <div className={`${cTarjeta} px-6 py-12 text-center`}>
            <p className="font-semibold">{q || barrio || comuna ? 'Ningún cliente coincide con la búsqueda' : filtro === 'completos' ? 'Aún no hay clientes completos' : 'No queda ningún cliente en este filtro'}</p>
            <p className="mt-1 text-[var(--c-m)]">Cambie el filtro o revise lo que escribió.</p>
          </div>
        )}
        {filtrados.length > visibles && (
          <button type="button" className={`${bSecundario} mt-4 w-full`} onClick={() => setVisibles(v => v + POR_PAGINA)}>
            Mostrar más ({filtrados.length - visibles} restantes)
          </button>
        )}
      </div>

      {eligiendo && (
        <ElegirCaja cliente={eligiendo} actual={valorDe(eligiendo).caja_id} cajas={cajas} cerrar={() => setEligiendo(null)}
          creada={k => setCajas(p => [...p, k].sort((a, b) => a.numero.localeCompare(b.numero, 'es', { numeric: true })))}
          elegir={id => { editar(eligiendo, { caja_id: id }); setEligiendo(null) }} />
      )}
      {confirmando && (
        <Ventana titulo="Confirmar retiro" cerrar={() => setConfirmando(null)}>
          <p className="text-base">A <b>{confirmando.name}</b> se le quitará:</p>
          <ul className="my-3 list-disc space-y-1 pl-5">
            {confirmando.precinto && !limpiarCodigo(valorDe(confirmando).precinto) && <li>El precinto <b>{confirmando.precinto}</b></li>}
            {confirmando.caja_id && !valorDe(confirmando).caja_id && <li>La caja <b>{cajaPorId.get(confirmando.caja_id)?.numero}</b></li>}
          </ul>
          <p className="text-sm text-[var(--c-m)]">El cambio queda registrado en el historial.</p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className={bSecundario} onClick={() => setConfirmando(null)}>Cancelar</button>
            <button type="button" className={bPeligro} onClick={() => void guardar(confirmando, true)}>Quitar y guardar</button>
          </div>
        </Ventana>
      )}
    </div>
  )
}

function ElegirCaja({ cliente, actual, cajas, elegir, creada, cerrar }: {
  cliente: ClientePrecinto; actual: number | null; cajas: Caja[]
  elegir: (id: number | null) => void; creada: (c: Caja) => void; cerrar: () => void
}) {
  const [q, setQ] = useState('')
  const [creando, setCreando] = useState(false)
  const t = normalizar(q)
  const lista = cajas.filter(c => !t || [c.numero, c.referencia, c.barrio].some(v => normalizar(v).includes(t)))

  if (creando) {
    return (
      <Ventana key="crear" titulo="Crear caja nueva" cerrar={cerrar}>
        <FormCaja numero={q} barrio={cliente.neighborhood.trim()} volver={() => setCreando(false)} listo={k => { creada(k); elegir(k.id) }} />
      </Ventana>
    )
  }
  return (
    <Ventana key="elegir" titulo="Elegir caja" cerrar={cerrar}>
      <p className="mb-3 text-[var(--c-m)]">Para {cliente.name}</p>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-[var(--c-m)]" />
        <input type="search" autoFocus aria-label="Buscar caja" placeholder="Número, referencia o barrio" className={`${cCampo} !pl-10`} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <button type="button" className={`${bSecundario} mt-3 w-full`} onClick={() => setCreando(true)}><Plus className="size-4" />Crear caja nueva</button>
      <ul className="mt-3 max-h-[45dvh] divide-y divide-[var(--c-b)] overflow-y-auto">
        {lista.map(c => (
          <li key={c.id}>
            <button type="button" aria-pressed={c.id === actual} onClick={() => elegir(c.id)}
              className={`flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)] ${c.id === actual ? 'bg-[var(--c-ps)]' : 'hover:bg-[var(--c-s2)]'}`}>
              {c.ubicada ? <MapPin className="size-5 shrink-0 text-[var(--c-pt)]" /> : <Box className="size-5 shrink-0 text-[var(--c-m)]" />}
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{c.numero}</span>
                <span className="block truncate text-sm text-[var(--c-m)]">{[c.referencia, c.barrio, `${c.clientes} ${c.clientes === 1 ? 'cliente' : 'clientes'}`].filter(Boolean).join(' · ')}</span>
              </span>
              {c.id === actual ? <Check className="size-5 text-[var(--c-pt)]" /> : !c.ubicada && <span className="shrink-0 text-sm text-[var(--c-av)]">Sin ubicar</span>}
            </button>
          </li>
        ))}
      </ul>
      {!lista.length && <p className="py-6 text-center text-[var(--c-m)]">{cajas.length ? 'Ninguna caja coincide.' : 'Todavía no hay cajas creadas.'}</p>}
      {actual !== null && <button type="button" className={`${bSecundario} mt-3 w-full !text-[var(--c-er)]`} onClick={() => elegir(null)}>Dejar sin caja</button>}
    </Ventana>
  )
}
