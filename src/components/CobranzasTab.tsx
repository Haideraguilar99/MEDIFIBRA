'use client'
import { useEffect, useState, useCallback } from 'react'
import { CheckCircle, ChevronDown, ChevronRight, Phone, FileText, AlertTriangle, Clock, Copy } from 'lucide-react'
import { nombreLimpio } from '@/lib/wa-templates'

type CobranzaClient = {
  id: number
  name: string
  cellphone: string
  plan: string
  plan_value: number
  classification: string
  dia_pago: string
  incluye_tv: number
  puntos_tv: number
  cobro_enviado_at?: string
  has_invoice?: number
}

// Días reales de la BD — en orden numérico
const DIAS = ['1', '5', '12', '15', '20', '25', '30']

const EMPRESA  = 'Medifibra S.A.S'
const WA       = '333 728 8745'
const CUENTA   = '00995202514'


function fmt(v: number) { return '$' + v.toLocaleString('es-CO') }

function hoursAgo(iso: string): number {
  return (Date.now() - new Date(iso + (iso.endsWith('Z') ? '' : 'Z')).getTime()) / 3_600_000
}

function getCurrentPeriod(): string {
  const n = new Date()
  return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0')
}

function buildMensaje(c: CobranzaClient, linkFactura: string): string {
  const nombre = nombreLimpio(c.name)
  const monto  = fmt(c.plan_value)
  const tv     = c.incluye_tv > 0
  const puntos = c.puntos_tv || 0
  const suspendido = c.classification === 'SUSPENDIDO'

  const partes: string[] = [
    `*${EMPRESA.toUpperCase()}* | ${suspendido ? 'Aviso de suspension' : 'Recordatorio de pago'}`,
    '',
    `Hola ${nombre},`,
    '',
  ]

  if (suspendido) {
    partes.push(
      'Tu servicio de internet se encuentra *suspendido* por falta de pago. Para restablecer la conexion es necesario ponerse al dia.',
      '',
      `*Plan:* ${c.plan}`,
    )
    if (tv) {
      partes.push(`*MediTV:* incluido (${puntos} punto${puntos !== 1 ? 's' : ''} TV)`)
    }
    partes.push(
      `*Valor a pagar:* ${monto}`,
      '*Costo de reconexion:* $10.000',
      '',
      'El costo de reconexion se aplica una sola vez y evita tramites adicionales para restablecer el servicio. Realizando tu pago hoy puedes evitarlo.',
      '',
      `*Ver factura:* ${linkFactura}`,
      '',
      '*Medios de pago:*',
      `  • Bancolombia Ahorros: ${CUENTA}`,
      '  • Nequi: 3015080961',
      '  • Efectivo: comunicate con nosotros',
      '',
      'Envianos el comprobante a este WhatsApp para gestionar tu reconexion a la mayor brevedad.'
    )
  } else {
    partes.push(
      'Te informamos que tu fecha de pago se acerca. A continuacion el detalle de tu servicio:',
      '',
      `*Plan:* ${c.plan}`,
    )
    if (tv) {
      partes.push(`*MediTV:* incluido (${puntos} punto${puntos !== 1 ? 's' : ''} TV)`)
    }
    partes.push(
      `*Fecha de pago:* dia ${c.dia_pago} de cada mes`,
      `*Valor a pagar:* ${monto}`,
      '',
      `*Ver factura:* ${linkFactura}`,
      '',
      '*Medios de pago:*',
      `  • Bancolombia Ahorros: ${CUENTA}`,
      '  • Nequi: 3015080961',
      '  • Efectivo: comunicate con nosotros',
      '',
      'Envianos el comprobante a este WhatsApp una vez realices el pago.'
    )
  }

  partes.push('', `${EMPRESA} | ${WA}`)
  return partes.join('\n')
}

// Badge de clasificación
function ClaseBadge({ cls }: { cls: string }) {
  if (cls === 'SUSPENDIDO') return (
    <span className='text-sm px-2 py-0.5 rounded-full font-semibold flex items-center gap-1'
      style={{ backgroundColor: 'var(--c-ers)', color: 'var(--c-er)' }}>
      <AlertTriangle className='w-3 h-3' />Suspendido
    </span>
  )
  if (cls === 'SUSPENDIDO_TEMP') return (
    <span className='text-sm px-2 py-0.5 rounded-full font-semibold flex items-center gap-1'
      style={{ backgroundColor: 'var(--c-ers)', color: 'var(--c-er)' }}>
      <AlertTriangle className='w-3 h-3' />Suspendido Temp
    </span>
  )
  return (
    <span className='text-sm px-2 py-0.5 rounded-full font-semibold flex items-center gap-1'
      style={{ backgroundColor: 'var(--c-avs)', color: 'var(--c-av)' }}>
      <Clock className='w-3 h-3' />Próximo a pagar
    </span>
  )
}

export default function CobranzasTab({
  BG, CARD, BORDER, TEXT, MUTED,
}: {
  BG: string; CARD: string; CARD2?: string; BORDER: string; TEXT: string; MUTED: string
}) {
  const [clients,   setClients]   = useState<CobranzaClient[]>([])
  const [loading,   setLoading]   = useState(true)
  const [error,     setError]     = useState('')
  const [copiado,   setCopiado]   = useState<number | null>(null)
  const [sending,   setSending]   = useState<number | null>(null)
  const [cobradoTs, setCobradoTs] = useState<Record<number, string>>({})
  const [enviadoTs, setEnviadoTs] = useState<Record<number, string>>({})
  const [openDias,  setOpenDias]  = useState<Record<string, boolean>>({})
  const period = getCurrentPeriod()

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [rc, rf] = await Promise.all([
        fetch('/api/cobros'),
        fetch(`/api/facturas-pendientes?period=${getCurrentPeriod()}`),
      ])
      if (!rc.ok || !rf.ok) throw new Error(`HTTP ${rc.status}/${rf.status}`)
      const dc = await rc.json()
      const df = await rf.json()

      const cobros: CobranzaClient[] = dc.clients || []
      const factMap: Record<number, number> = {}
      ;(df.clients || []).forEach((f: { id: number; has_invoice: number }) => {
        factMap[f.id] = f.has_invoice
      })

      const merged = cobros.map(c => ({ ...c, has_invoice: factMap[c.id] ?? 0 }))
      setClients(merged)

      // Marcar enviados recientes
      const ts: Record<number, string> = {}
      merged.forEach(c => {
        if (c.cobro_enviado_at && hoursAgo(c.cobro_enviado_at) < 12) {
          ts[c.id] = c.cobro_enviado_at
        }
      })
      setCobradoTs(ts)

      // Abrir automáticamente todas las pestañas que tengan clientes
      const open: Record<string, boolean> = {}
      DIAS.forEach(d => {
        const tieneClientes = merged.some(c => c.dia_pago === d)
        open[d] = tieneClientes
      })
      setOpenDias(open)
    } catch (e) {
      console.error('[CobranzasTab] error cargando:', e)
      setError('No se pudieron cargar las cobranzas. Revise la conexión e intente de nuevo.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const toggleDia = (dia: string) => {
    setOpenDias(prev => ({ ...prev, [dia]: !prev[dia] }))
  }

  const generarFactura = async (c: CobranzaClient): Promise<string | null> => {
    try {
      const r = await fetch('/api/invoices/generar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period, dia_pago: c.dia_pago }),
      })
      if (!r.ok) { alert('Error al generar factura'); return null }
      return `https://medifibra-filc.vercel.app/factura/${c.id}`
    } catch {
      alert('No hay conexión. La factura no se generó.')
      return null
    }
  }

  const enviarCobranza = async (c: CobranzaClient, incluirFactura: boolean) => {
    setSending(c.id)
    try {
      let link = `https://medifibra-filc.vercel.app/factura/${c.id}`
      if (incluirFactura) {
        const generado = await generarFactura(c)
        if (!generado) { setSending(null); return }
        link = generado
        setEnviadoTs(prev => ({ ...prev, [c.id]: new Date().toISOString() }))
        setClients(prev => prev.map(x => x.id === c.id ? { ...x, has_invoice: 1 } : x))
      }
      const phone = (c.cellphone ?? '').replace(/\D/g, '')
      const msg   = encodeURIComponent(buildMensaje(c, link))
      window.open(`https://wa.me/57${phone}?text=${msg}`, '_blank')
      await fetch('/api/notifications/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: c.id, channel: 'whatsapp',
          type: 'cobro_enviado', message: `Cobranza enviada a ${c.name}`, status: 'sent',
        }),
      })
      setCobradoTs(prev => ({ ...prev, [c.id]: new Date().toISOString() }))
    } catch (e) {
      console.error('[CobranzasTab] error enviando:', e)
    } finally {
      setSending(null)
    }
  }

  if (loading) return (
    <div className='flex items-center justify-center h-64'>
      <div className='text-center'>
        <div className='w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3' />
        <p className='text-sm' style={{ color: MUTED }}>Cargando cobranzas...</p>
      </div>
    </div>
  )

  // Un error nunca se muestra como "Todos al dia".
  if (error) return (
    <div role='alert' className='rounded-xl p-10 text-center' style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
      <p className='font-semibold' style={{ color: 'var(--c-er)' }}>{error}</p>
      <button type='button' onClick={load} className='mt-4 h-11 cursor-pointer rounded-lg px-4 text-sm font-semibold' style={{ border: `1px solid ${BORDER}`, color: TEXT }}>Reintentar</button>
    </div>
  )

  // Totales para el header
  const totalClientes  = clients.length
  const totalSusp      = clients.filter(c => c.classification === 'SUSPENDIDO').length
  const totalSuspTemp  = clients.filter(c => c.classification === 'SUSPENDIDO_TEMP').length
  const totalProximo   = clients.filter(c => c.classification === 'PROXIMO_PAGAR').length

  // Días que realmente tienen clientes (puede haber días fuera de DIAS)
  const diasConClientes = Array.from(new Set(clients.map(c => c.dia_pago)))
    .sort((a, b) => parseInt(a) - parseInt(b))

  return (
    <div className='space-y-4'>

      {/* Header */}
      <div className='rounded-xl p-4' style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
        <div className='flex items-center justify-between flex-wrap gap-3'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight' style={{ color: TEXT }}>Cobranzas</h2>
            <p className='text-sm mt-0.5' style={{ color: MUTED }}>
              Periodo {period}. Próximos a pagar, suspendidos temporalmente y suspendidos.
            </p>
          </div>
          <div className='flex items-center gap-4 flex-wrap'>
            <div className='text-center'>
              <div className='text-xl font-bold' style={{ color: 'var(--c-av)' }}>{totalProximo}</div>
              <div className='text-sm' style={{ color: MUTED }}>Próximos</div>
            </div>
            <div className='text-center'>
              <div className='text-xl font-bold' style={{ color: 'var(--c-er)' }}>{totalSuspTemp}</div>
              <div className='text-sm' style={{ color: MUTED }}>Susp. temporal</div>
            </div>
            <div className='text-center'>
              <div className='text-xl font-bold' style={{ color: 'var(--c-er)' }}>{totalSusp}</div>
              <div className='text-sm' style={{ color: MUTED }}>Suspendidos</div>
            </div>
            <div className='text-center'>
              <div className='text-xl font-bold' style={{ color: TEXT }}>{totalClientes}</div>
              <div className='text-sm' style={{ color: MUTED }}>Total</div>
            </div>
          </div>
        </div>
      </div>

      {/* Pestañas por día — dinámicas según clientes reales */}
      {diasConClientes.map(dia => {
        const grupo     = clients.filter(c => c.dia_pago === dia)
        const isOpen    = openDias[dia] ?? true
        const nSusp     = grupo.filter(c => c.classification === 'SUSPENDIDO').length
        const nSuspTemp = grupo.filter(c => c.classification === 'SUSPENDIDO_TEMP').length
        const nProximo  = grupo.filter(c => c.classification === 'PROXIMO_PAGAR').length

        return (
          <div key={dia} className='rounded-xl overflow-hidden'
            style={{ border: `1px solid ${nSusp > 0 || nSuspTemp > 0 ? 'var(--c-er)' : BORDER}` }}>

            {/* Cabecera de la pestaña */}
            <button
              onClick={() => toggleDia(dia)}
              className='w-full flex items-center justify-between px-4 py-3 transition-colors'
              style={{ backgroundColor: CARD }}
            >
              <div className='flex items-center gap-3 flex-wrap'>
                {isOpen
                  ? <ChevronDown  className='w-4 h-4' style={{ color: MUTED }} />
                  : <ChevronRight className='w-4 h-4' style={{ color: MUTED }} />}
                <span className='font-bold text-sm' style={{ color: 'var(--c-pt)' }}>
                  Día {dia}
                </span>
                {nSusp > 0 && (
                  <span className='text-sm px-2 py-0.5 rounded-full font-semibold'
                    style={{ backgroundColor: 'var(--c-ers)', color: 'var(--c-er)' }}>
                    {nSusp} suspendido{nSusp > 1 ? 's' : ''}
                  </span>
                )}
                {nSuspTemp > 0 && (
                  <span className='text-sm px-2 py-0.5 rounded-full font-semibold'
                    style={{ backgroundColor: 'var(--c-ers)', color: 'var(--c-er)' }}>
                    {nSuspTemp} susp. temp
                  </span>
                )}
                {nProximo > 0 && (
                  <span className='text-sm px-2 py-0.5 rounded-full font-semibold'
                    style={{ backgroundColor: 'var(--c-avs)', color: 'var(--c-av)' }}>
                    {nProximo} próximo{nProximo > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <span className='text-sm font-bold' style={{ color: TEXT }}>
                {grupo.length} cliente{grupo.length !== 1 ? 's' : ''}
              </span>
            </button>

            {/* Lista de clientes */}
            {isOpen && (
              <div style={{ backgroundColor: BG }}>
                {grupo.map((c, i) => {
                  const isSending       = sending === c.id
                  const recentlySent    = cobradoTs[c.id] ? hoursAgo(cobradoTs[c.id]) < 12 : false
                  const facturaEnviada  = !!c.has_invoice || !!enviadoTs[c.id]

                  return (
                    <div key={c.id} className='px-4 py-3 text-sm'
                      style={{ borderTop: i > 0 ? `1px solid ${BORDER}` : undefined }}>
                      <div className='flex items-start justify-between gap-3 flex-wrap'>

                        {/* Info del cliente */}
                        <div className='min-w-0 basis-full sm:flex-1 sm:basis-0'>
                          <div className='flex items-center gap-2 flex-wrap'>
                            <span className='font-semibold' style={{ color: TEXT }}>{c.name}</span>
                            <ClaseBadge cls={c.classification} />
                            {facturaEnviada && (
                              <span className='text-sm px-1.5 py-0.5 rounded-full font-semibold flex items-center gap-1'
                                style={{ backgroundColor: 'var(--c-oks)', color: 'var(--c-ok)' }}>
                                <CheckCircle className='w-3 h-3' />Factura enviada
                              </span>
                            )}
                          </div>
                          <div className='flex items-center gap-3 mt-0.5 flex-wrap'>
                            <span className='flex items-center gap-1 text-sm' style={{ color: MUTED }}>
                              <Phone className='w-3 h-3' />{c.cellphone || '—'}
                            </span>
                            <span className='text-sm font-medium' style={{ color: 'var(--c-pt)' }}>{c.plan}</span>
                            <span className='text-sm font-bold' style={{ color: TEXT }}>{fmt(c.plan_value)}</span>
                            {c.incluye_tv > 0 && (
                              <span className='text-sm' style={{ color: 'var(--c-av)' }}>
                                + MediTV ({c.puntos_tv || 0} pts)
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Acciones */}
                        <div className='flex items-center gap-2 flex-shrink-0 flex-wrap'>
                          {recentlySent && (
                            <span className='text-sm px-2 py-0.5 rounded-full font-semibold'
                              style={{ backgroundColor: 'var(--c-oks)', color: 'var(--c-ok)' }}>
                              Enviado
                            </span>
                          )}
                          <button
                            onClick={() => {
                              const link = `https://medifibra-filc.vercel.app/factura/${c.id}`
                              const msg = buildMensaje(c, link)
                              setCopiado(c.id); setTimeout(() => setCopiado(x => x === c.id ? null : x), 2500)
                              navigator.clipboard.writeText(msg).catch(() => {
                                const ta = document.createElement('textarea')
                                ta.value = msg
                                document.body.appendChild(ta)
                                ta.select()
                                document.execCommand('copy')
                                document.body.removeChild(ta)
                              })
                            }}
                            disabled={isSending}
                            title='Copiar mensaje al portapapeles'
                            className='flex items-center gap-1.5 h-10 cursor-pointer px-3 rounded-lg text-sm font-semibold transition-all disabled:opacity-50'
                            style={{ backgroundColor: 'var(--c-oks)', color: 'var(--c-ok)' }}
                          >
                            <Copy className='w-3.5 h-3.5' />
                            <span>{copiado === c.id ? 'Copiado' : 'Copiar'}</span>
                          </button>
                          <button
                            onClick={() => enviarCobranza(c, true)}
                            disabled={isSending}
                            title='Generar factura y enviar por WhatsApp'
                            className='flex items-center gap-1.5 h-10 cursor-pointer px-3 rounded-lg text-sm font-semibold transition-all disabled:opacity-50'
                            style={{ backgroundColor: 'var(--c-p)', color: '#fff' }}
                          >
                            {isSending
                              ? <div className='w-3.5 h-3.5 border border-blue-500 border-t-transparent rounded-full animate-spin' />
                              : <FileText className='w-3.5 h-3.5' />}
                            <span>Emitir factura</span>
                          </button>
                        </div>

                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}

      {/* Sin pendientes */}
      {totalClientes === 0 && (
        <div className='rounded-xl p-12 text-center' style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
          <CheckCircle className='w-10 h-10 mx-auto mb-3' style={{ color: 'var(--c-ok)' }} />
          <p className='font-semibold' style={{ color: TEXT }}>Todos al día</p>
          <p className='text-sm mt-1' style={{ color: MUTED }}>No hay cobranzas pendientes</p>
        </div>
      )}
    </div>
  )
}
