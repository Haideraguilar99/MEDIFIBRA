import { db } from '@/lib/db'
import { getCC } from '@/lib/classification'
import { TIPOS, type Caso, type DatosRed, type IpRouter, type ListaRouter, type TipoCaso } from '@/lib/depuracion-red'

type Fila = Record<string, unknown>
const txt = (v: unknown) => (v == null ? '' : String(v).trim())

export const faltaMigracion = (e: unknown) => /no such (table|column)/.test(String(e))
export const AVISO_MIGRACION = 'Falta cargar los datos del MikroTik en la base.'

function leerDatos(v: unknown): { motivo: string; opciones: string[] } {
  try {
    const d = JSON.parse(txt(v) || '{}')
    return { motivo: txt(d.motivo), opciones: Array.isArray(d.opciones) ? d.opciones.map(String) : [] }
  } catch { return { motivo: '', opciones: [] } }
}

const SQL = `
  SELECT k.*, c.id AS cid, c.name, c.address, c.punto_referencia, c.neighborhood, c.status, c.classification, c.ip_address,
         d.name AS dueno
  FROM red_casos k
  LEFT JOIN clients c ON c.id = k.client_id
  LEFT JOIN (SELECT ip_address, MIN(name) AS name FROM clients WHERE status <> 'disabled' AND ip_address <> '' GROUP BY ip_address) d
    ON k.tipo = 'router_sin_ficha' AND d.ip_address = k.ip`

function corregido(tipo: TipoCaso, f: Fila): string {
  if (tipo === 'router_sin_ficha') return f.dueno ? `Esta IP ya está en la ficha de ${txt(f.dueno)}.` : ''
  if (f.client_id != null && f.cid == null) return 'La ficha de este cliente ya no existe.'
  if (f.status === 'disabled') return 'Este cliente ya está inhabilitado en el sistema.'
  const clase = txt(f.classification)
  if ((tipo === 'suspendido_con_servicio' || tipo === 'al_dia_cortado') && txt(f.ip_address) !== txt(f.ip)) return `La ficha ahora tiene la IP ${txt(f.ip_address) || 'vacía'}, y este caso era de la ${txt(f.ip)}. No toque esa IP en el router por este caso.`
  if (tipo === 'suspendido_con_servicio' && f.status === 'active' && clase !== 'SUSPENDIDO') return `En el sistema ya no está suspendido. Ahora aparece: ${getCC(clase).label}.`
  if (tipo === 'al_dia_cortado' && (f.status !== 'active' || clase === 'SUSPENDIDO')) return 'En el sistema ahora también está suspendido.'
  if ((tipo === 'sin_ip' || tipo === 'por_decidir') && /^\d+(\.\d+){3}$/.test(txt(f.ip_address))) return `La ficha ya tiene la IP ${txt(f.ip_address)}.`
  return ''
}

function aCaso(f: Fila): Caso {
  const tipo = txt(f.tipo) as TipoCaso
  const pendiente = f.estado === 'pendiente'
  return {
    id: Number(f.id), tipo, pendiente, ip: txt(f.ip), ...leerDatos(f.datos),
    cliente: f.cid == null ? null : {
      id: Number(f.cid), nombre: txt(f.name), direccion: [txt(f.address), txt(f.punto_referencia)].filter(Boolean).join(' · '),
      barrio: txt(f.neighborhood), estado: txt(f.status), clase: txt(f.classification), ip: txt(f.ip_address),
    },
    eliminado: f.client_id != null && f.cid == null,
    corregido: pendiente ? corregido(tipo, f) : '',
    solucion: txt(f.solucion), nota: txt(f.nota), ipFinal: txt(f.ip_final), resueltoEn: txt(f.resuelto_en), resueltoPor: txt(f.resuelto_por),
  }
}

export async function leerRed(): Promise<DatosRed> {
  const [k, r] = await Promise.all([db.execute(`${SQL} ORDER BY c.name COLLATE NOCASE, k.ip, k.id`), db.execute('SELECT ip, nombre, lista, encendido, tomado_en FROM red_router')])
  const casos = k.rows.map(f => aCaso(f as Fila)).filter(c => TIPOS.includes(c.tipo))
  const router: IpRouter[] = r.rows.map(f => ({ ip: txt(f.ip), nombre: txt(f.nombre), lista: txt(f.lista) as ListaRouter, encendido: Number(f.encendido) === 1 }))
  return { casos, router, tomado: r.rows.reduce((m, f) => (txt(f.tomado_en) > m ? txt(f.tomado_en) : m), '') }
}

export async function leerCaso(id: number): Promise<Caso | null> {
  const r = await db.execute({ sql: `${SQL} WHERE k.id = ?`, args: [id] })
  return r.rows[0] ? aCaso(r.rows[0] as Fila) : null
}
