'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle, ChevronDown, Clock, Eye, ImagePlus, MessageCircle, Pencil, Phone, Plus, RefreshCw, Trash2, UserPlus, Users, Wrench, X } from 'lucide-react';
import { ErrorCarga, Ventana, bIcono, bPrimario, bSecundario, cCampo, cTarjeta, foco } from '@/components/cajas/ui';
import { Buscador, Cargando, Indicador, Segmentos, Titulo, Vacio, cTh, orden } from '@/components/panel/ui';

interface Technician { id:number; name:string; cedula:string; phone:string; cellphone:string; email:string; photo_url:string; role:string; specialty:string; status:string; notes:string; created_at:string; puede_registrar_cajas?:number; }
interface ClientResult { id:number; name:string; address:string; neighborhood:string; commune:string; cellphone:string; plan:string; status:string; cedula:string; punto_referencia:string; }
interface WorkOrder { id:number; order_number:string; technician_id:number; client_id:number; task_type:string; task_description:string; priority:string; scheduled_date:string; scheduled_time:string; status:string; notes:string; created_by:string; whatsapp_tech_sent:number; whatsapp_client_sent:number; created_at:string; technician_name?:string; technician_phone?:string; technician_role?:string; client_name?:string; client_address?:string; client_phone?:string; client_plan?:string; client_status?:string; client_neighborhood?:string; client_punto_referencia?:string; completion_notes?:string; started_at?:string; completed_at?:string; duration_minutes?:number; after_photos?:string; tech_resultado?:string; foto_referencia?:string; }

const TASK_TYPES = [
  { value:'INSTALACION_SERVICIO',  label:'Instalación de servicio', color:'#16a34a' },
  { value:'ESTUDIO_ZONA',          label:'Estudio de zona',          color:'#2563eb' },
  { value:'RETIRO_EQUIPOS',        label:'Retiro de equipos',        color:'#dc2626' },
  { value:'ACTUALIZACION',         label:'Actualización',            color:'#7c3aed' },
  { value:'REPARACION',            label:'Reparación',               color:'#ea580c' },
  { value:'SOPORTE',               label:'Soporte técnico',          color:'#0891b2' },
  { value:'INSTALACION_ELECTRICA', label:'Instalación eléctrica',    color:'#ca8a04' },
  { value:'OTRA',                  label:'Otra área',                color:'#475569' },
];
const PRIORITIES = [
  { value:'low',    label:'Baja',    color:'#475569' },
  { value:'normal', label:'Normal',  color:'#2563eb' },
  { value:'high',   label:'Alta',    color:'#ea580c' },
  { value:'urgent', label:'Urgente', color:'#dc2626' },
];
const ORDER_STATUSES = [
  { value:'pending',     label:'Pendiente',  color:'#ca8a04' },
  { value:'in_progress', label:'En proceso', color:'#2563eb' },
  { value:'completed',   label:'Completada', color:'#16a34a' },
  { value:'cancelled',   label:'Cancelada',  color:'#475569' },
];
const TECH_ROLES = ['Tecnico Lider','Tecnico','Auxiliar Tecnico','Instalador','Supervisor'];
const EMPTY_T = { name:'',cedula:'',phone:'',cellphone:'',email:'',photo_url:'',role:'Tecnico',specialty:'',status:'active',notes:'' };
const EMPTY_O = { technician_ids:[] as number[],technician_id:0,client_id:0,task_type:'',task_description:'',priority:'normal',scheduled_date:'',scheduled_time:'',notes:'',created_by:'Ana María Ibarguen',fotos_referencia:[] as string[] };

// Acerca el color al del texto para que se lea en claro y en oscuro.
const tinta = (c:string) => `color-mix(in srgb, ${c} 55%, var(--c-t))`;

const tCfg = (v:string) => TASK_TYPES.find(t=>t.value===v);
const pCfg = (v:string) => PRIORITIES.find(p=>p.value===v);
const sCfg = (v:string) => ORDER_STATUSES.find(s=>s.value===v);



const RESULTADOS: Record<string,{label:string;color:string}> = {
  COMPLETADA:          { label:'Orden completada',               color:'#16a34a' },
  COMPLETADA_DETALLES: { label:'Orden completada con detalles',  color:'#d97706' },
  NO_REALIZADA:        { label:'Orden no realizada por novedad', color:'#dc2626' },
};
const cEtiqueta = 'mb-1 block text-[15px] font-medium';
const cArea = `${cCampo} !h-auto resize-y py-2`;

// Fuera del componente: si se definen adentro, los campos pierden el foco al escribir.
const Campo = ({ label, ancho, children }:{ label:string; ancho?:boolean; children:React.ReactNode }) => (
  <label className={`block text-[15px] font-medium ${ancho?'sm:col-span-2':''}`}><span className="mb-1 block">{label}</span>{children}</label>
);
const Chip = ({ color, children }:{ color:string; children:React.ReactNode }) => (
  <span className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[13px] font-semibold" style={{ backgroundColor:`color-mix(in srgb, ${color} 13%, var(--c-s))`, color:tinta(color) }}>{children}</span>
);
const Dato = ({ t, children }:{ t:string; children:React.ReactNode }) => (
  <section className="border-b border-[var(--c-b)] pb-3 last:border-0 last:pb-0"><h4 className="mb-0.5 text-[13.5px] font-semibold text-[var(--c-r)]">{t}</h4><div className="break-words">{children}</div></section>
);
// Una foto suelta o una lista en JSON.
function fotosDe(v?:string):string[] {
  if(!v||v==='[]') return [];
  try{ const p=JSON.parse(v); return Array.isArray(p)?p.filter(x=>typeof x==='string'&&x):[]; }catch{ return /^(https?:|data:image)/.test(v)?[v]:[]; }
}
const Fotos = ({ lista }:{ lista:string[] }) => (
  <div className="mt-1.5 grid grid-cols-3 gap-2">{lista.map((u,i)=><a key={i} href={u} target="_blank" rel="noreferrer"><img src={u} alt={`Foto ${i+1}`} className="aspect-square w-full rounded-lg border border-[var(--c-b)] object-cover" onError={e=>{(e.target as HTMLImageElement).style.display='none';}}/></a>)}</div>
);

/** Con nuevaOrden, abre de una vez el formulario de la orden. */
export default function TecnicosTab({ nuevaOrden = false }: { nuevaOrden?: boolean }) {
  const [technicians,setTechnicians]=useState<Technician[]>([]);
  const [workOrders,setWorkOrders]=useState<WorkOrder[]>([]);
  const [loadT,setLoadT]=useState(false);
  const [errT,setErrT]=useState(false);
  const [errO,setErrO]=useState(false);
  const [permisoId,setPermisoId]=useState<number|null>(null);
  const [loadO,setLoadO]=useState(false);
  const [saving,setSaving]=useState(false);
  const [showTM,setShowTM]=useState(false);
  const [editT,setEditT]=useState<Technician|null>(null);
  const [tForm,setTForm]=useState({...EMPTY_T});
  const [showOM,setShowOM]=useState(nuevaOrden);
  const [editO,setEditO]=useState<WorkOrder|null>(null);
  const [viewOrder,setViewOrder]=useState<WorkOrder|null>(null);
  const [oForm,setOForm]=useState({...EMPTY_O});
  const [cs,setCs]=useState('');
  const [cRes,setCRes]=useState<ClientResult[]>([]);
  const [selC,setSelC]=useState<ClientResult|null>(null);
  const [searchingC,setSearchingC]=useState(false);
  const [showCD,setShowCD]=useState(false);
  const [oTab,setOTab]=useState<'all'|'pending'|'in_progress'|'completed'|'cancelled'>('all');

  // Un fallo siempre se avisa: nunca se muestra como "no hay datos".
  const fetchT=useCallback(async()=>{ setLoadT(true); try{ const r=await fetch('/api/technicians'); if(!r.ok) throw new Error('HTTP '+r.status); const d=await r.json(); setTechnicians(d.technicians??[]); setErrT(false); }catch(e){console.error(e);setErrT(true);}finally{setLoadT(false);} },[]);
  const fetchO=useCallback(async()=>{ setLoadO(true); try{ const r=await fetch('/api/work-orders?limit=200'); if(!r.ok) throw new Error('HTTP '+r.status); const d=await r.json(); setWorkOrders(d.workOrders??[]); setErrO(false); }catch(e){console.error(e);setErrO(true);}finally{setLoadO(false);} },[]);
  useEffect(()=>{ fetchT(); fetchO(); },[fetchT,fetchO]);

  useEffect(()=>{
    if(!cs.trim()){setCRes([]);return;}
    const t=setTimeout(async()=>{ setSearchingC(true); try{ const r=await fetch(`/api/clients?search=${encodeURIComponent(cs)}&limit=10`); const d=await r.json(); setCRes(d.clients??[]); setShowCD(true); }catch(_e){}finally{setSearchingC(false);} },350);
    return()=>clearTimeout(t);
  },[cs]);

  function openNT(){ setEditT(null); setTForm({...EMPTY_T}); setShowTM(true); }
  function openET(t:Technician){ setEditT(t); setTForm({name:t.name,cedula:t.cedula,phone:t.phone,cellphone:t.cellphone,email:t.email,photo_url:t.photo_url,role:t.role,specialty:t.specialty,status:t.status,notes:t.notes}); setShowTM(true); }
  async function saveT(){ if(!tForm.name.trim()){alert('El nombre es requerido');return;} setSaving(true); try{ const r=await fetch(editT?`/api/technicians/${editT.id}`:'/api/technicians',{method:editT?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(tForm)}); if(!r.ok){const e=await r.json();alert(e.error??'Error');return;} setShowTM(false);fetchT(); }finally{setSaving(false);} }
  async function delT(id:number,name:string){ if(!confirm(`Eliminar a ${name}?`))return; const r=await fetch(`/api/technicians/${id}`,{method:'DELETE'}); if(!r.ok){const e=await r.json();alert(e.error??'Error');return;} fetchT(); }

  async function cambiarPermiso(t:Technician){
    const puede=!t.puede_registrar_cajas;
    setPermisoId(t.id);
    try{
      const r=await fetch(`/api/technicians/${t.id}/permiso-cajas`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({puede})});
      const d=await r.json().catch(()=>null);
      if(!r.ok){alert(d?.error??'No se pudo cambiar el permiso');return;}
      setTechnicians(p=>p.map(x=>x.id===t.id?{...x,puede_registrar_cajas:d.puede_registrar_cajas}:x));
    }catch{alert('No hay conexión. El permiso no cambió.');}finally{setPermisoId(null);}
  }

  function openNO(){ setEditO(null); setOForm({...EMPTY_O}); setSelC(null); setCs(''); setShowOM(true); }
  // Los tecnicos adicionales se guardan por nombre en las notas de la orden.
  const adicionalesDe=(o:WorkOrder)=>{ const n=(o.notes??'').split('Tecnicos adicionales:')[1]?.split('|')[0].split(',').map(x=>x.trim())??[]; return technicians.filter(x=>x.id!==o.technician_id&&n.includes(x.name)).map(x=>x.id); };
  function openEO(o:WorkOrder){ setEditO(o); setOForm({technician_ids:[o.technician_id,...adicionalesDe(o)],technician_id:o.technician_id,client_id:o.client_id,task_type:o.task_type,task_description:o.task_description,priority:o.priority,scheduled_date:o.scheduled_date,scheduled_time:o.scheduled_time,notes:o.notes,created_by:o.created_by,fotos_referencia: (() => { try { const v = o.foto_referencia ?? ''; if (!v) return []; const p = JSON.parse(v); return Array.isArray(p) ? p : [v]; } catch { return o.foto_referencia ? [o.foto_referencia] : []; } })()}); setSelC({id:o.client_id,name:o.client_name??'',address:o.client_address??'',neighborhood:o.client_neighborhood??'',commune:'',cellphone:o.client_phone??'',plan:o.client_plan??'',status:o.client_status??'',cedula:'',punto_referencia:o.client_punto_referencia??''}); setCs(o.client_name??'');setShowOM(true); }
  async function saveO(){
    const ids=oForm.technician_ids??[];
    if(ids.length===0){alert('Selecciona al menos un tecnico');return;}
    if(!oForm.client_id){alert('Selecciona un cliente');return;}
    if(!oForm.task_type){alert('Selecciona el tipo de tarea');return;}
    setSaving(true);
    try{
      const primaryId = editO ? oForm.technician_id : ids[0];
      const extraIds = ids.filter(x=>x!==primaryId);
      const extraTechs = extraIds.map(tid=>{ const t=technicians.find(x=>x.id===tid); return t?t.name:''; }).filter(Boolean);
      // Limpiar 'Tecnicos adicionales:...' previo para no duplicar al editar
      const baseNotes = (oForm.notes??'').split('|').map((s:string)=>s.trim()).filter((s:string)=>!s.startsWith('Tecnicos adicionales:')).join(' | ').trim();
      let notesVal = baseNotes;
      if(extraTechs.length>0){
        const extraLine = 'Tecnicos adicionales: '+extraTechs.join(', ');
        notesVal = notesVal ? notesVal+' | '+extraLine : extraLine;
      }
      if(editO){
        const body={...oForm,technician_id:oForm.technician_id,notes:notesVal,status:editO.status,whatsapp_tech_sent:editO.whatsapp_tech_sent,whatsapp_client_sent:editO.whatsapp_client_sent,foto_referencia:JSON.stringify(oForm.fotos_referencia??[])};
        const r=await fetch(`/api/work-orders/${editO.id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        if(!r.ok){const e=await r.json();alert(e.error??'Error');return;}
        // A cada tecnico agregado al editar se le crea su propia orden, como al crearla.
        const antes=[editO.technician_id,...adicionalesDe(editO)];
        for(const nuevo of extraIds.filter(x=>!antes.includes(x))){
          const n=await fetch('/api/work-orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...oForm,technician_id:nuevo,extra_technician_ids:[],is_secondary:true,notes:notesVal,foto_referencia:JSON.stringify(oForm.fotos_referencia??[])})});
          if(!n.ok) alert('La orden se guardó, pero no se le pudo asignar a '+(technicians.find(x=>x.id===nuevo)?.name??'un técnico')+'.');
        }
      } else {
        const body={...oForm,technician_id:primaryId,extra_technician_ids:extraIds,notes:notesVal,foto_referencia:JSON.stringify(oForm.fotos_referencia??[])};
        const r=await fetch('/api/work-orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        if(!r.ok){const e=await r.json();alert(e.error??'Error');return;}

          }
      setShowOM(false);fetchO();
    }finally{setSaving(false);}
  }
  // Ejecuta un cambio en una orden y avisa si no quedo guardado.
  async function cambiarOrden(id:number,opciones:RequestInit,queja:string){
    try{ const r=await fetch(`/api/work-orders/${id}`,opciones); if(!r.ok){ const e=await r.json().catch(()=>null); alert(queja+(e?.error?' '+e.error:'')); } }
    catch{ alert(queja+' No hay conexión.'); }
    fetchO();
  }
  const conJson=(body:unknown):RequestInit=>({method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  async function delO(id:number,num:string){ if(!confirm(`¿Eliminar la orden ${num}? No se puede deshacer.`))return; await cambiarOrden(id,{method:'DELETE'},'La orden no se eliminó.'); }
  async function chgStatus(id:number,status:string,o:WorkOrder){ await cambiarOrden(id,conJson({...o,status}),'El estado no cambió.'); }

  async function waC(o:WorkOrder){ const t=tCfg(o.task_type); const msg=[`MEDIFIBRA S.A.S - Agendamiento de Visita Tecnica`,`Orden: ${o.order_number}`,``,`Estimado(a) ${o.client_name},`,``,`Le informamos que hemos programado una visita tecnica:`,`Servicio: ${t?.label??o.task_type}`,`Fecha: ${o.scheduled_date||'Por definir'}${o.scheduled_time?' a las '+o.scheduled_time+' hrs':''}`,`Tecnicos asignados: ${o.technician_name}${o.notes&&o.notes.includes('Tecnicos adicionales:')?', '+o.notes.split('Tecnicos adicionales:')[1].split('|')[0].trim():''}`,``,`Direccion registrada: ${o.client_address??''}`,``,`Para dudas comuniquese al 333 728 8745`,``,`Ver detalle de su orden en:`,`https://medifibra-filc.vercel.app/orden-publica/${o.id}`,``,`Medifibra S.A.S - "Conectate con velocidad real"`].join('\n'); window.open(`https://wa.me/57${o.client_phone}?text=${encodeURIComponent(msg)}`,'_blank'); await cambiarOrden(o.id,conJson({...o,whatsapp_client_sent:1}),'No se registró el envío.'); }

  const filtered=workOrders.filter(o=>oTab==='all'||o.status===oTab);
  const stats={ total:workOrders.length, pending:workOrders.filter(o=>o.status==='pending').length, in_progress:workOrders.filter(o=>o.status==='in_progress').length, completed:workOrders.filter(o=>o.status==='completed').length };

  const activos = technicians.filter(t=>t.status==='active');
  const resultado = viewOrder?.tech_resultado ? RESULTADOS[viewOrder.tech_resultado] ?? { label:viewOrder.tech_resultado, color:'#475569' } : null;
  const dur = Number(viewOrder?.duration_minutes) || 0;

  return (
    <div className="space-y-4">
      <Titulo titulo="Técnicos y órdenes" detalle="Asigne tareas y siga el trabajo en campo.">
        <button type="button" className={bSecundario} onClick={openNT}><UserPlus className="size-4"/>Nuevo técnico</button>
        <button type="button" className={bPrimario} onClick={openNO}><Plus className="size-4"/>Nueva orden</button>
      </Titulo>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Indicador i={0} titulo="Pendientes" valor={stats.pending} nota="Por iniciar" icono={Clock} tono="av" cargando={loadO&&!stats.total} ir={()=>setOTab('pending')}/>
        <Indicador i={1} titulo="En proceso" valor={stats.in_progress} nota="En sitio ahora" icono={Wrench} cargando={loadO&&!stats.total} ir={()=>setOTab('in_progress')}/>
        <Indicador i={2} titulo="Completadas" valor={stats.completed} nota="De las últimas 200" icono={CheckCircle} tono="ok" cargando={loadO&&!stats.total} ir={()=>setOTab('completed')}/>
        <Indicador i={3} titulo="Técnicos activos" valor={activos.length} nota={`${technicians.length} registrados`} icono={Users} cargando={loadT&&!technicians.length}/>
      </div>

      {/* ── ORDENES DE SERVICIO ── */}
      <section className={`${cTarjeta} mf-entra overflow-hidden`} style={orden(4)}>
        <div className="flex items-center gap-2 border-b border-[var(--c-b)] p-3">
          <Segmentos nombre="Estado de la orden" valor={oTab} cambiar={setOTab} opciones={[
            {valor:'all',texto:'Todas',n:stats.total},{valor:'pending',texto:'Pendientes',n:stats.pending},{valor:'in_progress',texto:'En proceso',n:stats.in_progress},
            {valor:'completed',texto:'Completadas',n:stats.completed},{valor:'cancelled',texto:'Canceladas',n:workOrders.filter(o=>o.status==='cancelled').length}]}/>
          <button type="button" className={`${bIcono} ml-auto`} aria-label="Actualizar órdenes" title="Actualizar" onClick={fetchO}><RefreshCw className={`size-4 ${loadO?'animate-spin':''}`}/></button>
        </div>
        {loadO&&!workOrders.length ? <div className="space-y-3 p-4">{[1,2,3,4].map(i=><div key={i} className="mf-esqueleto h-9"/>)}</div>
          : errO ? <p role="alert" className="px-4 py-10 text-center text-[15px] font-semibold text-[var(--c-er)]">No se pudieron cargar las órdenes. Use Actualizar para intentar de nuevo.</p>
          : !filtered.length ? <Vacio icono={Wrench} titulo="No hay órdenes en esta lista"/>
          : (
            <div className="relative overflow-x-auto">
              <table className="w-full text-[15px]">
                <thead><tr className="border-b border-[var(--c-b)] bg-[var(--c-s2)]">{['Orden','Tarea y técnico','Cliente','Fecha','Estado',''].map((h,i)=><th key={i} className={`${cTh} !px-3`}>{h||<span className="sr-only">Acciones</span>}</th>)}</tr></thead>
                <tbody key={oTab} className="mf-aparece divide-y divide-[var(--c-b)]">
                  {filtered.map(o=>{
                    const tc=tCfg(o.task_type), pc=pCfg(o.priority), sc=sCfg(o.status);
                    return (
                      <tr key={o.id} className="transition-colors hover:bg-[var(--c-s2)]">
                        <td className="whitespace-nowrap px-3 py-2"><p className="font-semibold tabular-nums text-[var(--c-pt)]">{o.order_number}</p>{pc&&<p className="text-[13.5px]" style={{color:tinta(pc.color)}}>Prioridad {pc.label.toLowerCase()}</p>}</td>
                        <td className="whitespace-nowrap px-3 py-2">{tc?<span className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-sm" style={{backgroundColor:tc.color}}/>{tc.label}</span>:'Sin tipo'}<p className="text-[13.5px] text-[var(--c-m)]">{o.technician_name??'Sin técnico'}</p></td>
                        <td className="max-w-48 px-3 py-2"><p className="truncate font-semibold">{o.client_name??'Sin cliente'}</p><p className="truncate text-[13.5px] text-[var(--c-m)]">{o.client_address}{o.client_status&&o.client_status!=='active'&&<b className="text-[var(--c-er)]"> Inactivo</b>}</p></td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">{o.scheduled_date||<span className="text-[var(--c-m)]">Sin fecha</span>}{o.scheduled_time&&<p className="text-[13.5px] text-[var(--c-m)]">{o.scheduled_time}</p>}</td>
                        <td className="px-3 py-2">
                          <span className="relative inline-block rounded-full focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--c-pt)]">
                            {sc&&<Chip color={sc.color}>{sc.label}<ChevronDown className="size-3" aria-hidden/></Chip>}
                            <select aria-label={`Estado de ${o.order_number}`} value={o.status} onChange={e=>chgStatus(o.id,e.target.value,o)} className="absolute inset-0 size-full cursor-pointer text-base opacity-0">{ORDER_STATUSES.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select>
                          </span>
                        </td>
                        <td className="py-1 pr-2">
                          <div className="flex justify-end">
                            <button type="button" className={`${bIcono} !size-9`} title="Ver detalle" aria-label={`Ver ${o.order_number}`} onClick={()=>setViewOrder(o)}><Eye className="size-4"/></button>
                            <button type="button" className={`${`${bIcono} !size-9`} ${o.whatsapp_client_sent?'!text-[var(--c-ok)]':''}`} title={`WhatsApp al cliente${o.whatsapp_client_sent?' (enviado)':''}`} aria-label={`WhatsApp al cliente de ${o.order_number}`} onClick={()=>waC(o)}><MessageCircle className="size-4"/></button>
                            <button type="button" className={`${bIcono} !size-9`} title="Editar" aria-label={`Editar ${o.order_number}`} onClick={()=>openEO(o)}><Pencil className="size-4"/></button>
                            <button type="button" className={`${`${bIcono} !size-9`} hover:!bg-[var(--c-ers)] hover:!text-[var(--c-er)]`} title="Eliminar" aria-label={`Eliminar ${o.order_number}`} onClick={()=>delO(o.id,o.order_number)}><Trash2 className="size-4"/></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
      </section>

      {/* ── PERSONAL TECNICO ── */}
      <h3 className="pt-2 text-[20px] font-bold tracking-tight">Personal técnico</h3>
      {loadT&&!technicians.length ? <Cargando filas={3}/>
        : errT ? <ErrorCarga mensaje="No se pudieron cargar los técnicos." reintentar={fetchT}/>
        : !technicians.length ? <section className={cTarjeta}><Vacio icono={Users} titulo="No hay técnicos registrados"/></section>
        : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4">
            {technicians.map((t,i)=>{
              const abiertas=workOrders.filter(o=>o.technician_id===t.id&&o.status!=='completed'&&o.status!=='cancelled').length;
              return (
                <article key={t.id} style={orden(i+5)} className={`${cTarjeta} mf-entra group flex max-w-[360px] flex-col overflow-hidden transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg`}>
                  <div className="relative grid aspect-[4/5] place-items-center overflow-hidden bg-[var(--c-ps)] text-7xl font-bold text-[var(--c-pt)]">
                    {t.name.charAt(0).toUpperCase()}
                    {t.photo_url&&<img src={`/api/img-proxy?url=${encodeURIComponent(t.photo_url)}`} alt={`Foto de ${t.name}`} loading="lazy" className="absolute inset-0 size-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]" onError={e=>{(e.target as HTMLImageElement).style.display='none';}}/>}
                    <span className="absolute left-3 top-3 inline-flex h-7 items-center gap-1.5 rounded-full bg-[var(--c-s)] px-2.5 text-[13px] font-semibold shadow-sm" style={{color:t.status==='active'?'var(--c-ok)':'var(--c-m)'}}><span className="size-2 rounded-full bg-current"/>{t.status==='active'?'Activo':'Inactivo'}</span>
                  </div>
                  <div className="flex items-start gap-2 px-4 pt-3.5">
                    <div className="min-w-0 flex-1"><h4 className="text-[17px] font-bold leading-snug">{t.name}</h4><p className="text-[14px] text-[var(--c-m)]">{[t.role,t.specialty].filter(Boolean).join(', ')}</p></div>
                    <div className="-mr-2 flex shrink-0">
                      <button type="button" className={bIcono} title="Editar" aria-label={`Editar a ${t.name}`} onClick={()=>openET(t)}><Pencil className="size-[18px]"/></button>
                      <button type="button" className={`${bIcono} hover:!bg-[var(--c-ers)] hover:!text-[var(--c-er)]`} title="Eliminar" aria-label={`Eliminar a ${t.name}`} onClick={()=>delT(t.id,t.name)}><Trash2 className="size-[18px]"/></button>
                    </div>
                  </div>
                  <dl className="space-y-1 px-4 py-3 text-[14px] tabular-nums">
                    {t.cedula&&<div className="flex justify-between gap-3"><dt className="text-[var(--c-m)]">Cédula</dt><dd className="font-medium">{t.cedula}</dd></div>}
                    {t.cellphone&&<div className="flex justify-between gap-3"><dt className="text-[var(--c-m)]">Celular</dt><dd><a href={`tel:${t.cellphone}`} className="inline-flex items-center gap-1 font-medium text-[var(--c-pt)] hover:underline"><Phone className="size-3.5"/>{t.cellphone}</a></dd></div>}
                    {t.email&&<div className="flex justify-between gap-3"><dt className="text-[var(--c-m)]">Correo</dt><dd className="break-all text-right font-medium">{t.email}</dd></div>}
                    <div className="flex justify-between gap-3"><dt className="text-[var(--c-m)]">Órdenes abiertas</dt><dd className="font-semibold">{abiertas}</dd></div>
                  </dl>
                  {t.notes&&<p className="px-4 pb-3 text-[14px] text-[var(--c-m)]">{t.notes}</p>}
                  <button type="button" role="switch" aria-checked={!!t.puede_registrar_cajas} disabled={permisoId===t.id} onClick={()=>cambiarPermiso(t)}
                    className="mt-auto flex h-12 cursor-pointer items-center justify-between gap-3 border-t border-[var(--c-b)] px-4 text-[14.5px] font-medium hover:bg-[var(--c-s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-pt)] disabled:opacity-60">
                    Puede registrar cajas
                    <span aria-hidden className={`h-6 w-11 rounded-full p-0.5 transition-colors ${t.puede_registrar_cajas?'bg-[#15803d]':'bg-[var(--c-bi)]'}`}><span className={`block size-5 rounded-full bg-white shadow transition-transform ${t.puede_registrar_cajas?'translate-x-5':''}`}/></span>
                  </button>
                </article>
              );
            })}
          </div>
        )}

      {/* ── VENTANA TÉCNICO ── */}
      {showTM&&(
        <Ventana fija titulo={editT?'Editar técnico':'Nuevo técnico'} detalle="El nombre es obligatorio" cerrar={()=>setShowTM(false)}
          pie={<><button type="button" className={bSecundario} onClick={()=>setShowTM(false)}>Cancelar</button><button type="button" className={bPrimario} disabled={saving} onClick={saveT}>{saving?'Guardando':editT?'Guardar cambios':'Crear técnico'}</button></>}>
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <Campo label="Nombre completo *" ancho><input value={tForm.name} onChange={e=>setTForm(f=>({...f,name:e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g,'')}))} className={cCampo}/></Campo>
            <Campo label="Cédula"><input inputMode="numeric" value={tForm.cedula} onChange={e=>setTForm(f=>({...f,cedula:e.target.value.replace(/\D/g,'').slice(0,12)}))} className={cCampo}/></Campo>
            <Campo label="Cargo"><select value={tForm.role} onChange={e=>setTForm(f=>({...f,role:e.target.value}))} className={cCampo}>{TECH_ROLES.map(r=><option key={r} value={r}>{r}</option>)}</select></Campo>
            <Campo label="Celular"><input inputMode="numeric" value={tForm.cellphone} onChange={e=>setTForm(f=>({...f,cellphone:e.target.value.replace(/\D/g,'').slice(0,10)}))} className={cCampo}/></Campo>
            <Campo label="Teléfono"><input inputMode="numeric" value={tForm.phone} onChange={e=>setTForm(f=>({...f,phone:e.target.value.replace(/\D/g,'').slice(0,10)}))} className={cCampo}/></Campo>
            <Campo label="Correo"><input type="email" value={tForm.email} onChange={e=>setTForm(f=>({...f,email:e.target.value}))} className={cCampo}/></Campo>
            <Campo label="Especialidad"><input value={tForm.specialty} onChange={e=>setTForm(f=>({...f,specialty:e.target.value}))} placeholder="Fibra óptica" className={cCampo}/></Campo>
            <Campo label="Enlace de la foto" ancho><input value={tForm.photo_url} onChange={e=>setTForm(f=>({...f,photo_url:e.target.value}))} placeholder="https://i.ibb.co/" className={cCampo}/><span className="mt-1 block text-[13.5px] font-normal text-[var(--c-m)]">Suba la foto a imgbb.com y pegue el enlace directo.</span></Campo>
            <Campo label="Estado"><select value={tForm.status} onChange={e=>setTForm(f=>({...f,status:e.target.value}))} className={cCampo}><option value="active">Activo</option><option value="inactive">Inactivo</option></select></Campo>
            <Campo label="Notas" ancho><textarea value={tForm.notes} onChange={e=>setTForm(f=>({...f,notes:e.target.value}))} rows={2} className={cArea}/></Campo>
          </div>
        </Ventana>
      )}

      {/* ── VENTANA ORDEN ── */}
      {showOM&&(
        <Ventana ancha fija titulo={editO?`Editar ${editO.order_number}`:'Nueva orden de servicio'} detalle="Tarea, técnico y cliente son obligatorios" cerrar={()=>setShowOM(false)}
          pie={<><button type="button" className={bSecundario} onClick={()=>setShowOM(false)}>Cancelar</button><button type="button" className={bPrimario} disabled={saving} onClick={saveO}>{saving?'Guardando':editO?'Guardar cambios':'Crear orden'}</button></>}>
          <div className="space-y-4">
            <fieldset>
              <legend className={cEtiqueta}>Tipo de tarea *</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TASK_TYPES.map(t=>{ const sel=oForm.task_type===t.value; return (
                  <button key={t.value} type="button" aria-pressed={sel} onClick={()=>setOForm(f=>({...f,task_type:t.value}))} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[14px] font-medium leading-tight transition-colors ${foco} ${sel?'border-[var(--c-pt)] bg-[var(--c-ps)] font-semibold':'border-[var(--c-b)] hover:bg-[var(--c-s2)]'}`}><span aria-hidden className="size-2 shrink-0 rounded-sm" style={{backgroundColor:t.color}}/>{t.label}</button>
                ); })}
              </div>
            </fieldset>
            <fieldset>
              <legend className={cEtiqueta}>Técnicos *</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {activos.map(t=>{ const ids=oForm.technician_ids??[]; const sel=ids.includes(t.id); return (
                  <label key={t.id} className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-[15px] transition-colors ${sel?'border-[var(--c-pt)] bg-[var(--c-ps)] font-semibold':'border-[var(--c-b)] hover:bg-[var(--c-s2)]'}`}>
                    <input type="checkbox" checked={sel} className="size-4 accent-[var(--c-p)]" onChange={e=>{
                      if(e.target.checked){ setOForm(f=>({...f,technician_ids:[...ids,t.id],technician_id:ids.length===0?t.id:f.technician_id})) }
                      else{ setOForm(f=>({...f,technician_ids:ids.filter(i=>i!==t.id),technician_id:f.technician_id===t.id?(ids.filter(i=>i!==t.id)[0]??0):f.technician_id})) }
                    }}/>
                    <span className="min-w-0 truncate">{t.name}<span className="font-normal text-[var(--c-m)]">, {t.role}</span></span>
                  </label>
                ); })}
              </div>
            </fieldset>
            <div className="relative">
              <p className={cEtiqueta}>Cliente *</p>
              {selC?(
                <div className="flex items-center gap-3 rounded-lg border border-[var(--c-pt)] bg-[var(--c-ps)] py-1.5 pl-3 pr-1.5">
                  <div className="min-w-0 flex-1 text-[15px]"><p className="truncate font-semibold">{selC.name}{selC.status!=='active'&&<span className="text-[var(--c-er)]"> (inactivo)</span>}</p><p className="truncate text-[13.5px] text-[var(--c-m)]">{selC.address}{selC.neighborhood?`, ${selC.neighborhood}`:''}</p></div>
                  <button type="button" aria-label="Quitar cliente" className={bIcono} onClick={()=>{setSelC(null);setCs('');setOForm(f=>({...f,client_id:0}));}}><X className="size-4"/></button>
                </div>
              ):<Buscador texto={searchingC?'Buscando':'Nombre, celular o dirección'} valor={cs} cambiar={setCs}/>}
              {showCD&&cRes.length>0&&!selC&&(
                <ul className="mf-ventana absolute inset-x-0 top-full z-50 mt-1 max-h-56 divide-y divide-[var(--c-b)] overflow-y-auto rounded-lg border border-[var(--c-b)] bg-[var(--c-s)] shadow-[var(--c-sg)]">
                  {cRes.map(c=>(
                    <li key={c.id}><button type="button" className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left text-[15px] hover:bg-[var(--c-s2)]" onClick={()=>{setSelC(c);setOForm(f=>({...f,client_id:c.id}));setShowCD(false);setCs(c.name);}}>
                      <span className="min-w-0"><b className="block truncate font-semibold">{c.name}</b><span className="block truncate text-[13.5px] text-[var(--c-m)]">{c.address}</span></span>{c.status!=='active'&&<span className="shrink-0 text-[13.5px] font-semibold text-[var(--c-er)]">Inactivo</span>}
                    </button></li>
                  ))}
                </ul>
              )}
            </div>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
              <Campo label="Fecha"><input type="date" value={oForm.scheduled_date} onChange={e=>setOForm(f=>({...f,scheduled_date:e.target.value}))} className={cCampo}/></Campo>
              <Campo label="Hora"><input type="time" value={oForm.scheduled_time} onChange={e=>setOForm(f=>({...f,scheduled_time:e.target.value}))} className={cCampo}/></Campo>
              <Campo label="Prioridad"><select value={oForm.priority} onChange={e=>setOForm(f=>({...f,priority:e.target.value}))} className={cCampo}>{PRIORITIES.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}</select></Campo>
              <Campo label="Creado por"><input value={oForm.created_by} onChange={e=>setOForm(f=>({...f,created_by:e.target.value}))} className={cCampo}/></Campo>
            </div>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
              <Campo label="Descripción"><textarea value={oForm.task_description} onChange={e=>setOForm(f=>({...f,task_description:e.target.value}))} rows={3} className={cArea}/></Campo>
              <Campo label="Novedades"><textarea value={oForm.notes} onChange={e=>setOForm(f=>({...f,notes:e.target.value}))} rows={3} className={cArea}/></Campo>
            </div>
            <div>
              <p className={cEtiqueta}>Fotos de referencia (máximo 3)</p>
              <div className="flex flex-wrap gap-2">
                {(oForm.fotos_referencia??[]).map((src,idx)=>(
                  <div key={idx} className="relative size-20"><img src={src} alt={`Referencia ${idx+1}`} className="size-full rounded-lg border border-[var(--c-b)] object-cover"/>
                    <button type="button" aria-label={`Quitar foto ${idx+1}`} className="absolute -right-1.5 -top-1.5 grid size-6 cursor-pointer place-items-center rounded-full bg-[#b3231b] text-white" onClick={()=>setOForm(prev=>({...prev,fotos_referencia:(prev.fotos_referencia??[]).filter((_,i)=>i!==idx)}))}><X className="size-3.5"/></button></div>
                ))}
                {(oForm.fotos_referencia??[]).length<3&&(
                  <label className="relative grid size-20 cursor-pointer place-items-center rounded-lg border border-dashed border-[var(--c-bi)] text-center text-[13.5px] text-[var(--c-m)] hover:bg-[var(--c-s2)] focus-within:outline-2 focus-within:outline-[var(--c-pt)]"><span><ImagePlus className="mx-auto mb-1 size-5"/>Agregar</span>
                    <input type="file" accept="image/*" className="absolute inset-0 size-full cursor-pointer opacity-0" onChange={e=>{
                          const file = e.target.files?.[0]
                          if (!file) return
                          const reader = new FileReader()
                          reader.onload = ev => {
                            const img = new window.Image()
                            img.onload = () => {
                              const MAX = 600
                              const canvas = document.createElement('canvas')
                              let w = img.width, h = img.height
                              if (w > MAX || h > MAX) { if (w > h) { h = Math.round(h*MAX/w); w=MAX } else { w=Math.round(w*MAX/h); h=MAX } }
                              canvas.width=w; canvas.height=h
                              canvas.getContext('2d')!.drawImage(img,0,0,w,h)
                              const b64 = canvas.toDataURL('image/jpeg', 0.65)
                              setOForm(prev=>({ ...prev, fotos_referencia:[...(prev.fotos_referencia??[]),b64].slice(0,3) }))
                            }
                            img.src = ev.target!.result as string
                          }
                          reader.readAsDataURL(file)
                        }}/>
                  </label>
                )}
              </div>
            </div>
          </div>
        </Ventana>
      )}

      {/* ── DETALLE DE LA ORDEN ── */}
      {viewOrder&&(
        <Ventana titulo={viewOrder.order_number} cerrar={()=>setViewOrder(null)} detalle={<span className="flex flex-wrap gap-1.5 pt-1">
          {[sCfg(viewOrder.status),tCfg(viewOrder.task_type),pCfg(viewOrder.priority)].map((c,i)=>c&&<Chip key={i} color={c.color}>{i===2?`Prioridad ${c.label.toLowerCase()}`:c.label}</Chip>)}</span>}>
          <div className="space-y-4 text-[15px]">
            {resultado&&<p className="rounded-lg px-3 py-2 font-semibold" style={{backgroundColor:`color-mix(in srgb, ${resultado.color} 12%, var(--c-s))`,color:tinta(resultado.color)}}>{resultado.label}</p>}
            <Dato t="Técnico"><b className="font-semibold">{viewOrder.technician_name??'Sin técnico'}</b><p className="text-[var(--c-m)]">{[viewOrder.technician_role,viewOrder.technician_phone].filter(Boolean).join(', ')}</p></Dato>
            <Dato t="Cliente"><b className="font-semibold">{viewOrder.client_name??'Sin cliente'}</b><p className="text-[var(--c-m)]">{[viewOrder.client_address,viewOrder.client_neighborhood].filter(Boolean).join(', ')}</p>{viewOrder.client_punto_referencia&&<p className="text-[var(--c-m)]">{viewOrder.client_punto_referencia}</p>}<p className="text-[var(--c-m)]">{[viewOrder.client_phone,viewOrder.client_plan].filter(Boolean).join(', ')}</p></Dato>
            <Dato t="Tarea">{viewOrder.task_description||'Sin descripción'}<p className="text-[var(--c-m)]">{viewOrder.scheduled_date?`Programada para ${viewOrder.scheduled_date}${viewOrder.scheduled_time?` a las ${viewOrder.scheduled_time}`:''}`:'Sin fecha programada'}</p></Dato>
            {viewOrder.notes&&<Dato t="Novedades">{viewOrder.notes}</Dato>}
            {(viewOrder.completion_notes||dur>0)&&<Dato t="Trabajo realizado">{viewOrder.completion_notes}{dur>0&&<p className="text-[var(--c-m)]">Duración: {Math.floor(dur/60)} h {dur%60} min</p>}</Dato>}
            {fotosDe(viewOrder.foto_referencia).length>0&&<Dato t="Fotos de referencia"><Fotos lista={fotosDe(viewOrder.foto_referencia)}/></Dato>}
            {fotosDe(viewOrder.after_photos).length>0&&<Dato t="Evidencia fotográfica"><Fotos lista={fotosDe(viewOrder.after_photos)}/></Dato>}
          </div>
        </Ventana>
      )}
    </div>
  );
}
