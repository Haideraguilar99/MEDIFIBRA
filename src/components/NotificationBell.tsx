'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import toast from 'react-hot-toast'
import { Bell, BellRing, CheckCircle, History, RefreshCw, X } from 'lucide-react'
import { Aviso, bIcono, bPrimario, bSecundario, foco, mensajeDe } from '@/components/cajas/ui'
import { Vacio } from '@/components/panel/ui'
import { FilaMovimiento } from '@/components/panel/FilaMovimiento'
import type { Movimientos } from '@/components/panel/useMovimientos'

type UpcomingClient = {
  id: number
  name: string
  cellphone: string
  phone: string
  plan: string
  plan_value: number
  dia_pago: string
  paymentDay: number
  daysUntilPayment: number
  neighborhood: string
  address: string
  status: string
  classification: string
}

function formatCOP(n: number | string): string {
  return '$' + Number(n).toLocaleString('es-CO')
}

function playChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const notes = [659.25, 987.77]
    notes.forEach((freq, i) => {
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = freq
      const t = ctx.currentTime + i * 0.16
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.22, t + 0.06)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65)
      osc.start(t)
      osc.stop(t + 0.7)
    })
  } catch { /* sin Web Audio API */ }
}

const VENCE = ['Vencen hoy', 'Vencen mañana', 'Vencen en 2 días', 'Vencen en 3 días', 'Vencen en 4 días', 'Vencen en 5 días']

const AVISOS = {
  consultando: '', activos: 'Este equipo recibe avisos aunque el panel esté cerrado.', inactivos: 'Active los avisos para enterarse al momento, aunque el panel esté cerrado.',
  bloqueados: 'El navegador tiene bloqueados los avisos. Toque el candado junto a la dirección, permita las notificaciones y recargue la página.',
  no_soportado: 'Este navegador no admite avisos. En iPhone, primero agregue el panel a la pantalla de inicio.',
}

export default function NotificationBell({ mov, irCobranzas, irBitacora }: { mov: Movimientos; irCobranzas: () => void; irBitacora: () => void }) {
  const [vista, setVista] = useState<'movimientos' | 'pagos'>('movimientos')
  const [sinLeerAlAbrir, setSinLeerAlAbrir] = useState(0)
  const [activando, setActivando] = useState(false)
  const [errorAvisos, setErrorAvisos] = useState('')
  const [open,     setOpen]     = useState(false)
  const [clients,  setClients]  = useState<UpcomingClient[]>([])
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState<string | null>(null)
  const previos = useRef(mov.sinLeer)

  const fetchUpcoming = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/notifications/upcoming-payments', { cache: 'no-store', credentials: 'include' })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const data = await res.json()
      const incoming: UpcomingClient[] = data.clients ?? []
      setClients(incoming)
    } catch (err) {
      console.error('[NotificationBell]', err)
      setError('No se pudo cargar. Verifique la conexión.')
    } finally {
      setLoading(false)
    }
  }, [])

  // Los vencimientos solo cambian con un movimiento o al cambiar el dia (el cron deja uno).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado cambia al llegar la respuesta
    void fetchUpcoming(true)
  }, [fetchUpcoming, mov.version])
  useEffect(() => {
    if (mov.sinLeer > previos.current) playChime()
    previos.current = mov.sinLeer
  }, [mov.sinLeer])

  const cerrar = () => setOpen(false)
  const abrir = () => {
    if (open) { cerrar(); return }
    setSinLeerAlAbrir(mov.leido); mov.marcarLeidos(); toast.remove(); setOpen(true)
    void mov.revisar()
  }
  const activar = async () => {
    setActivando(true); setErrorAvisos('')
    try { await mov.activarAvisos() } catch (e) { setErrorAvisos(mensajeDe(e)) } finally { setActivando(false) }
  }

  const totalCount  = clients.length
  const groupedDays = [0, 1, 2, 3, 4, 5].filter(d => clients.some(c => c.daysUntilPayment === d))

  return (
    <div className="relative">
      <button type="button" onClick={abrir} aria-label={`Movimientos y avisos: ${mov.sinLeer} sin leer`} aria-expanded={open} title="Movimientos y avisos" className={`${bIcono} relative`}>
        <Bell className="size-[18px]" />
        {mov.sinLeer > 0 && <span className="absolute -right-1 -top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-[#c9302c] px-1 text-[11px] font-bold leading-none tabular-nums text-white">{mov.sinLeer >= 30 ? '30+' : mov.sinLeer}</span>}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={cerrar} />
          <div className="mf-ventana fixed right-3 top-[4.4rem] z-50 flex max-h-[80dvh] w-[min(26rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] shadow-[var(--c-sg)]">
            <div className="flex items-center gap-1 border-b border-[var(--c-b)] py-2 pl-2 pr-2">
              <div role="group" aria-label="Vistas" className="flex min-w-0 flex-1 gap-1">
                {([['movimientos', 'Movimientos'], ['pagos', `Por vencer (${totalCount})`]] as const).map(([k, t]) => (
                  <button key={k} type="button" aria-pressed={vista === k} onClick={() => setVista(k)} className={`h-9 cursor-pointer whitespace-nowrap rounded-lg px-3 text-[14.5px] font-semibold transition-colors ${foco} ${vista === k ? 'bg-[var(--c-ps)] text-[var(--c-pt)]' : 'text-[var(--c-m)] hover:bg-[var(--c-s2)]'}`}>{t}</button>
                ))}
              </div>
              <button type="button" aria-label="Actualizar" title="Actualizar" disabled={loading} onClick={() => { void mov.revisar(); void fetchUpcoming() }} className={bIcono}><RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} /></button>
              <button type="button" aria-label="Cerrar" onClick={cerrar} className={bIcono}><X className="size-4" /></button>
            </div>

            {vista === 'movimientos' ? (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {mov.error && <div className="p-3"><Aviso>{mov.error} Se intentará de nuevo.</Aviso></div>}
                  {!mov.error && !mov.movimientos.length && <Vacio icono={History} titulo="Aún no hay movimientos" detalle="Los pagos, órdenes, cajas y solicitudes aparecerán aquí." />}
                  <ul className="divide-y divide-[var(--c-b)]">
                    {mov.movimientos.slice(0, 30).map(m => <li key={m.id} className="flex items-start gap-3 px-4 py-2.5"><FilaMovimiento m={m} nuevo={m.id > sinLeerAlAbrir && !m.propio} /></li>)}
                  </ul>
                </div>
                <div className="space-y-2.5 border-t border-[var(--c-b)] p-3">
                  {AVISOS[mov.avisos] && <p role="status" className="flex items-start gap-2 text-[14px] text-[var(--c-m)]"><BellRing aria-hidden className={`mt-0.5 size-4 shrink-0 ${mov.avisos === 'activos' ? 'text-[var(--c-ok)]' : ''}`} />{AVISOS[mov.avisos]}</p>}
                  {errorAvisos && <Aviso>{errorAvisos}</Aviso>}
                  <div className="flex gap-2">
                    {mov.avisos === 'inactivos' && <button type="button" className={`${bPrimario} flex-1`} disabled={activando} onClick={() => void activar()}>{activando ? 'Activando' : 'Activar avisos'}</button>}
                    <button type="button" className={`${bSecundario} flex-1`} onClick={() => { cerrar(); irBitacora() }}>Ver bitácora</button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto">
              {error && <div className="p-3"><Aviso>{error}</Aviso></div>}
              {!loading && !error && totalCount === 0 && <Vacio icono={CheckCircle} titulo="Todo en orden" detalle="Nadie vence en los próximos 5 días." />}
              {loading && clients.length === 0 && <div className="space-y-2 p-4">{[1, 2, 3].map(i => <div key={i} className="mf-esqueleto h-9" />)}</div>}
              {groupedDays.map(days => {
                const group = clients.filter(c => c.daysUntilPayment === days)
                return (
                  <section key={days}>
                    <h4 className={`sticky top-0 flex justify-between border-b border-[var(--c-b)] bg-[var(--c-s2)] px-4 py-1.5 text-[13.5px] font-semibold ${days < 2 ? 'text-[var(--c-er)]' : 'text-[var(--c-av)]'}`}><span>{VENCE[days]}</span><span className="tabular-nums">{group.length}</span></h4>
                    <ul className="divide-y divide-[var(--c-b)] border-b border-[var(--c-b)] last:border-0">
                      {group.map(c => (
                        <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-2 text-[15px]">
                          <span className="min-w-0"><b className="block truncate font-semibold">{c.name}</b><span className="block truncate text-[13.5px] text-[var(--c-m)]">{c.plan}, {c.cellphone || c.phone || 'sin celular'}</span></span>
                          <b className="shrink-0 tabular-nums">{formatCOP(c.plan_value)}</b>
                        </li>
                      ))}
                    </ul>
                  </section>
                )
              })}
            </div>
            {totalCount > 0 && <div className="border-t border-[var(--c-b)] p-3"><button type="button" onClick={() => { cerrar(); irCobranzas() }} className={`${bPrimario} w-full`}>Ir a Cobranzas</button></div>}
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
