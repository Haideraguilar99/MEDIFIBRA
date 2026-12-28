import { NextResponse } from 'next/server'
import type { InStatement } from '@libsql/client'
import { db } from '@/lib/db'
import { avisar, movimiento, quienOficina, sinSesion, type Quien } from '@/lib/movimientos-server'
import { errorServidor, exigirOficina, fallo, leerCuerpo, leerId } from '@/lib/cajas-server'
import { AVISO_MIGRACION, faltaMigracion, leerCaso } from '@/lib/depuracion-red-server'
import { GUIA, MAX_NOTA, YA_CORREGIDO, validarIp, type Caso, type ListaRouter } from '@/lib/depuracion-red'

const PIDEN_IP = ['por_decidir', 'sin_ip', 'confirmar_ip']
// En que lista queda la IP cuando la oficina confirma el cambio, y en cual estaba.
const EN_ROUTER: Record<string, [ListaRouter, ListaRouter]> = {
  cortado: ['suspendida', 'autorizada'], reconectado: ['autorizada', 'suspendida'], sin_servicio_router: ['suspendida', 'autorizada'],
}
const cerrar = (donde: string, args: (string | number)[], solucion: string, nota: string, ipFinal: string, usuario: string): InStatement => ({
  sql: `UPDATE red_casos SET estado='resuelto', solucion=?, nota=?, ip_final=?, resuelto_en=datetime('now'), resuelto_por=? WHERE estado='pendiente' AND ${donde}`,
  args: [solucion, nota, ipFinal, usuario, ...args],
})
const anotar = (c: Caso, accion: string, clienteId: number | null, ip: string, antes: string, despues: string, nota: string, usuario: string): InStatement => ({
  sql: 'INSERT INTO historial_red (caso_id, client_id, ip, accion, antes, despues, nota, usuario) VALUES (?,?,?,?,?,?,?,?)',
  args: [c.id, clienteId, ip, accion, antes, despues, nota, usuario],
})

/** Guarda la IP en la ficha y cierra los casos que eso resuelve. Todo o nada. */
async function asignar(c: Caso, clienteId: number, ip: string, reemplazar: boolean, quien: Quien) {
  const usuario = quien.usuario
  const r = await db.execute({ sql: 'SELECT id, name, status, ip_address FROM clients WHERE id = ? OR (ip_address = ? AND status <> ?)', args: [clienteId, ip, 'disabled'] })
  const cliente = r.rows.find(f => Number(f.id) === clienteId)
  if (!cliente) return fallo('Ese cliente ya no existe. Actualice la lista.', 404)
  if (cliente.status === 'disabled') return fallo(`${cliente.name} está inhabilitado. Si volvió a tener servicio, actívelo primero en su ficha.`, 409)
  const otro = r.rows.find(f => Number(f.id) !== clienteId)
  if (otro) return fallo(`La IP ${ip} ya está en la ficha de ${otro.name}. Dos clientes no pueden tener la misma.`, 409)
  const antes = String(cliente.ip_address ?? '').trim()
  if (c.tipo === 'router_sin_ficha' && antes && antes !== ip && !reemplazar)
    return NextResponse.json({ error: `${cliente.name} ya tiene la IP ${antes}. Si es su segundo servicio, cree otra ficha. Si cambió de IP, confirme el reemplazo.`, reemplaza: true }, { status: 409 })
  await db.batch([
    { sql: 'UPDATE clients SET ip_address = ? WHERE id = ?', args: [ip, clienteId] },
    cerrar('id = ?', [c.id], 'ip_asignada', '', ip, usuario),
    cerrar(`client_id = ? AND tipo IN ('por_decidir','sin_ip','confirmar_ip')`, [clienteId], 'ip_asignada', '', ip, usuario),
    cerrar(`ip = ? AND tipo = 'router_sin_ficha'`, [ip], 'ip_asignada', '', ip, usuario),
    anotar(c, 'asignar_ip', clienteId, ip, antes, ip, '', usuario),
    movimiento({ categoria: 'red', accion: 'ip_asignada', titulo: `IP ${ip} asignada`, detalle: String(cliente.name), quien, cliente: clienteId, ref: c.id, cambios: antes === ip ? [] : [{ campo: 'IP', antes, despues: ip }] }),
  ], 'write')
  await avisar(`IP ${ip} asignada`, String(cliente.name))
  return null
}

async function cerrarCaso(c: Caso, clave: string, nota: string, quien: Quien) {
  const usuario = quien.usuario
  if (clave === YA_CORREGIDO.clave) {
    if (!c.corregido) return fallo('La diferencia todavía existe. Elija una solución.', 409)
  } else {
    const s = GUIA[c.tipo].soluciones.find(x => x.clave === clave)
    if (!s) return fallo('Esa solución no aplica para este caso.', 400)
    if (s.nota && nota.length < 4) return fallo('Escriba una nota corta que explique la decisión.', 400)
    if (clave === 'ya_pago' && c.cliente?.clase === 'SUSPENDIDO') return fallo('En el sistema el cliente sigue suspendido. Registre primero el pago en Pagos.', 409)
  }
  const lista = EN_ROUTER[clave]
  const titulo = 'Caso de red resuelto'
  const detalle = [c.cliente?.nombre, c.ip, GUIA[c.tipo].soluciones.find(x => x.clave === clave)?.hecho ?? 'La diferencia ya no existía', nota].filter(Boolean).join('. ')
  await db.batch([
    cerrar('id = ?', [c.id], clave, nota, '', usuario),
    ...(lista ? [{ sql: 'UPDATE red_router SET lista = ? WHERE ip = ?', args: [lista[0], c.ip] }] : []),
    anotar(c, clave, c.cliente?.id ?? null, c.ip, lista?.[1] ?? '', lista?.[0] ?? '', nota, usuario),
    movimiento({ categoria: 'red', accion: 'caso_resuelto', titulo, detalle, quien, cliente: c.cliente?.id, ref: c.id }),
  ], 'write')
  await avisar(titulo, detalle)
  return null
}

async function reabrir(c: Caso, quien: Quien) {
  const usuario = quien.usuario, detalle = [c.cliente?.nombre, c.ip].filter(Boolean).join('. ')
  if (c.solucion === 'ip_asignada') return fallo('La IP ya está en la ficha. Para cambiarla, edite el cliente.', 409)
  const lista = EN_ROUTER[c.solucion]
  await db.batch([
    { sql: `UPDATE red_casos SET estado='pendiente', solucion='', nota='', ip_final='', resuelto_en=NULL, resuelto_por='' WHERE id = ?`, args: [c.id] },
    ...(lista ? [{ sql: 'UPDATE red_router SET lista = ? WHERE ip = ?', args: [lista[1], c.ip] }] : []),
    anotar(c, 'reabrir', c.cliente?.id ?? null, c.ip, c.solucion, '', c.nota, usuario),
    movimiento({ categoria: 'red', accion: 'caso_reabierto', titulo: 'Caso de red reabierto', detalle, quien, cliente: c.cliente?.id, ref: c.id }),
  ], 'write')
  await avisar('Caso de red reabierto', detalle)
  return null
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const quien = await quienOficina()
  if (!quien) return sinSesion()
  const id = leerId((await params).id)
  const b = await leerCuerpo(req)
  if (!id || !b) return fallo('Solicitud no válida.', 400)
  try {
    const c = await leerCaso(id)
    if (!c) return fallo('Ese caso ya no existe. Actualice la lista.', 404)
    if (b.accion === 'reabrir') {
      if (c.pendiente) return fallo('Este caso ya está pendiente.', 409)
      const e = await reabrir(c, quien)
      return e ?? NextResponse.json({ ok: true })
    }
    if (!c.pendiente) return fallo('Este caso ya fue resuelto. Actualice la lista.', 409)

    let error: NextResponse | null
    if (b.accion === 'asignar_ip' && PIDEN_IP.includes(c.tipo)) {
      const ip = validarIp(b.ip)
      if (!ip) return fallo('Escriba la IP completa, y de la red de la empresa. Por ejemplo: 172.16.50.119.', 400)
      if (!c.cliente) return fallo('La ficha de este cliente ya no existe.', 409)
      error = await asignar(c, c.cliente.id, ip, true, quien)
    } else if (b.accion === 'asignar_cliente' && c.tipo === 'router_sin_ficha') {
      if (!validarIp(c.ip)) return fallo('Esta IP está mal escrita en el router. Corríjala allá antes de asignarla.', 409)
      const cliente = Number(b.client_id)
      if (!Number.isInteger(cliente) || cliente < 1) return fallo('Elija un cliente de la lista.', 400)
      error = await asignar(c, cliente, c.ip, b.reemplazar === true, quien)
    } else if (b.accion === 'cerrar' && typeof b.solucion === 'string') {
      const nota = typeof b.nota === 'string' ? b.nota.replace(/\s+/g, ' ').trim() : ''
      if (nota.length > MAX_NOTA) return fallo(`La nota admite máximo ${MAX_NOTA} caracteres.`, 400)
      error = await cerrarCaso(c, b.solucion, nota, quien)
    } else return fallo('Solicitud no válida.', 400)
    return error ?? NextResponse.json({ ok: true })
  } catch (e) {
    if (faltaMigracion(e)) return fallo(AVISO_MIGRACION, 503)
    return errorServidor(e, 'PUT /api/depuracion-red/[id]')
  }
}
