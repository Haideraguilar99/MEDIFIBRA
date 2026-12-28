'use client'
import { useEffect, useState, useCallback } from 'react'
import { AlertTriangle, CheckCircle, ChevronDown, Clock, Copy, FileText, Loader2, Search, Wallet } from 'lucide-react'
import { ErrorCarga, Estado, bPrimario, bSecundario, cTarjeta } from '@/components/cajas/ui'
import { Buscador, Cargando, Indicador, Segmentos, Titulo, Vacio, orden } from '@/components/panel/ui'
import { normalizar } from '@/lib/cajas'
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
  const vencido = c.classification === 'SUSPENDIDO_TEMP'

  const partes: string[] = [
    `*${EMPRESA.toUpperCase()}* | ${suspendido ? 'Aviso de suspension' : vencido ? 'Pago vencido' : 'Recordatorio de pago'}`,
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
      vencido
        ? 'Tu fecha de pago ya vencio y aun no registramos tu pago. Realizalo hoy para evitar la suspension del servicio. Este es el detalle:'
        : 'Te informamos que tu fecha de pago se acerca. A continuacion el detalle de tu servicio:',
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

const Marca = ({ children }: { children: string }) => (
  <span className='inline-flex h-7 items-center gap-1 rounded-full bg-[var(--c-oks)] px-2 text-[13px] font-semibold text-[var(--c-ok)]'><CheckCircle className='size-3.5' />{children}</span>
)

type Clase = 'todos' | 'PROXIMO_PAGAR' | 'SUSPENDIDO_TEMP' | 'SUSPENDIDO'

export default function CobranzasTab() {
  const [q, setQ] = useState('')
  const [clase, setClase] = useState<Clase>('todos')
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
        body: JSON.stringify({ period, client_id: c.id }),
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
    // Se abre ya, con el clic: si se abre despues de esperar, el navegador la bloquea.
    const ventana = window.open('', '_blank')
    try {
      let link = `https://medifibra-filc.vercel.app/factura/${c.id}`
      if (incluirFactura) {
        const generado = await generarFactura(c)
        if (!generado) { ventana?.close(); setSending(null); return }
        link = generado
        setEnviadoTs(prev => ({ ...prev, [c.id]: new Date().toISOString() }))
        setClients(prev => prev.map(x => x.id === c.id ? { ...x, has_invoice: 1 } : x))
      }
      const phone = (c.cellphone ?? '').replace(/\D/g, '')
      const msg   = encodeURIComponent(buildMensaje(c, link))
      const destino = `https://wa.me/57${phone}?text=${msg}`
      if (ventana) ventana.location.href = destino
      else window.open(destino, '_blank')
      const registro = await fetch('/api/notifications/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: c.id, channel: 'whatsapp',
          type: 'cobro_enviado', message: `Cobranza enviada a ${c.name}`, status: 'sent',
        }),
      })
      if (!registro.ok) throw new Error('HTTP ' + registro.status)
      setCobradoTs(prev => ({ ...prev, [c.id]: new Date().toISOString() }))
    } catch (e) {
      console.error('[CobranzasTab] error enviando:', e)
      alert('El cobro de ' + c.name + ' no quedó registrado. Revise la conexión y si el mensaje salió por WhatsApp.')
    } finally {
      setSending(null)
    }
  }

  const copiar = (c: CobranzaClient) => {
    const msg = buildMensaje(c, `https://medifibra-filc.vercel.app/factura/${c.id}`)
    setCopiado(c.id); setTimeout(() => setCopiado(x => x === c.id ? null : x), 2500)
    navigator.clipboard.writeText(msg).catch(() => {
      const ta = document.createElement('textarea')
      ta.value = msg
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    })
  }

  if (loading) return <div className='space-y-4'><Titulo titulo='Cobranzas' /><Cargando /></div>
  // Un error nunca se muestra como "Todos al dia".
  if (error) return <div className='space-y-4'><Titulo titulo='Cobranzas' /><ErrorCarga mensaje={error} reintentar={load} /></div>

  const cuantos = (cls: string, lista = clients) => lista.filter(c => c.classification === cls).length
  const t = normalizar(q)
  const filtrados = clients.filter(c => (clase === 'todos' || c.classification === clase) && (!t || normalizar(c.name).includes(t) || (c.cellphone ?? '').includes(t)))
  // Días que realmente tienen clientes (puede haber días fuera de DIAS)
  const diasConClientes = Array.from(new Set(filtrados.map(c => c.dia_pago))).sort((a, b) => parseInt(a) - parseInt(b))

  return (
    <div className='space-y-4'>
      <Titulo titulo='Cobranzas' detalle={`Periodo ${period}. Envíe la factura por WhatsApp o copie el mensaje.`} />
      <div className='grid grid-cols-2 gap-3 xl:grid-cols-4'>
        <Indicador destacado i={0} titulo='Por cobrar' valor={clients.reduce((s, c) => s + Number(c.plan_value), 0)} formato={fmt} nota={`${clients.length} clientes`} icono={Wallet} />
        <Indicador i={1} titulo='Próximos a pagar' valor={cuantos('PROXIMO_PAGAR')} nota='Vencen en 3 días o menos' icono={Clock} tono='av' ir={() => setClase('PROXIMO_PAGAR')} />
        <Indicador i={2} titulo='Suspendido temporal' valor={cuantos('SUSPENDIDO_TEMP')} nota='De 1 a 3 días de mora' icono={AlertTriangle} tono='er' ir={() => setClase('SUSPENDIDO_TEMP')} />
        <Indicador i={3} titulo='Suspendidos' valor={cuantos('SUSPENDIDO')} nota='4 días de mora o más' icono={AlertTriangle} tono='er' ir={() => setClase('SUSPENDIDO')} />
      </div>

      {clients.length > 0 && (
        <div className='flex flex-col gap-2.5 lg:flex-row'>
          <Buscador className='flex-1' texto='Nombre o celular' valor={q} cambiar={setQ} />
          <Segmentos nombre='Estado' valor={clase} cambiar={setClase} opciones={[
            { valor: 'todos', texto: 'Todos', n: clients.length }, { valor: 'PROXIMO_PAGAR', texto: 'Próximos', n: cuantos('PROXIMO_PAGAR') },
            { valor: 'SUSPENDIDO_TEMP', texto: 'Temporal', n: cuantos('SUSPENDIDO_TEMP') }, { valor: 'SUSPENDIDO', texto: 'Suspendidos', n: cuantos('SUSPENDIDO') }]} />
        </div>
      )}

      {diasConClientes.map((dia, i) => {
        const grupo  = filtrados.filter(c => c.dia_pago === dia)
        const isOpen = openDias[dia] ?? true
        return (
          <section key={dia} style={orden(i)} className={`${cTarjeta} mf-entra overflow-hidden`}>
            <button type='button' aria-expanded={isOpen} onClick={() => toggleDia(dia)} className='flex h-12 w-full cursor-pointer items-center gap-3 px-4 text-left transition-colors hover:bg-[var(--c-s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)]'>
              <span className='grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--c-p)] text-[15px] font-bold tabular-nums text-white'>{dia}</span>
              <span className='flex-1 truncate text-[15px] font-semibold'>Pagan el día {dia}</span>
              <span className='text-[13.5px] tabular-nums text-[var(--c-m)]'>{grupo.length} {grupo.length === 1 ? 'cliente' : 'clientes'}<span className='hidden sm:inline'>, {fmt(grupo.reduce((s, c) => s + Number(c.plan_value), 0))}</span></span>
              <ChevronDown className={`size-4 shrink-0 text-[var(--c-m)] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
              <ul className='mf-aparece divide-y divide-[var(--c-b)] border-t border-[var(--c-b)]'>
                {grupo.map(c => {
                  const isSending      = sending === c.id
                  const recentlySent   = cobradoTs[c.id] ? hoursAgo(cobradoTs[c.id]) < 12 : false
                  const facturaEnviada = !!c.has_invoice || !!enviadoTs[c.id]
                  return (
                    <li key={c.id} className='flex flex-col gap-2 px-4 py-2.5 transition-colors hover:bg-[var(--c-s2)] md:flex-row md:items-center md:gap-4'>
                      <div className='min-w-0 flex-1'>
                        <p className='flex flex-wrap items-center gap-2'>
                          <b className='text-[15px] font-semibold'>{c.name}</b><Estado cls={c.classification} />
                          {facturaEnviada && <Marca>Factura emitida</Marca>}{recentlySent && <Marca>Cobro enviado</Marca>}
                        </p>
                        <p className='mt-0.5 flex flex-wrap gap-x-3 text-[13.5px] tabular-nums text-[var(--c-m)]'>
                          <span>{c.cellphone || 'Sin celular'}</span><span>{c.plan}</span><b className='text-[var(--c-t)]'>{fmt(c.plan_value)}</b>
                          {c.incluye_tv > 0 && <span>MediTV, {c.puntos_tv || 0} {c.puntos_tv === 1 ? 'punto' : 'puntos'}</span>}
                        </p>
                      </div>
                      <div className='grid grid-cols-2 gap-2 sm:flex'>
                        <button type='button' disabled={isSending} title='Copiar mensaje al portapapeles' onClick={() => copiar(c)} className={`${bSecundario} ${copiado === c.id ? '!border-[var(--c-ok)] !text-[var(--c-ok)]' : ''}`}>
                          {copiado === c.id ? <CheckCircle className='size-4' /> : <Copy className='size-4' />}{copiado === c.id ? 'Copiado' : 'Copiar'}
                        </button>
                        <button type='button' disabled={isSending} title='Generar factura y enviar por WhatsApp' onClick={() => enviarCobranza(c, true)} className={`${bPrimario}`}>
                          {isSending ? <Loader2 className='size-4 animate-spin' /> : <FileText className='size-4' />}Emitir factura
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}

      {!filtrados.length && <section className={cTarjeta}>{clients.length ? <Vacio icono={Search} titulo='Ningún cliente coincide' /> : <Vacio icono={CheckCircle} titulo='Todos al día' detalle='No hay cobranzas pendientes.' />}</section>}
    </div>
  )
}
