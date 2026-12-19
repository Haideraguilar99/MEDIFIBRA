// Fondos del mapa y relieve 3D. Este archivo es identico en el panel y en el portal de tecnicos.
import { addProtocol, type Map as Mapa, type StyleSpecification } from 'maplibre-gl'

const GEOMEDELLIN = 'https://www.medellin.gov.co/servidormapas/rest/services'
// Ortofoto oficial de la Alcaldia (10 cm por pixel en zona urbana), licencia CC BY-SA 4.0.
const ORTOFOTO = `${GEOMEDELLIN}/ServiciosCiudad/IMAGEN_WEBM/MapServer/tile/{z}/{y}/{x}`
// Modelo de elevacion oficial 2024, 1 metro por pixel.
const ELEVACION = `${GEOMEDELLIN}/ServiciosImagen/Modelo_digital_de_elevacion_medellin_2024/ImageServer/exportImage`
// Respaldo mundial de elevacion (30 m) fuera de Medellin.
const ELEVACION_MUNDIAL = 'https://tiles.mapterhorn.com'
const CALLES = 'https://tiles.openfreemap.org/styles/liberty'

export type Fondo = 'satelite' | 'calles'
export const INCLINACION_3D = 58
export const ZOOM_MAXIMO = 21.5
export const CENTRO_MEDELLIN: [number, number] = [-75.614, 6.2612]

const CREDITO_SAT = 'Imagen: <a href="https://www.medellin.gov.co/geomedellin/" target="_blank" rel="noopener">GeoMedellín, Alcaldía de Medellín</a> (CC BY-SA 4.0)'
const CREDITO_RELIEVE = 'Relieve: GeoMedellín y <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">Mapterhorn</a>'

const SATELITE: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    satelite: { type: 'raster', tiles: [ORTOFOTO], tileSize: 256, maxzoom: 21, bounds: [-76.23, 5.75, -74.79, 6.73], attribution: CREDITO_SAT },
    vias: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  layers: [
    { id: 'base', type: 'background', paint: { 'background-color': '#2f3d38' } },
    { id: 'satelite', type: 'raster', source: 'satelite', paint: { 'raster-fade-duration': 150 } },
    {
      id: 'nombres-vias', type: 'symbol', source: 'vias', 'source-layer': 'transportation_name', minzoom: 15,
      layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name'], ['get', 'ref']], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 19, 15] },
      paint: { 'text-color': '#ffffff', 'text-halo-color': '#0b1533', 'text-halo-width': 1.8 },
    },
    {
      id: 'nombres-barrios', type: 'symbol', source: 'vias', 'source-layer': 'place', maxzoom: 16,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 14 },
      paint: { 'text-color': '#ffffff', 'text-halo-color': '#0b1533', 'text-halo-width': 2 },
    },
  ],
}

export const estiloDe = (f: Fondo): StyleSpecification | string => (f === 'satelite' ? SATELITE : CALLES)

// ── Relieve ────────────────────────────────────────────────────────────────
const N = 256
const MEDIO_MUNDO = 20037508.342789244

async function bajar(url: string, signal: AbortSignal) {
  const r = await fetch(url, { signal })
  if (!r.ok) throw new Error(`Elevacion ${r.status}`)
  return r
}

/** Elevacion mundial recortada a la tesela pedida (solo existe hasta el nivel 12). */
async function pintarMundial(g: CanvasRenderingContext2D, z: number, x: number, y: number, signal: AbortSignal) {
  const k = Math.max(0, z - 12), q = 2 ** k, lado = 512 / q
  const b = await (await bajar(`${ELEVACION_MUNDIAL}/${z - k}/${x >> k}/${y >> k}.webp`, signal)).blob()
  const im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  g.imageSmoothingEnabled = false
  g.drawImage(im, (x % q) * lado, (y % q) * lado, lado, lado, 0, 0, N, N)
  im.close()
}

async function alturasMedellin(z: number, x: number, y: number, signal: AbortSignal) {
  const s = (2 * MEDIO_MUNDO) / 2 ** z, x0 = -MEDIO_MUNDO + x * s, y1 = MEDIO_MUNDO - y * s
  const u = `${ELEVACION}?bbox=${x0},${y1 - s},${x0 + s},${y1}&bboxSR=3857&imageSR=3857&size=${N},${N}&format=bsq&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image`
  const b = await (await bajar(u, signal)).arrayBuffer()
  if (b.byteLength < N * N * 4) throw new Error('Elevacion incompleta')
  return new Float32Array(b, 0, N * N)
}

let registrado = false
/** Protocolo propio: une las dos fuentes y las entrega en el formato que entiende MapLibre. */
export function registrarRelieve() {
  if (registrado) return
  registrado = true
  addProtocol('relieve', async (p, { signal }) => {
    const [z, x, y] = p.url.slice('relieve://'.length).split('/').map(Number)
    const c = document.createElement('canvas')
    c.width = c.height = N
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) throw new Error('Sin lienzo para el relieve')
    const [mundial, local] = await Promise.allSettled([pintarMundial(g, z, x, y, signal), z >= 13 ? alturasMedellin(z, x, y, signal) : Promise.resolve(null)])
    const alturas = local.status === 'fulfilled' ? local.value : null
    if (mundial.status === 'rejected' && !alturas) throw mundial.reason
    if (alturas) {
      const d = g.getImageData(0, 0, N, N)
      for (let i = 0; i < alturas.length; i++) {
        const h = alturas[i]
        if (h > 500 && h < 5000) { // fuera de Medellin llega un valor vacio
          const t = h + 32768, j = i * 4
          d.data[j] = t >> 8; d.data[j + 1] = t & 255; d.data[j + 2] = (t % 1) * 256; d.data[j + 3] = 255
        }
      }
      g.putImageData(d, 0, 0)
    }
    const png = await new Promise<Blob>((ok, mal) => c.toBlob(b => (b ? ok(b) : mal(new Error('Relieve'))), 'image/png'))
    return { data: await png.arrayBuffer() }
  })
}

/** Enciende o apaga el relieve en el estilo actual. Llamar despues de cada "style.load". */
export function ponerRelieve(m: Mapa, activo: boolean) {
  if (!activo) { m.setTerrain(null); return }
  if (!m.getSource('relieve')) {
    m.addSource('relieve', { type: 'raster-dem', tiles: ['relieve://{z}/{x}/{y}'], tileSize: N, encoding: 'terrarium', maxzoom: 16, attribution: CREDITO_RELIEVE })
  }
  m.setTerrain({ source: 'relieve', exaggeration: 1 })
  m.setSky({ 'sky-color': '#5b9bd5', 'horizon-color': '#dbe9f5', 'fog-color': '#dbe9f5', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85 })
}

/** En 2D el norte queda arriba y no se puede girar; en 3D se gira e inclina. */
export function permitirGiro(m: Mapa, activo: boolean) {
  if (activo) { m.dragRotate.enable(); m.touchZoomRotate.enableRotation(); m.touchPitch.enable(); m.keyboard.enableRotation() }
  else { m.dragRotate.disable(); m.touchZoomRotate.disableRotation(); m.touchPitch.disable(); m.keyboard.disableRotation() }
}

// ── Preferencia de vista (solo en este navegador) ─────────────────────────
export type Vista = { tresD: boolean; fondo: Fondo }
const CLAVE = 'mf_vista_mapa'
export function leerVista(inicial: Vista): Vista {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
    if (v && typeof v.tresD === 'boolean' && (v.fondo === 'satelite' || v.fondo === 'calles')) return { tresD: v.tresD, fondo: v.fondo }
  } catch { /* sin almacenamiento: se usa la inicial */ }
  return inicial
}
export function guardarVista(v: Vista) {
  try { localStorage.setItem(CLAVE, JSON.stringify(v)) } catch { /* no es indispensable */ }
}
