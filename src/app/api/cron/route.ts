import { NextResponse } from 'next/server'
import { reclasificarActivos } from '@/lib/reclasificar'
import { getCC } from '@/lib/classification'
import { db } from '@/lib/db'
import { SISTEMA, avisar, movimiento } from '@/lib/movimientos-server'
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
    // Queda constancia todos los dias, tambien cuando no hubo cambios: si falta la linea, el cron no corrio.
    let bitacora = !dry
    if (!dry) {
      const titulo = r.errores.length ? 'Revisión diaria de estados con errores' : 'Revisión diaria de estados'
      const detalle = `${r.total} activos, ${r.cambios.length} cambiaron de estado${r.errores.length ? `, ${r.errores.length} errores` : ''}`
      const cambios = Object.entries(r.transiciones).map(([t, n]) => { const [de, a] = t.split(' -> '); return { campo: `${n} ${n === 1 ? 'cliente' : 'clientes'}`, antes: getCC(de).label, despues: getCC(a).label } })
      // Los estados ya quedaron guardados: si esto falla se informa, pero no se repite el cron.
      try { await db.execute(movimiento({ categoria: 'sistema', accion: 'cron_estados', titulo, detalle, quien: SISTEMA, cambios })); await avisar(titulo, detalle) }
      catch (e) { bitacora = false; console.error('[cron] no se pudo escribir en la bitacora:', e) }
    }
    return NextResponse.json({
      bitacora,
      ok: r.errores.length === 0, dry_run: dry, executed_at: new Date().toISOString(),
      total_active: r.total, total_updated: r.cambios.length, total_skipped: r.protegidos,
      transitions: r.transiciones, final_state: r.estadoFinal, updates: r.cambios, errors: r.errores,
    }, { status: r.errores.length ? 500 : 200 })
  } catch (e) {
    console.error('[cron] error fatal:', e)
    return NextResponse.json({ error: 'Error interno del cron' }, { status: 500 })
  }
}
