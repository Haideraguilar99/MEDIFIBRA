// Migracion del 28-dic-2026: bitacora, solicitudes de instalacion e IP confirmada.
// Solo AGREGA tablas y columnas. No cambia ni borra ningun dato. Se puede repetir sin riesgo.
// Uso, desde ~/medifibra:  node scripts/migracion-20261228.mjs            (revisa, no cambia nada)
//                          node scripts/migracion-20261228.mjs --aplicar  (aplica)
import { createClient } from '@libsql/client'
import { readFileSync } from 'node:fs'

if (!process.env.TURSO_DATABASE_URL) {
  for (const linea of readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split('\n')) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2')
  }
}
const db = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN })
const aplicar = process.argv.includes('--aplicar')

const TABLAS = {
  movimientos: `CREATE TABLE IF NOT EXISTS movimientos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    creado_en  TEXT NOT NULL DEFAULT (datetime('now')),
    categoria  TEXT NOT NULL,
    accion     TEXT NOT NULL,
    titulo     TEXT NOT NULL,
    detalle    TEXT NOT NULL DEFAULT '',
    client_id  INTEGER,
    ref_id     INTEGER,
    origen     TEXT NOT NULL,
    usuario    TEXT NOT NULL,
    autor      TEXT NOT NULL,
    equipo     TEXT NOT NULL DEFAULT '',
    cambios    TEXT NOT NULL DEFAULT '[]')`,
  solicitudes: `CREATE TABLE IF NOT EXISTS solicitudes (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    creado_en       TEXT NOT NULL DEFAULT (datetime('now')),
    estado          TEXT NOT NULL DEFAULT 'nueva' CHECK (estado IN ('nueva','contactada','convertida','descartada')),
    nombre          TEXT NOT NULL,
    cedula          TEXT NOT NULL,
    celular         TEXT NOT NULL,
    alternativo     TEXT NOT NULL DEFAULT '',
    correo          TEXT NOT NULL DEFAULT '',
    direccion       TEXT NOT NULL,
    referencia      TEXT NOT NULL DEFAULT '',
    barrio          TEXT NOT NULL DEFAULT '',
    comuna          TEXT NOT NULL DEFAULT '',
    ciudad          TEXT NOT NULL DEFAULT '',
    plan            TEXT NOT NULL,
    plan_valor      INTEGER NOT NULL,
    tv              INTEGER NOT NULL DEFAULT 0,
    autorizo_en     TEXT NOT NULL,
    origen_hash     TEXT NOT NULL DEFAULT '',
    motivo          TEXT NOT NULL DEFAULT '',
    client_id       INTEGER,
    atendida_en     TEXT,
    atendida_por    TEXT NOT NULL DEFAULT '')`,
}
const COLUMNAS = { ip_confirmada: 'TEXT', ip_confirmada_en: 'TEXT', ip_confirmada_por: 'TEXT' }
const EXTRAS = [
  'CREATE INDEX IF NOT EXISTS idx_movimientos_categoria ON movimientos (categoria, id)',
  'CREATE INDEX IF NOT EXISTS idx_movimientos_cliente ON movimientos (client_id, id)',
  'CREATE INDEX IF NOT EXISTS idx_solicitudes_estado ON solicitudes (estado, id)',
  'CREATE INDEX IF NOT EXISTS idx_solicitudes_origen ON solicitudes (origen_hash, creado_en)',
  // La bitacora no se edita ni se borra, ni siquiera por error desde el codigo.
  `CREATE TRIGGER IF NOT EXISTS movimientos_no_editar BEFORE UPDATE ON movimientos BEGIN SELECT RAISE(ABORT, 'La bitacora no se puede editar'); END`,
  `CREATE TRIGGER IF NOT EXISTS movimientos_no_borrar BEFORE DELETE ON movimientos BEGIN SELECT RAISE(ABORT, 'La bitacora no se puede borrar'); END`,
]

const uno = async sql => Number((await db.execute(sql)).rows[0].n)
const existe = async t => (await uno({ sql: "SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name=?", args: [t] })) > 0
const columnas = async t => (await db.execute(`PRAGMA table_info(${t})`)).rows.map(r => String(r.name))
const conteo = async () => ({ clientes: await uno('SELECT COUNT(*) AS n FROM clients'), pagos: await uno('SELECT COUNT(*) AS n FROM payments'), recaudo: await uno('SELECT COALESCE(SUM(amount),0) AS n FROM payments') })

try {
  // Lo que el codigo nuevo necesita que ya exista.
  const requeridas = {
    clients: ['ip_address', 'precinto', 'caja_id', 'status', 'classification'], payments: ['method', 'status', 'created_at', 'archived'],
    technicians: ['puede_registrar_cajas', 'active'], push_subscriptions: ['endpoint', 'p256dh', 'auth', 'technician_id'],
    cajas: ['numero'], historial_cajas: ['entidad', 'entidad_id', 'accion', 'antes', 'despues', 'usuario'],
    red_casos: ['tipo', 'estado', 'solucion', 'nota', 'ip', 'ip_final', 'resuelto_en', 'resuelto_por', 'client_id'], work_orders: ['tech_resultado', 'order_number', 'is_secondary'],
  }
  const faltan = []
  for (const [t, cols] of Object.entries(requeridas)) { const hay = await columnas(t); for (const c of cols) if (!hay.includes(c)) faltan.push(`${t}.${c}`) }
  if (faltan.length) throw new Error(`La base no tiene lo que el codigo espera: ${faltan.join(', ')}`)

  const antes = await conteo()
  const hay = await columnas('clients')
  const nuevas = Object.entries(COLUMNAS).filter(([c]) => !hay.includes(c))
  for (const t of Object.keys(TABLAS)) console.log(`  tabla ${t}: ${(await existe(t)) ? 'ya existe' : 'se creara'}`)
  console.log(`  columnas nuevas en clients: ${nuevas.map(([c]) => c).join(', ') || 'ninguna, ya estan'}`)

  // Solo informa: el formulario anterior guardaba la IP de internet del visitante como si fuera la del servicio.
  const viejos = await uno(`SELECT COUNT(*) AS n FROM clients WHERE notes = 'Registro via formulario público' AND COALESCE(ip_address,'') <> ''
    AND ip_address NOT LIKE '172.%' AND ip_address NOT LIKE '192.168.%' AND ip_address NOT LIKE '10.%'`)
  console.log(`  fichas con una IP de internet guardada por el formulario anterior: ${viejos}${viejos ? ' (no se tocan, revisar)' : ''}`)
  const medios = (await db.execute(`SELECT LOWER(TRIM(COALESCE(method,''))) AS m, COUNT(*) AS n FROM payments WHERE status='paid' GROUP BY 1 ORDER BY 2 DESC`)).rows
  console.log(`  medios de pago usados: ${medios.map(r => `${r.m || '(vacio)'} ${r.n}`).join(', ')}`)

  if (!aplicar) { console.log('REVISION LISTA. No se cambio nada.'); process.exit(0) }
  await db.batch([...Object.values(TABLAS), ...nuevas.map(([c, t]) => `ALTER TABLE clients ADD COLUMN ${c} ${t}`), ...EXTRAS], 'write')

  const despues = await conteo()
  if (JSON.stringify(antes) !== JSON.stringify(despues)) console.log('  Nota: hubo movimiento mientras corria.', antes, despues)
  const listo = (await existe('movimientos')) && (await existe('solicitudes'))
  const cols = await columnas('clients')
  if (!listo || Object.keys(COLUMNAS).some(c => !cols.includes(c))) throw new Error('La migracion no quedo completa.')
  console.log(`  clientes ${despues.clientes}, pagos ${despues.pagos}: sin cambios`)
  console.log('MIGRACION CORRECTA')
  process.exit(0)
} catch (e) {
  console.error('ERROR EN LA MIGRACION:', e.message)
  process.exit(1)
}
