'use client'
import TecnicosTab from '@/components/TecnicosTab';
import PagosTab from '@/components/PagosTab';
import ResultadosTab from '@/components/ResultadosTab';
import CobranzasTab from '@/components/CobranzasTab'
import ReportesTab  from '@/components/ReportesTab';
import PrecintosTab from '@/components/PrecintosTab'
import MapaTab from '@/components/MapaTab'
import BotonMas, { type Accion } from '@/components/panel/BotonMas'
import Bitacora from '@/components/panel/Bitacora'
import Solicitudes from '@/components/panel/Solicitudes'
import { useMovimientos } from '@/components/panel/useMovimientos'
import { FilaMovimiento } from '@/components/panel/FilaMovimiento'
import type { Movimiento } from '@/lib/movimientos'
import type { Solicitud } from '@/lib/solicitudes'
import { useEffect, useState, useCallback, useMemo } from 'react'
import toast, { Toaster } from 'react-hot-toast'
import { useRouter } from 'next/navigation'
import NotificationBell from '@/components/NotificationBell'
import { tema } from '@/components/cajas/ui'
import { normalizar } from '@/lib/cajas'
import { grupoSuspendido } from '@/lib/suspendidos'
import MenuLateral from '@/components/panel/Menu'
import Barra from '@/components/panel/Barra'
import Suspendidos from '@/components/panel/Suspendidos'
import RecogerEquipo from '@/components/panel/RecogerEquipo'
import DepuracionRed from '@/components/panel/DepuracionRed'
import FichaCliente from '@/components/panel/FichaCliente'
import FormCliente from '@/components/panel/FormCliente'
import VentanaWhatsapp from '@/components/panel/VentanaWhatsapp'
import Inicio from '@/components/panel/Inicio'
import Clientes, { SIN_FILTROS, type Filtros } from '@/components/panel/Clientes'
import Planes from '@/components/panel/Planes'
import SinFecha from '@/components/panel/SinFecha'
import type { ClassStat, Client, EstadoDatos, Plan, ReportData, Stats, TabKey } from '@/components/panel/tipos'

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
  const [dark, setDark] = useState(false)
  const [contraido, setContraido] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Colores del tema: los define tema() una sola vez para todo el panel.
  const BG = 'var(--c-bg)', CARD = 'var(--c-s)', CARD2 = 'var(--c-s2)', BORDER = 'var(--c-b)'
  const MUTED = 'var(--c-m)', TEXT = 'var(--c-t)'
  const [plans, setPlans] = useState<Plan[]>([])
  const [tvPlan,       setTvPlan]       = useState<{name:string;value:number}>({name:'Televisión',value:30000})
  const [clients,      setClients]      = useState<Client[]>([])
  const [stats,        setStats]        = useState<Stats>({ total:0, active:0, suspended:0, monthly_income:0 })
  const [classStats,   setClassStats]   = useState<ClassStat[]>([])
  const [reports,      setReports]      = useState<ReportData|null>(null)
  const [showModal,    setShowModal]    = useState(false)
  const [savingClient, setSavingClient] = useState(false)
  const [viewClient,   setViewClient]   = useState<Client|null>(null)
  const [waClient,     setWAClient]     = useState<Client|null>(null)
  const [editClient,   setEditClient]   = useState<Client|null>(null)
  const [errorForm,    setErrorForm]    = useState('')
  const [form,         setForm]         = useState(EMPTY_CLIENT)

  const [estado,  setEstado]  = useState<EstadoDatos>({ ok:null, hora:'' })
  const [tab,     setTab]     = useState<TabKey>('dashboard')
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS)
  // Atajo del boton + en curso. El numero vuelve a montar la pantalla aunque ya estuviera abierta.
  const [atajo, setAtajo] = useState<{ accion:Accion; n:number }|null>(null)
  const [casosRed, setCasosRed] = useState(0)
  const [nuevasSol, setNuevasSol] = useState(0)
  // Solicitud del formulario publico que se esta convirtiendo en cliente.
  const [solicitud, setSolicitud] = useState<Solicitud|null>(null)

  const fetchClients = useCallback(async () => {
    try {
      const res = await fetch('/api/clients')
      if (res.status === 401) { router.replace('/login'); return false }
      if (!res.ok) { setEstado(p => ({ ...p, ok:false })); return false }
      const data = await res.json()
      setClients(data.clients ?? [])
      setStats(data.stats ?? { total:0, active:0, suspended:0, monthly_income:0 })
      setClassStats(data.byClassification ?? [])
      setEstado({ ok:true, hora:new Date().toLocaleTimeString('es-CO',{ hour:'numeric', minute:'2-digit' }) })
      return true
    } catch { setEstado(p => ({ ...p, ok:false })); return false }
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

  const fetchRed = useCallback(async () => {
    try {
      const res = await fetch('/api/depuracion-red?conteo=1')
      if (res.ok) setCasosRed((await res.json()).pendientes ?? 0)
    } catch {}
  }, [])

  const fetchSolicitudes = useCallback(async () => {
    try {
      const res = await fetch('/api/solicitudes?conteo=1')
      if (res.ok) setNuevasSol((await res.json()).nuevas ?? 0)
      else console.error('[solicitudes] HTTP', res.status)
    } catch (e) { console.error('[solicitudes]', e) }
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
    fetchClients(); fetchReports(); fetchPlans(); fetchRed(); fetchSolicitudes()
  }, [fetchClients, fetchReports, fetchPlans, fetchRed, fetchSolicitudes])

  // El tema elegido se conserva en este navegador.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage solo existe en el navegador
    try { setDark(localStorage.getItem('mf_tema') === 'oscuro'); setContraido(localStorage.getItem('mf_menu') === 'contraido') } catch {}
  }, [])
  const cambiarTema = () => setDark(d => { try { localStorage.setItem('mf_tema', d ? 'claro' : 'oscuro') } catch {} ; return !d })

  // Los datos se recargan solo cuando hubo movimientos (ver useMovimientos).
  const recargar = useCallback(async () => { const [ok] = await Promise.all([fetchClients(), fetchReports()]); return ok === true }, [fetchClients, fetchReports])
  const llegaron = (nuevos: Movimiento[]) => {
    if (nuevos.some(m => m.categoria === 'solicitudes')) fetchSolicitudes()
    if (nuevos.some(m => m.categoria === 'red')) fetchRed()
    const ajenos = nuevos.filter(m => !m.propio)
    ajenos.slice(0, 3).reverse().forEach(m => toast.custom(
      <div className="mf-ventana flex w-[min(22rem,calc(100vw-1.5rem))] items-start gap-3 rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] p-3 text-[var(--c-t)] shadow-[var(--c-sg)]"><FilaMovimiento m={m}/></div>, { id:`mov-${m.id}`, duration:7000 }))
    if (ajenos.length > 3) toast(`${ajenos.length - 3} movimientos más en la campana`)
  }
  const mov = useMovimientos({ recargar, llegaron })

  const handleSaveClient = async () => {
    if (!form.name||!form.cellphone||!form.plan) { setErrorForm('Nombre, celular y plan son obligatorios.'); return }
    if (savingClient) return
    setSavingClient(true); setErrorForm('')
    try {
      const url = editClient ? `/api/clients/${editClient.id}` : '/api/clients'
      // Al editar se envia solo lo que cambio: asi no se pisa un pago o un estado que
      // se haya registrado mientras el formulario estaba abierto.
      const datos = editClient ? Object.fromEntries(Object.entries(form).filter(([k, v]) => String(v ?? '') !== String(editClient[k as keyof Client] ?? '')))  : { ...form, ...(solicitud && { solicitud_id: solicitud.id }) }
      const res = await fetch(url, { method: editClient?'PUT':'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(datos) })
      if (res.ok) {
        if (!editClient) {
          // Cliente NUEVO: limpiar filtros para que sea visible de inmediato
          setFiltros(SIN_FILTROS)
        }
        setShowModal(false); setEditClient(null); setForm(EMPTY_CLIENT); setSolicitud(null)
        toast.success(editClient ? 'Cambios guardados' : 'Cliente creado')
        // Trae el movimiento y, con el, los datos nuevos (incluida la lista de solicitudes).
        void mov.revisar()
        await fetchClients()   // ← await: espera que la lista se actualice antes de cerrar
      }
      else { const err = await res.json().catch(() => null); setErrorForm(err?.error || 'No se pudo guardar el cliente.') }
    } catch { setErrorForm('No hay conexión. El cliente no se guardó.') } finally { setSavingClient(false) }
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

  const openEditClient = (c:Client) => { setSolicitud(null); setEditClient(c); setForm({...c, incluye_tv: Number(c.incluye_tv)}); setErrorForm(''); setShowModal(true) }
  const getPlanColor = (n:string) => plans.find(p=>p.name===n)?.color ?? '#64748b'
  const filteredClients = useMemo(() => {
    const q = normalizar(filtros.search)
    return clients.filter(c =>
      (!q || [c.name, c.cellphone, c.cedula, c.reference, c.neighborhood, c.ip_address].some(v => normalizar(v).includes(q)))
      && (!filtros.plan   || c.plan === filtros.plan)
      && (!filtros.status || c.status === filtros.status)
      && (!filtros.clase  || c.classification === filtros.clase)
      && (!filtros.dia    || (filtros.dia==='sin_definir' ? !c.dia_pago : c.dia_pago===filtros.dia)))
  }, [clients, filtros])
  const suspendidos = useMemo(() => clients.filter(c => grupoSuspendido(c.status, c.classification)).length, [clients])
  const recoger = useMemo(() => clients.filter(c => c.classification==='RECOGER_EQUIPO').length, [clients])
  const sinFecha = useMemo(() => clients.filter(c => c.classification==='SIN_FECHA'), [clients])
  const cargando = estado.ok === null
  const crearDesdeSolicitud = (s:Solicitud) => {
    setSolicitud(s); setEditClient(null); setErrorForm('')
    setForm({ ...EMPTY_CLIENT, name:s.nombre, cedula:s.cedula, cellphone:s.celular, telefono_alternativo:s.alternativo, email:s.correo, address:s.direccion, punto_referencia:s.referencia,
      neighborhood:s.barrio, commune:s.comuna, city:s.ciudad, plan:s.plan, plan_value:s.plan_valor, incluye_tv:s.tv, notes:`Solicitud n.º ${s.id} del formulario público` })
    setShowModal(true)
  }
  const nuevoCliente = () => { setSolicitud(null); setEditClient(null); setForm(EMPTY_CLIENT); setErrorForm(''); setShowModal(true) }
  const contraer = () => setContraido(v => { try { localStorage.setItem('mf_menu', v ? 'abierto' : 'contraido') } catch {} ; return !v })
  const irA = (t:TabKey) => { setAtajo(null); setTab(t); setSidebarOpen(false); window.scrollTo(0,0) }

  const hacerAtajo = (accion:Accion) => {
    irA(accion==='cliente' ? 'clients' : accion==='pago' ? 'payments' : 'tecnicos')
    if (accion==='cliente') nuevoCliente()
    else setAtajo({ accion, n:Date.now() })
  }

  const handleLogout = async () => { await fetch('/api/auth/logout',{method:'POST'}); router.push('/login'); router.refresh() }


  return (
    <div className="min-h-dvh" style={{...tema(dark), backgroundColor:BG}}>
      <Toaster position="top-right" containerStyle={{top:78}} toastOptions={{style:{background:CARD,color:TEXT,border:`1px solid ${BORDER}`,fontSize:15,fontWeight:600,borderRadius:10}}}/>
      <MenuLateral tab={tab} ir={irA} abierto={sidebarOpen} cerrar={()=>setSidebarOpen(false)} contraido={contraido} contraer={contraer} estado={estado}
        conteos={{ clients:clients.length, sin_fecha:sinFecha.length, suspendidos, recoger, depuracion:casosRed, solicitudes:nuevasSol }}/>

      <div className={`flex min-h-dvh min-w-0 flex-col transition-[margin] duration-200 ${contraido?'lg:ml-[68px]':'lg:ml-[272px]'}`}>
        <Barra tab={tab} menuAbierto={sidebarOpen} abrirMenu={()=>setSidebarOpen(true)} inicio={()=>irA('dashboard')} dark={dark} cambiarTema={cambiarTema} salir={handleLogout}
          buscar={search=>{setFiltros({...SIN_FILTROS,search});irA('clients')}}>
          <NotificationBell mov={mov} irCobranzas={()=>irA('cobranzas')} irBitacora={()=>irA('bitacora')}/>
        </Barra>

      <main className={tab==='mapa'?'w-full flex-1':'mx-auto w-full max-w-[1440px] flex-1 p-3 pb-24 sm:p-6 sm:pb-28'}>
        {estado.ok===false&&(
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg px-3 py-2 text-[15px] font-medium" style={{backgroundColor:'var(--c-ers)',color:'var(--c-er)'}}>
            {clients.length?'No se pudieron actualizar los datos. Lo que ve puede estar desactualizado.':'No se pudieron cargar los datos.'}
            <button type="button" onClick={()=>{fetchClients();fetchReports();fetchPlans()}} className="h-9 cursor-pointer rounded-lg border border-current px-3 font-semibold">Reintentar</button>
          </div>
        )}
        {/* key={tab}: cada pantalla se monta de nuevo y entra con su animación. */}
        <div key={tab} className="mf-entra">
        {tab==='dashboard'&&(<Inicio stats={stats} clases={classStats} clientes={clients} suspendidos={suspendidos} reportes={reports} cargando={cargando} ir={irA} verCliente={setViewClient} nuevo={nuevoCliente}
          verClase={c=>{setFiltros({...SIN_FILTROS,clase:c});irA('clients')}}/>)}
        {tab==='plans'&&(<Planes planes={plans} clientes={clients} tv={tvPlan.value}/>)}
        {tab==='clients'&&(<Clientes clientes={clients} filtrados={filteredClients} filtros={filtros} filtrar={f=>setFiltros(p=>({...p,...f}))} clases={classStats} planes={plans} cargando={cargando}
          colorPlan={getPlanColor} nuevo={nuevoCliente} ver={setViewClient} editar={openEditClient} whatsapp={setWAClient} eliminar={handleDeleteClient}/>)}
        {tab==='suspendidos'&&(<Suspendidos ver={id=>setViewClient(clients.find(c=>c.id===id)??null)}/>)}
        {tab==='recoger'&&(<RecogerEquipo ver={id=>setViewClient(clients.find(c=>c.id===id)??null)} editar={id=>{const c=clients.find(x=>x.id===id);if(c)openEditClient(c)}} whatsapp={id=>setWAClient(clients.find(c=>c.id===id)??null)} irOrdenes={()=>irA('tecnicos')}/>)}
        {tab==='sin_fecha'&&(<SinFecha clientes={sinFecha} colorPlan={getPlanColor} ver={setViewClient} editar={openEditClient} whatsapp={setWAClient}/>)}
        {tab==='payments'&&(<PagosTab key={`${tab}-${atajo?.n ?? 0}`} registrar={atajo?.accion==='pago'}/>)}
        {tab==='cobranzas'&&(<CobranzasTab key={tab}/>)}
        {tab==='reports'&&(<ReportesTab key={tab}/>)}
        {tab==='tecnicos'&&(<TecnicosTab key={`${tab}-${atajo?.n ?? 0}`} nuevaOrden={atajo?.accion==='orden'}/>)}
        {tab==='resultados'&&(<ResultadosTab dark={dark} BG={BG} CARD={CARD} CARD2={CARD2} BORDER={BORDER} TEXT={TEXT} MUTED={MUTED}/>)}
        {tab==='precintos'&&(<PrecintosTab key={tab} dark={dark}/>)}
        {tab==='depuracion'&&(<DepuracionRed key={tab} clientes={clients} ver={id=>setViewClient(clients.find(c=>c.id===id)??null)} irPagos={()=>irA('payments')} cambio={()=>{fetchClients();fetchRed()}}/>)}
        {tab==='solicitudes'&&(<Solicitudes key={tab} version={mov.version} crearCliente={crearDesdeSolicitud} verCliente={id=>setViewClient(clients.find(c=>c.id===id)??null)} cambio={fetchSolicitudes}/>)}
        {tab==='bitacora'&&(<Bitacora key={tab} version={mov.version}/>)}
        {tab==='mapa'&&(<MapaTab key={tab} dark={dark}/>)}
        </div>
      </main>
      </div>

      <BotonMas hacer={hacerAtajo} subir={tab==='mapa'}/>
      {viewClient&&(<FichaCliente cliente={viewClient} cerrar={()=>setViewClient(null)} editar={()=>{openEditClient(viewClient);setViewClient(null)}} whatsapp={()=>{setWAClient(viewClient);setViewClient(null)}}/>)}
      {waClient&&(<VentanaWhatsapp key={waClient.id} cliente={waClient} cerrar={()=>setWAClient(null)}/>)}
      {showModal&&(<FormCliente form={form} setForm={setForm} plans={plans} editando={!!editClient} error={errorForm} guardando={savingClient} guardar={handleSaveClient} cerrar={()=>setShowModal(false)}/>)}
    </div>
  )
}
