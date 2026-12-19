'use client'
import TecnicosTab from '@/components/TecnicosTab';
import PagosTab from '@/components/PagosTab';
import ResultadosTab from '@/components/ResultadosTab';
import CobranzasTab from '@/components/CobranzasTab'
import ReportesTab  from '@/components/ReportesTab';
import PrecintosTab from '@/components/PrecintosTab'
import MapaTab from '@/components/MapaTab'
import { useEffect, useState, useCallback, useMemo } from 'react'
import { CLASSIFICATIONS, getCC } from '@/lib/classification'
import { formatCurrency } from '@/lib/plans'
import { AlertCircle, FileText, LogOut, Menu as MenuIcon, MessageCircle, Pencil, X } from 'lucide-react'
import toast, { Toaster } from 'react-hot-toast'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import NotificationBell from '@/components/NotificationBell'
import { buildWAMessage as buildWATemplate } from '@/lib/wa-templates'
import { Estado as ClassBadge, tema } from '@/components/cajas/ui'
import { normalizar } from '@/lib/cajas'
import MenuLateral, { tituloDe } from '@/components/panel/Menu'
import Inicio from '@/components/panel/Inicio'
import Clientes, { SIN_FILTROS, type Filtros } from '@/components/panel/Clientes'
import Planes from '@/components/panel/Planes'
import SinFecha from '@/components/panel/SinFecha'
import type { ClassStat, Client, EstadoDatos, Plan, ReportData, Stats, TabKey } from '@/components/panel/tipos'

const F = ({ label, children, span2=false, muted }:{ label:string; children:React.ReactNode; span2?:boolean; muted:string }) => (
  <div className={span2?'md:col-span-2':''}>
    <label className="block text-sm font-medium" style={{color:muted}}>
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  </div>
)

// Para opciones con varios controles: no puede ser un solo <label>.
const Grupo = ({ label, children, muted }:{ label:string; children:React.ReactNode; muted:string }) => (
  <fieldset>
    <legend className="mb-1.5 text-sm font-medium" style={{color:muted}}>{label}</legend>
    {children}
  </fieldset>
)

const SectionHeader = ({ title }:{ title:string }) => (
  <h4 className="mt-3 border-b border-[var(--c-b)] pb-2 text-base font-bold md:col-span-2">{title}</h4>
)

const EMPTY_CLIENT: Client = {
  id:0, name:'', email:'', phone:'', cellphone:'', address:'', city:'',
  neighborhood:'', commune:'', consumption_date:'', payment_date:'',
  plan:'', plan_value:0, reference:'', status:'active', classification:'SIN_FECHA', notes:'',
  cedula:'', punto_referencia:'', foto_fachada:'', telefono_alternativo:'',
  fecha_instalacion:'', incluye_tv:0, dia_pago:'',
  referido_nombre:'', referido_telefono:'', puntos_tv:0,
  ip_address:'', suspension_reason:'', created_at:'',
}
export default function Dashboard() {
  const router = useRouter()
  const [dark, setDark] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Colores del tema: los define tema() una sola vez para todo el panel.
  const BG = 'var(--c-bg)', BG2 = 'var(--c-s)', CARD = 'var(--c-s)', CARD2 = 'var(--c-s2)', BORDER = 'var(--c-b)'
  const MUTED = 'var(--c-m)', LIGHT = 'var(--c-m)', TEXT = 'var(--c-t)'
  const [plans, setPlans] = useState<Plan[]>([])
  const [tvPlan,       setTvPlan]       = useState<{name:string;value:number}>({name:'Televisión',value:30000})
  const [clients,      setClients]      = useState<Client[]>([])
  const [stats,        setStats]        = useState<Stats>({ total:0, active:0, suspended:0, monthly_income:0 })
  const [classStats,   setClassStats]   = useState<ClassStat[]>([])
  const [reports,      setReports]      = useState<ReportData|null>(null)
  const [showModal,    setShowModal]    = useState(false)
  const [savingClient, setSavingClient] = useState(false)
  const [viewClient,   setViewClient]   = useState<Client|null>(null)
  const [showWAModal,  setShowWAModal]  = useState(false)
  const [waClient,     setWAClient]     = useState<Client|null>(null)
  const [waMessage,    setWAMessage]    = useState('')
  const [waEdited,     setWAEdited]     = useState(false)
  const [waSending,    setWASending]    = useState(false)
  const [editClient,   setEditClient]   = useState<Client|null>(null)
  const [form,         setForm]         = useState(EMPTY_CLIENT)

  const [estado,  setEstado]  = useState<EstadoDatos>({ ok:null, hora:'' })
  const [tab,     setTab]     = useState<TabKey>('dashboard')
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS)

  const fetchClients = useCallback(async () => {
    try {
      const res = await fetch('/api/clients')
      if (res.status === 401) { router.replace('/login'); return }
      if (!res.ok) { setEstado(p => ({ ...p, ok:false })); return }
      const data = await res.json()
      setClients(data.clients ?? [])
      setStats(data.stats ?? { total:0, active:0, suspended:0, monthly_income:0 })
      setClassStats(data.byClassification ?? [])
      setEstado({ ok:true, hora:new Date().toLocaleTimeString('es-CO',{ hour:'numeric', minute:'2-digit' }) })
    } catch { setEstado(p => ({ ...p, ok:false })) }
  }, [router])

  const fetchPlans = useCallback(async () => {
    try {
      const res = await fetch('/api/plans')
      if (!res.ok) return
      const data = await res.json()
      if (data.plans?.length) setPlans(data.plans)
      if (data.tv) setTvPlan(data.tv)
    } catch {}
  }, [])

  const fetchReports = useCallback(async () => {
    try {
      const res = await fetch('/api/reports')
      if (!res.ok) return
      setReports(await res.json())
    } catch {}
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado cambia al llegar la respuesta
    fetchClients(); fetchReports(); fetchPlans()
  }, [fetchClients, fetchReports, fetchPlans])

  // El tema elegido se conserva en este navegador.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage solo existe en el navegador
    try { if (localStorage.getItem('mf_tema') === 'claro') setDark(false) } catch {}
  }, [])
  const cambiarTema = () => setDark(d => { try { localStorage.setItem('mf_tema', d ? 'claro' : 'oscuro') } catch {} ; return !d })

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return
      fetchClients()
      fetchReports()
    }, 60000)
    return () => clearInterval(interval)
  }, [fetchClients, fetchReports, fetchPlans])

  const handleSaveClient = async () => {
    if (!form.name||!form.cellphone||!form.plan) { toast.error('Nombre, celular y plan son obligatorios'); return }
    if (savingClient) return
    setSavingClient(true)
    try {
      const url = editClient ? `/api/clients/${editClient.id}` : '/api/clients'
      const res = await fetch(url, { method: editClient?'PUT':'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(form) })
      if (res.ok) {
        if (!editClient) {
          // Cliente NUEVO: limpiar filtros para que sea visible de inmediato
          setFiltros(SIN_FILTROS)
        }
        setShowModal(false); setEditClient(null); setForm(EMPTY_CLIENT)
        await fetchClients()   // ← await: espera que la lista se actualice antes de cerrar
      }
      else { const err = await res.json().catch(() => null); toast.error(err?.error || 'Error al guardar cliente') }
    } catch { toast.error('No hay conexión. El cliente no se guardó.') } finally { setSavingClient(false) }
  }

  const handleDeleteClient = async (c:Client) => {
    if (!confirm(`¿Eliminar a ${c.name}?\n\nTambién se borran sus pagos, facturas y órdenes. No se puede deshacer.\nSi solo se retiró, es mejor editarlo y dejarlo Inhabilitado.`)) return
    try {
      const res = await fetch(`/api/clients/${c.id}`,{method:'DELETE'})
      if (!res.ok) { const err = await res.json().catch(() => null); toast.error(err?.error || 'No se pudo eliminar el cliente'); return }
      toast.success(`${c.name} fue eliminado`)
      await fetchClients()
    } catch { toast.error('No hay conexión. El cliente no se eliminó.') }
  }

  const openEditClient = (c:Client) => { setEditClient(c); setForm({...c, incluye_tv: Number(c.incluye_tv)}); setShowModal(true) }
  const getPlanColor = (n:string) => plans.find(p=>p.name===n)?.color ?? '#64748b'
  // ── Plantillas WhatsApp por clasificacion ─────────────────────────────────
  const buildWAMessage = (cl: Client): string => buildWATemplate(cl, formatCurrency(cl.plan_value))

  const openWAModal = (cl: Client) => {
    setWAClient(cl)
    setWAMessage(buildWAMessage(cl))
    setWAEdited(false)
    setShowWAModal(true)
  }

  const sendWAConfirm = async () => {
    if (!waClient) return
    setWASending(true)
    const phone = (waClient.cellphone ?? '').replace(/\D/g, '')
    window.open(`https://wa.me/57${phone}?text=${encodeURIComponent(waMessage)}`, '_blank')
    try {
      await fetch('/api/notifications/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: waClient.id,
          channel: 'whatsapp',
          type: 'payment_reminder',
          message: waMessage,
          status: 'sent',
        }),
      })
      toast.success(`Mensaje enviado a ${waClient.name}`)
    } catch {}
    setWASending(false)
    setShowWAModal(false)
    setWAClient(null)
  }

  const filteredClients = useMemo(() => {
    const q = normalizar(filtros.search)
    return clients.filter(c =>
      (!q || [c.name, c.cellphone, c.cedula, c.reference, c.neighborhood].some(v => normalizar(v).includes(q)))
      && (!filtros.plan   || c.plan === filtros.plan)
      && (!filtros.status || c.status === filtros.status)
      && (!filtros.clase  || c.classification === filtros.clase)
      && (!filtros.dia    || (filtros.dia==='sin_definir' ? !c.dia_pago : c.dia_pago===filtros.dia)))
  }, [clients, filtros])
  const sinFecha = useMemo(() => clients.filter(c => c.classification==='SIN_FECHA'), [clients])
  const cargando = estado.ok === null
  const irA = (t:TabKey) => { setTab(t); setSidebarOpen(false); window.scrollTo(0,0) }

  const handleLogout = async () => { await fetch('/api/auth/logout',{method:'POST'}); router.push('/login'); router.refresh() }

  const iStyle = { backgroundColor:BG, border:'1px solid var(--c-bi)', color:TEXT }
  const iCls   = "h-11 w-full rounded-lg px-3 text-base focus-visible:outline-2 focus-visible:outline-[var(--c-pt)]"

  return (
    <div className="min-h-dvh" style={{...tema(dark), backgroundColor:BG}}>
      <Toaster position="top-right" toastOptions={{style:{background:CARD,color:TEXT,border:`1px solid ${BORDER}`}}}/>
      {sidebarOpen&&<div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={()=>setSidebarOpen(false)}/>}
      <MenuLateral tab={tab} ir={irA} abierto={sidebarOpen} cerrar={()=>setSidebarOpen(false)} estado={estado} dark={dark} cambiarTema={cambiarTema}
        conteos={{ clients:clients.length, sin_fecha:sinFecha.length }}/>

      <div className="flex min-h-dvh min-w-0 flex-col lg:ml-[272px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 md:px-6" style={{backgroundColor:BG2,borderColor:BORDER}}>
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" aria-label="Abrir menú" aria-expanded={sidebarOpen} onClick={()=>setSidebarOpen(true)}
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-[var(--c-b)] hover:bg-[var(--c-s2)] lg:hidden"><MenuIcon className="size-5"/></button>
            <p className="truncate text-base font-semibold">{tituloDe(tab)}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden text-right text-[13px] leading-tight md:block">
              <p className="font-semibold">Ana María Ibarguen</p>
              <p style={{color:MUTED}}>Medifibra S.A.S., NIT 902060057-8</p>
            </div>
            <NotificationBell dark={dark} BG={BG} BG2={BG2} CARD={CARD} BORDER={BORDER} MUTED={MUTED} TEXT={TEXT} LIGHT={LIGHT} onGoToCobros={()=>irA('cobranzas')}/>
            <button type="button" onClick={handleLogout} aria-label="Cerrar sesión" className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--c-b)] px-3 text-sm font-semibold hover:bg-[var(--c-s2)]">
              <LogOut className="size-4"/><span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </header>

      <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-5 md:p-7">
        {estado.ok===false&&(
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm font-medium" style={{backgroundColor:'var(--c-ers)',color:'var(--c-er)'}}>
            {clients.length?'No se pudieron actualizar los datos. Lo que ve puede estar desactualizado.':'No se pudieron cargar los datos.'}
            <button type="button" onClick={()=>{fetchClients();fetchReports();fetchPlans()}} className="h-10 cursor-pointer rounded-lg border border-current px-3 font-semibold">Reintentar</button>
          </div>
        )}
        {tab==='dashboard'&&(<Inicio stats={stats} clases={classStats} clientes={clients} reportes={reports} cargando={cargando} ir={irA} verCliente={setViewClient}
          verClase={c=>{setFiltros({...SIN_FILTROS,clase:c});irA('clients')}}/>)}
        {tab==='plans'&&(<Planes planes={plans} clientes={clients} tv={tvPlan.value}/>)}
        {tab==='clients'&&(<Clientes clientes={clients} filtrados={filteredClients} filtros={filtros} filtrar={f=>setFiltros(p=>({...p,...f}))} clases={classStats} planes={plans} cargando={cargando}
          colorPlan={getPlanColor} nuevo={()=>{setEditClient(null);setForm(EMPTY_CLIENT);setShowModal(true)}} ver={setViewClient} editar={openEditClient} whatsapp={openWAModal} eliminar={handleDeleteClient}/>)}

        {/* ── PAGOS ── */}
        {tab==='payments'&&(
          <div>
            <PagosTab key={tab} BG={BG} CARD={CARD} CARD2={CARD2} BORDER={BORDER} TEXT={TEXT} MUTED={MUTED}/>
          </div>
        )}

                {tab==='tecnicos'&&(
          <div style={{padding:'0'}}>
            <TecnicosTab dark={dark} BG={BG} CARD={CARD} CARD2={CARD2} BORDER={BORDER} TEXT={TEXT} MUTED={MUTED}/>
          </div>
        )}
        {tab==='resultados'&&(
          <ResultadosTab dark={dark} BG={BG} CARD={CARD} CARD2={CARD2} BORDER={BORDER} TEXT={TEXT} MUTED={MUTED}/>
        )}
        {tab==='cobranzas'&&(
          <div>
            <CobranzasTab key={tab} BG={BG} CARD={CARD} CARD2={CARD2} BORDER={BORDER} TEXT={TEXT} MUTED={MUTED}/>
          </div>
        )}

        {tab==='sin_fecha'&&(<SinFecha clientes={sinFecha} colorPlan={getPlanColor} ver={setViewClient} editar={openEditClient} whatsapp={openWAModal}/>)}
            {tab==='precintos'&&(<PrecintosTab key={tab} dark={dark}/>)}
            {tab==='mapa'&&(<MapaTab key={tab} dark={dark}/>)}
            {tab==='reports'&&(
              <ReportesTab key={tab} BG={BG} CARD={CARD} CARD2={CARD2} BORDER={BORDER} TEXT={TEXT} MUTED={MUTED}/>
            )}
      </main>
      </div>{/* fin contenido principal */}

      {/* ══ MODAL WHATSAPP ══ */}
      {showWAModal && waClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{backgroundColor:'rgba(0,0,0,0.85)'}}>
          <div style={{backgroundColor:CARD, border:`1px solid ${BORDER}`, maxWidth:520, width:'100%', borderRadius:16, boxShadow:'0 24px 64px rgba(0,0,0,0.4)', maxHeight:'calc(100vh - 32px)', overflowY:'auto'}}>

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 sticky top-0 z-10" style={{borderBottom:`1px solid ${BORDER}`, backgroundColor:CARD}}>
              <div>
                <p className="font-bold text-sm" style={{color:TEXT}}>Notificar Cliente via WhatsApp</p>
                <p className="text-xs mt-0.5" style={{color:MUTED}}>{waClient.name} &bull; {waClient.cellphone}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold"
                  style={{backgroundColor:getCC(waClient.classification).bg, color:getCC(waClient.classification).text, border:`1px solid ${getCC(waClient.classification).border}`}}>
                  {getCC(waClient.classification).label}
                </span>
                <button type="button" aria-label="Cerrar" onClick={()=>setShowWAModal(false)} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg hover:opacity-80" style={{backgroundColor:CARD2,color:MUTED}}>
                  <X className="w-4 h-4"/>
                </button>
              </div>
            </div>

            {/* Vista previa burbuja */}
            <div className="px-5 py-4">
              <p className="text-sm font-semibold mb-2" style={{color:MUTED}}>Vista previa del mensaje</p>
              <div className="rounded-xl p-4 text-sm leading-relaxed" style={{backgroundColor:'#075e54', color:'#e9fbe5', fontFamily:'monospace', minHeight:120, whiteSpace:'pre-wrap', wordBreak:'break-word'}}>
                {waMessage}
              </div>
              {waEdited && (
                <p className="text-xs mt-1.5 font-medium" style={{color:'var(--c-av)'}}>Editado manualmente</p>
              )}
            </div>

            {/* Editar mensaje */}
            <div className="px-5 pb-3">
              <p className="text-sm font-semibold mb-1.5" style={{color:MUTED}}>Editar mensaje</p>
              <textarea
                value={waMessage}
                onChange={e=>{setWAMessage(e.target.value); setWAEdited(true)}}
                rows={6}
                className="w-full rounded-lg text-sm p-3 resize-none focus:outline-none"
                style={{backgroundColor:CARD2, color:TEXT, border:`1px solid ${BORDER}`, fontFamily:'monospace', lineHeight:1.5}}
              />
            </div>

            {/* Botones */}
            <div className="flex items-center justify-between px-5 pb-5 gap-3">
              <button
                onClick={()=>{setWAMessage(buildWAMessage(waClient)); setWAEdited(false)}}
                className="text-xs px-3 py-2 rounded-lg hover:opacity-80 transition-opacity font-medium"
                style={{backgroundColor:CARD2, color:MUTED}}>
                Restablecer
              </button>
              <div className="flex gap-2 w-full sm:w-auto">
                <button onClick={()=>setShowWAModal(false)}
                  className="text-xs px-4 py-2 rounded-lg font-semibold hover:opacity-80 transition-opacity"
                  style={{backgroundColor:CARD2, color:LIGHT}}>
                  Cancelar
                </button>
                <button
                  onClick={sendWAConfirm}
                  disabled={waSending}
                  className="text-xs px-5 py-2 rounded-lg font-semibold text-white hover:opacity-90 transition-opacity flex items-center gap-1.5 disabled:opacity-60"
                  style={{backgroundColor:'#16a34a'}}>
                  <MessageCircle className="w-3.5 h-3.5"/>
                  {waSending ? 'Enviando...' : 'Enviar por WhatsApp'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

            {viewClient&&(
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{backgroundColor:'rgba(0,0,0,0.82)'}} onClick={()=>setViewClient(null)}>
          <div style={{backgroundColor:CARD,border:`1px solid ${BORDER}`,boxShadow:'0 25px 80px rgba(0,0,0,0.5)'}} className="rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg max-h-[90vh] overflow-y-auto" onClick={e=>e.stopPropagation()}>
            <div className="flex items-start justify-between px-5 py-4 sticky top-0 z-10" style={{backgroundColor:CARD,borderBottom:`1px solid ${BORDER}`}}>
              <div className="flex-1 min-w-0 pr-2">
                <p className="text-sm font-semibold mb-1" style={{color:MUTED}}>ID #{viewClient.id}</p>
                <h3 className="font-bold text-base leading-tight" style={{color:TEXT}}>{viewClient.name}</h3>
                <div className="mt-1.5"><ClassBadge cls={viewClient.classification}/></div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={()=>{openWAModal(viewClient);setViewClient(null)}} title="WhatsApp" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg hover:opacity-80" style={{backgroundColor:'var(--c-oks)',color:'var(--c-ok)'}}><MessageCircle className="w-4 h-4"/></button>
                <Link href={`/factura/${viewClient.id}`} target="_blank" title="Factura" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg hover:opacity-80" style={{backgroundColor:'var(--c-ps)',color:'var(--c-pt)'}}><FileText className="w-4 h-4"/></Link>
                <button onClick={()=>{openEditClient(viewClient);setViewClient(null)}} title="Editar" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg hover:opacity-80" style={{backgroundColor:CARD2,color:LIGHT}}><Pencil className="w-4 h-4"/></button>
                <button type="button" aria-label="Cerrar" onClick={()=>setViewClient(null)} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg hover:opacity-80" style={{backgroundColor:CARD2,color:MUTED}}><X className="w-4 h-4"/></button>
              </div>
            </div>
            <div className="p-5 space-y-3">
              <div className="rounded-xl p-4" style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`}}>
                <p className="text-sm font-semibold mb-3" style={{color:MUTED}}>Plan y Facturacion</p>
                <div className="flex items-center justify-between mb-3">
                  <span className="px-2.5 py-1 rounded-lg text-sm font-bold text-white" style={{backgroundColor:getPlanColor(viewClient.plan)}}>{viewClient.plan||'Sin plan'}</span>
                  <span className="text-xl font-bold" style={{color:'var(--c-ok)'}}>{formatCurrency(viewClient.plan_value)}</span>
                </div>
                {viewClient.incluye_tv>0&&<div className="mb-3 px-3 py-1.5 rounded-lg inline-block" style={{backgroundColor:'var(--c-avs)'}}><p className="text-xs font-semibold" style={{color:'var(--c-av)'}}>MediTV incluido — {formatCurrency(viewClient.incluye_tv)}/mes</p></div>}
                <div className="flex gap-6">
                  <div><p className="text-xs mb-0.5" style={{color:MUTED}}>Dia de pago</p><p className="font-bold text-sm" style={{color:viewClient.dia_pago?TEXT:MUTED}}>{viewClient.dia_pago?'Dia '+viewClient.dia_pago:'Sin definir'}</p></div>
                  {viewClient.fecha_instalacion&&<div><p className="text-xs mb-0.5" style={{color:MUTED}}>Instalacion</p><p className="font-bold text-sm" style={{color:TEXT}}>{viewClient.fecha_instalacion}</p></div>}
                </div>
              </div>
              <div className="rounded-xl p-4" style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`}}>
                <p className="text-sm font-semibold mb-3" style={{color:MUTED}}>Contacto</p>
                <div className="space-y-2">
                  {viewClient.cedula&&<div className="flex justify-between items-center"><span className="text-xs" style={{color:MUTED}}>Cedula</span><span className="text-sm font-semibold" style={{color:TEXT}}>{viewClient.cedula}</span></div>}
                  <div className="flex justify-between items-center"><span className="text-xs" style={{color:MUTED}}>Celular</span><a href={'tel:'+viewClient.cellphone} className="text-sm font-bold" style={{color:'var(--c-pt)'}}>{viewClient.cellphone}</a></div>
                  {viewClient.telefono_alternativo&&<div className="flex justify-between items-center"><span className="text-xs" style={{color:MUTED}}>Alternativo</span><a href={'tel:'+viewClient.telefono_alternativo} className="text-sm" style={{color:'var(--c-pt)'}}>{viewClient.telefono_alternativo}</a></div>}
                  {viewClient.email&&<div className="flex justify-between items-center"><span className="text-xs" style={{color:MUTED}}>Email</span><span className="text-sm truncate max-w-[200px]" style={{color:TEXT}}>{viewClient.email}</span></div>}
                </div>
              </div>
              {(viewClient.address||viewClient.punto_referencia)&&(
                <div className="rounded-xl p-4" style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`}}>
                  <p className="text-sm font-semibold mb-3" style={{color:MUTED}}>Ubicacion</p>
                  <div className="space-y-2">
                    {viewClient.address&&<div><p className="text-xs mb-0.5" style={{color:MUTED}}>Direccion</p><p className="text-sm font-medium" style={{color:TEXT}}>{viewClient.address}</p></div>}
                    {viewClient.punto_referencia&&<div><p className="text-xs mb-0.5" style={{color:MUTED}}>Referencia</p><p className="text-sm" style={{color:LIGHT}}>{viewClient.punto_referencia}</p></div>}
                    {viewClient.neighborhood&&<div className="flex justify-between items-center"><span className="text-xs" style={{color:MUTED}}>Barrio</span><span className="text-sm" style={{color:LIGHT}}>{viewClient.neighborhood}</span></div>}
                  </div>
                </div>
              )}
              {viewClient.notes&&(
                <div className="rounded-xl p-4" style={{backgroundColor:CARD2,border:`1px solid ${BORDER}`}}>
                  <p className="text-sm font-semibold mb-1.5" style={{color:MUTED}}>Notas</p>
                  <p className="text-sm" style={{color:LIGHT}}>{viewClient.notes}</p>
                </div>
              )}
              {(viewClient.status==='suspended'||viewClient.status==='disabled')&&!!viewClient.suspension_reason&&(
                <div className="rounded-xl p-4" style={{backgroundColor:'var(--c-ers)',border:'1px solid var(--c-er)'}}>
                  <p className="text-sm font-semibold mb-1.5" style={{color:'var(--c-er)'}}>{viewClient.status==='suspended'?'Razon de suspension':'Razon de inhabilitacion'}</p>
                  <p className="text-sm" style={{color:'var(--c-er)'}}>{viewClient.suspension_reason}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
{/* ══ MODAL CLIENTE ══ */}
      {showModal&&(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{backgroundColor:'rgba(0,0,0,0.85)'}}>
          <div style={{backgroundColor:CARD,border:`1px solid ${BORDER}`,boxShadow:'0 20px 60px rgba(0,0,0,0.15)'}} className="rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 sticky top-0 z-10" style={{backgroundColor:CARD,borderBottom:`1px solid ${BORDER}`}}>
              <div>
                <h3 className="font-bold text-base" style={{color:TEXT}}>{editClient?'Editar Cliente':'Nuevo Cliente'}</h3>
                <p className="text-xs mt-0.5 font-medium" style={{color:MUTED}}>Completa la información del cliente</p>
              </div>
              <button type="button" aria-label="Cerrar" onClick={()=>setShowModal(false)} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg hover:opacity-80" style={{backgroundColor:CARD2,color:MUTED}}><X className="w-4 h-4"/></button>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
              {/* ── Identificación ── */}
              <SectionHeader title="Identificación"/>
              <F muted={MUTED} label="Nombre Completo *">
                <input type="text" value={form.name} onChange={e=>{const v=e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g,"");setForm(p=>({...p,name:v}))}} style={iStyle} className={iCls} placeholder="Nombre y apellidos"/>
              </F>
              <F muted={MUTED} label="Cédula de Ciudadanía">
                <input type="text" value={form.cedula} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,12);setForm(p=>({...p,cedula:v}))}} style={iStyle} className={iCls} placeholder="Número de cédula"/>
              </F>

              {/* ── Contacto ── */}
              <SectionHeader title="Contacto"/>
              <F muted={MUTED} label="Celular Principal *">
                <input type="text" value={form.cellphone} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,10);setForm(p=>({...p,cellphone:v}))}} style={iStyle} className={iCls} placeholder="3XX XXX XXXX"/>
              </F>
              <F muted={MUTED} label="Teléfono Alternativo">
                <input type="text" value={form.telefono_alternativo} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,10);setForm(p=>({...p,telefono_alternativo:v}))}} style={iStyle} className={iCls} placeholder="Otro número de contacto"/>
              </F>
              <F muted={MUTED} label="Teléfono Fijo">
                <input type="text" value={form.phone} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,10);setForm(p=>({...p,phone:v}))}} style={iStyle} className={iCls} placeholder="Fijo residencial"/>
              </F>
              <F muted={MUTED} label="Correo Electrónico">
                <input type="email" value={form.email} onChange={e=>setForm(p=>({...p,email:e.target.value}))} style={iStyle} className={iCls} placeholder="correo@ejemplo.com"/>
              </F>

              {/* ── Ubicación ── */}
              <SectionHeader title="Ubicación"/>
              <F muted={MUTED} label="Dirección de Instalación" span2>
                <input type="text" value={form.address} onChange={e=>setForm(p=>({...p,address:e.target.value}))} style={iStyle} className={iCls} placeholder="Calle, carrera, número..."/>
              </F>
              <F muted={MUTED} label="Punto de Referencia" span2>
                <input type="text" value={form.punto_referencia} onChange={e=>setForm(p=>({...p,punto_referencia:e.target.value}))} style={iStyle} className={iCls} placeholder="Casa azul, frente al parque..."/>
              </F>
              <F muted={MUTED} label="Barrio">
                <input type="text" value={form.neighborhood} onChange={e=>setForm(p=>({...p,neighborhood:e.target.value}))} style={iStyle} className={iCls} placeholder="Nombre del barrio"/>
              </F>
              <F muted={MUTED} label="Comuna">
                <input type="text" value={form.commune} onChange={e=>setForm(p=>({...p,commune:e.target.value}))} style={iStyle} className={iCls} placeholder="Comuna o sector"/>
              </F>
              <F muted={MUTED} label="Ciudad">
                <input type="text" value={form.city} onChange={e=>setForm(p=>({...p,city:e.target.value}))} style={iStyle} className={iCls} placeholder="Medellín"/>
              </F>

              <F muted={MUTED} label="Plan de Internet">
                <select value={form.plan} onChange={e=>{
                  const selected = plans.find(p=>p.name===e.target.value)
                  setForm(p=>({...p, plan:e.target.value, plan_value: selected ? selected.value : p.plan_value}))
                }} style={iStyle} className={iCls}>
                  <option value="">Sin asignar</option>
                  {plans.map(p=><option key={p.id} value={p.name}>{p.name} — ${p.value.toLocaleString('es-CO')}</option>)}
                </select>
              </F>
              <F muted={MUTED} label="Valor Mensual ($)">
                <input type="number" value={form.plan_value===0?'':form.plan_value} onChange={e=>setForm(p=>({...p,plan_value:e.target.value===''?0:Number(e.target.value)}))} style={iStyle} className={iCls} placeholder="Se asigna al elegir plan"/>
              </F>
              <Grupo muted={MUTED} label="¿Incluye MediTV (TV satelital)?">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {[{v:0,l:'Sin TV'},{v:30000,l:'MediTV Standard - $30.000'},{v:40000,l:'MediTV Premium - $40.000'}].map(opt=>(
                    <label key={opt.v} className="flex min-h-11 cursor-pointer items-center gap-2">
                      <input type="radio" checked={form.incluye_tv===opt.v} onChange={()=>setForm(p=>{const base=plans.find(x=>x.name===p.plan)?.value??(Number(p.plan_value)-Number(p.incluye_tv));return {...p,incluye_tv:opt.v,plan_value:base+opt.v}})}
                        className="accent-blue-500"/>
                      <span className="text-sm" style={{color:form.incluye_tv===opt.v?TEXT:MUTED}}>{opt.l}</span>
                    </label>
                  ))}
                </div>
              </Grupo>
              <Grupo muted={MUTED} label="Puntos de TV (suscripciones activas)">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {[0,1,2,3,4,5].map(n=>(
                    <label key={n} className="flex min-h-11 cursor-pointer items-center gap-2">
                      <input type="radio" checked={form.puntos_tv===n} onChange={()=>setForm(p=>({...p,puntos_tv:n}))}
                        className="accent-blue-500"/>
                      <span className="text-sm" style={{color:form.puntos_tv===n?TEXT:MUTED}}>{n===0?'Ninguno':n}</span>
                    </label>
                  ))}
                </div>
              </Grupo>
              <F muted={MUTED} label="Fecha de Instalación">
                <input type="date" value={form.fecha_instalacion} onChange={e=>setForm(p=>({...p,fecha_instalacion:e.target.value}))} style={iStyle} className={iCls}/>
              </F>

              {/* ── Facturación ── */}
              <SectionHeader title="Facturación"/>
              <F muted={MUTED} label="Día Preferido de Pago">
                <select value={form.dia_pago} onChange={e=>setForm(p=>({...p,dia_pago:e.target.value}))} style={iStyle} className={iCls}>
                  <option value="">Sin definir</option>
                  <option value="1">Día 1 (primeros de mes)</option>
                  <option value="5">Día 5</option>
                  <option value="12">Día 12</option>
                  <option value="15">Día 15</option>
                  <option value="20">Día 20</option>
                  <option value="25">Día 25</option>
                  <option value="30">Día 30</option>
                </select>
              </F>
              <F muted={MUTED} label="Referencia / Llave BRE-B">
                <input type="text" value={form.reference} onChange={e=>setForm(p=>({...p,reference:e.target.value}))} style={iStyle} className={iCls} placeholder="Código de referencia"/>
              </F>
              <F muted={MUTED} label="IP Asignada">
                <input type="text" value={form.ip_address||''} onChange={e=>setForm(p=>({...p,ip_address:e.target.value}))} style={iStyle} className={iCls} placeholder="Ej: 192.168.1.100"/>
              </F>

              {/* ── Clasificación ── */}
              <SectionHeader title="Estado y Clasificación"/>
              <F muted={MUTED} label="Estado del sistema">
                <select value={form.status} onChange={e=>setForm(p=>({...p,status:e.target.value,suspension_reason:['suspended','disabled'].includes(e.target.value)?p.suspension_reason:''}))} style={iStyle} className={iCls}>
                  <option value="active">Activo</option>
                  <option value="suspended">Suspendido</option>
                  <option value="disabled">Inhabilitado</option>
                </select>
              </F>
              {(form.status==='suspended'||form.status==='disabled')&&(
                <F muted={MUTED} label={form.status==='suspended'?'Razon de suspension':'Razon de inhabilitacion'}>
                  <input type="text" value={form.suspension_reason} onChange={e=>setForm(p=>({...p,suspension_reason:e.target.value}))} style={iStyle} className={iCls} placeholder={form.status==='suspended'?'Ej: Falta de pago, mudanza...':'Ej: Fraude, incumplimiento contrato...'}/>
                </F>
              )}
              <F muted={MUTED} label="Clasificación de cobro">
                <select value={form.classification} onChange={e=>setForm(p=>({...p,classification:e.target.value}))} style={iStyle} className={iCls}>
                  {CLASSIFICATIONS.map(c=><option key={c} value={c}>{getCC(c).label}</option>)}
                </select>
              </F>
              {form.classification&&(
                <div className="md:col-span-2">
                  <ClassBadge cls={form.classification}/>
                </div>
              )}

              {/* ── Referido ── */}
              <SectionHeader title="Programa de Referidos"/>
              <F muted={MUTED} label="¿Deseas referir a alguien? — Nombre">
                <input type="text" value={form.referido_nombre} onChange={e=>{const v=e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g,"");setForm(p=>({...p,referido_nombre:v}))}} style={iStyle} className={iCls} placeholder="Nombre del referido"/>
              </F>
              <F muted={MUTED} label="Teléfono del Referido">
                <input type="text" value={form.referido_telefono} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,10);setForm(p=>({...p,referido_telefono:v}))}} style={iStyle} className={iCls} placeholder="Celular del referido"/>
              </F>
              {(form.referido_nombre||form.referido_telefono)&&(
                <div className="md:col-span-2 rounded-lg p-3 text-xs" style={{backgroundColor:'var(--c-oks)',color:'var(--c-ok)'}}>
                  Este cliente está refiriendo a <strong>{form.referido_nombre||'—'}</strong> ({form.referido_telefono||'sin teléfono'})
                </div>
              )}

              {/* ── Notas ── */}
              <div className="md:col-span-2 mt-2 pb-2" style={{borderBottom:`1px solid ${BORDER}`}}>
                <div className="flex items-center gap-2 mb-3">
                  <AlertCircle className="w-3.5 h-3.5" style={{color:'var(--c-pt)'}}/>
                  <span className="text-xs font-semibold " style={{color:LIGHT}}>Novedades y Notas</span>
                </div>
                <textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} rows={3} style={iStyle} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none resize-none transition-colors" placeholder="Observaciones internas, novedades de pago, acuerdos..."/>
              </div>

            </div>
            <div className="flex justify-end gap-3 p-5" style={{borderTop:`1px solid ${BORDER}`}}>
              <button onClick={()=>setShowModal(false)} className="px-4 py-2 text-sm font-medium rounded-lg hover:opacity-75 transition-opacity" style={{backgroundColor:CARD2,color:LIGHT,border:`1px solid ${BORDER}`}}>Cancelar</button>
              <button onClick={handleSaveClient} disabled={savingClient} className="px-6 py-2 text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity text-white disabled:opacity-50" style={{backgroundColor:'var(--c-p)'}}>{savingClient?'Guardando...':(editClient?'Actualizar Cliente':'Guardar Cliente')}</button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
