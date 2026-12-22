import { reclasificarActivos } from '@/lib/reclasificar'
import { NextResponse } from 'next/server'
import { safeError } from '@/lib/errors'
export const dynamic = 'force-dynamic'

export async function POST() {
  try {
    const r = await reclasificarActivos(false)
    return NextResponse.json({
      ok: r.errores.length === 0, executed_at: new Date().toISOString(), total: r.total, updated: r.cambios.length, skipped: r.protegidos,
      changes: r.cambios.map(({ id, from, to, reason }) => ({ id, from, to, reason })),
    })
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 })
  }
}
