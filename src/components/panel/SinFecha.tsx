'use client'
import { cTarjeta } from '@/components/cajas/ui'
import ListaClientes from './ListaClientes'
import type { Client } from './tipos'

export default function SinFecha(p: { clientes: Client[]; colorPlan: (p: string) => string; ver: (c: Client) => void; editar: (c: Client) => void; whatsapp: (c: Client) => void }) {
  return (
    <div className="space-y-4">
      <div><h2 className="text-2xl font-bold tracking-tight">Sin fecha de pago</h2><p className="text-[var(--c-m)]">{p.clientes.length} {p.clientes.length === 1 ? 'cliente' : 'clientes'} sin día de pago. Edítelos para que entren a cobranzas.</p></div>
      <section className={`${cTarjeta} overflow-hidden`}><ListaClientes {...p} vacio="Todos los clientes tienen día de pago." /></section>
    </div>
  )
}
