import { NextResponse } from 'next/server'
import type { InStatement } from '@libsql/client'
import { db } from '@/lib/db'
import { MAX_PRECINTO, limpiarCodigo } from '@/lib/cajas'
import { errorServidor, esRepetido, exigirOficina, fallo, leerCuerpo, leerId } from '@/lib/cajas-server'

const HISTORIAL = `INSERT INTO historial_cajas (entidad, entidad_id, accion, antes, despues, usuario) VALUES ('cliente',?,?,?,?,?)`

async function precintoOcupado(precinto: string, id: number) {
  const r = await db.execute({
    sql: `SELECT c.name, k.numero FROM clients c LEFT JOIN cajas k ON k.id = c.caja_id
          WHERE c.precinto = ? COLLATE NOCASE AND c.precinto <> '' AND c.id <> ? LIMIT 1`,
    args: [precinto, id],
  })
  const d = r.rows[0]
  return d ? fallo(`Ese precinto ya es de ${d.name} (${d.numero ? `caja ${d.numero}` : 'sin caja'}).`, 409) : null
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const id = leerId((await params).id)
  const b = await leerCuerpo(req)
  if (!id || !b || (b.precinto === undefined && b.caja_id === undefined)) return fallo('Solicitud no válida.', 400)
  if (b.precinto !== undefined && typeof b.precinto !== 'string') return fallo('El precinto no es válido.', 400)
  if (b.caja_id !== undefined && b.caja_id !== null && !(Number.isInteger(b.caja_id) && Number(b.caja_id) > 0))
    return fallo('La caja no es válida.', 400)

  const pedido = limpiarCodigo(b.precinto)
  if (pedido.length > MAX_PRECINTO) return fallo(`El precinto admite máximo ${MAX_PRECINTO} caracteres.`, 400)

  try {
    const cur = await db.execute({
      sql: `SELECT c.precinto, c.caja_id, k.numero FROM clients c LEFT JOIN cajas k ON k.id = c.caja_id WHERE c.id = ?`,
      args: [id],
    })
    if (!cur.rows[0]) return fallo('Ese cliente ya no existe.', 404)

    const antes = {
      precinto: String(cur.rows[0].precinto ?? ''),
      caja_id: cur.rows[0].caja_id == null ? null : Number(cur.rows[0].caja_id),
      caja: cur.rows[0].numero == null ? null : String(cur.rows[0].numero),
    }
    const precinto = b.precinto === undefined ? antes.precinto : pedido
    const caja_id = b.caja_id === undefined ? antes.caja_id : (b.caja_id as number | null)

    const cambios: InStatement[] = []
    if (precinto !== antes.precinto) {
      const ocupado = precinto ? await precintoOcupado(precinto, id) : null
      if (ocupado) return ocupado
      cambios.push({ sql: HISTORIAL, args: [id, 'asignar_precinto', JSON.stringify({ precinto: antes.precinto || null }), JSON.stringify({ precinto: precinto || null }), s.usuario] })
    }
    if (caja_id !== antes.caja_id) {
      let numero: string | null = null
      if (caja_id !== null) {
        const k = await db.execute({ sql: 'SELECT numero FROM cajas WHERE id = ?', args: [caja_id] })
        if (!k.rows[0]) return fallo('Esa caja ya no existe. Actualice la lista.', 404)
        numero = String(k.rows[0].numero)
      }
      cambios.push({ sql: HISTORIAL, args: [id, 'asignar_caja', JSON.stringify({ caja_id: antes.caja_id, numero: antes.caja }), JSON.stringify({ caja_id, numero }), s.usuario] })
    }
    if (cambios.length) {
      // Todo o nada: el cambio y su historial se guardan juntos.
      await db.batch([
        { sql: 'UPDATE clients SET precinto = ?, caja_id = ? WHERE id = ?', args: [precinto || null, caja_id, id] },
        ...cambios,
      ], 'write')
    }
    return NextResponse.json({ cliente: { id, precinto, caja_id } })
  } catch (e) {
    if (esRepetido(e)) return (await precintoOcupado(pedido, id)) ?? fallo('Ese precinto ya está en uso.', 409)
    return errorServidor(e, 'PUT /api/precintos/[id]')
  }
}
