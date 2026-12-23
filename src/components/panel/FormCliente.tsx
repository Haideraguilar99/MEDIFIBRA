'use client'
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { Ventana, bPrimario, bSecundario, cCampo } from '@/components/cajas/ui'
import { CLASSIFICATIONS, getCC } from '@/lib/classification'
import type { Client, Plan } from './tipos'

// Fuera del formulario: si se definen adentro, los campos pierden el foco al escribir.
const F = ({ label, children, span2=false }:{ label:string; children:ReactNode; span2?:boolean }) => (
  <label className={`block text-[15px] font-medium ${span2?'md:col-span-2':''}`}>
    <span className="mb-1 block">{label}</span>{children}
  </label>
)
// Para opciones con varios controles: no puede ser un solo <label>.
const Grupo = ({ label, children }:{ label:string; children:ReactNode }) => (
  <fieldset><legend className="mb-1 text-[15px] font-medium">{label}</legend>{children}</fieldset>
)
const SectionHeader = ({ title }:{ title:string }) => (
  <h4 className="mt-2 border-b border-[var(--c-b)] pb-1.5 text-[15px] font-bold text-[var(--c-pt)] first:mt-0 md:col-span-2">{title}</h4>
)

export default function FormCliente({ form, setForm, plans, editando, guardando, error, guardar, cerrar }: {
  form: Client; setForm: Dispatch<SetStateAction<Client>>; plans: Plan[]; editando: boolean; guardando: boolean; error: string; guardar: () => void; cerrar: () => void
}) {
  return (
    <Ventana ancha fija titulo={editando?'Editar cliente':'Nuevo cliente'} detalle={editando?form.name:'Los campos con * son obligatorios'} cerrar={cerrar}
      pie={<>
        {error && <p role="alert" className="text-[15px] font-semibold text-[var(--c-er)] sm:mr-auto sm:self-center">{error}</p>}
        <button type="button" className={bSecundario} onClick={cerrar}>Cancelar</button>
        <button type="button" className={bPrimario} disabled={guardando} onClick={guardar}>{guardando?'Guardando':editando?'Guardar cambios':'Crear cliente'}</button>
      </>}>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 md:grid-cols-2">
              {/* ── Identificación ── */}
              <SectionHeader title="Identificación"/>
              <F label="Nombre completo *">
                <input type="text" value={form.name} onChange={e=>{const v=e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g,"");setForm(p=>({...p,name:v}))}} className={cCampo} placeholder="Nombre y apellidos"/>
              </F>
              <F label="Cédula de ciudadanía">
                <input type="text" value={form.cedula} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,12);setForm(p=>({...p,cedula:v}))}} className={cCampo} placeholder="Número de cédula"/>
              </F>

              {/* ── Contacto ── */}
              <SectionHeader title="Contacto"/>
              <F label="Celular principal *">
                <input type="text" value={form.cellphone} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,10);setForm(p=>({...p,cellphone:v}))}} className={cCampo} placeholder="3XX XXX XXXX"/>
              </F>
              <F label="Teléfono alternativo">
                <input type="text" value={form.telefono_alternativo} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,10);setForm(p=>({...p,telefono_alternativo:v}))}} className={cCampo} placeholder="Otro número de contacto"/>
              </F>
              <F label="Teléfono fijo">
                <input type="text" value={form.phone} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,10);setForm(p=>({...p,phone:v}))}} className={cCampo} placeholder="Fijo residencial"/>
              </F>
              <F label="Correo electrónico">
                <input type="email" value={form.email} onChange={e=>setForm(p=>({...p,email:e.target.value}))} className={cCampo} placeholder="correo@ejemplo.com"/>
              </F>

              {/* ── Ubicación ── */}
              <SectionHeader title="Ubicación"/>
              <F label="Dirección de instalación" span2>
                <input type="text" value={form.address} onChange={e=>setForm(p=>({...p,address:e.target.value}))} className={cCampo} placeholder="Calle, carrera, número..."/>
              </F>
              <F label="Punto de referencia" span2>
                <input type="text" value={form.punto_referencia} onChange={e=>setForm(p=>({...p,punto_referencia:e.target.value}))} className={cCampo} placeholder="Casa azul, frente al parque..."/>
              </F>
              <F label="Barrio">
                <input type="text" value={form.neighborhood} onChange={e=>setForm(p=>({...p,neighborhood:e.target.value}))} className={cCampo} placeholder="Nombre del barrio"/>
              </F>
              <F label="Comuna">
                <input type="text" value={form.commune} onChange={e=>setForm(p=>({...p,commune:e.target.value}))} className={cCampo} placeholder="Comuna o sector"/>
              </F>
              <F label="Ciudad">
                <input type="text" value={form.city} onChange={e=>setForm(p=>({...p,city:e.target.value}))} className={cCampo} placeholder="Medellín"/>
              </F>

              {/* ── Servicio ── */}
              <SectionHeader title="Servicio"/>
              <F label="Plan de internet *">
                <select value={form.plan} onChange={e=>{
                  const selected = plans.find(p=>p.name===e.target.value)
                  setForm(p=>({...p, plan:e.target.value, plan_value: selected ? selected.value : p.plan_value}))
                }} className={cCampo}>
                  <option value="">Sin asignar</option>
                  {plans.map(p=><option key={p.id} value={p.name}>{p.name} — ${p.value.toLocaleString('es-CO')}</option>)}
                </select>
              </F>
              <F label="Valor mensual ($)">
                <input type="number" value={form.plan_value===0?'':form.plan_value} onChange={e=>setForm(p=>({...p,plan_value:e.target.value===''?0:Number(e.target.value)}))} className={cCampo} placeholder="Se asigna al elegir plan"/>
              </F>
              <Grupo label="¿Incluye MediTV (TV satelital)?">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {[{v:0,l:'Sin TV'},{v:30000,l:'MediTV Standard - $30.000'},{v:40000,l:'MediTV Premium - $40.000'}].map(opt=>(
                    <label key={opt.v} className="flex min-h-9 cursor-pointer items-center gap-2">
                      <input type="radio" checked={form.incluye_tv===opt.v} onChange={()=>setForm(p=>{const base=plans.find(x=>x.name===p.plan)?.value??(Number(p.plan_value)-Number(p.incluye_tv));return {...p,incluye_tv:opt.v,plan_value:base+opt.v}})}
                        className="size-4 accent-[var(--c-p)]"/>
                      <span className="text-[15px]">{opt.l}</span>
                    </label>
                  ))}
                </div>
              </Grupo>
              <Grupo label="Puntos de TV (suscripciones activas)">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {[0,1,2,3,4,5].map(n=>(
                    <label key={n} className="flex min-h-9 cursor-pointer items-center gap-2">
                      <input type="radio" checked={form.puntos_tv===n} onChange={()=>setForm(p=>({...p,puntos_tv:n}))}
                        className="size-4 accent-[var(--c-p)]"/>
                      <span className="text-[15px]">{n===0?'Ninguno':n}</span>
                    </label>
                  ))}
                </div>
              </Grupo>
              <F label="Fecha de instalación">
                <input type="date" value={form.fecha_instalacion} onChange={e=>setForm(p=>({...p,fecha_instalacion:e.target.value}))} className={cCampo}/>
              </F>

              {/* ── Facturación ── */}
              <SectionHeader title="Facturación"/>
              <F label="Día de pago">
                <select value={form.dia_pago} onChange={e=>setForm(p=>({...p,dia_pago:e.target.value}))} className={cCampo}>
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
              <F label="Referencia o llave Bre-B">
                <input type="text" value={form.reference} onChange={e=>setForm(p=>({...p,reference:e.target.value}))} className={cCampo} placeholder="Código de referencia"/>
              </F>
              <F label="IP asignada">
                <input type="text" value={form.ip_address||''} onChange={e=>setForm(p=>({...p,ip_address:e.target.value}))} className={cCampo} placeholder="Completa, ej: 172.16.50.119"/>
              </F>

              {/* ── Clasificación ── */}
              <SectionHeader title="Estado y clasificación"/>
              <F label="Estado del sistema">
                <select value={form.status} onChange={e=>setForm(p=>({...p,status:e.target.value,suspension_reason:['suspended','disabled'].includes(e.target.value)?p.suspension_reason:''}))} className={cCampo}>
                  <option value="active">Activo</option>
                  <option value="suspended">Suspendido</option>
                  <option value="disabled">Inhabilitado</option>
                </select>
              </F>
              {(form.status==='suspended'||form.status==='disabled')&&(
                <F label={form.status==='suspended'?'Razón de suspensión':'Razón de inhabilitación'}>
                  <input type="text" value={form.suspension_reason} onChange={e=>setForm(p=>({...p,suspension_reason:e.target.value}))} className={cCampo} placeholder={form.status==='suspended'?'Ej: Falta de pago, mudanza...':'Ej: Fraude, incumplimiento contrato...'}/>
                </F>
              )}
              <F label="Clasificación de cobro">
                <select value={form.classification} onChange={e=>setForm(p=>({...p,classification:e.target.value}))} className={cCampo}>
                  {CLASSIFICATIONS.map(c=><option key={c} value={c}>{getCC(c).label}</option>)}
                </select>
              </F>

              {/* ── Referido ── */}
              <SectionHeader title="Programa de referidos"/>
              <F label="Nombre del referido">
                <input type="text" value={form.referido_nombre} onChange={e=>{const v=e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g,"");setForm(p=>({...p,referido_nombre:v}))}} className={cCampo} placeholder="Nombre del referido"/>
              </F>
              <F label="Teléfono del referido">
                <input type="text" value={form.referido_telefono} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,10);setForm(p=>({...p,referido_telefono:v}))}} className={cCampo} placeholder="Celular del referido"/>
              </F>
              {(form.referido_nombre||form.referido_telefono)&&(
                <div className="md:col-span-2 rounded-lg px-3 py-2 text-[15px]" style={{backgroundColor:'var(--c-oks)',color:'var(--c-ok)'}}>
                  Este cliente está refiriendo a <strong>{form.referido_nombre||'—'}</strong> ({form.referido_telefono||'sin teléfono'})
                </div>
              )}

              {/* ── Notas ── */}
              <SectionHeader title="Novedades y notas"/>
              <div className="md:col-span-2">
                <textarea aria-label="Novedades y notas" value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} rows={3} className={`${cCampo} !h-auto resize-y py-2.5`} placeholder="Observaciones internas, novedades de pago, acuerdos"/>
              </div>
      </div>
    </Ventana>
  )
}
