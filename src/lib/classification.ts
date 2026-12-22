// ============================================================
// MEDIFIBRA — Motor de Clasificacion de Cartera v11.1
// Fuente de verdad unica para frontend, backend y cron.
// CICLO: basado en payments.period (YYYY-MM)
//
// v11.0 (01-dic-2026) — REESCRITURA DE LA LOGICA DE MORA
//   FIX CRITICO: la mora se mide contra el vencimiento del CICLO VIGENTE
//     (o del primer ciclo impago), NO contra el dia de pago del mes en curso.
//     El bug de v10.x dejaba AL_DIA de forma permanente a todo cliente sin
//     pagos registrados: daysSinceDue era negativo casi todo el mes.
//   FIX: el proximo vencimiento se calcula desde lastPaymentPeriod + 1 mes.
//     Antes se calculaba desde el mes en curso y devolvia PROXIMO_PAGAR
//     justo despues de registrar un pago (origen del parche paid->AL_DIA).
//   FIX: "hoy" se calcula siempre en America/Bogota (UTC-5). Vercel corre
//     en UTC y desfasaba los limites D-3 y D+4 despues de las 7pm.
//   REGLA: RECOGER_EQUIPO a los 60 dias de mora (antes 30).
//   REGLA: gracia D+1..D+3 (SUSPENDIDO_TEMP), suspension directa en D+4.
//   Soporta cualquier dia_pago de 1 a 31 (1, 5, 12, 15, 20, 25, 30).
// ============================================================

export const CLASSIFICATIONS = [
  'AL_DIA',
  'PROXIMO_PAGAR',
  'RECORDAR_RECIBO',
  'NOVEDAD_PAGO',
  'NO_PAGA_AUTORIZADO',
  'SUSPENDIDO_TEMP',
  'SUSPENDIDO',
  'RECOGER_EQUIPO',
  'USUARIO_PERDIDO',
  'SIN_FECHA',
  'INHABILITADO',
] as const

export type Classification = (typeof CLASSIFICATIONS)[number]

export const CLASS_CONFIG: Record<
  Classification,
  { bg: string; text: string; border: string; label: string }
> = {
  AL_DIA:             { bg: '#0a1f14', text: '#6ee7b7',border:'#047857', label: 'Al día'               },
  PROXIMO_PAGAR:      { bg: '#1c1008', text: '#fb923c',border:'#9a3412', label: 'Próximo a pagar'      },
  RECORDAR_RECIBO:    { bg: '#1a1500', text: '#fbbf24',border:'#92400e', label: 'Enviar recibo'        },
  NOVEDAD_PAGO:       { bg: '#150d24', text: '#a78bfa',border:'#5b21b6', label: 'Novedad de pago'      },
  NO_PAGA_AUTORIZADO: { bg: '#071820', text: '#5eead4',border:'#0f766e', label: 'No paga - autorizado' },
  SUSPENDIDO_TEMP:    { bg: '#0f1723', text: '#94a3b8',border:'#334155', label: 'Suspendido temporal'  },
  SUSPENDIDO:         { bg: '#1c1714', text: '#d6bcaa',border:'#78716c', label: 'Suspendido'           },
  RECOGER_EQUIPO:     { bg: '#1a0808', text: '#fca5a5',border:'#991b1b', label: 'Recoger equipo'       },
  USUARIO_PERDIDO:    { bg: '#111827', text: '#6b7280',border:'#374151', label: 'Usuario perdido'      },
  SIN_FECHA:          { bg: '#0d1a2e', text: '#60a5fa',border:'#1d4ed8', label: 'Sin fecha'            },
  INHABILITADO:       { bg: '#1a0a1a', text: '#e879f9',border:'#86198f', label: 'Inhabilitado'         },
}

export const PROTECTED_CLASSIFICATIONS: ReadonlySet<string> = new Set([
  'NOVEDAD_PAGO',
  'NO_PAGA_AUTORIZADO',
  'RECOGER_EQUIPO',
  'USUARIO_PERDIDO',
  'INHABILITADO',
  'RECORDAR_RECIBO',
])

// ── Parametros de negocio — unico lugar donde se cambian ─────────────────
export const DIAS_AVISO_PREVIO     = 3   // PROXIMO_PAGAR desde D-3
export const MORA_GRACIA_DESDE     = 1   // SUSPENDIDO_TEMP desde D+1
export const MORA_SUSPENDIDO       = 4   // SUSPENDIDO desde D+4 (directo)
export const MORA_RECOGER_EQUIPO   = 60  // RECOGER_EQUIPO desde D+60
export const DIAS_PAGO_VALIDOS: ReadonlyArray<string> = ['1','5','12','15','20','25','30']

export function isDiaPagoValido(d: string | null | undefined): boolean {
  if (d == null) return false
  return DIAS_PAGO_VALIDOS.indexOf(String(d).trim()) >= 0
}

export function getCC(cls: string) {
  return (
    CLASS_CONFIG[cls as Classification] ?? {
      bg: '#111827', text: '#6b7280', border: '#374151', label:cls || 'Sin estado',
    }
  )
}

export function isProtected(cls: string): boolean {
  return PROTECTED_CLASSIFICATIONS.has(cls)
}

// ── Utilidades de fecha ──────────────────────────────────────────────────
const MS_DIA = 86_400_000
const BOGOTA_OFFSET_MS = 5 * 3_600_000  // UTC-5, Colombia no tiene horario de verano

function lastDayOf(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate()
}

function clampPayDay(payDay: number, year: number, month0: number): number {
  return Math.min(payDay, lastDayOf(year, month0))
}

function atMidnight(year: number, month0: number, day: number): Date {
  const d = new Date(year, month0, day)
  d.setHours(0, 0, 0, 0)
  return d
}

function fmt(d: Date): string {
  return String(d.getFullYear()) + '-' +
         String(d.getMonth() + 1).padStart(2, '0') + '-' +
         String(d.getDate()).padStart(2, '0')
}

function diffDays(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / MS_DIA)
}

/** Fecha calendario de hoy en Bogota, como Date a medianoche local. */
export function bogotaToday(base?: Date | string): Date {
  if (typeof base === 'string') {
    const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})/.exec(base.trim())
    if (m) return atMidnight(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    return bogotaToday(new Date(base))
  }
  const now = base ? new Date(base) : new Date()
  const bog = new Date(now.getTime() - BOGOTA_OFFSET_MS)
  return atMidnight(bog.getUTCFullYear(), bog.getUTCMonth(), bog.getUTCDate())
}

function parseDateOnly(s: string | null | undefined): Date | null {
  if (s == null) return null
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})/.exec(String(s).trim())
  if (m) return atMidnight(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const d = new Date(String(s))
  if (Number.isNaN(d.getTime())) return null
  return atMidnight(d.getFullYear(), d.getMonth(), d.getDate())
}

function normalizePeriod(p: string | null | undefined): string | null {
  if (p == null) return null
  const s = String(p).trim()
  return /^[0-9]{4}-[0-9]{2}$/.test(s) ? s : null
}

/** Suma n meses a un periodo YYYY-MM. */
export function addMonthsToPeriod(period: string, n: number): string {
  const parts = period.split('-').map(Number)
  const total = parts[0] * 12 + (parts[1] - 1) + n
  const y = Math.floor(total / 12)
  const m = total - y * 12
  return String(y) + '-' + String(m + 1).padStart(2, '0')
}

/** Fecha de vencimiento del periodo YYYY-MM para un dia de pago dado. */
export function periodDueDate(period: string, payDay: number): Date {
  const parts = period.split('-').map(Number)
  const y = parts[0]
  const m0 = parts[1] - 1
  return atMidnight(y, m0, clampPayDay(payDay, y, m0))
}

/** Ciclo vigente: ultimo periodo cuyo vencimiento ya paso o es hoy. */
export function getCycleKey(payDay: number, today: Date): string {
  const y = today.getFullYear()
  const m = today.getMonth()
  const d = today.getDate()
  if (d >= clampPayDay(payDay, y, m)) {
    return String(y) + '-' + String(m + 1).padStart(2, '0')
  }
  const prevM = m === 0 ? 11 : m - 1
  const prevY = m === 0 ? y - 1 : y
  return String(prevY) + '-' + String(prevM + 1).padStart(2, '0')
}

export interface ClassificationInput {
  currentClassification: string
  diaPago: string | null | undefined
  lastPaymentPeriod: string | null | undefined
  clientCreatedAt: string | null | undefined
  /** Instante crudo. NO pasar con setHours(0,0,0,0): el motor normaliza a Bogota. */
  today?: Date | string
}

export interface ClassificationResult {
  classification: string
  reason: string
}

/** Escala unica de mora. moraDays > 0 = dias transcurridos desde el vencimiento. */
function fromMora(moraDays: number, payDay: number, ctx: string, conGracia: boolean = true): ClassificationResult {
  if (moraDays >= MORA_RECOGER_EQUIPO) {
    return {
      classification: 'RECOGER_EQUIPO',
      reason: moraDays + ' dias de mora (limite ' + MORA_RECOGER_EQUIPO + ') — generar orden de retiro. ' + ctx,
    }
  }
  if (moraDays >= MORA_SUSPENDIDO) {
    return {
      classification: 'SUSPENDIDO',
      reason: moraDays + ' dias de mora — suspension (dia de pago ' + payDay + '). ' + ctx,
    }
  }
  if (moraDays >= MORA_GRACIA_DESDE) {
    // v11.1: los dias de gracia son para quien tiene historial de pagos.
    // Un cliente sin ningun pago registrado pasa a SUSPENDIDO directo, sin gracia.
    if (conGracia === false) {
      return {
        classification: 'SUSPENDIDO',
        reason: moraDays + ' dia(s) de mora y sin ningun pago registrado, suspension sin gracia (dia ' + payDay + '). ' + ctx,
      }
    }
    return {
      classification: 'SUSPENDIDO_TEMP',
      reason: moraDays + ' dia(s) de mora — gracia, quedan ' + (MORA_SUSPENDIDO - moraDays) + ' dia(s). ' + ctx,
    }
  }
  if (moraDays >= -DIAS_AVISO_PREVIO) {
    return {
      classification: 'PROXIMO_PAGAR',
      reason: 'vence en ' + (-moraDays) + ' dia(s) — aviso preventivo. ' + ctx,
    }
  }
  return {
    classification: 'AL_DIA',
    reason: 'faltan ' + (-moraDays) + ' dias para el vencimiento. ' + ctx,
  }
}

export function computeClassification(input: ClassificationInput): ClassificationResult {
  const current = String(input.currentClassification ?? '')

  if (isProtected(current)) {
    return { classification: current, reason: 'estado protegido — sin cambio' }
  }

  const raw = input.diaPago == null ? '' : String(input.diaPago).trim()
  const payDay = parseInt(raw, 10)
  if (raw === '' || Number.isNaN(payDay) || payDay < 1 || payDay > 31) {
    return { classification: 'SIN_FECHA', reason: 'dia_pago ausente o invalido' }
  }

  const today    = bogotaToday(input.today)
  const cycleKey = getCycleKey(payDay, today)
  const cycleDue = periodDueDate(cycleKey, payDay)
  const lp       = normalizePeriod(input.lastPaymentPeriod)

  // CASO 1 — sin ningun pago registrado
  if (lp === null) {
    const created = parseDateOnly(input.clientCreatedAt)
    if (created !== null && created.getTime() >= cycleDue.getTime()) {
      return {
        classification: 'AL_DIA',
        reason: 'cliente nuevo (alta ' + fmt(created) + ') — primer cobro ciclo ' +
                addMonthsToPeriod(cycleKey, 1) + ' (dia ' + payDay + ')',
      }
    }
    // v11.3: quien nunca ha pagado y ya debia el ciclo anterior sigue SUSPENDIDO el
    // dia de pago. Antes volvia a PROXIMO_PAGAR ese dia y a SUSPENDIDO al siguiente.
    const prevDue = periodDueDate(addMonthsToPeriod(cycleKey, -1), payDay)
    if (diffDays(today, cycleDue) === 0 && created !== null && created.getTime() < prevDue.getTime()) {
      return {
        classification: 'SUSPENDIDO',
        reason: 'sin ningun pago registrado y debe desde antes del ' + fmt(prevDue) + ' (dia ' + payDay + ')',
      }
    }
    return fromMora(
      diffDays(today, cycleDue),
      payDay,
      'sin pago registrado — ciclo ' + cycleKey + ' vencio ' + fmt(cycleDue),
      false,
    )
  }

  // CASO 2 — el ultimo pago cubre el ciclo vigente o un ciclo futuro (adelantado)
  if (lp >= cycleKey) {
    const nextPeriod = addMonthsToPeriod(lp, 1)
    const nextDue    = periodDueDate(nextPeriod, payDay)
    const daysUntil  = diffDays(nextDue, today)

    if (daysUntil <= 0) {
      return fromMora(
        -daysUntil,
        payDay,
        'ultimo pago ciclo ' + lp + ' — ciclo ' + nextPeriod + ' vencio ' + fmt(nextDue),
      )
    }
    if (daysUntil <= DIAS_AVISO_PREVIO) {
      return {
        classification: 'PROXIMO_PAGAR',
        reason: 'pago ciclo ' + lp + ' — ciclo ' + nextPeriod + ' vence en ' +
                daysUntil + ' dia(s) (' + fmt(nextDue) + ')',
      }
    }
    return {
      classification: 'AL_DIA',
      reason: 'pago ciclo ' + lp + ' — ciclo ' + nextPeriod + ' vence en ' +
              daysUntil + ' dias (' + fmt(nextDue) + ')',
    }
  }

  // CASO 3 — pago atrasado: mora desde el vencimiento del primer ciclo impago
  const firstUnpaid = addMonthsToPeriod(lp, 1)
  const unpaidDue   = periodDueDate(firstUnpaid, payDay)
  return fromMora(
    diffDays(today, unpaidDue),
    payDay,
    'ultimo pago ciclo ' + lp + ' — ciclo ' + firstUnpaid + ' vencio ' + fmt(unpaidDue),
  )
}

export function computeAutoClassification(
  currentClassification: string,
  diaPago: string,
  lastPaymentPeriod: string | null,
  clientCreatedAt: string | null,
): string {
  return computeClassification({
    currentClassification,
    diaPago,
    lastPaymentPeriod,
    clientCreatedAt,
  }).classification
}

// ── v11.2 (13-dic-2026) — Ciclo que cubre un pago nuevo ─────────────────────
// Regla de negocio: cada pago cubre el PRIMER ciclo impago del cliente.
//   - Con historial: ultimo periodo pagado + 1 mes.
//     Dia 30 que debe noviembre y paga el 2-dic  -> 2026-11
//     Dia 15 que ya pago noviembre y paga el 10-dic -> 2026-12
//   - Sin historial: ciclo vigente; si el cliente se creo despues de ese
//     vencimiento, el siguiente ciclo (su primer cobro).
// Retorna null si dia_pago es invalido (el llamador decide el fallback).
export function nextPeriodToPay(
  diaPago: string | null | undefined,
  lastPaymentPeriod: string | null | undefined,
  clientCreatedAt: string | null | undefined,
  today?: Date | string,
): string | null {
  const raw = diaPago == null ? '' : String(diaPago).trim()
  const payDay = parseInt(raw, 10)
  if (raw === '' || Number.isNaN(payDay) || payDay < 1 || payDay > 31) return null
  const lp = normalizePeriod(lastPaymentPeriod)
  if (lp !== null) return addMonthsToPeriod(lp, 1)
  const t        = bogotaToday(today)
  const cycleKey = getCycleKey(payDay, t)
  const cycleDue = periodDueDate(cycleKey, payDay)
  const created  = parseDateOnly(clientCreatedAt)
  if (created !== null && created.getTime() >= cycleDue.getTime()) {
    return addMonthsToPeriod(cycleKey, 1)
  }
  return cycleKey
}
