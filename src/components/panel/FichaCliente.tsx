'use client'
import Link from 'next/link'
import { FileText, MessageCircle, Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { Aviso, Estado, Ventana, bPrimario, bSecundario } from '@/components/cajas/ui'
import { formatCurrency } from '@/lib/plans'
import { ipConfirmada } from '@/lib/cajas'
import { diaDe, fechaDe, tituloDia } from '@/lib/movimientos'
import type { Client } from './tipos'

function textoIp(c: Client): string {
  if (!c.ip_address) return ''
  if (!ipConfirmada(c)) return `${c.ip_address}, sin confirmar en sitio`
  return `${c.ip_address}, confirmada por ${c.ip_confirmada_por || 'un técnico'}${c.ip_confirmada_en ? ` (${tituloDia(diaDe(fechaDe(c.ip_confirmada_en))).toLowerCase()})` : ''}`
}

function Bloque({ titulo, datos }: { titulo: string; datos: [string, ReactNode][] }) {
  const con = datos.filter(([, v]) => v)
  if (!con.length) return null
  return (
    <section>
      <h4 className="mb-1 text-[13.5px] font-semibold text-[var(--c-r)]">{titulo}</h4>
      <dl className="divide-y divide-[var(--c-b)] text-[15px]">
        {con.map(([t, v]) => <div key={t} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 py-1.5"><dt className="text-[var(--c-m)]">{t}</dt><dd className="break-words font-medium">{v}</dd></div>)}
      </dl>
    </section>
  )
}
const Tel = ({ n }: { n: string }) => <a href={`tel:${n}`} className="font-semibold tabular-nums text-[var(--c-pt)] hover:underline">{n}</a>

export default function FichaCliente({ cliente: c, cerrar, editar, whatsapp }: { cliente: Client; cerrar: () => void; editar: () => void; whatsapp: () => void }) {
  return (
    <Ventana titulo={c.name} detalle={<span className="flex flex-wrap items-center gap-2"><span>Cliente n.º {c.id}</span><Estado cls={c.classification} /></span>} cerrar={cerrar}
      pie={<>
        <Link href={`/factura/${c.id}`} target="_blank" className={bSecundario}><FileText className="size-4" />Factura</Link>
        <button type="button" className={bSecundario} onClick={whatsapp}><MessageCircle className="size-4 text-[var(--c-ok)]" />WhatsApp</button>
        <button type="button" className={bPrimario} onClick={editar}><Pencil className="size-4" />Editar</button>
      </>}>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#1b2a6b] px-4 py-3 text-white">
          <div className="min-w-0"><p className="truncate text-[16px] font-semibold">{c.plan || 'Sin plan'}</p><p className="text-[13.5px] text-white/75">{c.dia_pago ? `Paga el día ${c.dia_pago}` : 'Sin día de pago'}{Number(c.incluye_tv) > 0 && `, con MediTV (${formatCurrency(Number(c.incluye_tv))})`}</p></div>
          <p className="shrink-0 text-[20px] font-bold tabular-nums">{formatCurrency(Number(c.plan_value))}</p>
        </div>
        {(c.status === 'suspended' || c.status === 'disabled') && <Aviso>{c.status === 'suspended' ? 'Servicio suspendido' : 'Cliente inhabilitado'}{c.suspension_reason && `: ${c.suspension_reason}`}</Aviso>}
        <Bloque titulo="Contacto" datos={[['Cédula', c.cedula], ['Celular', c.cellphone && <Tel n={c.cellphone} />], ['Alternativo', c.telefono_alternativo && <Tel n={c.telefono_alternativo} />], ['Correo', c.email]]} />
        <Bloque titulo="Instalación" datos={[['Dirección', c.address], ['Referencia', c.punto_referencia], ['Barrio', c.neighborhood], ['Precinto', c.precinto], ['IP', textoIp(c)], ['Fecha', c.fecha_instalacion]]} />
        {c.notes && <section><h4 className="mb-1 text-[13.5px] font-semibold text-[var(--c-r)]">Notas</h4><p className="whitespace-pre-wrap text-[15px]">{c.notes}</p></section>}
      </div>
    </Ventana>
  )
}
