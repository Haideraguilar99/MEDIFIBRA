import { NextResponse } from 'next/server'
import { reclasificarActivos } from '@/lib/reclasificar'
export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// MEDIFIBRA — Cron de auto-clasificacion diaria v11.0
// Usa reclasificarActivos (lib/reclasificar.ts), que aplica el motor central.
// Fuente de verdad: payments.period (YYYY-MM)
// Ejecutar:  GET /api/cron        con header Authorization: Bearer <CRON_SECRET>
// Simular:   GET /api/cron?dry=1  no escribe nada, devuelve el diff completo
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(req: Request) {
  const secreto = process.env.CRON_SECRET
  if (!secreto || req.headers.get('authorization') !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }
  const dry = new URL(req.url).searchParams.get('dry') === '1'
  try {
    const r = await reclasificarActivos(dry)
    console.log(`[cron]${dry ? ' DRY' : ''} ${r.cambios.length} actualizados, ${r.protegidos} protegidos, ${r.errores.length} errores`)
    if (r.errores.length) console.error('[cron] errores:', r.errores)
    return NextResponse.json({
      ok: r.errores.length === 0, dry_run: dry, executed_at: new Date().toISOString(),
      total_active: r.total, total_updated: r.cambios.length, total_skipped: r.protegidos,
      transitions: r.transiciones, final_state: r.estadoFinal, updates: r.cambios, errors: r.errores,
    }, { status: r.errores.length ? 500 : 200 })
  } catch (e) {
    console.error('[cron] error fatal:', e)
    return NextResponse.json({ error: 'Error interno del cron' }, { status: 500 })
  }
}
