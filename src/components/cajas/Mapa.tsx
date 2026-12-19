'use client'
import { useEffect, useRef, useState } from 'react'
import { LngLatBounds, Map as Mapa, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Caja } from '@/lib/cajas'

// El archivo debe ser el worker de la misma version de maplibre-gl del package.json.
setWorkerUrl('/maplibre/worker-6.22.0.mjs')

const CALLES = 'https://tiles.openfreemap.org/styles/liberty'
const MEDELLIN: [number, number] = [-75.609, 6.253]

const RANGOS = [
  { min: 17, color: '#b3231b', label: '17 o más' },
  { min: 9, color: '#1b2a6b', label: '9 a 16' },
  { min: 1, color: '#2f62c9', label: '1 a 8' },
  { min: 0, color: '#5b6472', label: 'Sin clientes' },
]
const colorDe = (n: number) => (RANGOS.find(r => n >= r.min) ?? RANGOS[3]).color

export default function MapaCajas({ cajas, elegida, elegir, maptiler }: {
  cajas: Caja[]; elegida: number | null; elegir: (id: number) => void; maptiler: string | null
}) {
  const cont = useRef<HTMLDivElement>(null)
  const mapa = useRef<Mapa | null>(null)
  const marcas = useRef(new Map<number, { m: Marker; n: HTMLElement; num: HTMLElement; caja: HTMLElement }>())
  const encuadrado = useRef(false)
  const alElegir = useRef(elegir)
  const [fondo, setFondo] = useState<'cargando' | 'ok' | 'falla'>('cargando')
  const [sinMapa, setSinMapa] = useState(false)
  const [satelite, setSatelite] = useState(false)

  useEffect(() => { alElegir.current = elegir }, [elegir])

  useEffect(() => {
    if (!cont.current) return
    const puestas = marcas.current
    let m: Mapa
    try {
      m = new Mapa({ container: cont.current, style: CALLES, center: MEDELLIN, zoom: 13, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
        locale: { 'NavigationControl.ZoomIn': 'Acercar', 'NavigationControl.ZoomOut': 'Alejar', 'Map.Title': 'Mapa de cajas', 'AttributionControl.ToggleAttribution': 'Fuente del mapa' } })
    } catch (e) {
      console.error('[Mapa de zonas]', e)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- el navegador no tiene WebGL
      setSinMapa(true)
      return
    }
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    m.on('style.load', () => setFondo('ok'))
    m.on('error', e => { console.error('[Mapa de zonas]', e.error); if (!m.isStyleLoaded()) setFondo(f => (f === 'ok' ? f : 'falla')) })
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
        n.className = 'flex min-w-12 flex-col items-center rounded-lg border-2 border-white px-2 py-1 text-white shadow-lg'
        const num = document.createElement('b')
        num.className = 'text-lg leading-none tabular-nums'
        const caja = document.createElement('span')
        caja.className = 'mt-0.5 max-w-24 truncate text-xs font-semibold leading-tight'
        n.append(num, caja); b.append(n)
        b.addEventListener('click', e => { e.stopPropagation(); alElegir.current(c.id) })
        x = { m: new Marker({ element: b }).setLngLat(pos).addTo(m), n, num, caja }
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
      m.fitBounds(limites, { padding: 70, maxZoom: 17, animate: false })
    }
  }, [cajas, elegida])

  const ultima = useRef<number | null>(null)
  useEffect(() => {
    if (elegida === ultima.current) return
    ultima.current = elegida
    const c = cajas.find(k => k.id === elegida)
    if (c?.latitud != null && c.longitud != null) mapa.current?.easeTo({ center: [c.longitud, c.latitud], zoom: Math.max(mapa.current.getZoom(), 16) })
  }, [elegida, cajas])

  const cambiarFondo = () => {
    const s = !satelite
    setSatelite(s); setFondo('cargando')
    mapa.current?.setStyle(s ? `https://api.maptiler.com/maps/hybrid/style.json?key=${encodeURIComponent(maptiler ?? '')}` : CALLES)
  }

  if (sinMapa) return <div className="grid h-full place-items-center p-6 text-center">Este navegador no puede mostrar el mapa. Use la lista de cajas o pruebe con Chrome o Safari actualizado.</div>
  return (
    <div className="relative h-full w-full bg-[#e8ecef]">
      <div ref={cont} className="h-full w-full" />
      {maptiler && <button type="button" aria-pressed={satelite} onClick={cambiarFondo} className="absolute left-3 top-3 z-10 h-11 cursor-pointer rounded-lg bg-white px-4 text-sm font-semibold text-slate-900 shadow-md">{satelite ? 'Ver calles' : 'Ver satélite'}</button>}
      {fondo === 'falla' && <p role="status" className="absolute inset-x-3 bottom-10 z-10 mx-auto w-fit rounded-lg bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-md">El fondo del mapa no cargó. Las cajas siguen disponibles.</p>}
    </div>
  )
}
