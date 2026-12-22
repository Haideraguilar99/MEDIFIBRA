// Cambia la clave de un usuario del panel. No muestra ni guarda la clave.
// Uso, desde ~/medifibra:  node --env-file=.env.local scripts/cambiar-clave.mjs
import { createClient } from '@libsql/client'
import { pbkdf2Sync, randomBytes } from 'node:crypto'
import readline from 'node:readline'

const limpiar = v => (v ?? '').replace(/\\n/g, '').trim()
const url = limpiar(process.env.TURSO_DATABASE_URL)
if (!url) { console.error('Falta TURSO_DATABASE_URL. Usa --env-file=.env.local'); process.exit(1) }
if (!process.stdin.isTTY) { console.error('Ejecutalo en una terminal.'); process.exit(1) }
const db = createClient({ url, authToken: limpiar(process.env.TURSO_AUTH_TOKEN) || undefined })

function preguntar(texto, oculto = false) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    rl.on('SIGINT', () => { console.log('\nCancelado.'); process.exit(1) })
    rl.question(texto, r => { rl.close(); if (oculto) process.stdout.write('\n'); resolve(r) })
    if (oculto) rl._writeToOutput = () => {}
  })
}

const { rows } = await db.execute('SELECT id, username, role FROM users WHERE active = 1 ORDER BY id')
console.log('Usuarios activos:')
rows.forEach(u => console.log(`  ${u.username} (${u.role})`))

const nombre = (await preguntar('Usuario a cambiar: ')).trim()
const user = rows.find(u => u.username === nombre)
if (!user) { console.error('Ese usuario no existe. No se cambio nada.'); process.exit(1) }

const clave = await preguntar('Clave nueva (no se ve al escribir): ', true)
if (clave.length < 14) { console.error('Usa minimo 14 caracteres. No se cambio nada.'); process.exit(1) }
if (clave !== await preguntar('Repite la clave: ', true)) { console.error('No coinciden. No se cambio nada.'); process.exit(1) }

// Mismo formato que hashPassword() en src/lib/auth.ts
const salt = randomBytes(16).toString('hex')
const hash = pbkdf2Sync(clave, salt, 10000, 64, 'sha512').toString('hex')
const r = await db.execute({ sql: 'UPDATE users SET password_hash = ? WHERE id = ?', args: [`${salt}:${hash}`, user.id] })
console.log(r.rowsAffected === 1 ? 'Listo: clave cambiada.' : 'No se cambio nada.')
process.exit(r.rowsAffected === 1 ? 0 : 1)
