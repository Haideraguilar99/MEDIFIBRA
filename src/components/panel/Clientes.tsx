'use client'
import { Plus, Search, X } from 'lucide-react'
import { bPrimario, bSecundario, cCampo, cTarjeta } from '@/components/cajas/ui'
import { getCC } from '@/lib/classification'
import ListaClientes from './ListaClientes'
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
  const sinDia = clientes.filter(c => !c.dia_pago).length
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div><h2 className="text-2xl font-bold tracking-tight">Clientes</h2><p role="status" className="text-[var(--c-m)]">{cargando ? 'Cargando' : `${filtrados.length} de ${clientes.length}`}</p></div>
        <button type="button" className={bPrimario} onClick={nuevo}><Plus className="size-4" aria-hidden />Nuevo cliente</button>
      </div>
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-[var(--c-m)]" aria-hidden />
          <input type="search" aria-label="Buscar cliente" placeholder="Nombre, celular, cédula o barrio" value={filtros.search} onChange={e => filtrar({ search: e.target.value })} className={`${cCampo} !pl-10`} />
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
            <option value="">Todos los días de pago</option>
            {DIAS.map(d => { const n = clientes.filter(c => c.dia_pago === d).length; return n > 0 && <option key={d} value={d}>Día {d} ({n})</option> })}
            {sinDia > 0 && <option value="sin_definir">Sin definir ({sinDia})</option>}
          </select>
        </div>
        {hay && <button type="button" className={bSecundario} onClick={() => filtrar(SIN_FILTROS)}><X className="size-4" aria-hidden />Limpiar filtros</button>}
      </div>
      <section className={`${cTarjeta} overflow-hidden`} aria-label="Lista de clientes">
        <ListaClientes key={JSON.stringify(filtros)} clientes={filtrados} colorPlan={colorPlan} ver={ver} editar={editar} whatsapp={whatsapp} eliminar={eliminar}
          vacio={cargando ? 'Cargando clientes' : clientes.length ? 'Ningún cliente coincide con la búsqueda o los filtros.' : 'Todavía no hay clientes. Cree el primero con Nuevo cliente.'} />
      </section>
    </div>
  )
}
