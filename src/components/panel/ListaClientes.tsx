'use client'
import Link from 'next/link'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, FileText, MapPin, MessageCircle, Pencil, Phone, Trash2, UserX, type LucideIcon } from 'lucide-react'
import { Estado, bSecundario, foco } from '@/components/cajas/ui'
import { formatCurrency } from '@/lib/plans'
import { Vacio, cTh } from './ui'
import type { Client } from './tipos'

const POR_PAGINA = 25
const cAccion = `grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-[var(--c-b)] bg-[var(--c-s)] transition-all hover:border-current hover:bg-[var(--c-s2)] active:scale-95 ${foco}`

function Accion({ nombre, icono: Icono, color, hacer }: { nombre: string; icono: LucideIcon; color: string; hacer: () => void }) {
  return <button type="button" aria-label={nombre} title={nombre} className={cAccion} style={{ color }} onClick={hacer}><Icono className="size-[17px]" /></button>
}
const iniciales = (n: string) => n.trim().split(/\s+/).slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('')
const celular = (c: string) => /^\d{10}$/.test(c) ? `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6)}` : c

type Acciones = { ver: (c: Client) => void; editar: (c: Client) => void; whatsapp: (c: Client) => void; eliminar?: (c: Client) => void }

function Botones({ c, editar, whatsapp, eliminar }: { c: Client } & Omit<Acciones, 'ver'>) {
  return (
    <div className="flex gap-1.5">
      <Accion nombre={`Editar a ${c.name}`} icono={Pencil} color="var(--c-pt)" hacer={() => editar(c)} />
      <Accion nombre={`WhatsApp a ${c.name}`} icono={MessageCircle} color="var(--c-ok)" hacer={() => whatsapp(c)} />
      <Link href={`/factura/${c.id}`} target="_blank" aria-label={`Factura de ${c.name}`} title="Factura" className={cAccion} style={{ color: 'var(--c-pt)' }}><FileText className="size-[17px]" /></Link>
      {eliminar && <Accion nombre={`Eliminar a ${c.name}`} icono={Trash2} color="var(--c-er)" hacer={() => eliminar(c)} />}
    </div>
  )
}
const Avatar = ({ c }: { c: Client }) => <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--c-ps)] text-[14px] font-bold text-[var(--c-pt)]">{iniciales(c.name)}</span>

/** Tabla en escritorio, tarjetas en celular. Montar con key para volver a la primera pagina al filtrar. */
export default function ListaClientes({ clientes, vacio, colorPlan, ver, editar, whatsapp, eliminar }: { clientes: Client[]; vacio: string; colorPlan: (p: string) => string } & Acciones) {
  const [elegida, setPagina] = useState(0)
  if (!clientes.length) return <Vacio icono={UserX} titulo={vacio} />
  const paginas = Math.ceil(clientes.length / POR_PAGINA)
  const pagina = Math.min(elegida, paginas - 1)
  const desde = pagina * POR_PAGINA
  const visibles = clientes.slice(desde, desde + POR_PAGINA)
  const ir = (n: number) => { setPagina(n); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const nombre = (c: Client) => <button type="button" onClick={() => ver(c)} className={`cursor-pointer rounded text-left text-[15.5px] font-semibold leading-snug hover:text-[var(--c-pt)] hover:underline ${foco}`}>{c.name}</button>
  const plan = (c: Client, conDia = false) => (
    <>
      <p className="flex items-center gap-2 whitespace-nowrap font-medium"><span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: colorPlan(c.plan) }} />{c.plan || 'Sin plan'}</p>
      <p className="whitespace-nowrap text-[14px] tabular-nums text-[var(--c-m)]">{formatCurrency(Number(c.plan_value))}{Number(c.incluye_tv) > 0 && ' con TV'}{conDia && (c.dia_pago ? <b className="font-semibold text-[var(--c-t)]">, día {c.dia_pago}</b> : <span className="text-[var(--c-av)]">, sin día</span>)}</p>
    </>
  )
  const retirado = (c: Client) => c.status !== 'active' && <span className="text-[13px] font-semibold text-[var(--c-er)]">{c.status === 'disabled' ? 'Inhabilitado' : 'Servicio suspendido'}</span>

  return (
    <>
      <div className="relative hidden overflow-x-auto lg:block">
        <table className="w-full text-[15px]">
          <thead><tr className="border-b border-[var(--c-b)] bg-[var(--c-s2)]">
            <th className={cTh}>Cliente</th><th className={cTh}>Contacto</th><th className={cTh}>Plan y día de pago</th><th className={cTh}>Estado</th><th className={cTh}>Acciones</th>
          </tr></thead>
          <tbody key={pagina} className="mf-aparece divide-y divide-[var(--c-b)]">
            {visibles.map(c => (
              <tr key={c.id} className="transition-colors hover:bg-[var(--c-s2)]">
                <td className="px-4 py-3"><div className="flex min-w-44 items-center gap-3"><Avatar c={c} /><div className="min-w-0">{nombre(c)}<p className="line-clamp-2 text-[14px] leading-snug text-[var(--c-m)]">{c.address || 'Sin dirección'}</p></div></div></td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums"><a href={`tel:${c.cellphone}`} className="font-medium hover:underline">{celular(c.cellphone) || 'Sin celular'}</a><p className="text-[14px] text-[var(--c-m)]">{c.cedula ? `C.C. ${c.cedula}` : 'Sin cédula'}</p></td>
                <td className="px-4 py-3">{plan(c, true)}</td>
                <td className="px-4 py-3"><Estado cls={c.classification} />{c.status !== 'active' && <p className="mt-1">{retirado(c)}</p>}</td>
                <td className="px-4 py-3"><Botones c={c} editar={editar} whatsapp={whatsapp} eliminar={eliminar} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul key={`m${pagina}`} className="mf-aparece divide-y divide-[var(--c-b)] lg:hidden">
        {visibles.map(c => (
          <li key={c.id} className="space-y-3 p-4 text-[15px]">
            <div className="flex items-start gap-3"><Avatar c={c} /><div className="min-w-0 flex-1">{nombre(c)}<p className="mt-1 flex flex-wrap items-center gap-2"><Estado cls={c.classification} />{retirado(c)}</p></div></div>
            <p className="flex gap-2 text-[14px] text-[var(--c-m)]"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{c.address || 'Sin dirección'}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 tabular-nums"><a href={`tel:${c.cellphone}`} className="flex items-center gap-1.5 font-medium"><Phone className="size-4 text-[var(--c-m)]" aria-hidden />{celular(c.cellphone) || 'Sin celular'}</a><p className="text-[14px] text-[var(--c-m)]">{c.cedula ? `C.C. ${c.cedula}` : 'Sin cédula'}</p></div>
              <div className="min-w-0">{plan(c)}</div>
            </div>
            <div className="flex items-center justify-between gap-3"><Botones c={c} editar={editar} whatsapp={whatsapp} eliminar={eliminar} />{c.dia_pago ? <b className="font-semibold">Día {c.dia_pago}</b> : <span className="text-[var(--c-av)]">Sin día</span>}</div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--c-b)] bg-[var(--c-s2)] px-4 py-3 text-[14.5px]">
        <p className="tabular-nums text-[var(--c-m)]">{desde + 1} a {desde + visibles.length} de <b className="text-[var(--c-t)]">{clientes.length}</b></p>
        {paginas > 1 && (
          <nav aria-label="Páginas" className="flex items-center gap-2">
            <button type="button" className={`${bSecundario} !px-3`} disabled={pagina === 0} onClick={() => ir(pagina - 1)}><ChevronLeft className="size-4" />Anterior</button>
            <span className="px-1 tabular-nums">{pagina + 1} de {paginas}</span>
            <button type="button" className={`${bSecundario} !px-3`} disabled={pagina === paginas - 1} onClick={() => ir(pagina + 1)}>Siguiente<ChevronRight className="size-4" /></button>
          </nav>
        )}
      </div>
    </>
  )
}
