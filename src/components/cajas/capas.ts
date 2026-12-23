// Fondos del mapa y relieve 3D. Este archivo es identico en el panel y en el portal de tecnicos.
import { addProtocol, type Map as Mapa, type RasterDEMTileSource, type StyleSpecification } from 'maplibre-gl'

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

/** Pixeles RGBA de una imagen. VideoFrame los entrega exactos; el lienzo no siempre (ver sinPicos). */
async function pixeles(im: ImageBitmap): Promise<Uint8ClampedArray> {
  const w = im.width, h = im.height
  if (typeof VideoFrame !== 'undefined') {
    const v = new VideoFrame(im, { timestamp: 0 })
    try {
      const f = v.format
      if (f && /^(RGB|BGR)/.test(f)) {
        const d = new Uint8ClampedArray(w * h * 4)
        await v.copyTo(d, { rect: { x: 0, y: 0, width: w, height: h }, layout: [{ offset: 0, stride: w * 4 }] })
        if (f.startsWith('BGR')) for (let i = 0; i < d.length; i += 4) { const t = d[i]; d[i] = d[i + 2]; d[i + 2] = t }
        return d
      }
    } catch { /* se intenta con el lienzo */ } finally { v.close() }
  }
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('Sin lienzo para el relieve')
  g.drawImage(im, 0, 0)
  return g.getImageData(0, 0, w, h).data
}

/** Quita puntos sueltos a mas de 100 m de sus cuatro vecinos: en el terreno real no existen. */
function sinPicos(a: Float32Array, w: number, h: number) {
  const o = a.slice()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, v = [x > 0 ? o[i - 1] : o[i + 1], x < w - 1 ? o[i + 1] : o[i - 1], y > 0 ? o[i - w] : o[i + w], y < h - 1 ? o[i + w] : o[i - w]].sort((p, q) => p - q)
    const m = (v[1] + v[2]) / 2
    if (Math.abs(o[i] - m) > 100) a[i] = m
  }
  return a
}

/** Elevacion mundial recortada a la tesela pedida (solo existe hasta el nivel 12). */
async function alturasMundiales(z: number, x: number, y: number, signal: AbortSignal) {
  const k = Math.max(0, z - 12), q = 2 ** k
  const b = await (await bajar(`${ELEVACION_MUNDIAL}/${z - k}/${x >> k}/${y >> k}.webp`, signal)).blob()
  const im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  const w = im.width, h = im.height
  const d = await pixeles(im)
  im.close()
  const m = new Float32Array(w * h)
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768
  sinPicos(m, w, h)
  // Interpolado: el dato es de 30 m y sin esto se ven escalones al acercarse.
  const r = new Float32Array(N * N)
  const eje = (n: number, desde: number, largo: number) => {
    const p = Math.min(largo - 1, Math.max(0, (desde + (n + 0.5) / N) * (largo / q) - 0.5)), a = Math.floor(p)
    return [a, Math.min(largo - 1, a + 1), p - a]
  }
  for (let f = 0; f < N; f++) {
    const [y0, y1, ty] = eje(f, y % q, h)
    for (let c = 0; c < N; c++) {
      const [x0, x1, tx] = eje(c, x % q, w)
      r[f * N + c] = (m[y0 * w + x0] * (1 - tx) + m[y0 * w + x1] * tx) * (1 - ty) + (m[y1 * w + x0] * (1 - tx) + m[y1 * w + x1] * tx) * ty
    }
  }
  return r
}

async function alturasMedellin(z: number, x: number, y: number, signal: AbortSignal) {
  const s = (2 * MEDIO_MUNDO) / 2 ** z, x0 = -MEDIO_MUNDO + x * s, y1 = MEDIO_MUNDO - y * s
  const u = `${ELEVACION}?bbox=${x0},${y1 - s},${x0 + s},${y1}&bboxSR=3857&imageSR=3857&size=${N},${N}&format=bsq&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image`
  const b = await (await bajar(u, signal)).arrayBuffer()
  if (b.byteLength < N * N * 4) throw new Error('Elevacion incompleta')
  return new Float32Array(b, 0, N * N)
}

/** Alturas en el formato terrarium, con el borde de 2 pixeles que espera MapLibre. */
function codificar(a: Float32Array): ImageData {
  const L = N + 4, d = new Uint8ClampedArray(L * L * 4)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = a[y * N + x] + 32768, j = ((y + 2) * L + x + 2) * 4
    d[j] = t >> 8; d[j + 1] = t & 255; d[j + 2] = (t % 1) * 256; d[j + 3] = 255
  }
  return new ImageData(d, L, L)
}

// Brave y Firefox con proteccion contra rastreo alteran lo que se lee de un lienzo. Un solo bit
// en el rojo son 256 m: se veian picos en el mapa 3D. Por eso las alturas nunca pasan por una
// imagen: el protocolo entrega un <img> vacio como ficha y la fuente recibe los datos de aqui.
const listas = new WeakMap<object, ImageData>()
let registrado = false
/** Protocolo propio: une las dos fuentes de elevacion. */
export function registrarRelieve() {
  if (registrado) return
  registrado = true
  addProtocol('relieve', async (p, { signal }) => {
    const [z, x, y] = p.url.slice('relieve://'.length).split('/').map(Number)
    const [mundial, local] = await Promise.allSettled([alturasMundiales(z, x, y, signal), z >= 13 ? alturasMedellin(z, x, y, signal) : Promise.resolve(null)])
    const alturas = mundial.status === 'fulfilled' ? mundial.value : new Float32Array(N * N)
    const propias = local.status === 'fulfilled' ? local.value : null
    if (mundial.status === 'rejected' && !propias) throw mundial.reason
    // Fuera de Medellin llega un valor vacio: ahi queda la mundial.
    if (propias) for (let i = 0; i < propias.length; i++) if (propias[i] > 500 && propias[i] < 5000) alturas[i] = propias[i]
    const ficha = new Image(N, N)
    listas.set(ficha, codificar(alturas))
    return { data: ficha }
  })
}

/** Enciende o apaga el relieve en el estilo actual. Llamar despues de cada "style.load". */
export function ponerRelieve(m: Mapa, activo: boolean) {
  if (!activo) { m.setTerrain(null); return }
  if (!m.getSource('relieve')) {
    m.addSource('relieve', { type: 'raster-dem', tiles: ['relieve://{z}/{x}/{y}'], tileSize: N, encoding: 'terrarium', maxzoom: 16, attribution: CREDITO_RELIEVE })
    const fuente = m.getSource<RasterDEMTileSource>('relieve')
    if (fuente) {
      const original = fuente.readImageNow.bind(fuente)
      fuente.readImageNow = async im => listas.get(im) ?? original(im)
    }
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
