'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Eye, FileText, MessageCircle, Pencil, Trash2, type LucideIcon } from 'lucide-react'
import { Estado, bSecundario } from '@/components/cajas/ui'
import { formatCurrency } from '@/lib/plans'
import type { Client } from './tipos'

const POR_PAGINA = 50
const cAccion = 'grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-[var(--c-ps)] focus-visible:outline-2 focus-visible:outline-[var(--c-pt)]'

function Accion({ nombre, icono: Icono, color, hacer }: { nombre: string; icono: LucideIcon; color: string; hacer: () => void }) {
  return <button type="button" aria-label={nombre} title={nombre} className={cAccion} style={{ color }} onClick={hacer}><Icono className="size-[18px]" /></button>
}

/** Tabla en escritorio, tarjetas en celular. Montar con key para volver a la primera pagina al filtrar. */
export default function ListaClientes({ clientes, vacio, colorPlan, ver, editar, whatsapp, eliminar }: {
  clientes: Client[]; vacio: string; colorPlan: (p: string) => string
  ver: (c: Client) => void; editar: (c: Client) => void; whatsapp: (c: Client) => void; eliminar?: (c: Client) => void
}) {
  const [n, setN] = useState(POR_PAGINA)
  if (!clientes.length) return <p className="px-5 py-14 text-center text-[var(--c-m)]">{vacio}</p>
  return (
    <>
      <div aria-hidden className="hidden grid-cols-[minmax(0,1.6fr)_8rem_minmax(0,1fr)_10.5rem_6rem_auto] gap-4 border-b border-[var(--c-b)] bg-[var(--c-s2)] px-5 py-2.5 text-sm font-semibold text-[var(--c-m)] xl:grid">
        <span>Cliente</span><span>Contacto</span><span>Plan</span><span>Estado</span><span>Pago</span><span className={eliminar ? 'w-[200px]' : 'w-[160px]'}>Acciones</span>
      </div>
      <ul className="divide-y divide-[var(--c-b)]">
        {clientes.slice(0, n).map(c => (
          <li key={c.id} className="grid grid-cols-2 items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-[var(--c-s2)] sm:px-5 xl:grid-cols-[minmax(0,1.6fr)_8rem_minmax(0,1fr)_10.5rem_6rem_auto]">
            <div className="col-span-2 min-w-0 xl:col-span-1">
              <p className="break-words font-semibold leading-snug">{c.name}</p>
              <p className="truncate text-sm text-[var(--c-m)]">{c.address || 'Sin dirección'}</p>
              {c.status === 'disabled' && <p className="text-sm font-semibold text-[var(--c-er)]">Inhabilitado</p>}
            </div>
            <div className="text-sm tabular-nums">
              <a href={`tel:${c.cellphone}`} className="font-medium hover:underline">{c.cellphone || 'Sin celular'}</a>
              <p className="text-[var(--c-m)]">{c.cedula ? `C.C. ${c.cedula}` : 'Sin cédula'}</p>
            </div>
            <div className="min-w-0 text-sm">
              <p className="flex items-center gap-2 font-medium"><span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: colorPlan(c.plan) }} /><span className="truncate">{c.plan || 'Sin plan'}</span></p>
              <p className="tabular-nums text-[var(--c-m)]">{formatCurrency(Number(c.plan_value))}{Number(c.incluye_tv) > 0 && ' con MediTV'}</p>
            </div>
            <div><Estado cls={c.classification} /></div>
            <p className={`text-sm ${c.dia_pago ? 'font-medium' : 'text-[var(--c-av)]'}`}>{c.dia_pago ? `Día ${c.dia_pago}` : 'Sin definir'}</p>
            <div className="col-span-2 -mx-2 flex xl:col-span-1 xl:mx-0">
              <Accion nombre={`Ver a ${c.name}`} icono={Eye} color="var(--c-pt)" hacer={() => ver(c)} />
              <Link href={`/factura/${c.id}`} target="_blank" aria-label={`Factura de ${c.name}`} title="Factura" className={cAccion} style={{ color: 'var(--c-pt)' }}><FileText className="size-[18px]" /></Link>
              <Accion nombre={`WhatsApp a ${c.name}`} icono={MessageCircle} color="var(--c-ok)" hacer={() => whatsapp(c)} />
              <Accion nombre={`Editar a ${c.name}`} icono={Pencil} color="var(--c-t)" hacer={() => editar(c)} />
              {eliminar && <Accion nombre={`Eliminar a ${c.name}`} icono={Trash2} color="var(--c-er)" hacer={() => eliminar(c)} />}
            </div>
          </li>
        ))}
      </ul>
      {clientes.length > n && <div className="border-t border-[var(--c-b)] p-4"><button type="button" className={`${bSecundario} w-full`} onClick={() => setN(v => v + POR_PAGINA)}>Mostrar más ({clientes.length - n} restantes)</button></div>}
    </>
  )
}
