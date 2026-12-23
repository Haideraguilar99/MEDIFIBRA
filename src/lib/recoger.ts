// Recoger equipo: reglas compartidas por la pantalla, el PDF y el servidor.
export type GrupoRecoger = 'sin_orden' | 'con_orden' | 'recogido'
export const GRUPO_RECOGER: Record<GrupoRecoger, string> = { sin_orden: 'Sin orden', con_orden: 'Orden en curso', recogido: 'Recogido, falta cerrar' }

export type OrdenRetiro = { id: number; numero: string; estado: string; resultado: string; tecnico: string; fecha: string; hora: string; terminada: string; notas: string }
/** Fechas AAAA-MM-DD en hora de Bogota. Vacio: no hay dato. */
export type Recoger = {
  id: number; nombre: string; cedula: string; celular: string; alternativo: string
  direccion: string; referencia: string; barrio: string; precinto: string; caja: string; ip: string
  plan: string; valor: number; tv: boolean; diaPago: string; instalado: string; ultimoPago: string
  situacion: string; motivo: string; notas: string
  /** Primer ciclo sin pagar, dias desde que vencio y cuantos ciclos van vencidos. */
  ciclo: string; mora: number | null; meses: number
  equipos: string[]
  grupo: GrupoRecoger
  /** La orden que manda (en curso o la ultima) y si el ultimo intento no se logro. */
  orden: OrdenRetiro | null; fallida: boolean
}

/** Decide el grupo con las ordenes de retiro, de la mas reciente a la mas antigua. */
export function grupoRecoger(ordenes: OrdenRetiro[]): { grupo: GrupoRecoger; orden: OrdenRetiro | null; fallida: boolean } {
  const abierta = ordenes.find(o => o.estado === 'pending' || o.estado === 'in_progress')
  if (abierta) return { grupo: 'con_orden', orden: abierta, fallida: false }
  const ultima = ordenes.find(o => o.estado === 'completed') ?? null
  if (!ultima) return { grupo: 'sin_orden', orden: null, fallida: false }
  return ultima.resultado === 'NO_REALIZADA' ? { grupo: 'sin_orden', orden: ultima, fallida: true } : { grupo: 'recogido', orden: ultima, fallida: false }
}
export const SITUACION: Record<string, string> = { active: 'Activo', suspended: 'Suspendido', disabled: 'Inhabilitado' }
