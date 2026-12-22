// Muestra que estados cambiaria el motor en los clientes reales. SOLO LEE: no modifica nada.
// Uso, desde ~/medifibra:  npx tsx --env-file=.env.local scripts/simular-cron.mts
import { reclasificarActivos } from '../src/lib/reclasificar'

const r = await reclasificarActivos(true)
console.log(`\nClientes activos: ${r.total}. Con estado protegido: ${r.protegidos}. Cambiarian: ${r.cambios.length}. Errores: ${r.errores.length}\n`)
console.log('Cambios por tipo:', Object.keys(r.transiciones).length ? '' : 'ninguno')
for (const [t, n] of Object.entries(r.transiciones)) console.log(`  ${t}: ${n}`)
console.log('\nAsi quedarian los activos:')
for (const [e, n] of Object.entries(r.estadoFinal).sort((a, b) => b[1] - a[1])) console.log(`  ${e}: ${n}`)
r.errores.forEach(e => console.log('  ERROR', e))
console.log('\nSimulacion terminada. No se modifico nada.')
process.exit(0)
