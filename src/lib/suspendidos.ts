// Clientes suspendidos: reglas compartidas por la pantalla, el PDF y el servidor.
export type GrupoSuspendido = 'mora' | 'temporal' | 'detenido'

export const GRUPO_SUSPENDIDO: Record<GrupoSuspendido, string> = {
  mora: 'Por mora',            // activo, clasificacion SUSPENDIDO (dia 4 en adelante)
  temporal: 'Temporal',        // activo, clasificacion SUSPENDIDO_TEMP (dias 1 a 3)
  detenido: 'Servicio detenido', // la oficina marco el servicio como suspendido
}

/** En que grupo de suspendidos esta un cliente, o null si no esta suspendido. */
export function grupoSuspendido(status: string, classification: string): GrupoSuspendido | null {
  if (status === 'suspended') return 'detenido'
  if (status !== 'active') return null
  return classification === 'SUSPENDIDO' ? 'mora' : classification === 'SUSPENDIDO_TEMP' ? 'temporal' : null
}

/** Todas las fechas van como AAAA-MM-DD, en hora de Bogota. Vacio: no hay dato. */
export type Suspendido = {
  id: number; nombre: string; cedula: string; celular: string; direccion: string; barrio: string
  precinto: string; plan: string; valor: number; diaPago: string; motivo: string
  grupo: GrupoSuspendido
  /** Primer ciclo sin pagar (AAAA-MM), cuando vencio y cuantos dias lleva. */
  ciclo: string; vencio: string; mora: number | null
  /** Ultima factura emitida desde ese ciclo. */
  facturado: string; factura: string
  ultimoPago: string
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export function fechaTexto(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return a && m && d ? `${String(d).padStart(2, '0')} ${MESES[m - 1]} ${a}` : ''
}
export function cicloTexto(ciclo: string): string {
  const [a, m] = ciclo.split('-').map(Number)
  return a && m ? `${MESES[m - 1]} ${a}` : ''
}
export const pesos = (n: number) => '$ ' + n.toLocaleString('es-CO')
