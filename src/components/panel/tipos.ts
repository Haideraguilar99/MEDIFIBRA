export type Client = {
  id: number; name: string; email: string; phone: string; cellphone: string
  address: string; city: string; neighborhood: string; commune: string
  consumption_date: string; payment_date: string; plan: string; plan_value: number
  reference: string; status: string; classification: string; notes: string; created_at: string
  cedula: string; punto_referencia: string; foto_fachada: string
  telefono_alternativo: string; fecha_instalacion: string
  incluye_tv: number; dia_pago: string
  referido_nombre: string; referido_telefono: string
  puntos_tv: number
  ip_address: string
  suspension_reason: string
  precinto?: string
  ip_confirmada?: string | null; ip_confirmada_en?: string | null; ip_confirmada_por?: string | null
}
export type Stats = { total: number; active: number; suspended: number; monthly_income: number }
export type ClassStat = { classification: string; n: number }
export type Plan = { id: string; name: string; speed: number; value: number; color: string; label: string }
export type ReportData = {
  byMonth: { month: string; total: number; efectivo: number; transferencia: number; count: number }[]
  byMethod: { method: string; count: number; total: number }[]
}
export type TabKey = 'dashboard' | 'plans' | 'clients' | 'payments' | 'reports' | 'tecnicos' | 'resultados' | 'cobranzas' | 'sin_fecha' | 'suspendidos' | 'recoger' | 'precintos' | 'mapa' | 'depuracion' | 'solicitudes' | 'bitacora'
/** null = consultando; texto = por que fallo */
export type EstadoDatos = { ok: boolean | null; hora: string }
