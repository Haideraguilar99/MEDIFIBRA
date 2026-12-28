import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { PLANS } from '@/lib/plans'
import type { PlanPublico } from '@/lib/solicitudes'
import Formulario from './Formulario'

// La pagina queda guardada y se renueva cada hora: abrir el QR no consulta la base.
export const revalidate = 3600
export const metadata: Metadata = {
  title: 'Pida su internet de fibra | MEDIFIBRA',
  description: 'Elija su plan y deje sus datos. Le escribimos para programar la instalación.',
  openGraph: { title: 'Pida su internet de fibra | MEDIFIBRA', description: 'Elija su plan y deje sus datos.', images: [{ url: 'https://medifibra-filc.vercel.app/medifibra-og.jpg', width: 512, height: 512, alt: 'MEDIFIBRA S.A.S.' }] },
}

async function leerPlanes(): Promise<PlanPublico[]> {
  try {
    const r = await db.execute('SELECT name, speed_mbps, price FROM plans WHERE active = 1 ORDER BY speed_mbps')
    if (r.rows.length) return r.rows.map(p => ({ nombre: String(p.name), mbps: Number(p.speed_mbps), valor: Number(p.price) }))
    console.error('[registro] no hay planes activos en la base')
  } catch (e) { console.error('[registro] no se pudieron leer los planes:', e) }
  // El servidor vuelve a comprobar el plan y su precio al recibir la solicitud.
  return PLANS.map(p => ({ nombre: p.name, mbps: p.speed, valor: p.value }))
}

export default async function Registro() {
  return <Formulario planes={await leerPlanes()} />
}
