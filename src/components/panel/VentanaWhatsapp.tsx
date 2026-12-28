'use client'
import { useState } from 'react'
import { MessageCircle, RotateCcw } from 'lucide-react'
import toast from 'react-hot-toast'
import { Ventana, bPrimario, bSecundario, cCampo } from '@/components/cajas/ui'
import { formatCurrency } from '@/lib/plans'
import { buildWAMessage } from '@/lib/wa-templates'
import type { Client } from './tipos'

/** Revisar, corregir y abrir en WhatsApp el mensaje de un cliente. Montar con key={cliente.id}. */
export default function VentanaWhatsapp({ cliente, cerrar }: { cliente: Client; cerrar: () => void }) {
  const plantilla = buildWAMessage(cliente, formatCurrency(cliente.plan_value))
  const [mensaje, setMensaje] = useState(plantilla)
  const [enviando, setEnviando] = useState(false)

  const enviar = async () => {
    setEnviando(true)
    window.open(`https://wa.me/57${(cliente.cellphone ?? '').replace(/\D/g, '')}?text=${encodeURIComponent(mensaje)}`, '_blank')
    try {
      const r = await fetch('/api/notifications/log', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: cliente.id, channel: 'whatsapp', type: 'payment_reminder', message: mensaje, status: 'sent' }),
      })
      if (!r.ok) throw new Error('HTTP ' + r.status)
      toast.success(`WhatsApp abierto para ${cliente.name}`)
    } catch (e) { console.error('[whatsapp]', e); toast.error('WhatsApp se abrió, pero el envío no quedó registrado.') }
    cerrar()
  }

  return (
    <Ventana titulo="Mensaje de WhatsApp" detalle={`${cliente.name}, ${cliente.cellphone || 'sin celular'}`} cerrar={cerrar} fija={mensaje !== plantilla}
      pie={<>
        <button type="button" className={`${bSecundario} sm:mr-auto`} disabled={mensaje === plantilla} onClick={() => setMensaje(plantilla)}><RotateCcw className="size-4" />Restablecer</button>
        <button type="button" className={bSecundario} onClick={cerrar}>Cancelar</button>
        <button type="button" className={`${bPrimario} !bg-[#15803d] hover:brightness-110`} disabled={enviando || !cliente.cellphone} onClick={() => void enviar()}><MessageCircle className="size-4" />Abrir en WhatsApp</button>
      </>}>
      <label className="block text-[15px] font-semibold">Mensaje
        <textarea rows={14} value={mensaje} onChange={e => setMensaje(e.target.value)} className={`${cCampo} mt-1.5 !h-auto resize-y py-2.5 font-normal leading-relaxed`} />
      </label>
      <p className="mt-1.5 text-[13.5px] text-[var(--c-m)]">{mensaje === plantilla ? 'Texto según el estado del cliente. Puede corregirlo antes de enviarlo.' : 'Mensaje editado.'}</p>
    </Ventana>
  )
}
