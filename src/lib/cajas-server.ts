import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { safeError } from '@/lib/errors'
import type { Caja } from '@/lib/cajas'

type Fila = Record<string, unknown>

const txt = (v: unknown) => (v == null ? '' : String(v))
const num = (v: unknown) => (v == null ? null : Number(v))

export const fallo = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Solo la oficina. Devuelve el usuario para el historial o la respuesta de rechazo. */
export async function exigirOficina(): Promise<{ usuario: string } | { rechazo: NextResponse }> {
  const s = await getSession()
  if (!s) return { rechazo: fallo('No autorizado', 401) }
  if (s.role !== 'admin') return { rechazo: fallo('Solo la oficina puede hacer esto.', 403) }
  return { usuario: `admin:${s.username}` }
}

export function leerId(id: string): number | null {
  return /^[1-9]\d{0,9}$/.test(id) ? Number(id) : null
}

export async function leerCuerpo(req: Request): Promise<Fila | null> {
  if (!req.headers.get('content-type')?.includes('application/json')) return null
  try {
    const b: unknown = await req.json()
    return b && typeof b === 'object' && !Array.isArray(b) ? (b as Fila) : null
  } catch {
    return null
  }
}

export const esRepetido = (e: unknown) => String(e).includes('UNIQUE constraint failed')

export function errorServidor(e: unknown, contexto: string) {
  console.error(`[${contexto}]`, e)
  if (/no such (table|column)/.test(String(e))) {
    return fallo('Falta aplicar la migración de cajas en la base de datos.', 503)
  }
  return fallo(safeError(e), 500)
}

// "clientes" cuenta activos y suspendidos; los retirados (disabled) no suman.
const SQL_CAJAS = `
  SELECT c.id, c.numero, c.referencia, c.barrio, c.ubicada, c.latitud, c.longitud,
         c.precision_m, c.ubicada_en, c.ubicada_por, t.name AS tecnico,
         COALESCE(n.total, 0) AS clientes
  FROM cajas c
  LEFT JOIN technicians t ON c.ubicada_por = 'tecnico:' || t.id
  LEFT JOIN (
    SELECT caja_id, COUNT(*) AS total FROM clients
    WHERE caja_id IS NOT NULL AND status <> 'disabled' GROUP BY caja_id
  ) n ON n.caja_id = c.id`

function aCaja(r: Fila): Caja {
  const por = txt(r.ubicada_por)
  return {
    id: Number(r.id), numero: txt(r.numero), referencia: txt(r.referencia), barrio: txt(r.barrio),
    ubicada: Number(r.ubicada) === 1,
    latitud: num(r.latitud), longitud: num(r.longitud), precision_m: num(r.precision_m),
    ubicada_en: r.ubicada_en == null ? null : txt(r.ubicada_en),
    ubicada_por: !por ? null : txt(r.tecnico) || (por.startsWith('admin') ? 'Oficina' : 'Técnico retirado'),
    clientes: Number(r.clientes),
  }
}

export async function listarCajas(): Promise<Caja[]> {
  const r = await db.execute(SQL_CAJAS)
  return r.rows.map(f => aCaja(f as Fila)).sort((a, b) => a.numero.localeCompare(b.numero, 'es', { numeric: true }))
}

export async function buscarCaja(id: number): Promise<Caja | null> {
  const r = await db.execute({ sql: `${SQL_CAJAS} WHERE c.id = ?`, args: [id] })
  return r.rows[0] ? aCaja(r.rows[0] as Fila) : null
}
