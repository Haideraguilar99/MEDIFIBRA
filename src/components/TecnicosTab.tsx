'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, MessageCircle, Phone, Search, X, Calendar, RefreshCw, Eye } from 'lucide-react';

interface Technician { id:number; name:string; cedula:string; phone:string; cellphone:string; email:string; photo_url:string; role:string; specialty:string; status:string; notes:string; created_at:string; puede_registrar_cajas?:number; }
interface ClientResult { id:number; name:string; address:string; neighborhood:string; commune:string; cellphone:string; plan:string; status:string; cedula:string; punto_referencia:string; }
interface WorkOrder { id:number; order_number:string; technician_id:number; client_id:number; task_type:string; task_description:string; priority:string; scheduled_date:string; scheduled_time:string; status:string; notes:string; created_by:string; whatsapp_tech_sent:number; whatsapp_client_sent:number; created_at:string; technician_name?:string; technician_phone?:string; technician_role?:string; client_name?:string; client_address?:string; client_phone?:string; client_plan?:string; client_status?:string; client_neighborhood?:string; client_punto_referencia?:string; completion_notes?:string; started_at?:string; completed_at?:string; duration_minutes?:number; after_photos?:string; tech_resultado?:string; foto_referencia?:string; }

const TASK_TYPES = [
  { value:'INSTALACION_SERVICIO',  label:'Instalacion de Servicio', color:'#16a34a' },
  { value:'ESTUDIO_ZONA',          label:'Estudio de Zona',          color:'#2563eb' },
  { value:'RETIRO_EQUIPOS',        label:'Retiro de Equipos',        color:'#dc2626' },
  { value:'ACTUALIZACION',         label:'Actualizacion',            color:'#7c3aed' },
  { value:'REPARACION',            label:'Reparacion',               color:'#ea580c' },
  { value:'SOPORTE',               label:'Soporte Tecnico',          color:'#0891b2' },
  { value:'INSTALACION_ELECTRICA', label:'Instalacion Electrica',    color:'#ca8a04' },
  { value:'OTRA',                  label:'Otra Area',                color:'#475569' },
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



interface TecnicosTabProps {
  dark: boolean
  BG: string
  CARD: string
  CARD2: string
  BORDER: string
  TEXT: string
  MUTED: string
}

export default function TecnicosTab({ dark, BG, CARD, CARD2, BORDER, TEXT, MUTED }: TecnicosTabProps) {
  const ACCENT = 'var(--c-p)'
  // Objeto C mapeado a props del dashboard (modo claro/oscuro)
  const C = {
    bg: BG,
    card: CARD,
    card2: CARD2,
    border: BORDER,
    text: TEXT,
    muted: MUTED,
    accent: ACCENT,
  }


  const iS: React.CSSProperties = {
    background: CARD2, border: `1px solid ${BORDER}`, color: TEXT,
    borderRadius: 8, padding: '10px 14px', width: '100%',
    fontSize: 16, minHeight: 44, boxSizing: 'border-box',
  };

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
  const [showOM,setShowOM]=useState(false);
  const [viewO,setViewO]=useState<WorkOrder|null>(null);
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
  function openEO(o:WorkOrder){ setEditO(o); setOForm({technician_ids:[o.technician_id],technician_id:o.technician_id,client_id:o.client_id,task_type:o.task_type,task_description:o.task_description,priority:o.priority,scheduled_date:o.scheduled_date,scheduled_time:o.scheduled_time,notes:o.notes,created_by:o.created_by,fotos_referencia: (() => { try { const v = o.foto_referencia ?? ''; if (!v) return []; const p = JSON.parse(v); return Array.isArray(p) ? p : [v]; } catch { return o.foto_referencia ? [o.foto_referencia] : []; } })()}); setSelC({id:o.client_id,name:o.client_name??'',address:o.client_address??'',neighborhood:o.client_neighborhood??'',commune:'',cellphone:o.client_phone??'',plan:o.client_plan??'',status:o.client_status??'',cedula:'',punto_referencia:o.client_punto_referencia??''}); setCs(o.client_name??'');setShowOM(true); }
  async function saveO(){
    const ids=oForm.technician_ids??[];
    if(ids.length===0){alert('Selecciona al menos un tecnico');return;}
    if(!oForm.client_id){alert('Selecciona un cliente');return;}
    if(!oForm.task_type){alert('Selecciona el tipo de tarea');return;}
    setSaving(true);
    try{
      const primaryId = ids[0];
      const extraIds = ids.slice(1);
      const primaryTech = technicians.find(x=>x.id===primaryId);
      const extraTechs = extraIds.map(tid=>{ const t=technicians.find(x=>x.id===tid); return t?t.name:''; }).filter(Boolean);
      // Limpiar 'Tecnicos adicionales:...' previo para no duplicar al editar
      let baseNotes = (oForm.notes??'').split('|').map((s:string)=>s.trim()).filter((s:string)=>!s.startsWith('Tecnicos adicionales:')).join(' | ').trim();
      let notesVal = baseNotes;
      if(extraTechs.length>0){
        const extraLine = 'Tecnicos adicionales: '+extraTechs.join(', ');
        notesVal = notesVal ? notesVal+' | '+extraLine : extraLine;
      }
      if(editO){
        const body={...oForm,technician_id:oForm.technician_id,notes:notesVal,status:editO.status,whatsapp_tech_sent:editO.whatsapp_tech_sent,whatsapp_client_sent:editO.whatsapp_client_sent,foto_referencia:JSON.stringify(oForm.fotos_referencia??[])};
        const r=await fetch(`/api/work-orders/${editO.id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        if(!r.ok){const e=await r.json();alert(e.error??'Error');return;}
      } else {
        const allNames = [primaryTech?primaryTech.name:'Tecnico principal',...extraTechs].join(', ');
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

  const Btn=({onClick,title,color,bg,children}:{onClick:()=>void;title:string;color:string;bg:string;children:React.ReactNode})=>(
    <button onClick={onClick} title={title} aria-label={title} style={{ background:'transparent', color, border:'none', width:40, height:40, borderRadius:8, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, padding:0 }}>{children}</button>
  );

  return (
    <div style={{ padding:'0 0 60px', background:BG }}>

      {/* ── PERSONAL TECNICO ── */}
      <div style={{ marginBottom:40 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20, flexWrap:'wrap', gap:12 }}>
          <div>
            <h2 style={{ color:TEXT, fontWeight:700, fontSize:24, margin:0, letterSpacing:'-0.01em' }}>Personal Técnico</h2>
            <p style={{ color:MUTED, fontSize:14, margin:'4px 0 0' }}>{technicians.length} técnico{technicians.length!==1?'s':''} registrado{technicians.length!==1?'s':''}</p>
          </div>
          <button onClick={openNT} style={{ background:ACCENT, color:'#fff', border:'none', borderRadius:8, padding:'0 18px', height:44, cursor:'pointer', fontWeight:700, fontSize:14, display:'flex', alignItems:'center', gap:6 }}>
            <Plus size={15}/> Nuevo Técnico
          </button>
        </div>

        {loadT
          ? <div style={{ color:MUTED, textAlign:'center', padding:40 }}>Cargando...</div>
          : errT
            ? <div role="alert" style={{ background:CARD, borderRadius:12, padding:32, textAlign:'center', border:`1px solid ${BORDER}`, color:'var(--c-er)', fontWeight:600 }}>No se pudieron cargar los técnicos.<div><button type="button" onClick={fetchT} style={{ marginTop:12, height:44, padding:'0 16px', borderRadius:8, border:`1px solid ${BORDER}`, background:CARD2, color:TEXT, fontWeight:600, cursor:'pointer' }}>Reintentar</button></div></div>
          : technicians.length===0
            ? <div style={{ background:CARD, borderRadius:12, padding:48, textAlign:'center', border:`1px solid ${BORDER}` }}>
                <Calendar size={32} color={MUTED} style={{ marginBottom:12 }}/>
                <div style={{ color:MUTED, fontSize:15 }}>No hay técnicos registrados.</div>
              </div>
            : <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(min(100%,320px),1fr))', gap:16 }}>
              {technicians.map(t=>{
                const activeOrders = workOrders.filter(o=>o.technician_id===t.id&&o.status!=='completed'&&o.status!=='cancelled').length;
                return (
                  <div key={t.id} style={{ background:CARD, borderRadius:16, border:`1px solid ${BORDER}`, overflow:'hidden', boxShadow:'0 2px 12px rgba(0,0,0,0.12)', display:'flex', flexDirection:'column' }}>
                    {/* Zona foto */}
                    <div style={{ background:CARD2, display:'flex', alignItems:'center', padding:'16px 18px', gap:14, borderBottom:`1px solid ${BORDER}` }}>
                      <div style={{ width:76, height:88, flexShrink:0, borderRadius:10, background:CARD, border:`1px solid ${BORDER}`, overflow:'hidden', display:'flex', alignItems:'center', justifyContent:'center', fontSize:32, color:MUTED, fontWeight:700 }}>
                        {t.photo_url
                          ? <img src={`/api/img-proxy?url=${encodeURIComponent(t.photo_url)}`} alt={t.name} style={{ width:'100%', height:'100%', objectFit:'cover', objectPosition:'top center' }} onError={e=>{(e.target as HTMLImageElement).style.display='none';}}/>
                          : <span style={{ userSelect:'none' }}>{t.name.charAt(0).toUpperCase()}</span>}
                      </div>
                      <div style={{ minWidth:0, display:'grid', gap:8 }}>
                      {/* Nombre */}
                      <div style={{ fontWeight:800, fontSize:17, color:TEXT, lineHeight:1.25, wordBreak:'break-word' }}>{t.name}</div>
                      {/* Badges */}
                      <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                        <span style={{ background:'var(--c-ps)', color:'var(--c-pt)', borderRadius:4, padding:'2px 10px', fontSize:12, fontWeight:700 }}>{t.role}</span>
                        <span style={{ background:t.status==='active'?'var(--c-oks)':CARD, color:t.status==='active'?'var(--c-ok)':MUTED, borderRadius:20, padding:'2px 10px', fontSize:11, fontWeight:700 }}>
                          {t.status==='active'?'Activo':'Inactivo'}
                        </span>
                      </div>
                      </div>
                    </div>
                    {/* Info */}
                    <div style={{ padding:'16px 18px', display:'flex', flexDirection:'column', gap:10, flex:1 }}>
                      {/* Datos */}
                      <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
                        {t.cedula && (
                          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                            <span style={{ fontSize:13, fontWeight:500, color:MUTED, minWidth:58, flexShrink:0 }}>C.C.</span>
                            <span style={{ fontSize:14, color:TEXT, fontWeight:600 }}>{t.cedula}</span>
                          </div>
                        )}
                        {t.cellphone && (
                          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                            <span style={{ fontSize:13, fontWeight:500, color:MUTED, minWidth:58, flexShrink:0 }}>Celular</span>
                            <span style={{ fontSize:14, color:TEXT, display:'flex', alignItems:'center', gap:5 }}><Phone size={12} color={MUTED}/>{t.cellphone}</span>
                          </div>
                        )}
                        {t.specialty && (
                          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                            <span style={{ fontSize:13, fontWeight:500, color:MUTED, minWidth:58, flexShrink:0 }}>Espec.</span>
                            <span style={{ fontSize:13, color:MUTED, fontStyle:'italic' }}>{t.specialty}</span>
                          </div>
                        )}
                        {t.email && (
                          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                            <span style={{ fontSize:13, fontWeight:500, color:MUTED, minWidth:58, flexShrink:0 }}>Email</span>
                            <span style={{ fontSize:12, color:MUTED, wordBreak:'break-all' }}>{t.email}</span>
                          </div>
                        )}
                        {t.notes && (
                          <div style={{ display:'flex', alignItems:'flex-start', gap:8 }}>
                            <span style={{ fontSize:13, fontWeight:500, color:MUTED, minWidth:58, flexShrink:0, paddingTop:2 }}>Notas</span>
                            <span style={{ fontSize:12, color:MUTED, lineHeight:1.5 }}>{t.notes}</span>
                          </div>
                        )}
                      </div>
                      {/* Permiso para registrar cajas en sitio */}
                      <button type="button" role="switch" aria-checked={!!t.puede_registrar_cajas} disabled={permisoId===t.id} onClick={()=>cambiarPermiso(t)}
                        style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:12, width:'100%', minHeight:44, padding:'0 12px', background:CARD2, border:`1px solid ${BORDER}`, borderRadius:8, color:TEXT, fontSize:14, fontWeight:600, cursor:'pointer', opacity:permisoId===t.id?0.6:1 }}>
                        Puede registrar cajas
                        <span aria-hidden style={{ width:40, height:24, borderRadius:12, padding:3, flexShrink:0, background:t.puede_registrar_cajas?'#16a34a':'#6b7280', transition:'background 0.15s' }}>
                          <span style={{ display:'block', width:18, height:18, borderRadius:'50%', background:'#fff', transform:t.puede_registrar_cajas?'translateX(16px)':'none', transition:'transform 0.15s' }}/>
                        </span>
                      </button>
                      {/* Footer */}
                      <div style={{ marginTop:'auto', paddingTop:12, borderTop:`1px solid ${BORDER}`, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                        <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                          <div style={{ width:8, height:8, borderRadius:'50%', background:activeOrders>0?'#f59e0b':'#6b7280', flexShrink:0 }}/>
                          <span style={{ color:MUTED, fontSize:13 }}>{activeOrders} orden{activeOrders!==1?'es':''} activa{activeOrders!==1?'s':''}</span>
                        </div>
                        <div style={{ display:'flex', gap:6 }}>
                          <Btn onClick={()=>openET(t)} title="Editar" color="var(--c-m)" bg="transparent"><Pencil size={13}/></Btn>
                          <Btn onClick={()=>delT(t.id,t.name)} title="Eliminar" color="#ef4444" bg="transparent"><Trash2 size={13}/></Btn>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
        }
      </div>

      {/* ── ORDENES DE SERVICIO ── */}
      <div>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16, flexWrap:'wrap', gap:12 }}>
          <div>
            <h2 style={{ color:TEXT, fontWeight:700, fontSize:24, margin:0, letterSpacing:'-0.01em' }}>Órdenes de Servicio</h2>
            <p style={{ color:MUTED, fontSize:14, margin:'4px 0 0' }}>Asignación y seguimiento de tareas</p>
          </div>
          <button onClick={openNO} style={{ background:ACCENT, color:'#fff', border:'none', borderRadius:8, padding:'0 18px', height:44, cursor:'pointer', fontWeight:700, fontSize:14, display:'flex', alignItems:'center', gap:6 }}>
            <Plus size={15}/> Nueva Orden
          </button>
        </div>

        {/* Stats */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))', gap:12, marginBottom:18 }}>
          {[
            {label:'Total',       value:stats.total,       color:TEXT,       border:'#E2E8F0'},
            {label:'Pendientes',  value:stats.pending,     color:'var(--c-av)',  border:'#FDE68A'},
            {label:'En proceso',  value:stats.in_progress, color:'var(--c-pt)',  border:''},
            {label:'Completadas', value:stats.completed,   color:'var(--c-ok)',  border:'#BBF7D0'},
          ].map(s=>(
            <div key={s.label} style={{ background:CARD, border:`1px solid ${BORDER}`, borderRadius:10, padding:'16px 14px', textAlign:'center', boxShadow:'0 1px 3px rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize:30, fontWeight:700, color:s.color, lineHeight:1 }}>{s.value}</div>
              <div style={{ fontSize:13, color:MUTED, marginTop:6, fontWeight:500 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display:'flex', gap:4, marginBottom:16, flexWrap:'wrap', alignItems:'center', background:CARD, padding:4, borderRadius:10, border:`1px solid ${BORDER}` }}>
          {[{key:'all',label:'Todas'},{key:'pending',label:'Pendientes'},{key:'in_progress',label:'En proceso'},{key:'completed',label:'Completadas'},{key:'cancelled',label:'Canceladas'}].map(tab=>(
            <button key={tab.key} onClick={()=>setOTab(tab.key as typeof oTab)} style={{ background:oTab===tab.key?ACCENT:'transparent', color:oTab===tab.key?'#fff':MUTED, border:'none', borderRadius:7, padding:'7px 14px', cursor:'pointer', fontSize:14, fontWeight:600, transition:'all 0.15s' }}>{tab.label}</button>
          ))}
          <button onClick={fetchO} style={{ marginLeft:'auto', background:'transparent', color:MUTED, border:`1px solid ${BORDER}`, borderRadius:7, padding:'7px 12px', cursor:'pointer', display:'flex', alignItems:'center', gap:5, fontSize:13 }}>
            <RefreshCw size={13}/> Actualizar
          </button>
        </div>

        {/* Table */}
        {loadO
          ? <div style={{ color:MUTED, textAlign:'center', padding:40 }}>Cargando...</div>
          : errO
            ? <div role="alert" style={{ background:CARD, borderRadius:12, padding:32, textAlign:'center', border:`1px solid ${BORDER}`, color:'var(--c-er)', fontWeight:600 }}>No se pudieron cargar las órdenes. Use Actualizar para intentar de nuevo.</div>
          : filtered.length===0
            ? <div style={{ background:CARD, borderRadius:12, padding:48, textAlign:'center', border:`1px solid ${BORDER}` }}>
                <Calendar size={32} color={MUTED} style={{ marginBottom:12 }}/>
                <div style={{ color:MUTED, fontSize:15 }}>No hay órdenes en esta categoría.</div>
              </div>
            : <div style={{ background:CARD, borderRadius:12, border:`1px solid ${BORDER}`, overflow:'hidden', boxShadow:'0 1px 3px rgba(0,0,0,0.04)' }}>
                <div style={{ overflowX:'auto' }}>
                  <table style={{ width:'100%', borderCollapse:'collapse', fontSize:14 }}>
                    <thead>
                      <tr style={{ borderBottom:`1px solid ${BORDER}`, background:CARD2 }}>
                        {['Orden','Tipo de Tarea','Técnico','Cliente','Fecha / Hora','Estado','Acciones'].map(h=>(
                          <th key={h} style={{ padding:'12px 16px', textAlign:'left', color:MUTED, fontWeight:700, fontSize:13, whiteSpace:'nowrap' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((o,idx)=>{
                        const tc=tCfg(o.task_type); const pc=pCfg(o.priority); const sc=sCfg(o.status);
                        return (
                          <tr key={o.id} style={{ borderBottom:idx<filtered.length-1?`1px solid ${BORDER}`:'none' }}>
                            <td style={{ padding:'14px 16px', whiteSpace:'nowrap' }}>
                              <div style={{ color:'var(--c-pt)', fontWeight:700, fontSize:14, marginBottom:5 }}>{o.order_number}</div>
                              {pc && <span style={{ background:pc.color+'18', color:tinta(pc.color), border:`1px solid ${pc.color}33`, borderRadius:4, padding:'2px 8px', fontSize:12, fontWeight:700 }}>{pc.label}</span>}
                            </td>
                            <td style={{ padding:'14px 16px' }}>
                              {tc ? <span style={{ background:tc.color+'18', color:tinta(tc.color), border:`1px solid ${tc.color}33`, borderRadius:4, padding:'3px 10px', fontSize:13, fontWeight:700, whiteSpace:'nowrap' }}>{tc.label}</span> : <span style={{ color:MUTED }}>—</span>}
                            </td>
                            <td style={{ padding:'14px 16px' }}>
                              <div style={{ color:TEXT, fontWeight:600, fontSize:14 }}>{o.technician_name??'—'}</div>
                              {o.technician_role && <div style={{ color:MUTED, fontSize:12, marginTop:2 }}>{o.technician_role}</div>}
                            </td>
                            <td style={{ padding:'14px 16px' }}>
                              <div style={{ color:TEXT, fontWeight:600, fontSize:14 }}>{o.client_name??'—'}</div>
                              <div style={{ color:MUTED, fontSize:12, maxWidth:180, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', marginTop:2 }}>{o.client_address}</div>
                              {o.client_status && <span style={{ background:o.client_status==='active'?'var(--c-oks)':'var(--c-ers)', color:o.client_status==='active'?'var(--c-ok)':'var(--c-er)', fontSize:11, fontWeight:700, borderRadius:10, padding:'1px 7px', marginTop:4, display:'inline-block' }}>{o.client_status==='active'?'Activo':'Inactivo'}</span>}
                            </td>
                            <td style={{ padding:'14px 16px', whiteSpace:'nowrap' }}>
                              <div style={{ color:TEXT, fontSize:14, fontWeight:500 }}>{o.scheduled_date||<span style={{ color:MUTED }}>Sin fecha</span>}</div>
                              {o.scheduled_time && <div style={{ color:MUTED, fontSize:12, marginTop:2 }}>{o.scheduled_time} hrs</div>}
                            </td>
                            <td style={{ padding:'14px 16px' }}>
                              <div style={{ position:'relative', display:'inline-block' }}>
                                {sc && <span style={{ background:sc.color+'18', color:tinta(sc.color), border:`1px solid ${sc.color}33`, borderRadius:6, padding:'4px 10px', fontSize:13, fontWeight:700, whiteSpace:'nowrap' }}>{sc.label}</span>}
                                <select value={o.status} onChange={e=>chgStatus(o.id,e.target.value,o)} style={{ position:'absolute', inset:0, opacity:0, cursor:'pointer', width:'100%', height:'100%' }}>
                                  {ORDER_STATUSES.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}
                                </select>
                              </div>
                            </td>
                            <td style={{ padding:'14px 16px' }}>
                              <div style={{ display:'flex', gap:5, alignItems:'center', flexWrap:'nowrap' }}>
                                <Btn onClick={()=>setViewOrder(o)} title="Ver detalle" color="var(--c-m)" bg="transparent"><Eye size={14}/></Btn>
                                <Btn onClick={()=>waC(o)} title={`WhatsApp Cliente${o.whatsapp_client_sent?' (enviado)':''}`} color="var(--c-m)" bg="transparent"><MessageCircle size={13}/></Btn>
                                <Btn onClick={()=>openEO(o)} title="Editar" color="var(--c-pt)" bg={'transparent'}><Pencil size={13}/></Btn>
                                <Btn onClick={()=>delO(o.id,o.order_number)} title="Eliminar" color="#DC2626" bg="#FEF2F2"><Trash2 size={13}/></Btn>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
        }
      </div>

      {/* ── MODAL TÉCNICO ── */}
      {showTM && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:16 }}>
          <div style={{ background:CARD, border:`1px solid ${BORDER}`, borderRadius:16, width:'100%', maxWidth:540, maxHeight:'90vh', overflowY:'auto', boxShadow:'0 20px 60px rgba(0,0,0,0.15)' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'20px 24px', borderBottom:`1px solid ${BORDER}` }}>
              <div>
                <h3 style={{ color:TEXT, margin:0, fontSize:17, fontWeight:800 }}>{editT?'Editar Técnico':'Nuevo Técnico'}</h3>
                <p style={{ color:MUTED, margin:'3px 0 0', fontSize:13 }}>Completa la información del técnico</p>
              </div>
              <button onClick={()=>setShowTM(false)} style={{ background:CARD2, border:`1px solid ${BORDER}`, borderRadius:8, color:MUTED, cursor:'pointer', width:44, height:44, display:'flex', alignItems:'center', justifyContent:'center' }}><X size={16}/></button>
            </div>
            <div style={{ padding:'20px 24px', display:'flex', flexDirection:'column', gap:14 }}>
              {tForm.photo_url && <div style={{ textAlign:'center' }}><img src={`/api/img-proxy?url=${encodeURIComponent(tForm.photo_url)}`} alt="Preview" style={{ width:72, height:72, borderRadius:10, objectFit:'cover', border:`2px solid ${ACCENT}` }}/></div>}
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))', gap:12 }}>
                <div style={{ gridColumn:'1/-1' }}>
                  <label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Nombre Completo *</label>
                  <input value={tForm.name} onChange={e=>setTForm(f=>({...f,name:e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g,'')}))} placeholder="Juan Carlos Perez" style={iS}/>
                </div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Cédula</label><input value={tForm.cedula} onChange={e=>setTForm(f=>({...f,cedula:e.target.value.replace(/\D/g,'').slice(0,12)}))} placeholder="123456789" style={iS}/></div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Cargo</label><select value={tForm.role} onChange={e=>setTForm(f=>({...f,role:e.target.value}))} style={iS}>{TECH_ROLES.map(r=><option key={r} value={r}>{r}</option>)}</select></div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Celular</label><input value={tForm.cellphone} onChange={e=>setTForm(f=>({...f,cellphone:e.target.value.replace(/\D/g,'').slice(0,10)}))} placeholder="3001234567" style={iS}/></div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Teléfono</label><input value={tForm.phone} onChange={e=>setTForm(f=>({...f,phone:e.target.value.replace(/\D/g,'').slice(0,10)}))} placeholder="6041234567" style={iS}/></div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Correo</label><input value={tForm.email} onChange={e=>setTForm(f=>({...f,email:e.target.value}))} placeholder="tecnico@email.com" style={iS} type="email"/></div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Especialidad</label><input value={tForm.specialty} onChange={e=>setTForm(f=>({...f,specialty:e.target.value}))} placeholder="Fibra óptica..." style={iS}/></div>
                <div style={{ gridColumn:'1/-1' }}>
                  <label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>URL Foto</label>
                  <input value={tForm.photo_url} onChange={e=>setTForm(f=>({...f,photo_url:e.target.value}))} placeholder="https://i.ibb.co/... (ImgBB recomendado)" style={iS}/>
                  <div style={{ color:MUTED, fontSize:12, marginTop:5 }}>Sube la foto en <strong style={{ color:ACCENT }}>imgbb.com</strong> y pega el "Direct link"</div>
                </div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Estado</label><select value={tForm.status} onChange={e=>setTForm(f=>({...f,status:e.target.value}))} style={iS}><option value="active">Activo</option><option value="inactive">Inactivo</option></select></div>
                <div style={{ gridColumn:'1/-1' }}><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Notas</label><textarea value={tForm.notes} onChange={e=>setTForm(f=>({...f,notes:e.target.value}))} rows={2} style={{ ...iS, resize:'vertical' }}/></div>
              </div>
 
             <div style={{ display:'flex', gap:10, justifyContent:'flex-end', paddingTop:12, borderTop:`1px solid ${BORDER}` }}>
                <button onClick={()=>setShowTM(false)} style={{ background:CARD2, color:MUTED, border:`1px solid ${BORDER}`, borderRadius:8, padding:'9px 18px', cursor:'pointer', fontSize:14, fontWeight:600 }}>Cancelar</button>
                <button onClick={saveT} disabled={saving} style={{ background:ACCENT, color:'#fff', border:'none', borderRadius:8, padding:'9px 22px', cursor:saving?'not-allowed':'pointer', fontWeight:700, fontSize:14, opacity:saving?0.7:1 }}>{saving?'Guardando...':editT?'Actualizar':'Crear'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL ORDEN ── */}
      {showOM && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:16 }}>
          <div style={{ background:CARD, border:`1px solid ${BORDER}`, borderRadius:16, width:'100%', maxWidth:600, maxHeight:'92vh', overflowY:'auto', boxShadow:'0 20px 60px rgba(0,0,0,0.15)' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'20px 24px', borderBottom:`1px solid ${BORDER}` }}>
              <div>
                <h3 style={{ color:TEXT, margin:0, fontSize:17, fontWeight:800 }}>{editO?`Editar ${editO.order_number}`:'Nueva Orden de Servicio'}</h3>
                <p style={{ color:MUTED, margin:'3px 0 0', fontSize:13 }}>Asigna tarea a un técnico</p>
              </div>
              <button onClick={()=>setShowOM(false)} style={{ background:CARD2, border:`1px solid ${BORDER}`, borderRadius:8, color:MUTED, cursor:'pointer', width:44, height:44, display:'flex', alignItems:'center', justifyContent:'center' }}><X size={16}/></button>
            </div>
            <div style={{ padding:'20px 24px', display:'flex', flexDirection:'column', gap:16 }}>
              <div>
                <label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:8, textTransform:'uppercase', letterSpacing:0.5 }}>Tipo de Tarea *</label>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:8 }}>
                  {TASK_TYPES.map(t=>(
                    <button key={t.value} onClick={()=>setOForm(f=>({...f,task_type:t.value}))} style={{ background:oForm.task_type===t.value?t.color+'20':CARD2, color:oForm.task_type===t.value?t.color:MUTED, border:`1px solid ${oForm.task_type===t.value?t.color+'66':BORDER}`, borderRadius:8, padding:'9px 12px', cursor:'pointer', fontSize:13, fontWeight:oForm.task_type===t.value?700:500, textAlign:'left', transition:'all 0.15s' }}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))', gap:14 }}>
                <div style={{ gridColumn:'1/-1' }}>
                  <label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Técnico *</label>
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    {technicians.filter(t=>t.status==='active').map(t=>(
                      <label key={t.id} style={{ display:'flex', alignItems:'center', gap:10, background:CARD2, border:`1px solid ${(oForm.technician_ids??[]).includes(t.id)?ACCENT:BORDER}`, borderRadius:8, padding:'10px 14px', cursor:'pointer' }}>
                        <input type="checkbox" checked={(oForm.technician_ids??[]).includes(t.id)}
                          onChange={e=>{
                            const ids = oForm.technician_ids??[]
                            if(e.target.checked){ setOForm(f=>({...f,technician_ids:[...ids,t.id],technician_id:ids.length===0?t.id:f.technician_id})) }
                            else{ setOForm(f=>({...f,technician_ids:ids.filter(i=>i!==t.id),technician_id:f.technician_id===t.id?(ids.filter(i=>i!==t.id)[0]??0):f.technician_id})) }
                          }}
                          style={{ accentColor:ACCENT, width:16, height:16 }}
                        />
                        <span style={{ color:(oForm.technician_ids??[]).includes(t.id)?TEXT:MUTED, fontWeight:(oForm.technician_ids??[]).includes(t.id)?700:400, fontSize:14 }}>{t.name} · {t.role}</span>
                      </label>
                    ))}
                    {(oForm.technician_ids??[]).length===0 && <p style={{color:'#ef4444',fontSize:12,margin:0}}>Selecciona al menos un tecnico</p>}
                  </div>
                </div>
                <div style={{ gridColumn:'1/-1', position:'relative' }}>
                  <label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Cliente *</label>
                  {selC ? (
                    <div style={{ background:CARD2, border:`1px solid ${BORDER}`, borderRadius:8, padding:'10px 14px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                      <div>
                        <div style={{ color:TEXT, fontWeight:700, fontSize:15 }}>{selC.name}</div>
                        <div style={{ color:MUTED, fontSize:13, marginTop:2 }}>{selC.address}{selC.neighborhood?`, ${selC.neighborhood}`:''}</div>
                        <span style={{ background:selC.status==='active'?'#F0FDF4':'#FEF2F2', color:selC.status==='active'?'#16a34a':'#DC2626', fontSize:11, fontWeight:700, borderRadius:10, padding:'1px 7px', marginTop:5, display:'inline-block' }}>{selC.status==='active'?'Activo':'Inactivo'}</span>
                      </div>
                      <button onClick={()=>{setSelC(null);setCs('');setOForm(f=>({...f,client_id:0}));}} style={{ background:CARD2, border:`1px solid ${BORDER}`, borderRadius:6, color:MUTED, cursor:'pointer', width:28, height:28, display:'flex', alignItems:'center', justifyContent:'center' }}><X size={14}/></button>
                    </div>
                  ) : (
                    <div style={{ position:'relative' }}>
                      <Search size={14} color={MUTED} style={{ position:'absolute', left:11, top:'50%', transform:'translateY(-50%)' }}/>
                      <input value={cs} onChange={e=>setCs(e.target.value)} placeholder="Buscar cliente..." style={{ ...iS, paddingLeft:34 }} onFocus={()=>cRes.length>0&&setShowCD(true)}/>
                      {searchingC && <span style={{ position:'absolute', right:11, top:'50%', transform:'translateY(-50%)', color:MUTED, fontSize:12 }}>...</span>}
                    </div>
                  )}
                  {showCD && cRes.length>0 && !selC && (
                    <div style={{ position:'absolute', top:'100%', left:0, right:0, background:CARD, border:`1px solid ${BORDER}`, borderRadius:8, zIndex:50, maxHeight:220, overflowY:'auto', boxShadow:'0 8px 24px rgba(0,0,0,0.12)' }}>
                      {cRes.map(c=>(
                        <button key={c.id} onClick={()=>{setSelC(c);setOForm(f=>({...f,client_id:c.id}));setShowCD(false);setCs(c.name);}} style={{ width:'100%', background:'none', border:'none', borderBottom:`1px solid ${BORDER}`, padding:'10px 14px', cursor:'pointer', textAlign:'left', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                          <div><div style={{ color:TEXT, fontWeight:600, fontSize:14 }}>{c.name}</div><div style={{ color:MUTED, fontSize:12 }}>{c.address}</div></div>
                          <span style={{ background:c.status==='active'?'#F0FDF4':'#FEF2F2', color:c.status==='active'?'#16a34a':'#DC2626', fontSize:11, fontWeight:700, borderRadius:10, padding:'2px 7px' }}>{c.status==='active'?'Activo':'Inactivo'}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Fecha</label><input type="date" value={oForm.scheduled_date} onChange={e=>setOForm(f=>({...f,scheduled_date:e.target.value}))} style={iS}/></div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Hora</label><input type="time" value={oForm.scheduled_time} onChange={e=>setOForm(f=>({...f,scheduled_time:e.target.value}))} style={iS}/></div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Prioridad</label><select value={oForm.priority} onChange={e=>setOForm(f=>({...f,priority:e.target.value}))} style={iS}>{PRIORITIES.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}</select></div>
                <div><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Creado por</label><input value={oForm.created_by} onChange={e=>setOForm(f=>({...f,created_by:e.target.value}))} style={iS}/></div>
                <div style={{ gridColumn:'1/-1' }}><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Descripción</label><textarea value={oForm.task_description} onChange={e=>setOForm(f=>({...f,task_description:e.target.value}))} rows={3} style={{ ...iS, resize:'vertical' }}/></div>
                <div style={{ gridColumn:'1/-1' }}><label style={{ color:MUTED, fontSize:12, fontWeight:700, display:'block', marginBottom:6, textTransform:'uppercase', letterSpacing:0.5 }}>Novedades</label><textarea value={oForm.notes} onChange={e=>setOForm(f=>({...f,notes:e.target.value}))} rows={2} style={{ ...iS, resize:'vertical' }}/></div>
              </div>
 
              {/* Foto de referencia del hogar */}
              <div style={{ marginBottom:16 }}>
                <label style={{ fontSize:13, fontWeight:600, color:TEXT, display:'block', marginBottom:8 }}>
                  Foto de referencia del hogar (opcional)
                </label>
                <div
                  style={{ border:`2px dashed ${BORDER}`, borderRadius:10, padding:12, minHeight:90 }}>
                  {(oForm.fotos_referencia??[]).length > 0 && (
                    <div style={{ display:'flex', gap:8, flexWrap:'wrap' as const, marginBottom:8 }}>
                      {(oForm.fotos_referencia??[]).map((src,idx)=>(
                        <div key={idx} style={{ position:'relative' as const, width:90, height:90 }}>
                          <img src={src} alt={`Ref ${idx+1}`} style={{ width:90, height:90, borderRadius:8, objectFit:'cover' as const, border:`1px solid ${BORDER}` }}/>
                          <button onClick={e=>{ e.stopPropagation(); setOForm(prev=>({...prev,fotos_referencia:(prev.fotos_referencia??[]).filter((_,i)=>i!==idx)})) }}
                            style={{ position:'absolute' as const, top:2, right:2, background:'#ef4444', border:'none', borderRadius:'50%', width:20, height:20, cursor:'pointer', color:'#fff', fontWeight:700, fontSize:11, display:'flex', alignItems:'center', justifyContent:'center' }}>x</button>
                        </div>
                      ))}
                    </div>
                  )}
                  {(oForm.fotos_referencia??[]).length < 3 && (
                    <div style={{ position:'relative' as const, display:'inline-flex', alignItems:'center', gap:6, cursor:'pointer', color:MUTED, fontSize:13 }}>
                      <span style={{ fontSize:22 }}>+</span>
                      <span>{(oForm.fotos_referencia??[]).length===0 ? 'Agregar fotos de referencia (max 3)' : 'Agregar otra foto'}</span>
                      <input type="file" accept="image/*" style={{ position:'absolute' as const, inset:0, opacity:0, cursor:'pointer', width:'100%', height:'100%' }}
                        onChange={e=>{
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
                    </div>
                  )}
                </div>
              </div>
             <div style={{ display:'flex', gap:10, justifyContent:'flex-end', paddingTop:12, borderTop:`1px solid ${BORDER}` }}>
                <button onClick={()=>setShowOM(false)} style={{ background:CARD2, color:MUTED, border:`1px solid ${BORDER}`, borderRadius:8, padding:'9px 18px', cursor:'pointer', fontSize:14, fontWeight:600 }}>Cancelar</button>
                <button onClick={saveO} disabled={saving} style={{ background:'#16a34a', color:'#fff', border:'none', borderRadius:8, padding:'9px 22px', cursor:saving?'not-allowed':'pointer', fontWeight:700, fontSize:14, opacity:saving?0.7:1 }}>{saving?'Guardando...':editO?'Actualizar':'Crear Orden'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewOrder && (
        <div onClick={()=>setViewOrder(null)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:2000, padding:16 }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:'var(--c-s2)', border:'1px solid var(--c-b)', borderRadius:16, width:'100%', maxWidth:560, maxHeight:'90vh', overflowY:'auto', boxShadow:'0 24px 64px rgba(0,0,0,0.4)' }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'18px 20px', borderBottom:'1px solid var(--c-b)' }}>
              <div>
                <div style={{ color:'#3b82f6', fontWeight:800, fontSize:15, fontFamily:'monospace' }}>{viewOrder.order_number}</div>
                <div style={{ color:'var(--c-m)', fontSize:12, marginTop:2 }}>Detalle de la orden</div>
              </div>
              <button onClick={()=>setViewOrder(null)} style={{ background:'var(--c-s)', border:'1px solid var(--c-b)', borderRadius:8, color:'var(--c-m)', cursor:'pointer', width:32, height:32, display:'flex', alignItems:'center', justifyContent:'center' }}><X size={16}/></button>
            </div>
            <div style={{ padding:'20px' }}>
              <div style={{ display:'flex', gap:8, marginBottom:16, flexWrap:'wrap' }}>
                {(()=>{ const s=sCfg(viewOrder.status); return s ? <span style={{ background:s.color+'22', color:s.color, border:'1px solid '+s.color+'44', borderRadius:6, padding:'4px 12px', fontSize:13, fontWeight:700 }}>{s.label}</span> : null; })()}
                {(()=>{ const p=pCfg(viewOrder.priority); return p ? <span style={{ background:p.color+'22', color:p.color, border:'1px solid '+p.color+'44', borderRadius:6, padding:'4px 12px', fontSize:13, fontWeight:700 }}>{p.label}</span> : null; })()}
                {(()=>{ const t=tCfg(viewOrder.task_type); return t ? <span style={{ background:t.color+'22', color:t.color, border:'1px solid '+t.color+'44', borderRadius:6, padding:'4px 12px', fontSize:13, fontWeight:700 }}>{t.label}</span> : null; })()}
              </div>
              <div style={{ background:'var(--c-s)', borderRadius:10, padding:'14px 16px', marginBottom:12, border:'1px solid var(--c-b)' }}>
                <div style={{ color:'var(--c-m)', fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>Tecnico</div>
                <div style={{ color:'var(--c-t)', fontWeight:700, fontSize:15 }}>{viewOrder.technician_name ?? '—'}</div>
                {viewOrder.technician_role && <div style={{ color:'var(--c-m)', fontSize:13, marginTop:2 }}>{viewOrder.technician_role}</div>}
                {viewOrder.technician_phone && <div style={{ color:'#6b7280', fontSize:13, marginTop:4 }}>{viewOrder.technician_phone}</div>}
              </div>
              <div style={{ background:'var(--c-s)', borderRadius:10, padding:'14px 16px', marginBottom:12, border:'1px solid var(--c-b)' }}>
                <div style={{ color:'var(--c-m)', fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>Cliente</div>
                <div style={{ color:'var(--c-t)', fontWeight:700, fontSize:15 }}>{viewOrder.client_name ?? '—'}</div>
                {viewOrder.client_address && <div style={{ color:'var(--c-m)', fontSize:13, marginTop:4 }}>{viewOrder.client_address}{viewOrder.client_neighborhood ? ', '+viewOrder.client_neighborhood : ''}</div>}
                {viewOrder.client_punto_referencia && <div style={{ color:'#6b7280', fontSize:12, marginTop:3, fontStyle:'italic' }}>{viewOrder.client_punto_referencia}</div>}
                {viewOrder.client_phone && <div style={{ color:'#6b7280', fontSize:13, marginTop:4 }}>{viewOrder.client_phone}</div>}
                {viewOrder.client_plan && <div style={{ color:'#6b7280', fontSize:12, marginTop:3 }}>Plan: {viewOrder.client_plan}</div>}
              </div>
              <div style={{ background:'var(--c-s)', borderRadius:10, padding:'14px 16px', marginBottom:12, border:'1px solid var(--c-b)' }}>
                <div style={{ color:'var(--c-m)', fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>Tarea</div>
                {viewOrder.task_description && <div style={{ color:'var(--c-t)', fontSize:14, lineHeight:1.5 }}>{viewOrder.task_description}</div>}
                {viewOrder.scheduled_date && <div style={{ color:'var(--c-m)', fontSize:13, marginTop:8 }}>Fecha: {viewOrder.scheduled_date}{viewOrder.scheduled_time ? ' a las '+viewOrder.scheduled_time : ''}</div>}
                {viewOrder.notes && <div style={{ background:'#92400e22', border:'1px solid #92400e44', borderRadius:6, padding:'8px 12px', marginTop:10, color:'#fbbf24', fontSize:13 }}>{viewOrder.notes}</div>}
              </div>
              {viewOrder.tech_resultado && (()=>{
                const RES_CFG: Record<string,{label:string;color:string}> = {
                  COMPLETADA:          { label:'Orden completada',               color:'#10b981' },
                  COMPLETADA_DETALLES: { label:'Orden completada con detalles',  color:'#f59e0b' },
                  NO_REALIZADA:        { label:'Orden no realizada por novedad', color:'#f87171' },
                }
                const r = RES_CFG[viewOrder.tech_resultado] ?? { label: viewOrder.tech_resultado, color:'var(--c-m)' }
                return (
                  <div style={{ background:r.color+'18', borderRadius:10, padding:'10px 16px', marginBottom:12, border:'1px solid '+r.color+'44', display:'flex', alignItems:'center', gap:10 }}>
                    <div style={{ width:8, height:8, borderRadius:'50%', background:r.color, flexShrink:0 }}/>
                    <div>
                      <div style={{ color:'var(--c-m)', fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:1 }}>Resultado del tecnico</div>
                      <div style={{ color:r.color, fontSize:14, fontWeight:700, marginTop:2 }}>{r.label}</div>
                    </div>
                  </div>
                )
              })()}
              {(viewOrder.completion_notes || viewOrder.duration_minutes) && (
                <div style={{ background:'#064e3b22', borderRadius:10, padding:'14px 16px', marginBottom:12, border:'1px solid #10b98144' }}>
                  <div style={{ color:'#10b981', fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>Trabajo realizado</div>
                  {viewOrder.completion_notes && <div style={{ color:'var(--c-t)', fontSize:14, lineHeight:1.5 }}>{viewOrder.completion_notes}</div>}
                  {viewOrder.duration_minutes && <div style={{ color:'var(--c-m)', fontSize:13, marginTop:6 }}>Duracion: {Math.floor(Number(viewOrder.duration_minutes)/60).toString().padStart(2,'0')}h {(Number(viewOrder.duration_minutes)%60).toString().padStart(2,'0')}m</div>}
                </div>
              )}
              {viewOrder.after_photos && viewOrder.after_photos !== '[]' && (()=>{
                try {
                  const photos = JSON.parse(viewOrder.after_photos!);
                  if (!photos.length) return null;
                  return (
                    <div style={{ marginBottom:12 }}>
                      <div style={{ color:'var(--c-m)', fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:10 }}>Evidencia fotografica</div>
                      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(140px,1fr))', gap:8 }}>
                        {photos.map((url:string, i:number) => (
                          <a key={i} href={url} target="_blank" rel="noreferrer">
                            <img src={url} alt={"Evidencia "+(i+1)} style={{ width:'100%', aspectRatio:'1', objectFit:'cover', borderRadius:8, border:'1px solid var(--c-b)', cursor:'pointer' }} onError={e=>{(e.target as HTMLImageElement).style.display='none';}}/>
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                } catch { return null; }
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
