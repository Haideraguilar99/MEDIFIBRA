'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, Navigation, Pencil, Search } from 'lucide-react'
import { normalizar, type Caja, type ClienteDeCaja } from '@/lib/cajas'
import { Aviso, ErrorCarga, Estado, FormCaja, Ventana, bPrimario, bSecundario, cCampo, cTarjeta, mensajeDe, pedir, tema } from '@/components/cajas/ui'

const Mapa = dynamic(() => import('@/components/cajas/Mapa'), { ssr: false, loading: () => <p role="status" className="grid h-full place-items-center">Cargando mapa</p> })

const LEYENDA = [['#2f62c9', '1 a 8'], ['#1b2a6b', '9 a 16'], ['#b3231b', '17 o más'], ['#5b6472', 'Sin clientes']]
const clientesDe = (n: number) => `${n} ${n === 1 ? 'cliente' : 'clientes'}`

export default function MapaTab({ dark }: { dark: boolean }) {
  const [cajas, setCajas] = useState<Caja[] | null>(null)
  const [maptiler, setMaptiler] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [elegida, setElegida] = useState<number | null>(null)
  const [detalle, setDetalle] = useState<{ id: number; clientes: ClienteDeCaja[] } | null>(null)
  const [errorDetalle, setErrorDetalle] = useState('')
  const [editando, setEditando] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const actual = useRef<number | null>(null)

  const cargar = useCallback(async () => {
    try {
      const d = await pedir<{ cajas: Caja[]; maptiler: string | null }>('/api/cajas')
      setCajas(d.cajas); setMaptiler(d.maptiler); setError('')
    } catch (e) { setError(mensajeDe(e)) }
  }, [])

  const cargarDetalle = useCallback(async (id: number) => {
    try {
      const d = await pedir<{ clientes: ClienteDeCaja[] }>(`/api/cajas/${id}`)
      if (actual.current === id) { setDetalle({ id, clientes: d.clientes }); setErrorDetalle('') }
    } catch (e) { if (actual.current === id) setErrorDetalle(mensajeDe(e)) }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado cambia al llegar la respuesta
    void cargar()
    const t = setInterval(() => {
      if (document.visibilityState === 'hidden') return
      void cargar()
      if (actual.current !== null) void cargarDetalle(actual.current)
    }, 60000)
    return () => clearInterval(t)
  }, [cargar, cargarDetalle])

  const elegir = useCallback((id: number | null) => {
    actual.current = id
    setElegida(id); setErrorDetalle('')
    if (id === null) return
    void cargarDetalle(id)
    // En celular la ficha queda debajo del mapa.
    if (window.matchMedia('(max-width: 1023px)').matches) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }, [cargarDetalle])

  if (!cajas) {
    return (
      <div style={tema(dark)}>
        {error ? <ErrorCarga mensaje={error} reintentar={() => { setError(''); void cargar() }} /> : <p role="status" className="py-16 text-center text-[var(--c-m)]">Cargando cajas</p>}
      </div>
    )
  }

  const ubicadas = cajas.filter(c => c.ubicada).length
  const caja = cajas.find(c => c.id === elegida)
  const t = normalizar(q)
  const lista = cajas.filter(c => !t || [c.numero, c.referencia, c.barrio].some(v => normalizar(v).includes(t)))

  return (
    <div style={tema(dark)} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Mapa de zonas</h2>
          <p className="mt-1 text-[var(--c-m)]"><b className="tabular-nums text-[var(--c-t)]">{ubicadas} de {cajas.length}</b> cajas ubicadas</p>
        </div>
        <ul aria-label="Colores por cantidad de clientes" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--c-m)]">
          {LEYENDA.map(([color, label]) => <li key={label} className="flex items-center gap-1.5"><span className="size-3 rounded-sm ring-1 ring-white/40" style={{ backgroundColor: color }} />{label}</li>)}
        </ul>
      </div>
      {error && <Aviso>No se pudo actualizar: {error}</Aviso>}

      <div className="grid gap-4 lg:h-[calc(100dvh-14rem)] lg:min-h-[30rem] lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className={`${cTarjeta} relative isolate h-[55dvh] min-h-80 overflow-hidden lg:h-auto`}>
          <Mapa cajas={cajas} elegida={elegida} elegir={elegir} maptiler={maptiler} />
          {ubicadas === 0 && <p className="absolute inset-x-4 top-1/2 z-10 mx-auto max-w-sm -translate-y-1/2 rounded-xl bg-white p-4 text-center text-slate-900 shadow-lg"><b className="block">Todavía no hay cajas ubicadas</b>Aparecerán aquí cuando un técnico autorizado las registre en sitio.</p>}
        </div>

        <aside ref={panel} className={`${cTarjeta} flex min-h-0 scroll-mt-20 flex-col overflow-hidden`}>
          {caja ? (
            <>
              <div className="border-b border-[var(--c-b)] p-4">
                <button type="button" onClick={() => elegir(null)} className="-ml-2 mb-1 inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[var(--c-pt)] hover:bg-[var(--c-s2)]"><ArrowLeft className="size-4" />Todas las cajas</button>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="break-words text-xl font-bold">Caja {caja.numero}</h3>
                  <button type="button" onClick={() => setEditando(true)} className={`${bSecundario} !px-3`}><Pencil className="size-4" />Editar</button>
                </div>
                <p className="mt-1">{caja.barrio}</p>
                {caja.referencia && <p className="text-[var(--c-m)]">{caja.referencia}</p>}
                {caja.ubicada ? (
                  <>
                    <p className="mt-2 text-sm text-[var(--c-m)]">Ubicada por {caja.ubicada_por ?? 'sin dato'}{caja.precision_m !== null && `, precisión ±${Math.round(caja.precision_m)} m`}</p>
                    <a className={`${bPrimario} mt-3 w-full`} target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${caja.latitud},${caja.longitud}&travelmode=walking`}><Navigation className="size-4" />Cómo llegar</a>
                  </>
                ) : <div className="mt-3"><Aviso tipo="av">Sin ubicar. Un técnico autorizado debe registrarla en sitio.</Aviso></div>}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <h4 className="mb-2 font-semibold">{clientesDe(caja.clientes)}</h4>
                {errorDetalle && <Aviso>{errorDetalle}</Aviso>}
                {detalle?.id !== caja.id ? !errorDetalle && <p role="status" className="text-[var(--c-m)]">Cargando clientes</p>
                  : !detalle.clientes.length ? <p className="text-[var(--c-m)]">Asigne clientes a esta caja desde Precintos y cajas.</p>
                  : (
                    <ul className="divide-y divide-[var(--c-b)]">
                      {detalle.clientes.map(c => (
                        <li key={c.id} className="py-3">
                          <p className={`break-words text-xl font-bold leading-tight ${c.precinto ? '' : 'text-[var(--c-av)]'}`}>{c.precinto || 'Sin precinto'}</p>
                          <p className="mt-1 font-semibold leading-snug">{c.name}</p>
                          <p className="mb-2 text-sm text-[var(--c-m)]">{c.address || 'Sin dirección'}</p>
                          {c.status === 'disabled' ? <span className="text-sm font-semibold text-[var(--c-er)]">Retirado, aún asignado a esta caja</span> : <Estado cls={c.classification} />}
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            </>
          ) : (
            <>
              <div className="relative border-b border-[var(--c-b)] p-3">
                <Search className="pointer-events-none absolute left-6 top-6.5 size-4 text-[var(--c-m)]" />
                <input type="search" aria-label="Buscar caja" placeholder="Número, referencia o barrio" value={q} onChange={e => setQ(e.target.value)} className={`${cCampo} !pl-10`} />
              </div>
              <ul className="min-h-0 flex-1 divide-y divide-[var(--c-b)] overflow-y-auto">
                {lista.map(c => (
                  <li key={c.id}>
                    <button type="button" onClick={() => elegir(c.id)} className="flex min-h-16 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-[var(--c-s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)]">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">Caja {c.numero}{!c.ubicada && <span className="font-normal text-[var(--c-av)]"> · Sin ubicar</span>}</span>
                        <span className="block truncate text-sm text-[var(--c-m)]">{[c.barrio, c.referencia].filter(Boolean).join(' · ')}</span>
                      </span>
                      <span className="text-right text-sm text-[var(--c-m)]"><b className="block text-lg leading-none tabular-nums text-[var(--c-t)]">{c.clientes}</b>{c.clientes === 1 ? 'cliente' : 'clientes'}</span>
                      <ChevronRight className="size-4 text-[var(--c-m)]" />
                    </button>
                  </li>
                ))}
              </ul>
              {!lista.length && <p className="px-4 py-10 text-center text-[var(--c-m)]">{cajas.length ? 'Ninguna caja coincide.' : 'Cree la primera caja desde Precintos y cajas.'}</p>}
            </>
          )}
        </aside>
      </div>
      {editando && caja && (
        <Ventana titulo={`Editar caja ${caja.numero}`} cerrar={() => setEditando(false)}>
          <FormCaja caja={caja} volver={() => setEditando(false)} listo={n => { setCajas(p => p && p.map(x => (x.id === n.id ? n : x))); setEditando(false) }} />
        </Ventana>
      )}
    </div>
  )
}
