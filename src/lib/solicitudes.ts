// Solicitudes de instalacion del formulario publico (navegador y servidor).
export const SITIO = 'https://medifibra-filc.vercel.app'
export const ENLACE_REGISTRO = `${SITIO}/registro`
export const TELEFONO = '333 728 8745'

export const TV = [
  { valor: 0, nombre: 'Sin televisión' },
  { valor: 30000, nombre: 'MediTV Standard' },
  { valor: 40000, nombre: 'MediTV Premium' },
] as const

export const ESTADOS = { nueva: 'Nueva', contactada: 'Contactada', convertida: 'Convertida', descartada: 'Descartada' } as const
export type EstadoSolicitud = keyof typeof ESTADOS
export type Solicitud = {
  id: number; creado_en: string; estado: EstadoSolicitud; nombre: string; cedula: string; celular: string; alternativo: string; correo: string
  direccion: string; referencia: string; barrio: string; comuna: string; ciudad: string; plan: string; plan_valor: number; tv: number
  motivo: string; client_id: number | null; atendida_en: string | null
  /** Cliente que ya existe con la misma cedula o celular. */
  existe: { id: number; nombre: string } | null
}
export type PlanPublico = { nombre: string; mbps: number; valor: number }

export type DatosSolicitud = Pick<Solicitud, 'nombre' | 'cedula' | 'celular' | 'alternativo' | 'correo' | 'direccion' | 'referencia' | 'barrio' | 'comuna' | 'ciudad' | 'plan' | 'tv'>
export type Campo = keyof DatosSolicitud | 'autoriza'

const limpio = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
const digitos = (v: unknown) => limpio(v).replace(/\D/g, '')

/** Las mismas reglas en el formulario y en el servidor. */
export function validarSolicitud(b: Record<string, unknown>): { datos: DatosSolicitud } | { campo: Campo; error: string } {
  const d: DatosSolicitud = {
    nombre: limpio(b.nombre), cedula: digitos(b.cedula), celular: digitos(b.celular), alternativo: digitos(b.alternativo), correo: limpio(b.correo).toLowerCase(),
    direccion: limpio(b.direccion), referencia: limpio(b.referencia), barrio: limpio(b.barrio), comuna: limpio(b.comuna), ciudad: limpio(b.ciudad) || 'Medellín',
    plan: limpio(b.plan), tv: Number(b.tv) || 0,
  }
  const mal = (campo: Campo, error: string) => ({ campo, error })
  if (!d.plan) return mal('plan', 'Elija el plan que desea.')
  if (!TV.some(t => t.valor === d.tv)) return mal('tv', 'La opción de televisión no es válida.')
  if (d.nombre.length < 5 || !d.nombre.includes(' ')) return mal('nombre', 'Escriba su nombre y apellido.')
  if (d.nombre.length > 100) return mal('nombre', 'El nombre admite máximo 100 caracteres.')
  if (!/^\d{6,10}$/.test(d.cedula)) return mal('cedula', 'La cédula debe tener entre 6 y 10 números.')
  if (!/^3\d{9}$/.test(d.celular)) return mal('celular', 'El celular debe tener 10 números y empezar por 3.')
  if (d.alternativo && !/^\d{7,10}$/.test(d.alternativo)) return mal('alternativo', 'El otro teléfono debe tener entre 7 y 10 números.')
  if (d.correo && (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.correo) || d.correo.length > 100)) return mal('correo', 'Revise el correo.')
  if (d.direccion.length < 5 || d.direccion.length > 200) return mal('direccion', 'Escriba la dirección completa.')
  if (!d.barrio || d.barrio.length > 80) return mal('barrio', 'Escriba el barrio.')
  if (d.referencia.length > 160) return mal('referencia', 'La referencia admite máximo 160 caracteres.')
  if (d.comuna.length > 40 || d.ciudad.length > 60) return mal('comuna', 'La comuna o la ciudad es muy larga.')
  if (b.autoriza !== true) return mal('autoriza', 'Para enviar la solicitud debe autorizar el uso de sus datos.')
  return { datos: d }
}
