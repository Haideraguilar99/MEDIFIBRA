'use client'
import { useEffect, useState, useCallback } from 'react'
import { Search, CheckCircle, DollarSign, ChevronLeft, ChevronRight } from 'lucide-react'

// ============================================================
// MEDIFIBRA — PagosTab v11.2 (13-dic-2026)
// - El ciclo que cubre cada pago lo calcula el SERVIDOR (period: 'auto'):
//   primer ciclo impago = ultimo pago + 1 mes.
// - Lista y total "Recibido" agrupados por FECHA REAL de recibido (hora
//   Bogota). Cada fila muestra que ciclo cubre el pago.
// - Tras registrar, el formulario del cliente se cierra (evita dobles registros).
// - Errores de carga y de registro siempre visibles, nunca silenciosos.
// - SIN fetch de recarga post-pago: la respuesta del POST es la fuente de verdad.
// ============================================================

type Cliente = {
  id: number; name: string; cellphone: string; plan: string
  plan_value: number; classification: string; dia_pago: string; incluye_tv: number
}
type PagoReciente = {
  id: number; client_id: number; client_name: string; cellphone: string
  amount: number; method: string; period: string; status: string; created_at: string
}
type Existente = { amount: number; fecha: string; period?: string }
type RespuestaPago = {
  error?: string; message?: string; existing?: Existente[]
  payment?: PagoReciente; client?: { classification?: string }
}
type Pagado = { period: string; classification: string }

const METHODS = ['efectivo','bancolombia','bre-b','nequi']
const NL = String.fromCharCode(10)
const BOGOTA_OFFSET_MS = 5 * 3600000
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
const MESES_CORTO = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']
const CLS_LABEL: Record<string, string> = {
  AL_DIA: 'Al dia', PROXIMO_PAGAR: 'Proximo a pagar', SUSPENDIDO_TEMP: 'Suspendido temporal',
  SUSPENDIDO: 'Suspendido', RECOGER_EQUIPO: 'Recoger equipo', SIN_FECHA: 'Sin fecha',
  NOVEDAD_PAGO: 'Novedad de pago', NO_PAGA_AUTORIZADO: 'No paga - autorizado',
  INHABILITADO: 'Inhabilitado', USUARIO_PERDIDO: 'Usuario perdido', RECORDAR_RECIBO: 'Enviar recibo',
}

function fmt(v: number) { return '$' + Number(v || 0).toLocaleString('es-CO') }
function normalizar(s: string): string {
  return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}
function esPeriodo(p: string): boolean { return /^[0-9]{4}-[0-9]{2}$/.test(p || '') }
function formatPeriodLabel(period: string): string {
  if (esPeriodo(period) === false) return period || '-'
  const [y, m] = period.split('-').map(Number)
  return MESES[m - 1] + ' ' + y
}
function periodoCorto(period: string): string {
  if (esPeriodo(period) === false) return period || '-'
  const [y, m] = period.split('-').map(Number)
  return MESES_CORTO[m - 1] + ' ' + y
}
function addMonths(period: string, delta: number): string {
  const [y, m] = period.split('-').map(Number)
  const total = y * 12 + (m - 1) + delta
  const ny = Math.floor(total / 12)
  return String(ny) + '-' + String(total - ny * 12 + 1).padStart(2, '0')
}
function parseCreatedAt(s: string): Date | null {
  if (!s) return null
  const t = String(s).trim()
  const iso = /[TZ]/.test(t) ? t : t.replace(' ', 'T') + 'Z'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}
function enBogota(d: Date): Date { return new Date(d.getTime() - BOGOTA_OFFSET_MS) }
function mesRecibido(s: string): string {
  const d = parseCreatedAt(s)
  if (d === null) return ''
  const b = enBogota(d)
  return String(b.getUTCFullYear()) + '-' + String(b.getUTCMonth() + 1).padStart(2, '0')
}
function fechaCorta(s: string): string {
  const d = parseCreatedAt(s)
  if (d === null) return ''
  const b = enBogota(d)
  return String(b.getUTCDate()).padStart(2, '0') + '/' + String(b.getUTCMonth() + 1).padStart(2, '0')
}

export default function PagosTab({ BG, CARD, CARD2, BORDER, TEXT, MUTED }: {
  BG: string; CARD: string; CARD2: string; BORDER: string; TEXT: string; MUTED: string
}) {
  const currentPeriod = mesRecibido(new Date().toISOString())
  const [selectedPeriod, setSelectedPeriod] = useState(currentPeriod)
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<Cliente[]>([])
  const [allClients, setAllClients] = useState<Cliente[]>([])
  const [searching, setSearching] = useState(false)
  const [allPagos, setAllPagos] = useState<PagoReciente[]>([])
  const [loadingInit, setLoadingInit] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState<number | null>(null)
  const [pagados, setPagados] = useState<Record<number, Pagado>>({})
  const [forms, setForms] = useState<Record<number,{amount:number;method:string;notes:string}>>({})

  const loadInit = useCallback(async () => {
    setLoadingInit(true)
    setLoadError('')
    try {
      const [rc, rp] = await Promise.all([fetch('/api/clients?limit=600'), fetch('/api/payments')])
      if (rc.ok === false || rp.ok === false) {
        setLoadError('No se pudieron cargar los datos (clientes HTTP ' + rc.status +
          ', pagos HTTP ' + rp.status + '). Si dice 401, cierra sesion y vuelve a entrar.')
        return
      }
      const dc = await rc.json()
      const dp = await rp.json()
      const todos: Cliente[] = dc.clients || []
      setAllClients(todos)
      const f: Record<number,{amount:number;method:string;notes:string}> = {}
      todos.forEach(c => { f[c.id] = { amount: c.plan_value, method: 'efectivo', notes: '' } })
      setForms(f)
      setAllPagos(dp.payments || [])
    } catch (e) {
      setLoadError('Error de conexion al cargar pagos: ' + String(e))
    } finally {
      setLoadingInit(false)
    }
  }, [])

  useEffect(() => { loadInit() }, [loadInit])

  useEffect(() => {
    const q = normalizar(search.trim())
    if (!q) { setResults([]); return }
    setSearching(true)
    const t = setTimeout(() => {
      setResults(allClients.filter(c =>
        normalizar(c.name).includes(q) || (c.cellphone || '').includes(q)
      ).slice(0, 30))
      setSearching(false)
    }, 150)
    return () => clearTimeout(t)
  }, [search, allClients])

  const pagosMes = allPagos.filter(p => p.status === 'paid' && mesRecibido(p.created_at) === selectedPeriod)
  const recibidoMes = pagosMes.reduce((s, p) => s + Number(p.amount || 0), 0)
  const isCurrentMonth = selectedPeriod === currentPeriod

  const registrarPago = async (c: Cliente, force: boolean = false) => {
    const f = forms[c.id]
    if (f == null || (Number(f.amount) > 0) === false) { alert('Ingresa un monto valido'); return }

    setSaving(c.id)
    try {
      const res = await fetch('/api/payments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: c.id, amount: Number(f.amount), period: 'auto',
          method: f.method, force, status: 'paid',
          notes: f.notes || 'Registrado desde modulo Pagos' })
      })
      let data: RespuestaPago = {}
      try { data = await res.json() } catch { data = {} }

      if (res.status === 409) {
        const detalle = (data.existing ?? [])
          .map(x => '  ' + x.fecha + '   ' + fmt(x.amount) + (x.period ? '   ciclo ' + x.period : ''))
          .join(NL)
        setSaving(null)
        const seguir = confirm(c.name + NL + NL + (data.message ?? 'Posible pago duplicado.') + NL +
          detalle + NL + NL + 'Registrar de todas formas ' + fmt(Number(f.amount)) + ' ?')
        if (seguir) await registrarPago(c, true)
        return
      }

      if (res.ok === false) { alert('Error al registrar: ' + (data.error ?? ('HTTP ' + res.status))); return }

      if (data.payment == null || data.client == null) {
        alert('El servidor no confirmo el pago. Recarga la pestana y verifica antes de volver a registrar.')
        return
      }

      const nuevoPago = data.payment
      const newClass = String(data.client.classification ?? '')
      setPagados(prev => ({ ...prev, [c.id]: { period: String(nuevoPago.period ?? ''), classification: newClass } }))
      setAllClients(prev => prev.map(x => x.id === c.id ? { ...x, classification: newClass } : x))
      setResults(prev => prev.map(x => x.id === c.id ? { ...x, classification: newClass } : x))
      setAllPagos(prev => [nuevoPago, ...prev])
    } catch (e) {
      alert('Error de conexion: ' + String(e) + NL + 'Verifica en la lista si el pago quedo antes de reintentar.')
    } finally {
      setSaving(null)
    }
  }

  const upd = (id: number, field: string, value: string|number) =>
    setForms(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }))

  const renderC = (c: Cliente, i: number) => {
    const pagado = pagados[c.id]
    const alDia = c.classification === 'AL_DIA'
    const ocultarForm = pagado !== undefined || alDia
    const isSaving = saving === c.id
    const f = forms[c.id] || { amount: c.plan_value, method: 'efectivo', notes: '' }
    return (
      <div key={c.id} style={{ backgroundColor: i%2===0?CARD:BG,
        borderTop: i>0?`1px solid ${BORDER}`:undefined, opacity: isSaving?0.6:1 }}
        className='px-3 py-3 sm:px-4'>
        <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3'>
          <div className='flex-1 min-w-0'>
            <div className='flex items-center gap-2 flex-wrap'>
              <span className='font-semibold text-sm' style={{color:TEXT}}>{c.name}</span>
              {pagado && <span className='text-sm px-1.5 py-0.5 rounded-full font-semibold'
                style={{backgroundColor:'var(--c-oks)',color:'var(--c-ok)'}}>
                {'Pagado - cubre ' + periodoCorto(pagado.period)}</span>}
              {pagado && <span className='text-sm px-1.5 py-0.5 rounded-full'
                style={{backgroundColor:CARD2,color:MUTED,border:`1px solid ${BORDER}`}}>
                {'Estado: ' + (CLS_LABEL[pagado.classification] ?? pagado.classification)}</span>}
              {!pagado && alDia && <span className='text-sm px-1.5 py-0.5 rounded-full font-semibold'
                style={{backgroundColor:'var(--c-oks)',color:'var(--c-ok)'}}>Al dia</span>}
              {!pagado && !alDia && <span className='text-sm px-1.5 py-0.5 rounded-full'
                style={{backgroundColor:CARD2,color:MUTED,border:`1px solid ${BORDER}`}}>
                {CLS_LABEL[c.classification] ?? c.classification}</span>}
            </div>
            <div className='flex flex-wrap gap-x-3 mt-0.5 text-sm' style={{color:MUTED}}>
              <span>{c.cellphone||'-'}</span>
              <span style={{color:'var(--c-pt)'}}>{c.plan}</span>
              <span className='font-bold' style={{color:TEXT}}>{fmt(c.plan_value)}</span>
              {c.incluye_tv>0&&<span>+TV {fmt(c.incluye_tv)}</span>}
              {c.dia_pago&&<span>Dia {c.dia_pago}</span>}
            </div>
          </div>
          {!ocultarForm&&(
            <div className='flex items-center gap-2 flex-wrap'>
              <input type='number' aria-label={'Valor de '+c.name} value={f.amount}
                onChange={e=>upd(c.id,'amount',Number(e.target.value))}
                className='h-10 w-28 text-base rounded-lg px-2 text-right font-bold'
                style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`,color:TEXT}}/>
              <select aria-label={'Medio de pago de '+c.name} value={f.method} onChange={e=>upd(c.id,'method',e.target.value)}
                className='h-10 text-base rounded-lg px-2 capitalize'
                style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`,color:TEXT}}>
                {METHODS.map(m=><option key={m} value={m}>{m}</option>)}
              </select>
              <input type='text' aria-label={'Observación de '+c.name} value={f.notes} onChange={e=>upd(c.id,'notes',e.target.value)}
                placeholder='Observación'
                className='h-10 w-36 text-base rounded-lg px-2'
                style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`,color:TEXT}}/>
              <button onClick={()=>registrarPago(c)} disabled={isSaving}
                className='flex h-10 cursor-pointer items-center gap-1.5 px-4 rounded-lg text-sm font-semibold disabled:opacity-40'
                style={{backgroundColor:'var(--c-p)',color:'#fff'}}>
                <CheckCircle className='w-3.5 h-3.5'/>
                {isSaving?'Guardando...':'Registrar'}
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  if (loadingInit) return (
    <div className='flex items-center justify-center h-64'>
      <div className='text-center'>
        <div className='w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3'/>
        <p className='text-sm' style={{color:MUTED}}>Cargando...</p>
      </div>
    </div>
  )

  if (loadError) return (
    <div className='rounded-xl p-6 max-w-5xl mx-auto text-center' style={{backgroundColor:CARD,border:'1px solid #991b1b'}}>
      <p className='text-sm font-semibold mb-3' style={{color:'var(--c-er)'}}>{loadError}</p>
      <button onClick={()=>loadInit()} className='text-sm px-3 py-1.5 rounded-lg font-bold'
        style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`,color:TEXT}}>Reintentar</button>
    </div>
  )

  return (
    <div className='space-y-4'>
      <h2 className='text-2xl font-bold tracking-tight'>Pagos</h2>
      <div className='grid grid-cols-2 gap-3'>
        <div className='rounded-xl p-4' style={{backgroundColor:CARD,border:`1px solid ${BORDER}`}}>
          <p className='text-sm' style={{color:MUTED}}>Recibido en {formatPeriodLabel(selectedPeriod)}</p>
          <p className='text-2xl font-bold mt-1' style={{color:'var(--c-ok)'}}>{fmt(recibidoMes)}</p>
        </div>
        <div className='rounded-xl p-4' style={{backgroundColor:CARD,border:`1px solid ${BORDER}`}}>
          <p className='text-sm' style={{color:MUTED}}>Clientes totales</p>
          <p className='text-2xl font-bold mt-1' style={{color:TEXT}}>{allClients.length}</p>
        </div>
      </div>

      <div className='rounded-xl p-4' style={{backgroundColor:CARD,border:`1px solid ${BORDER}`}}>
        <h3 className='text-lg font-bold mb-3' style={{color:TEXT}}>Registrar un pago</h3>
        <div className='relative'>
          <Search className='absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4' style={{color:MUTED}}/>
          <input type='search' aria-label='Buscar cliente' value={search} onChange={e=>setSearch(e.target.value)}
            placeholder='Buscar cliente por nombre o celular...' autoComplete='off'
            className='h-11 w-full pl-10 pr-4 rounded-lg text-base'
            style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`,color:TEXT}}/>
          {searching&&<div className='absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin'/>}
        </div>
        {search.trim().length>0&&(
          <div className='mt-3 rounded-xl overflow-hidden' style={{border:`1px solid ${BORDER}`}}>
            {results.length===0&&!searching
              ?<p className='text-sm px-4 py-3' style={{color:MUTED}}>Sin resultados</p>
              :results.map((c,i)=>renderC(c,i))}
          </div>
        )}
        {search.trim().length===0&&(
          <p className='text-sm mt-2 text-center' style={{color:MUTED}}>
            Escribe el nombre o celular del cliente para buscar
          </p>
        )}
      </div>

      <div className='rounded-xl overflow-hidden' style={{border:`1px solid ${BORDER}`}}>
        <div className='flex items-center justify-between px-4 py-3'
          style={{backgroundColor:CARD,borderBottom:`1px solid ${BORDER}`}}>
          <div className='flex items-center gap-2'>
            <DollarSign className='w-4 h-4' style={{color:'var(--c-ok)'}}/>
            <span className='text-sm font-bold' style={{color:TEXT}}>
              Pagos recibidos - {formatPeriodLabel(selectedPeriod)}
            </span>
            {!isCurrentMonth&&(
              <span className='text-sm px-2 py-0.5 rounded-full'
                style={{backgroundColor:'var(--c-ps)',color:'var(--c-pt)',border:'1px solid var(--c-b)'}}>
                historial
              </span>
            )}
          </div>
          <div className='flex items-center gap-1'>
            <button type='button' aria-label='Mes anterior' onClick={()=>setSelectedPeriod(p=>addMonths(p,-1))}
              className='grid size-10 cursor-pointer place-items-center rounded-lg hover:opacity-80'
              style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`,color:TEXT}}>
              <ChevronLeft className='w-4 h-4'/>
            </button>
            <button
              onClick={()=>setSelectedPeriod(currentPeriod)}
              disabled={isCurrentMonth}
              className='text-sm px-2 py-1 rounded-lg transition-all disabled:opacity-40'
              style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`,color:TEXT}}>
              Hoy
            </button>
            <button
              type='button' aria-label='Mes siguiente' onClick={()=>setSelectedPeriod(p=>addMonths(p,1))}
              disabled={isCurrentMonth}
              className='grid size-10 cursor-pointer place-items-center rounded-lg hover:opacity-80 disabled:opacity-40'
              style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`,color:TEXT}}>
              <ChevronRight className='w-4 h-4'/>
            </button>
          </div>
        </div>
        {pagosMes.length===0
          ?<p className='text-sm px-4 py-4 text-center' style={{color:MUTED}}>
            Sin pagos recibidos en {formatPeriodLabel(selectedPeriod)}
          </p>
          :pagosMes.slice(0,50).map((p,i)=>(
            <div key={p.id} className='flex flex-col gap-0.5 px-4 py-2.5 text-[15px] sm:flex-row sm:items-center sm:justify-between'
              style={{backgroundColor:i%2===0?CARD:BG,borderTop:i>0?`1px solid ${BORDER}`:undefined}}>
              <div className='min-w-0 flex-1'>
                <span className='font-semibold' style={{color:TEXT}}>{p.client_name}</span>
                <span className='text-sm ml-2' style={{color:MUTED}}>{p.cellphone} · {p.method}</span>
              </div>
              <div className='flex-shrink-0 sm:text-right'>
                <span className='font-bold' style={{color:'var(--c-ok)'}}>{fmt(p.amount)}</span>
                <span className='text-sm ml-2' style={{color:MUTED}}>{fechaCorta(p.created_at)} · cubre {periodoCorto(p.period)}</span>
              </div>
            </div>
          ))
        }
        {pagosMes.length>50&&(
          <p className='text-sm px-4 py-2 text-center' style={{color:MUTED}}>
            Mostrando 50 de {pagosMes.length} pagos
          </p>
        )}
      </div>
    </div>
  )
}
