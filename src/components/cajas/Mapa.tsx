'use client'
import { useEffect, useRef, useState } from 'react'
import { FullscreenControl, LngLatBounds, Map as Mapa, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Caja } from '@/lib/cajas'
import { CENTRO_MEDELLIN, INCLINACION_3D, ZOOM_MAXIMO, estiloDe, guardarVista, leerVista, permitirGiro, ponerRelieve, registrarRelieve, type Fondo } from './capas'

// El archivo debe ser el worker de la misma version de maplibre-gl del package.json.
setWorkerUrl('/maplibre/worker-6.22.0.mjs')

registrarRelieve()

const RANGOS = [
  { min: 17, color: '#b3231b', label: '17 o más' },
  { min: 9, color: '#1b2a6b', label: '9 a 16' },
  { min: 1, color: '#2f62c9', label: '1 a 8' },
  { min: 0, color: '#5b6472', label: 'Sin clientes' },
]
const colorDe = (n: number) => (RANGOS.find(r => n >= r.min) ?? RANGOS[3]).color

function Selector({ nombre, valor, opciones, elegir }: { nombre: string; valor: string; opciones: string[]; elegir: (v: string) => void }) {
  return (
    <div role="group" aria-label={nombre} className="flex rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] p-1 shadow-lg">
      {opciones.map(o => (
        <button key={o} type="button" aria-pressed={o === valor} onClick={() => elegir(o)}
          className={`h-9 min-w-11 cursor-pointer rounded-lg px-3 text-[14.5px] font-semibold focus-visible:outline-2 focus-visible:outline-[#1b2a6b] ${o === valor ? 'bg-[var(--c-p)] text-white' : 'text-[var(--c-m)] hover:bg-[var(--c-s2)]'}`}>{o}</button>
      ))}
    </div>
  )
}

/** En pantalla ancha el panel tapa la izquierda del mapa; en celular, la ficha tapa abajo. */
const ancho = () => window.matchMedia('(min-width: 1024px)').matches

export default function MapaCajas({ cajas, elegida, elegir }: {
  cajas: Caja[]; elegida: number | null; elegir: (id: number) => void
}) {
  const cont = useRef<HTMLDivElement>(null)
  const mapa = useRef<Mapa | null>(null)
  const marcas = useRef(new Map<number, { m: Marker; n: HTMLElement; num: HTMLElement; caja: HTMLElement }>())
  const encuadrado = useRef(false)
  const alElegir = useRef(elegir)
  const [fondo, setFondo] = useState<'cargando' | 'ok' | 'falla'>('cargando')
  const [sinMapa, setSinMapa] = useState(false)
  // Este componente solo se carga en el navegador (ssr: false).
  const [vista, setVista] = useState(() => leerVista({ tresD: true, fondo: 'satelite' }))
  const actual = useRef(vista)

  useEffect(() => { alElegir.current = elegir }, [elegir])

  useEffect(() => {
    if (!cont.current) return
    const puestas = marcas.current
    let m: Mapa
    try {
      m = new Mapa({ container: cont.current, style: estiloDe(actual.current.fondo), center: CENTRO_MEDELLIN, zoom: 16, pitch: actual.current.tresD ? INCLINACION_3D : 0, maxPitch: 78, maxZoom: ZOOM_MAXIMO, attributionControl: { compact: true },
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        locale: { 'NavigationControl.ZoomIn': 'Acercar', 'NavigationControl.ZoomOut': 'Alejar', 'NavigationControl.ResetBearing': 'Volver al norte', 'FullscreenControl.Enter': 'Pantalla completa', 'FullscreenControl.Exit': 'Salir de pantalla completa', 'Map.Title': 'Mapa de cajas', 'AttributionControl.ToggleAttribution': 'Fuente del mapa' } })
    } catch (e) {
      console.error('[Mapa de zonas]', e)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- el navegador no tiene WebGL
      setSinMapa(true)
      return
    }
    m.addControl(new NavigationControl({ visualizePitch: false }), 'top-right')
    // Pantalla completa con todo lo que va encima del mapa, no solo el fondo.
    if (document.fullscreenEnabled) m.addControl(new FullscreenControl({ container: cont.current.closest<HTMLElement>('[data-mapa]') ?? undefined }), 'top-right')
    permitirGiro(m, actual.current.tresD)
    m.on('style.load', () => { if (actual.current.fondo === 'calles') setFondo('ok'); ponerRelieve(m, actual.current.tresD) })
    m.on('sourcedata', e => { if (e.sourceId === 'satelite' && e.tile) setFondo('ok') })
    m.on('error', e => { console.error('[Mapa de zonas]', e.error); if (!m.isStyleLoaded() || ('sourceId' in e && e.sourceId === 'satelite')) setFondo(f => (f === 'ok' ? f : 'falla')) })
    mapa.current = m
    return () => { puestas.clear(); encuadrado.current = false; mapa.current = null; m.remove() }
  }, [])

  // Marcadores como HTML: se ven aunque el fondo tarde o falle.
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    const vivas = new Set<number>()
    const limites = new LngLatBounds()
    for (const c of cajas) {
      if (!c.ubicada || c.latitud === null || c.longitud === null) continue
      vivas.add(c.id)
      const pos: [number, number] = [c.longitud, c.latitud]
      limites.extend(pos)
      let x = marcas.current.get(c.id)
      if (!x) {
        const b = document.createElement('button')
        b.type = 'button'
        b.className = 'cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black rounded-lg'
        const n = document.createElement('span')
        n.className = "relative flex min-w-12 flex-col items-center rounded-lg border-2 border-white px-2 py-1 text-white shadow-lg after:absolute after:-bottom-2 after:left-1/2 after:size-3 after:-translate-x-1/2 after:rotate-45 after:border-b-2 after:border-r-2 after:border-white after:bg-inherit after:content-['']"
        const num = document.createElement('b')
        num.className = 'relative z-10 text-lg leading-none tabular-nums'
        const caja = document.createElement('span')
        caja.className = 'relative z-10 mt-0.5 max-w-24 truncate text-xs font-semibold leading-tight'
        n.append(num, caja); b.append(n)
        b.addEventListener('click', e => { e.stopPropagation(); alElegir.current(c.id) })
        x = { m: new Marker({ element: b, anchor: 'bottom', offset: [0, -10], opacityWhenCovered: '0.45' }).setLngLat(pos).addTo(m), n, num, caja }
        marcas.current.set(c.id, x)
      }
      x.m.setLngLat(pos)
      x.num.textContent = String(c.clientes)
      x.caja.textContent = c.numero
      x.n.style.backgroundColor = colorDe(c.clientes)
      x.n.style.boxShadow = c.id === elegida ? '0 0 0 4px #facc15' : ''
      const el = x.m.getElement()
      el.style.zIndex = c.id === elegida ? '2' : '1'
      el.setAttribute('aria-label', `Caja ${c.numero}, ${c.clientes} clientes`)
    }
    for (const [id, x] of marcas.current) if (!vivas.has(id)) { x.m.remove(); marcas.current.delete(id) }
    if (!encuadrado.current && vivas.size) {
      encuadrado.current = true
      m.fitBounds(limites, { padding: ancho() ? { top: 130, right: 80, bottom: 80, left: 440 } : { top: 210, right: 60, bottom: 80, left: 40 }, maxZoom: 18, animate: false, pitch: m.getPitch() })
    }
  }, [cajas, elegida])

  const ultima = useRef<number | null>(null)
  useEffect(() => {
    if (elegida === ultima.current) return
    ultima.current = elegida
    const c = cajas.find(k => k.id === elegida)
    if (c?.latitud != null && c.longitud != null) mapa.current?.easeTo({ center: [c.longitud, c.latitud], zoom: Math.max(mapa.current.getZoom(), 18), offset: ancho() ? [195, 0] : [0, -110] })
  }, [elegida, cajas])

  const cambiar = (n: { tresD?: boolean; fondo?: Fondo }) => {
    const m = mapa.current
    const v = { ...actual.current, ...n }
    if (!m || (v.tresD === actual.current.tresD && v.fondo === actual.current.fondo)) return
    const otroFondo = v.fondo !== actual.current.fondo
    actual.current = v
    setVista(v); guardarVista(v)
    if (otroFondo) { setFondo('cargando'); m.setStyle(estiloDe(v.fondo), { diff: false }); return }
    permitirGiro(m, v.tresD)
    ponerRelieve(m, v.tresD)
    m.easeTo(v.tresD ? { pitch: INCLINACION_3D, zoom: Math.max(m.getZoom(), 15.5) } : { pitch: 0, bearing: 0 })
  }

  if (sinMapa) return <div className="grid h-full place-items-center p-6 text-center">Este navegador no puede mostrar el mapa. Use la lista de cajas o pruebe con Chrome o Safari actualizado.</div>
  return (
    <div className="relative h-full w-full bg-[#e8ecef]">
      <div ref={cont} className="h-full w-full" />
      <div className="absolute left-3 top-20 z-10 flex gap-2 lg:left-auto lg:right-[3.75rem] lg:top-4">
        <Selector nombre="Dimensión del mapa" valor={vista.tresD ? '3D' : '2D'} opciones={['2D', '3D']} elegir={v => cambiar({ tresD: v === '3D' })} />
        <Selector nombre="Fondo del mapa" valor={vista.fondo === 'satelite' ? 'Satélite' : 'Calles'} opciones={['Satélite', 'Calles']} elegir={v => cambiar({ fondo: v === 'Satélite' ? 'satelite' : 'calles' })} />
      </div>
      {fondo === 'falla' && <p role="status" className="absolute inset-x-3 top-32 z-10 mx-auto w-fit lg:left-[26rem] rounded-lg bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-md">El fondo del mapa no cargó. Las cajas siguen disponibles.</p>}
    </div>
  )
}
