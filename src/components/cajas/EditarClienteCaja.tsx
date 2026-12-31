'use client'
import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { MAX_PRECINTO, limpiarCodigo, type ClienteDeCaja } from '@/lib/cajas'
import { validarIp } from '@/lib/depuracion-red'
import { Aviso, Ventana, bPeligro, bPrimario, bSecundario, cCampo, mensajeDe, pedir } from '@/components/cajas/ui'

/** La oficina corrige el precinto y la IP de un cliente de la caja, o lo saca de ella. Nunca borra la ficha. */
export function EditarClienteCaja({ cliente, caja, listo, cerrar }: {
  cliente: ClienteDeCaja; caja: string; listo: () => void; cerrar: () => void
}) {
  const [precinto, setPrecinto] = useState(cliente.precinto)
  const [ip, setIp] = useState(cliente.ip_address)
  const [quitando, setQuitando] = useState(false)
  const [sinPrecinto, setSinPrecinto] = useState(false)
  const [sinIp, setSinIp] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const nuevoPrecinto = limpiarCodigo(precinto), nuevaIp = ip.trim()
  const cambiaPrecinto = nuevoPrecinto !== cliente.precinto, cambiaIp = nuevaIp !== cliente.ip_address.trim()
  const seBorra = [cambiaPrecinto && !nuevoPrecinto && 'sin precinto', cambiaIp && !nuevaIp && 'sin IP'].filter(Boolean).join(' y ')

  const enviar = async (cuerpo: Record<string, string | null>) => {
    if (enviando) return
    setEnviando(true); setError('')
    try {
      await pedir(`/api/precintos/${cliente.id}`, 'PUT', cuerpo)
      listo()
    } catch (e) { setError(mensajeDe(e)); setEnviando(false) }
  }
  const guardar = () => {
    if (cambiaIp && nuevaIp && !validarIp(nuevaIp)) { setError('Escriba la IP completa, y de la red de la empresa. Por ejemplo: 172.16.50.119.'); return }
    void enviar({ ...(cambiaPrecinto && { precinto: nuevoPrecinto }), ...(cambiaIp && { ip_address: nuevaIp }) })
  }
  const quitar = () => void enviar({ caja_id: null, ...(sinPrecinto && { precinto: '' }), ...(sinIp && { ip_address: '' }) })

  if (quitando) {
    const casilla = (texto: string, valor: string, marcada: boolean, marcar: (v: boolean) => void) => (
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
        <input type="checkbox" className="size-5 shrink-0 accent-[var(--c-p)]" checked={marcada} disabled={enviando} onChange={e => marcar(e.target.checked)} />
        <span>{texto} <b className="break-all">{valor}</b></span>
      </label>
    )
    return (
      <Ventana key="quitar" titulo={`Quitar de la caja ${caja}`} detalle={cliente.name} fija cerrar={cerrar}>
        <p className="text-base">El cliente sale de esta caja. Su ficha, sus pagos y su servicio no se eliminan.</p>
        {(cliente.precinto || cliente.ip_address) && (
          <div className="mt-4 border-t border-[var(--c-b)] pt-3">
            <p className="mb-1 text-[var(--c-m)]">Si se registró por error, marque también lo que no es de este cliente:</p>
            {cliente.precinto && casilla('Quitar el precinto', cliente.precinto, sinPrecinto, setSinPrecinto)}
            {cliente.ip_address && casilla('Quitar la IP', cliente.ip_address, sinIp, setSinIp)}
          </div>
        )}
        {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={bSecundario} disabled={enviando} onClick={() => { setQuitando(false); setError('') }}>Volver</button>
          <button type="button" className={bPeligro} disabled={enviando} onClick={quitar}>{enviando ? 'Quitando' : 'Quitar de la caja'}</button>
        </div>
      </Ventana>
    )
  }
  return (
    <Ventana key="editar" titulo={cliente.name} detalle={`Caja ${caja}`} fija cerrar={cerrar}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (cambiaPrecinto || cambiaIp) guardar() }}>
        <label className="block">
          <span className="mb-1.5 block text-[16px] font-semibold">Precinto</span>
          <input className={`${cCampo} font-semibold uppercase placeholder:font-normal placeholder:normal-case`} placeholder="Sin precinto" maxLength={MAX_PRECINTO} autoComplete="off" spellCheck={false}
            value={precinto} onChange={e => { setPrecinto(e.target.value); setError('') }} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[16px] font-semibold">IP</span>
          <input className={`${cCampo} font-semibold tabular-nums placeholder:font-normal`} placeholder="Completa, ej: 172.16.50.119" inputMode="decimal" maxLength={15} autoComplete="off" spellCheck={false}
            value={ip} onChange={e => { setIp(e.target.value); setError('') }} />
          <span className="mt-1 block text-[16px] text-[var(--c-m)]">Cambia la ficha del cliente, no el router. Una IP nueva queda sin confirmar en sitio.</span>
        </label>
        {seBorra && <Aviso tipo="av">El cliente quedará {seBorra}.</Aviso>}
        {error && <Aviso>{error}</Aviso>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button type="button" className={`${bSecundario} !text-[var(--c-er)] sm:mr-auto`} disabled={enviando} onClick={() => { setQuitando(true); setError('') }}><Trash2 className="size-4" />Quitar de la caja</button>
          <button type="button" className={bSecundario} disabled={enviando} onClick={cerrar}>Cancelar</button>
          <button type="submit" className={bPrimario} disabled={enviando || (!cambiaPrecinto && !cambiaIp)}>{enviando ? 'Guardando' : 'Guardar'}</button>
        </div>
      </form>
    </Ventana>
  )
}
