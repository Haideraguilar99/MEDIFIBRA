'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronRight, ChevronUp, List, Navigation, Pencil, Search, X } from 'lucide-react'
import { ipConfirmada, normalizar, type Caja, type ClienteDeCaja } from '@/lib/cajas'
import { Aviso, ErrorCarga, Estado, FormCaja, Ventana, bIcono, bPrimario, mensajeDe, pedir, tema } from '@/components/cajas/ui'
import { EditarClienteCaja } from '@/components/cajas/EditarClienteCaja'
import { Cargando } from '@/components/panel/ui'

const Mapa = dynamic(() => import('@/components/cajas/Mapa'), { ssr: false, loading: () => <p role="status" className="grid h-full place-items-center">Cargando mapa</p> })

const LEYENDA = [['#2f62c9', '1 a 8'], ['#1b2a6b', '9 a 16'], ['#b3231b', '17 o más'], ['#5b6472', 'Sin clientes']]
const colorDe = (n: number) => LEYENDA[n >= 17 ? 2 : n >= 9 ? 1 : n >= 1 ? 0 : 3][0]
const clientesDe = (n: number) => `${n} ${n === 1 ? 'cliente' : 'clientes'}`

export default function MapaTab({ dark }: { dark: boolean }) {
  const [cajas, setCajas] = useState<Caja[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [elegida, setElegida] = useState<number | null>(null)
  const [detalle, setDetalle] = useState<{ id: number; clientes: ClienteDeCaja[] } | null>(null)
  const [errorDetalle, setErrorDetalle] = useState('')
  const [editando, setEditando] = useState(false)
  const [cliente, setCliente] = useState<ClienteDeCaja | null>(null)
  // En celular la lista empieza cerrada para que se vea el mapa.
  const [abierta, setAbierta] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches)
  const actual = useRef<number | null>(null)

  const cargar = useCallback(async () => {
    try {
      const d = await pedir<{ cajas: Caja[] }>('/api/cajas')
      setCajas(d.cajas); setError('')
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
  }, [cargarDetalle])

  if (!cajas) {
    return (
      <div style={tema(dark)} className="p-3 sm:p-6">
        {error ? <ErrorCarga mensaje={error} reintentar={() => { setError(''); void cargar() }} /> : <Cargando />}
      </div>
    )
  }

  const ubicadas = cajas.filter(c => c.ubicada).length
  const caja = cajas.find(c => c.id === elegida)
  const t = normalizar(q)
  const lista = cajas.filter(c => !t || [c.numero, c.referencia, c.barrio].some(v => normalizar(v).includes(t)))

  const flotante = 'pointer-events-auto rounded-2xl border border-[var(--c-b)] bg-[var(--c-s)] shadow-[var(--c-sg)]'
  const cerrarBusqueda = () => { setAbierta(false); if (document.activeElement instanceof HTMLElement) document.activeElement.blur() }

  return (
    <div data-mapa style={tema(dark)} className="mapa-zonas relative isolate h-[calc(100dvh-68px)] min-h-[26rem] overflow-hidden bg-[var(--c-bg)] text-[15px] [&:fullscreen]:h-dvh">
      <Mapa cajas={cajas} elegida={elegida} elegir={id => { setAbierta(false); elegir(id) }} />

      {/* Buscador y lista. En celular la ficha de la caja sube desde abajo. */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col gap-3 p-3 lg:right-auto lg:w-[400px] lg:p-4">
        <div className={`${flotante} flex shrink-0 items-center gap-1 p-1.5`}>
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 size-[18px] text-[var(--c-m)]" aria-hidden />
            <input type="search" aria-label="Buscar caja" placeholder="Número, referencia o barrio" value={q} autoComplete="off"
              onFocus={() => { setAbierta(true); if (elegida !== null) elegir(null) }} onChange={e => { setQ(e.target.value); setAbierta(true) }}
              onKeyDown={e => { if (e.key === 'Escape') { setQ(''); cerrarBusqueda() } if (e.key === 'Enter' && t && lista[0]) { elegir(lista[0].id); cerrarBusqueda() } }}
              className="h-11 w-full rounded-xl bg-transparent pl-10 pr-2 text-base text-[var(--c-t)] placeholder:text-[var(--c-m)] focus:outline-none sm:text-[15.5px]" />
          </div>
          <button type="button" aria-expanded={abierta} aria-label={abierta ? 'Ocultar la lista de cajas' : 'Ver la lista de cajas'} title={abierta ? 'Ocultar lista' : 'Ver lista'}
            onClick={() => { if (elegida !== null) { elegir(null); setAbierta(true) } else setAbierta(v => !v) }} className={bIcono}>
            {abierta && !caja ? <ChevronUp className="size-5" /> : <List className="size-5" />}
          </button>
        </div>
        {error && <div className="pointer-events-auto shadow-lg"><Aviso>No se pudo actualizar: {error}</Aviso></div>}

        {caja ? (
          <section key={caja.id} aria-label={`Caja ${caja.numero}`} className={`${flotante} mf-ventana mt-auto flex max-h-[55%] min-h-0 flex-col overflow-hidden lg:mt-0 lg:max-h-none`}>
            <div className="shrink-0 border-b border-[var(--c-b)] p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><h3 className="break-words text-[19px] font-bold leading-tight">Caja {caja.numero}</h3><p className="mt-0.5 text-[var(--c-m)]">{[caja.barrio, caja.referencia].filter(Boolean).join(', ')}</p></div>
                <div className="-mr-1 -mt-1 flex shrink-0">
                  <button type="button" className={bIcono} aria-label="Editar la caja" title="Editar" onClick={() => setEditando(true)}><Pencil className="size-[18px]" /></button>
                  <button type="button" className={bIcono} aria-label="Cerrar la caja" title="Cerrar" onClick={() => { elegir(null); if (window.matchMedia('(min-width: 1024px)').matches) setAbierta(true) }}><X className="size-5" /></button>
                </div>
              </div>
              {caja.ubicada ? (
                <>
                  <p className="mt-2 text-[14px] text-[var(--c-m)]">Ubicada por {caja.ubicada_por ?? 'sin dato'}{caja.precision_m !== null && `, precisión ±${Math.round(caja.precision_m)} m`}</p>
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
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className={`break-words text-base font-bold leading-tight ${c.precinto ? '' : 'text-[var(--c-av)]'}`}>{c.precinto || 'Sin precinto'}</p>
                              <p className="mt-1 font-semibold leading-snug">{c.name}</p>
                            </div>
                            <button type="button" className={`${bIcono} -mr-1 -mt-2`} aria-label={`Editar o quitar a ${c.name}`} title="Editar o quitar" onClick={() => setCliente(c)}><Pencil className="size-[18px]" /></button>
                          </div>
                          <p className="text-[14px] text-[var(--c-m)]">{c.address || 'Sin dirección'}</p>
                          <p className="mb-2 text-[14px] tabular-nums text-[var(--c-m)]">{c.ip_address ? `IP ${c.ip_address}, ${ipConfirmada(c) ? 'confirmada' : 'sin confirmar'}` : 'Sin IP'}</p>
                          {c.status === 'disabled' ? <span className="text-[14px] font-semibold text-[var(--c-er)]">Retirado, aún asignado a esta caja</span> : <Estado cls={c.classification} />}
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
          </section>
        ) : abierta && (
          <section aria-label="Lista de cajas" className={`${flotante} mf-ventana flex max-h-[60%] min-h-0 flex-col overflow-hidden lg:max-h-none`}>
            <p role="status" className="shrink-0 border-b border-[var(--c-b)] bg-[var(--c-s2)] px-4 py-2.5 text-[14px] text-[var(--c-m)]">{t ? <><b className="text-[var(--c-t)]">{lista.length}</b> {lista.length === 1 ? 'caja coincide' : 'cajas coinciden'}</> : <><b className="text-[var(--c-t)]">{ubicadas} de {cajas.length}</b> cajas ubicadas</>}</p>
            <ul className="min-h-0 flex-1 divide-y divide-[var(--c-b)] overflow-y-auto">
              {lista.map(c => (
                <li key={c.id}>
                  <button type="button" onClick={() => { elegir(c.id); cerrarBusqueda() }} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--c-s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)]">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl text-[16px] font-bold tabular-nums text-white" style={{ backgroundColor: colorDe(c.clientes) }}>{c.clientes}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">Caja {c.numero}</span>
                      <span className="block truncate text-[14px] text-[var(--c-m)]">{[c.barrio, c.referencia].filter(Boolean).join(', ')}</span>
                    </span>
                    {!c.ubicada && <span className="shrink-0 text-[13px] font-semibold text-[var(--c-av)]">Sin ubicar</span>}
                    <ChevronRight className="size-4 shrink-0 text-[var(--c-m)]" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            {!lista.length && <p className="px-4 py-10 text-center text-[var(--c-m)]">{cajas.length ? 'Ninguna caja coincide.' : 'Cree la primera caja desde Precintos y cajas.'}</p>}
          </section>
        )}
      </div>

      <div aria-label="Clientes por caja" role="group" className={`absolute bottom-14 left-3 z-10 flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] px-3.5 py-2 text-[14px] shadow-lg lg:bottom-11 lg:left-[26rem] lg:flex ${caja ? 'hidden' : 'flex max-w-[calc(100%-4.5rem)]'}`}>
        <span className="font-semibold">Clientes por caja</span>
        {LEYENDA.map(([color, label]) => <span key={label} className="flex items-center gap-1.5 text-[var(--c-m)]"><span aria-hidden className="size-3 rounded-sm" style={{ backgroundColor: color }} />{label}</span>)}
      </div>
      {ubicadas === 0 && <p className="absolute left-1/2 top-1/2 z-10 w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-[var(--c-s)] p-5 text-center shadow-[var(--c-sg)] lg:left-[calc(50%+12rem)]"><b className="block">Todavía no hay cajas ubicadas</b>Aparecerán aquí cuando un técnico autorizado las registre en sitio.</p>}

      {cliente && caja && (
        <EditarClienteCaja key={cliente.id} cliente={cliente} caja={caja.numero} cerrar={() => setCliente(null)}
          listo={() => { setCliente(null); void cargar(); void cargarDetalle(caja.id) }} />
      )}
      {editando && caja && (
        <Ventana titulo={`Editar caja ${caja.numero}`} cerrar={() => setEditando(false)}>
          <FormCaja caja={caja} volver={() => setEditando(false)} listo={n => { setCajas(p => p && p.map(x => (x.id === n.id ? n : x))); setEditando(false) }} />
        </Ventana>
      )}
    </div>
  )
}
