// Prueba el motor de cobro sin tocar la base de datos.
// Uso, desde ~/medifibra:  npx tsx scripts/probar-motor.mts
import { addMonthsToPeriod, computeClassification, getCycleKey, bogotaToday, nextPeriodToPay, periodDueDate } from '../src/lib/classification'

let bien = 0
const fallas: string[] = []
const revisar = (nombre: string, da: unknown, debe: unknown) => { if (da === debe) bien++; else fallas.push(`${nombre}: dio ${da}, debe ser ${debe}`) }
const estado = (dia: string | null, lp: string | null, hoy: string, alta = '2026-01-02', actual = '') =>
  computeClassification({ currentClassification: actual, diaPago: dia, lastPaymentPeriod: lp, clientCreatedAt: alta, today: hoy }).classification

// ── Casos conocidos
revisar('dia 30 debe nov y paga 2-dic', nextPeriodToPay('30', '2026-10', null, '2026-12-02'), '2026-11')
revisar('dia 15 pago nov y paga 10-dic', nextPeriodToPay('15', '2026-11', null, '2026-12-10'), '2026-12')
revisar('atrasado desde septiembre', nextPeriodToPay('15', '2026-09', null, '2026-12-10'), '2026-10')
revisar('cambio de ano', nextPeriodToPay('5', '2026-12', null, '2027-01-03'), '2027-01')
revisar('sin dia de pago', nextPeriodToPay('', '2026-11', null, '2026-12-10'), null)
revisar('sin dia, estado', estado('', '2026-11', '2026-12-10'), 'SIN_FECHA')
revisar('cliente nuevo', estado('15', null, '2026-12-16', '2026-12-15 14:00:00'), 'AL_DIA')
revisar('nunca pago, dia 1 de mora', estado('15', null, '2026-12-16', '2026-12-10'), 'SUSPENDIDO')
revisar('nunca pago, primer dia de pago', estado('15', null, '2026-12-15', '2026-12-10'), 'PROXIMO_PAGAR')
revisar('nunca pago y debe otro mes, el dia de pago', estado('15', null, '2026-12-15', '2026-10-01'), 'SUSPENDIDO')
for (const p of ['NOVEDAD_PAGO', 'NO_PAGA_AUTORIZADO', 'RECOGER_EQUIPO', 'USUARIO_PERDIDO', 'INHABILITADO', 'RECORDAR_RECIBO'])
  revisar('protegido ' + p, estado('15', '2026-01', '2026-12-20', undefined, p), p)
revisar('11:30 p. m. en Bogota sigue siendo hoy', bogotaToday(new Date('2026-12-12T04:30:00Z')).getDate(), 11)

// ── Simulacion: cada dia de dos anos, para cada dia de pago y varios atrasos
const texto = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
for (const dia of [1, 5, 12, 15, 20, 25, 30, 31]) {
  for (let n = 0; n < 730; n++) {
    const hoy = new Date(2026, 6, 1 + n), h = texto(hoy)
    for (let atraso = -2; atraso <= 4; atraso++) {
      const lp = addMonthsToPeriod(getCycleKey(dia, hoy), -atraso)
      const ciclo = addMonthsToPeriod(lp, 1)
      const mora = Math.round((hoy.getTime() - periodDueDate(ciclo, dia).getTime()) / 86_400_000)
      const debe = mora >= 60 ? 'RECOGER_EQUIPO' : mora >= 4 ? 'SUSPENDIDO' : mora >= 1 ? 'SUSPENDIDO_TEMP' : mora >= -3 ? 'PROXIMO_PAGAR' : 'AL_DIA'
      revisar(`dia ${dia}, pago ${lp}, hoy ${h}`, estado(String(dia), lp, h), debe)
      revisar(`ciclo dia ${dia}, pago ${lp}, hoy ${h}`, nextPeriodToPay(String(dia), lp, null, h), ciclo)
    }
    // Quien nunca ha pagado y ya debe, no sale de SUSPENDIDO ningun dia
    revisar(`nunca pago, dia ${dia}, hoy ${h}`, estado(String(dia), null, h, '2026-01-02'), 'SUSPENDIDO')
  }
}
console.log(`${bien} comprobaciones correctas, ${fallas.length} fallas`)
fallas.slice(0, 20).forEach(f => console.log('  ' + f))
process.exit(fallas.length ? 1 : 0)
