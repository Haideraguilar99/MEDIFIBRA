'use client'
import { CalendarClock, CheckCircle, Plus, UserX, Users, X } from 'lucide-react'
import { bPrimario, bSecundario, cCampo, cTarjeta } from '@/components/cajas/ui'
import { getCC } from '@/lib/classification'
import ListaClientes from './ListaClientes'
import { Buscador, Indicador, Titulo } from './ui'
import type { ClassStat, Client, Plan } from './tipos'

export type Filtros = { search: string; plan: string; status: string; dia: string; clase: string }
export const SIN_FILTROS: Filtros = { search: '', plan: '', status: '', dia: '', clase: '' }
const DIAS = ['1', '5', '12', '15', '20', '25', '30']

export default function Clientes({ clientes, filtrados, filtros, filtrar, clases, planes, cargando, colorPlan, nuevo, ver, editar, whatsapp, eliminar }: {
  clientes: Client[]; filtrados: Client[]; filtros: Filtros; filtrar: (f: Partial<Filtros>) => void
  clases: ClassStat[]; planes: Plan[]; cargando: boolean; colorPlan: (p: string) => string; nuevo: () => void
  ver: (c: Client) => void; editar: (c: Client) => void; whatsapp: (c: Client) => void; eliminar: (c: Client) => void
}) {
  const hay = Object.values(filtros).some(Boolean)
  const cuantos = (f: (c: Client) => boolean) => clientes.filter(f).length
  const sinDia = clientes.filter(c => !c.dia_pago).length
  return (
    <div className="space-y-4">
      <Titulo titulo="Clientes" detalle={cargando ? 'Cargando' : hay ? `${filtrados.length} de ${clientes.length} coinciden` : `${clientes.length} registrados`}>
        <button type="button" className={bPrimario} onClick={nuevo}><Plus className="size-4" aria-hidden />Nuevo cliente</button>
      </Titulo>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Indicador i={0} titulo="Activos" valor={cuantos(c => c.status === 'active')} nota="Con servicio" icono={Users} tono="ok" cargando={cargando} ir={() => filtrar({ ...SIN_FILTROS, status: 'active' })} />
        <Indicador i={1} titulo="Al día" valor={cuantos(c => c.status === 'active' && c.classification === 'AL_DIA')} nota="Pagos en orden" icono={CheckCircle} cargando={cargando} ir={() => filtrar({ ...SIN_FILTROS, status: 'active', clase: 'AL_DIA' })} />
        <Indicador i={2} titulo="Próximos a pagar" valor={cuantos(c => c.status === 'active' && c.classification === 'PROXIMO_PAGAR')} nota="En 3 días o menos" icono={CalendarClock} tono="av" cargando={cargando} ir={() => filtrar({ ...SIN_FILTROS, status: 'active', clase: 'PROXIMO_PAGAR' })} />
        <Indicador i={3} titulo="Inhabilitados" valor={cuantos(c => c.status === 'disabled')} nota="Sin servicio" icono={UserX} tono="er" cargando={cargando} ir={() => filtrar({ ...SIN_FILTROS, status: 'disabled' })} />
      </div>
      <section className={`${cTarjeta} overflow-hidden`} aria-label="Lista de clientes">
        <div className="space-y-3 border-b border-[var(--c-b)] p-4">
          <div className="flex gap-3">
            <Buscador className="flex-1" texto="Nombre, celular, cédula o barrio" valor={filtros.search} cambiar={search => filtrar({ search })} />
            {hay && <button type="button" className={bSecundario} onClick={() => filtrar(SIN_FILTROS)}><X className="size-4" aria-hidden />Limpiar</button>}
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <select aria-label="Estado de cartera" className={cCampo} value={filtros.clase} onChange={e => filtrar({ clase: e.target.value })}>
            <option value="">Toda la cartera</option>{clases.map(c => <option key={c.classification} value={c.classification}>{getCC(c.classification).label} ({c.n})</option>)}
          </select>
          <select aria-label="Servicio" className={cCampo} value={filtros.status} onChange={e => filtrar({ status: e.target.value })}>
            <option value="">Todos los servicios</option><option value="active">Activos</option><option value="suspended">Suspendidos</option><option value="disabled">Inhabilitados</option>
          </select>
          <select aria-label="Plan" className={cCampo} value={filtros.plan} onChange={e => filtrar({ plan: e.target.value })}>
            <option value="">Todos los planes</option>{planes.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
          </select>
          <select aria-label="Día de pago" className={cCampo} value={filtros.dia} onChange={e => filtrar({ dia: e.target.value })}>
            <option value="">Todos los días</option>
            {DIAS.map(d => { const n = clientes.filter(c => c.dia_pago === d).length; return n > 0 && <option key={d} value={d}>Día {d} ({n})</option> })}
            {sinDia > 0 && <option value="sin_definir">Sin definir ({sinDia})</option>}
          </select>
          </div>
        </div>
        <ListaClientes key={JSON.stringify(filtros)} clientes={filtrados} colorPlan={colorPlan} ver={ver} editar={editar} whatsapp={whatsapp} eliminar={eliminar}
          vacio={cargando ? 'Cargando clientes' : clientes.length ? 'Ningún cliente coincide con la búsqueda o los filtros.' : 'Todavía no hay clientes. Cree el primero con Nuevo cliente.'} />
      </section>
    </div>
  )
}
