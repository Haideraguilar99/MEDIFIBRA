'use client'
import { useEffect, useState, useCallback } from 'react'
import { CheckCircle, ChevronLeft, ChevronRight, CreditCard, DollarSign, Receipt } from 'lucide-react'
import { ErrorCarga, Estado, bIcono, bPrimario, cCampo, cTarjeta } from '@/components/cajas/ui'
import { Buscador, CabeceraTarjeta, Cargando, Indicador, Titulo, Vacio, orden } from '@/components/panel/ui'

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

export default function PagosTab() {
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
      const [rc, rp] = await Promise.all([fetch('/api/clients?limit=1000'), fetch('/api/payments')])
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
      <li key={c.id} style={orden(i)} className={`mf-entra flex flex-col gap-2.5 px-3 py-2.5 lg:flex-row lg:items-center ${isSaving ? 'opacity-60' : ''}`}>
        <div className='min-w-0 flex-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='text-[15px] font-semibold'>{c.name}</span>
            <Estado cls={pagado ? pagado.classification : c.classification}/>
            {pagado && <span className='inline-flex h-6 items-center gap-1 rounded-full bg-[var(--c-oks)] px-2 text-[13px] font-semibold text-[var(--c-ok)]'><CheckCircle className='size-3.5'/>Pagado, cubre {periodoCorto(pagado.period)}</span>}
          </div>
          <p className='mt-0.5 flex flex-wrap gap-x-3 text-[13.5px] tabular-nums text-[var(--c-m)]'>
            <span>{c.cellphone || 'Sin celular'}</span><span>{c.plan}</span><b className='text-[var(--c-t)]'>{fmt(c.plan_value)}</b>
            {c.incluye_tv > 0 && <span>Incluye TV {fmt(c.incluye_tv)}</span>}{c.dia_pago && <span>Día {c.dia_pago}</span>}
          </p>
        </div>
        {!ocultarForm && (
          <div className='grid grid-cols-2 gap-2 sm:flex'>
            <input type='number' inputMode='numeric' aria-label={'Valor de ' + c.name} value={f.amount} onChange={e => upd(c.id, 'amount', Number(e.target.value))} className={`${cCampo} text-right font-semibold tabular-nums sm:!w-28`}/>
            <select aria-label={'Medio de pago de ' + c.name} value={f.method} onChange={e => upd(c.id, 'method', e.target.value)} className={`${cCampo} capitalize sm:!w-36`}>
              {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <input type='text' aria-label={'Observación de ' + c.name} value={f.notes} onChange={e => upd(c.id, 'notes', e.target.value)} placeholder='Observación' className={`${cCampo} sm:!w-36`}/>
            <button type='button' onClick={() => registrarPago(c)} disabled={isSaving} className={bPrimario}><CheckCircle className='size-4'/>{isSaving ? 'Guardando' : 'Registrar'}</button>
          </div>
        )}
      </li>
    )
  }

  if (loadingInit) return <div className='space-y-4'><Titulo titulo='Pagos'/><Cargando/></div>
  if (loadError) return <div className='space-y-4'><Titulo titulo='Pagos'/><ErrorCarga mensaje={loadError} reintentar={() => loadInit()}/></div>

  const porMetodo = METHODS.map(m => ({ m, total: pagosMes.filter(p => p.method === m).reduce((s, p) => s + Number(p.amount || 0), 0) })).filter(x => x.total > 0).sort((a, b) => b.total - a.total)

  return (
    <div className='space-y-4'>
      <Titulo titulo='Pagos' detalle='El sistema aplica cada pago al primer mes que el cliente debe.'/>
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-3'>
        <Indicador destacado i={0} titulo={'Recibido en ' + formatPeriodLabel(selectedPeriod)} valor={recibidoMes} formato={fmt} nota={`${pagosMes.length} pagos`} icono={DollarSign}/>
        <Indicador i={1} titulo='Pago promedio' valor={pagosMes.length ? Math.round(recibidoMes / pagosMes.length) : 0} formato={fmt} nota='Del mes elegido' icono={Receipt}/>
        <Indicador i={2} titulo='Medio más usado' valor={porMetodo[0]?.total ?? 0} formato={fmt} nota={porMetodo[0] ? porMetodo[0].m.charAt(0).toUpperCase() + porMetodo[0].m.slice(1) : 'Sin pagos'} icono={CreditCard} tono='ok'/>
      </div>

      <section className={`${cTarjeta} overflow-hidden`}>
        <CabeceraTarjeta titulo='Registrar un pago' detalle='Busque al cliente y confirme el valor' icono={CheckCircle}/>
        <div className='p-3'><Buscador texto='Nombre o celular del cliente' valor={search} cambiar={setSearch}/></div>
        {search.trim().length > 0 && (results.length === 0
          ? <p className='border-t border-[var(--c-b)] px-4 py-5 text-center text-[15px] text-[var(--c-m)]'>{searching ? 'Buscando' : 'Ningún cliente coincide'}</p>
          : <ul className='divide-y divide-[var(--c-b)] border-t border-[var(--c-b)]'>{results.map((c, i) => renderC(c, i))}</ul>)}
      </section>

      <section className={`${cTarjeta} overflow-hidden`}>
        <CabeceraTarjeta titulo='Pagos recibidos' detalle={formatPeriodLabel(selectedPeriod)}>
          <div className='flex items-center'>
            <button type='button' aria-label='Mes anterior' className={bIcono} onClick={() => setSelectedPeriod(p => addMonths(p, -1))}><ChevronLeft className='size-4'/></button>
            <button type='button' disabled={isCurrentMonth} className={`${bIcono} !w-auto px-2.5 text-[14px] font-semibold`} onClick={() => setSelectedPeriod(currentPeriod)}>Este mes</button>
            <button type='button' aria-label='Mes siguiente' disabled={isCurrentMonth} className={bIcono} onClick={() => setSelectedPeriod(p => addMonths(p, 1))}><ChevronRight className='size-4'/></button>
          </div>
        </CabeceraTarjeta>
        {pagosMes.length === 0 ? <Vacio icono={Receipt} titulo={'Sin pagos en ' + formatPeriodLabel(selectedPeriod)}/> : (
          <ul key={selectedPeriod} className='mf-aparece divide-y divide-[var(--c-b)]'>
            {pagosMes.slice(0, 50).map(p => (
              <li key={p.id} className='grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-2 text-[15px] transition-colors hover:bg-[var(--c-s2)] md:grid-cols-[minmax(0,1.6fr)_8rem_5rem_9.5rem_7rem]'>
                <span className='min-w-0'><b className='block truncate font-semibold'>{p.client_name}</b><span className='block text-[13.5px] tabular-nums text-[var(--c-m)]'>{p.cellphone}<span className='md:hidden'> · {fechaCorta(p.created_at)} · cubre {periodoCorto(p.period)}</span></span></span>
                <span className='hidden capitalize md:block'>{p.method}</span>
                <span className='hidden tabular-nums text-[var(--c-m)] md:block'>{fechaCorta(p.created_at)}</span>
                <span className='hidden text-[var(--c-m)] md:block'>Cubre {periodoCorto(p.period)}</span>
                <b className='text-right tabular-nums text-[var(--c-ok)]'>{fmt(p.amount)}</b>
              </li>
            ))}
          </ul>
        )}
        {pagosMes.length > 50 && <p className='border-t border-[var(--c-b)] px-4 py-2 text-center text-[13.5px] text-[var(--c-m)]'>Se muestran 50 de {pagosMes.length} pagos</p>}
      </section>
    </div>
  )
}
