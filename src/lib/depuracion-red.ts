// Depuracion de red: diferencias entre las fichas y el MikroTik (navegador y servidor).

export const TIPOS = ['suspendido_con_servicio', 'al_dia_cortado', 'router_sin_ficha', 'por_decidir', 'sin_ip', 'confirmar_ip'] as const
export type TipoCaso = (typeof TIPOS)[number]
export type ListaRouter = 'autorizada' | 'suspendida' | 'ninguna'

export type IpRouter = { ip: string; nombre: string; lista: ListaRouter; encendido: boolean }
export type ClienteCaso = { id: number; nombre: string; direccion: string; barrio: string; estado: string; clase: string; ip: string }
export type Caso = {
  id: number; tipo: TipoCaso; pendiente: boolean
  cliente: ClienteCaso | null
  /** Tenia cliente y ya no existe la ficha. */
  eliminado: boolean
  ip: string; motivo: string; opciones: string[]
  /** El sistema detecto que ya no hay diferencia, y por que. */
  corregido: string
  solucion: string; nota: string; ipFinal: string; resueltoEn: string; resueltoPor: string
}
export type DatosRed = { tomado: string; casos: Caso[]; router: IpRouter[] }

export const LISTA: Record<ListaRouter, string> = {
  autorizada: 'Autorizada: tiene servicio', suspendida: 'Suspendida: sin servicio',
  ninguna: 'Sin lista: sin servicio',
}

export type Solucion = { clave: string; texto: string; ayuda: string; nota?: boolean; hecho: string; router?: boolean }
type Guia = { titulo: string; corto: string; prioridad: 'Alta' | 'Media' | 'Baja'; quePasa: string; porQue: string; pasos: string[]; soluciones: Solucion[] }

export const MAX_NOTA = 300

export const GUIA: Record<TipoCaso, Guia> = {
  suspendido_con_servicio: {
    titulo: 'Suspendido, pero con servicio', corto: 'Con servicio sin pagar', prioridad: 'Alta',
    quePasa: 'En el sistema el cliente está suspendido por mora, pero en el router su IP sigue autorizada. Puede estar navegando sin pagar.',
    porQue: 'La empresa pierde esa mensualidad, y los demás clientes en mora sí están cortados.',
    pasos: [
      'Mire en Pagos si el cliente ya pagó. Si tiene el comprobante y no aparece, registre el pago.',
      'Si ya pagó, elija «Ya pagó». El sistema comprueba que deje de estar suspendido.',
      'Si no ha pagado, hay que cortarlo en el router. Hágalo con los pasos del router o copie el mensaje para el técnico.',
      'Cuando el corte esté hecho, elija «Ya se cortó».',
    ],
    soluciones: [
      { clave: 'ya_pago', texto: 'Ya pagó', ayuda: 'El pago está registrado y el cliente ya no sale suspendido.', hecho: 'Ya había pagado' },
      { clave: 'cortado', texto: 'Ya se cortó en el router', ayuda: 'Su IP ya quedó en la lista suspendidos.', hecho: 'Cortado en el router', router: true },
      { clave: 'autorizado', texto: 'Se deja con servicio', ayuda: 'La empresa lo autorizó. Escriba quién y hasta cuándo.', nota: true, hecho: 'Autorizado por la empresa' },
    ],
  },
  al_dia_cortado: {
    titulo: 'Al día, pero cortado', corto: 'Al día y sin servicio', prioridad: 'Alta',
    quePasa: 'En el sistema el cliente está al día, pero en el router su IP está suspendida. Puede estar pagando sin tener internet.',
    porQue: 'Es un reclamo seguro. También puede ser un pago mal registrado o un cliente que ya se retiró.',
    pasos: [
      'Llame al cliente y pregúntele si tiene internet.',
      'Revise en Pagos que su último pago sea correcto.',
      'Si está al día y sin internet, hay que reconectarlo en el router. Hágalo con los pasos del router o copie el mensaje para el técnico.',
      'Si el corte es correcto (se retiró o no ha pagado), corrija primero su ficha y luego elija «El corte está bien».',
    ],
    soluciones: [
      { clave: 'reconectado', texto: 'Ya se reconectó', ayuda: 'Su IP ya quedó en la lista ips_autorizadas.', hecho: 'Reconectado en el router', router: true },
      { clave: 'corte_correcto', texto: 'El corte está bien', ayuda: 'Escriba por qué: retirado, en mora o cambio de IP.', nota: true, hecho: 'El corte era correcto' },
    ],
  },
  router_sin_ficha: {
    titulo: 'IP sin dueño', corto: 'IP sin dueño', prioridad: 'Alta',
    quePasa: 'Esta IP existe en el router, pero no está en la ficha de ningún cliente activo.',
    porQue: 'Puede ser alguien que navega sin pagar, un retirado que no se cortó o un equipo de la empresa.',
    pasos: [
      'Lea el nombre que tiene en el router. Muchas veces trae la referencia de la casa.',
      'Si es un cliente que está en el sistema, búsquelo abajo y asígnele la IP.',
      'Si no está en el sistema, pregunte a los técnicos quién es. Si es cliente, créelo primero en Todos los clientes.',
      'Si ya no es cliente, hay que dejar la IP sin servicio. Hágalo con los pasos del router o copie el mensaje para el técnico, y luego elija «Ya quedó sin servicio».',
      'Si es de la empresa (cámara, oficina, prueba), elija «Es de la empresa».',
    ],
    soluciones: [
      { clave: 'sin_servicio_router', texto: 'Ya quedó sin servicio', ayuda: 'La IP ya no está en la lista ips_autorizadas.', hecho: 'Se dejó sin servicio', router: true },
      { clave: 'equipo_empresa', texto: 'Es de la empresa', ayuda: 'Escriba qué equipo es y dónde está.', nota: true, hecho: 'Equipo de la empresa' },
    ],
  },
  por_decidir: {
    titulo: 'Falta escoger la IP', corto: 'Escoger la IP', prioridad: 'Media',
    quePasa: 'En el router hay una o varias IP que pueden ser de este cliente, pero el nombre no alcanza para estar seguros.',
    porQue: 'Con la IP equivocada, un corte o una reconexión le llegaría a otra persona.',
    pasos: [
      'Compare la dirección de la ficha con la referencia que aparece en cada opción.',
      'Si reconoce la correcta, elíjala y toque «Guardar IP».',
      'Si tiene dos servicios (casa y negocio), cada servicio debe tener su propia ficha con su IP.',
      'Si no está segura, pida al técnico que mire la IP en el equipo del cliente. No la adivine.',
    ],
    soluciones: [{ clave: 'sin_servicio', texto: 'No tiene servicio', ayuda: 'Escriba por qué: sin instalar o retirado.', nota: true, hecho: 'Sin servicio' }],
  },
  sin_ip: {
    titulo: 'Cliente sin IP', corto: 'Sin IP', prioridad: 'Media',
    quePasa: 'El cliente está en el sistema, pero su nombre no apareció en el router.',
    porQue: 'Sin la IP no se le puede cortar ni reconectar desde el sistema más adelante.',
    pasos: [
      'Busque abajo por otro nombre: el router puede tener al esposo, a la mamá o un apodo.',
      'Si lo encuentra, elija esa IP y toque «Guardar IP».',
      'Si no aparece, pida al técnico que mire la IP en el equipo del cliente y escríbala.',
      'Si todavía no está instalado o ya se retiró, elija «No tiene servicio».',
    ],
    soluciones: [{ clave: 'sin_servicio', texto: 'No tiene servicio', ayuda: 'Escriba por qué: sin instalar o retirado.', nota: true, hecho: 'Sin servicio' }],
  },
  confirmar_ip: {
    titulo: 'IP por confirmar', corto: 'Confirmar la IP', prioridad: 'Baja',
    quePasa: 'La IP ya quedó en la ficha, pero el nombre del router no es idéntico o se cambió la IP que había antes.',
    porQue: 'Es una comprobación rápida para que ningún corte le llegue a otra persona.',
    pasos: [
      'Compare el nombre y la dirección de la ficha con el nombre en el router.',
      'Si es la misma persona, toque «Sí, es correcta».',
      'Si no lo es, elija o escriba la IP correcta y toque «Guardar IP».',
    ],
    soluciones: [],
  },
}

export const YA_CORREGIDO: Solucion = { clave: 'ya_corregido', texto: 'Cerrar: ya se corrigió', ayuda: '', hecho: 'Se corrigió en el sistema' }
export const textoSolucion = (tipo: TipoCaso, clave: string) =>
  clave === 'ip_asignada' ? 'IP guardada en la ficha' : clave === YA_CORREGIDO.clave ? YA_CORREGIDO.hecho : GUIA[tipo].soluciones.find(s => s.clave === clave)?.hecho ?? 'Resuelto'

/** IPv4 completa y de la red de la empresa, o null. Asi no entran IP abreviadas como 50.119. */
export function validarIp(v: unknown): string | null {
  const t = typeof v === 'string' ? v.trim() : ''
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(t)) return null
  const n = t.split('.').map(Number)
  // Redes internas del router. La 172.168 no es privada, pero la empresa la usa.
  const interna = n[0] === 10 || (n[0] === 192 && n[1] === 168) || (n[0] === 172 && ((n[1] >= 16 && n[1] <= 31) || n[1] === 168))
  return interna && n.every(x => x <= 255) && n[3] > 0 && n[3] < 255 ? n.join('.') : null
}

/** Que hay que hacer en el router para cada caso; null si no toca el router. */
export function ordenRouter({ tipo, ip, corregido }: Caso, lista?: ListaRouter): { accion: string; pasos: string[]; comando: string } | null {
  if (!ip || corregido) return null
  const abrir = ['Abra WinBox y entre al MikroTik.', 'En el menú izquierdo abra IP, luego Firewall, y la pestaña Address Lists.', `Busque la dirección ${ip} y ábrala con doble clic.`]
  const buscar = (l: string) => `[find list=${l} address=${ip}]`
  if (tipo === 'suspendido_con_servicio') return {
    accion: 'Cortar', pasos: [...abrir, 'En el campo List cambie ips_autorizadas por suspendidos.', 'Toque OK y compruebe que la IP aparece ahora en suspendidos.'],
    comando: `/ip firewall address-list set ${buscar('ips_autorizadas')} list=suspendidos`,
  }
  if (tipo === 'al_dia_cortado') return {
    accion: 'Reconectar', pasos: [...abrir, 'En el campo List cambie suspendidos por ips_autorizadas.', 'Toque OK. Confirme con el cliente que ya tiene internet.'],
    comando: `/ip firewall address-list set ${buscar('suspendidos')} list=ips_autorizadas`,
  }
  if (tipo === 'router_sin_ficha' && lista === 'autorizada') return {
    accion: 'Dejar sin servicio', pasos: [...abrir, 'Compruebe otra vez que no es de un cliente que paga.', 'En el campo List cambie ips_autorizadas por suspendidos y toque OK. Así se puede devolver si alguien reclama.'],
    comando: `/ip firewall address-list set ${buscar('ips_autorizadas')} list=suspendidos`,
  }
  return null
}

export function mensajeTecnico(c: Caso, nombreRouter: string, lista?: ListaRouter): string {
  const o = ordenRouter(c, lista)
  if (!o) return ''
  return [`MEDIFIBRA - ${o.accion} en el router`, `IP: ${c.ip}`, c.cliente ? `Cliente: ${c.cliente.nombre} (n.º ${c.cliente.id})` : '', c.cliente?.direccion ? `Dirección: ${c.cliente.direccion}` : '', nombreRouter ? `Nombre en el router: ${nombreRouter}` : '', '', ...o.pasos.map((p, i) => `${i + 1}. ${p}`), '', 'Avise a la oficina cuando quede hecho.'].filter((l, i, a) => l || a[i - 1]).join('\n')
}
