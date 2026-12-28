// Unica regla para separar el dinero en efectivo del que entra por transferencia.
export type GrupoMedio = 'efectivo' | 'transferencia' | 'otros'
export const MEDIOS = ['efectivo', 'bancolombia', 'bre-b', 'nequi'] as const
const TRANSFERENCIA = ['bancolombia', 'bre-b', 'nequi', 'transferencia']

export const NOMBRE_MEDIO: Record<string, string> = { efectivo: 'Efectivo', bancolombia: 'Bancolombia', 'bre-b': 'Bre-B', nequi: 'Nequi', transferencia: 'Transferencia', whatsapp: 'WhatsApp' }
export const GRUPO_MEDIO: Record<GrupoMedio, string> = { efectivo: 'Efectivo', transferencia: 'Transferencia', otros: 'Sin clasificar' }

export const limpiarMedio = (m: unknown) => String(m ?? '').trim().toLowerCase()
export const nombreMedio = (m: unknown) => NOMBRE_MEDIO[limpiarMedio(m)] ?? (String(m ?? '').trim() || 'Sin medio')
/** Un medio desconocido no se adivina: queda aparte y a la vista. */
export function grupoMedio(m: unknown): GrupoMedio {
  const k = limpiarMedio(m)
  return k === 'efectivo' ? 'efectivo' : TRANSFERENCIA.includes(k) ? 'transferencia' : 'otros'
}
/** Lo mismo, para usar dentro de una consulta SQL. */
export const SQL_EFECTIVO = `LOWER(TRIM(COALESCE(method,''))) = 'efectivo'`
export const SQL_TRANSFERENCIA = `LOWER(TRIM(COALESCE(method,''))) IN (${TRANSFERENCIA.map(m => `'${m}'`).join(',')})`
