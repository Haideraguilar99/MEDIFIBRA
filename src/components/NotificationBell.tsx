'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Bell, CheckCircle, RefreshCw, X } from 'lucide-react'
import { Aviso, bIcono, bPrimario } from '@/components/cajas/ui'
import { Vacio } from '@/components/panel/ui'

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
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 523.25, 659.25]
    notes.forEach((freq, i) => {
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = freq
      const t = ctx.currentTime + i * 0.28
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.22, t + 0.06)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65)
      osc.start(t)
      osc.stop(t + 0.7)
    })
  } catch { /* sin Web Audio API */ }
}

const VENCE = ['Vencen hoy', 'Vencen mañana', 'Vencen en 2 días', 'Vencen en 3 días', 'Vencen en 4 días', 'Vencen en 5 días']

export default function NotificationBell({ onGoToCobros }: { onGoToCobros?: () => void }) {
  const [open,     setOpen]     = useState(false)
  const [clients,  setClients]  = useState<UpcomingClient[]>([])
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState<string | null>(null)
  const prevCountRef = useRef<number>(-1)
  const firstLoad    = useRef(true)

  const fetchUpcoming = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/notifications/upcoming-payments', { cache: 'no-store', credentials: 'include' })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const data = await res.json()
      const incoming: UpcomingClient[] = data.clients ?? []
      setClients(incoming)
      const newCount = incoming.length
      if (firstLoad.current) {
        if (newCount > 0) playChime()
        firstLoad.current = false
      } else if (newCount > prevCountRef.current && prevCountRef.current >= 0) {
        playChime()
      }
      prevCountRef.current = newCount
    } catch (err) {
      console.error('[NotificationBell]', err)
      setError('No se pudo cargar. Verifique la conexión.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUpcoming()
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return
      fetchUpcoming(true)
    }, 5 * 60 * 1000)
    const onVisible = () => { if (document.visibilityState === 'visible') fetchUpcoming(true) }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [fetchUpcoming])

  const handleToggle = () => {
    setOpen(o => {
      if (!o) fetchUpcoming()
      return !o
    })
  }

  const handleIrCobros = () => {
    setOpen(false)
    if (onGoToCobros) onGoToCobros()
  }

  const totalCount  = clients.length
  const badgeLabel  = totalCount > 99 ? '99+' : String(totalCount)
  const groupedDays = [0, 1, 2, 3, 4, 5].filter(d => clients.some(c => c.daysUntilPayment === d))

  return (
    <div className="relative">
      <button type="button" onClick={handleToggle} aria-label={'Recordatorios de pago: ' + totalCount} aria-expanded={open} title="Próximos a pagar" className={`${bIcono} relative`}>
        <Bell className="size-[18px]" />
        {totalCount > 0 && <span className="absolute -right-1 -top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-[#c9302c] px-1 text-[11px] font-bold leading-none tabular-nums text-white">{badgeLabel}</span>}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="mf-ventana fixed right-3 top-[4.4rem] z-50 flex max-h-[80dvh] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] shadow-[var(--c-sg)]">
            <div className="flex items-center gap-1 border-b border-[var(--c-b)] py-2.5 pl-4 pr-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-[16px] font-bold">Próximos a pagar</h3>
                <p role="status" className="text-[13.5px] text-[var(--c-m)]">{loading ? 'Actualizando' : `${totalCount} ${totalCount === 1 ? 'cliente' : 'clientes'} en los próximos 5 días`}</p>
              </div>
              <button type="button" aria-label="Actualizar" title="Actualizar" disabled={loading} onClick={() => fetchUpcoming()} className={bIcono}><RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} /></button>
              <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)} className={bIcono}><X className="size-4" /></button>
            </div>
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
            {totalCount > 0 && <div className="border-t border-[var(--c-b)] p-3"><button type="button" onClick={handleIrCobros} className={`${bPrimario} w-full`}>Ir a Cobranzas</button></div>}
          </div>
        </>
      )}
    </div>
  )
}
