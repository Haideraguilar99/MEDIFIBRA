// Reglas compartidas de precintos y cajas (navegador y servidor).

export const MAX_PRECINTO = 30
export const MAX_NUMERO_CAJA = 30
export const MAX_REFERENCIA = 160
export const MAX_BARRIO = 80

export type Caja = {
  id: number
  numero: string
  referencia: string
  barrio: string
  ubicada: boolean
  latitud: number | null
  longitud: number | null
  precision_m: number | null
  ubicada_en: string | null
  ubicada_por: string | null
  clientes: number
}

export type ClientePrecinto = {
  id: number
  name: string
  cedula: string
  address: string
  neighborhood: string
  commune: string
  status: string
  classification: string
  precinto: string
  caja_id: number | null
  ip_address: string
  ip_confirmada: string
  ip_confirmada_en: string | null
  ip_confirmada_por: string | null
}

/** La confirmacion vale solo para la IP que se comprobo: si la IP cambia, deja de valer. */
export const ipConfirmada = (c: { ip_address?: string | null; ip_confirmada?: string | null }) => !!c.ip_address?.trim() && c.ip_address.trim() === (c.ip_confirmada ?? '').trim()

export type ClienteDeCaja = {
  id: number
  name: string
  address: string
  status: string
  classification: string
  precinto: string
  ip_address: string
  ip_confirmada: string
}

/** Precintos y numeros de caja: mayusculas, sin espacios sobrantes. */
export function limpiarCodigo(v: unknown): string {
  return limpiarTexto(v).toLocaleUpperCase('es-CO')
}

export function limpiarTexto(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''
}

/** Para buscar: minusculas y sin tildes. */
export function normalizar(v: unknown): string {
  return String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export type DatosCaja = { numero: string; referencia: string; barrio: string }

export function validarCaja(b: Record<string, unknown>): { datos: DatosCaja } | { error: string } {
  const datos = { numero: limpiarCodigo(b.numero), referencia: limpiarTexto(b.referencia), barrio: limpiarTexto(b.barrio) }
  if (!datos.numero) return { error: 'Escriba el número de la caja.' }
  if (!datos.barrio) return { error: 'Escriba el barrio de la caja.' }
  if (datos.numero.length > MAX_NUMERO_CAJA) return { error: `El número de la caja admite máximo ${MAX_NUMERO_CAJA} caracteres.` }
  if (datos.referencia.length > MAX_REFERENCIA) return { error: `La referencia admite máximo ${MAX_REFERENCIA} caracteres.` }
  if (datos.barrio.length > MAX_BARRIO) return { error: `El barrio admite máximo ${MAX_BARRIO} caracteres.` }
  return { datos }
}
