// Bitacora: tipos y textos compartidos (navegador y servidor).
// El portal de tecnicos escribe en la misma tabla: si cambia una categoria aqui, cambiarla alla.

export const CATEGORIAS = {
  pagos: 'Pagos y facturas', clientes: 'Clientes', solicitudes: 'Solicitudes', ordenes: 'Órdenes',
  red: 'Cajas, precintos e IP', tecnicos: 'Técnicos', sistema: 'Sistema',
} as const
export type Categoria = keyof typeof CATEGORIAS

export const ORIGENES = { oficina: 'Oficina', tecnico: 'Técnicos', publico: 'Formulario público', sistema: 'Automático' } as const
export type Origen = keyof typeof ORIGENES

export type CambioCampo = { campo: string; antes: string; despues: string }
export type Movimiento = {
  id: number; creado_en: string; categoria: Categoria; accion: string; titulo: string; detalle: string
  client_id: number | null; ref_id: number | null; origen: Origen; autor: string; cambios: CambioCampo[]
  /** Se hizo desde este mismo navegador. */
  propio: boolean
}

/** La base guarda la hora en UTC, sin zona. */
export function fechaDe(creado: string): Date {
  return new Date(/[TZ]/.test(creado) ? creado : `${creado.replace(' ', 'T')}Z`)
}
const BOGOTA = { timeZone: 'America/Bogota' } as const
export const horaDe = (creado: string) => fechaDe(creado).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', ...BOGOTA })
export const diaDe = (d: Date) => d.toLocaleDateString('en-CA', BOGOTA)
export function tituloDia(dia: string): string {
  const hoy = new Date()
  if (dia === diaDe(hoy)) return 'Hoy'
  if (dia === diaDe(new Date(hoy.getTime() - 86_400_000))) return 'Ayer'
  const t = new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

const CAMPOS_CLIENTE: Record<string, string> = {
  name: 'Nombre', cedula: 'Cédula', cellphone: 'Celular', telefono_alternativo: 'Teléfono alternativo', phone: 'Teléfono fijo', email: 'Correo',
  address: 'Dirección', punto_referencia: 'Punto de referencia', neighborhood: 'Barrio', commune: 'Comuna', city: 'Ciudad',
  plan: 'Plan', plan_value: 'Valor mensual', incluye_tv: 'MediTV', puntos_tv: 'Puntos de TV', fecha_instalacion: 'Fecha de instalación', dia_pago: 'Día de pago',
  reference: 'Referencia de pago', ip_address: 'IP', status: 'Estado del sistema', classification: 'Clasificación', suspension_reason: 'Razón', notes: 'Notas',
  referido_nombre: 'Referido', referido_telefono: 'Teléfono del referido',
}
// De estos datos solo queda el final: sirve para comprobar el cambio sin repetir el dato personal.
const RESERVADOS = ['cedula', 'cellphone', 'telefono_alternativo', 'phone', 'referido_telefono']
const LARGO = 120
const corto = (t: string) => (t.length > LARGO ? `${t.slice(0, LARGO)}…` : t)
const reservar = (t: string) => (t.length > 4 ? `•••${t.slice(-4)}` : t)

export function compararCliente(antes: Record<string, unknown>, despues: Record<string, unknown>): CambioCampo[] {
  return Object.entries(CAMPOS_CLIENTE).flatMap(([k, campo]) => {
    const a = String(antes[k] ?? '').trim(), d = String(despues[k] ?? '').trim()
    if (a === d) return []
    if (k === 'email') return [{ campo, antes: a ? 'Tenía correo' : '', despues: d ? 'Correo nuevo' : '' }]
    const v = RESERVADOS.includes(k) ? reservar : corto
    return [{ campo, antes: v(a), despues: v(d) }]
  })
}

export const pesos = (n: unknown) => `$${Number(n || 0).toLocaleString('es-CO')}`

export const TAREA: Record<string, string> = {
  INSTALACION_SERVICIO: 'Instalación de servicio', ESTUDIO_ZONA: 'Estudio de zona', RETIRO_EQUIPOS: 'Retiro de equipos', ACTUALIZACION: 'Actualización',
  REPARACION: 'Reparación', SOPORTE: 'Soporte técnico', INSTALACION_ELECTRICA: 'Instalación eléctrica', OTRA: 'Otra área',
}
export const ESTADO_ORDEN: Record<string, string> = { pending: 'Pendiente', en_camino: 'En camino', in_progress: 'En proceso', completed: 'Completada', cancelled: 'Cancelada' }
