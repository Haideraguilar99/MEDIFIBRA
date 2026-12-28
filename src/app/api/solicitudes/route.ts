import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { errorServidor, exigirOficina } from '@/lib/cajas-server'
import type { EstadoSolicitud, Solicitud } from '@/lib/solicitudes'

export const dynamic = 'force-dynamic'
const t = (v: unknown) => (v == null ? '' : String(v))

/** Las abiertas siempre completas; las cerradas, las ultimas 300. Con ?conteo=1 solo el numero del menu. */
export async function GET(req: Request) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  try {
    if (new URL(req.url).searchParams.get('conteo') === '1') {
      const r = await db.execute(`SELECT COUNT(*) AS n FROM solicitudes WHERE estado = 'nueva'`)
      return NextResponse.json({ nuevas: Number(r.rows[0].n) })
    }
    const [r, c] = await db.batch([
      `SELECT * FROM solicitudes WHERE estado IN ('nueva','contactada') OR id IN (SELECT id FROM solicitudes WHERE estado IN ('convertida','descartada') ORDER BY id DESC LIMIT 300) ORDER BY id DESC`,
      `SELECT c.id, c.name, c.cedula, c.cellphone FROM clients c WHERE EXISTS (SELECT 1 FROM solicitudes s WHERE s.estado IN ('nueva','contactada') AND (TRIM(c.cedula) = s.cedula OR TRIM(c.cellphone) = s.celular))`,
    ], 'read')
    const solicitudes = r.rows.map((f): Solicitud => {
      const abierta = f.estado === 'nueva' || f.estado === 'contactada'
      const e = abierta ? c.rows.find(x => t(x.cedula).trim() === f.cedula || t(x.cellphone).trim() === f.celular) : undefined
      return {
        id: Number(f.id), creado_en: t(f.creado_en), estado: f.estado as EstadoSolicitud, nombre: t(f.nombre), cedula: t(f.cedula), celular: t(f.celular), alternativo: t(f.alternativo),
        correo: t(f.correo), direccion: t(f.direccion), referencia: t(f.referencia), barrio: t(f.barrio), comuna: t(f.comuna), ciudad: t(f.ciudad),
        plan: t(f.plan), plan_valor: Number(f.plan_valor), tv: Number(f.tv), motivo: t(f.motivo), client_id: f.client_id == null ? null : Number(f.client_id),
        atendida_en: f.atendida_en == null ? null : t(f.atendida_en), existe: e ? { id: Number(e.id), nombre: t(e.name) } : null,
      }
    })
    return NextResponse.json({ solicitudes })
  } catch (e) {
    return errorServidor(e, 'GET /api/solicitudes')
  }
}
