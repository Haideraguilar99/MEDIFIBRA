'use client'
import { useCallback, useEffect, useState } from 'react'
import { ClipboardList, MessageCircle, Phone, QrCode, RotateCcw, UserPlus, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { Aviso, ErrorCarga, Ventana, bPeligro, bPrimario, bSecundario, cCampo, cTarjeta, mensajeDe, pedir } from '@/components/cajas/ui'
import { diaDe, fechaDe, horaDe, pesos, tituloDia } from '@/lib/movimientos'
import { normalizar } from '@/lib/cajas'
import { TV, type EstadoSolicitud, type Solicitud } from '@/lib/solicitudes'
import { Buscador, Cargando, Segmentos, Titulo, Vacio, orden } from './ui'
import CodigoQr from './CodigoQr'

const VACIO: Record<EstadoSolicitud, [string, string]> = {
  nueva: ['No hay solicitudes nuevas', 'Comparta el QR o el enlace. Cada solicitud aparecerá aquí con un aviso.'],
  contactada: ['No hay solicitudes contactadas', 'Aquí quedan las personas que ya llamó y faltan por crear como clientes.'],
  convertida: ['Todavía no hay solicitudes convertidas', 'Al crear el cliente, su solicitud pasa a esta lista.'],
  descartada: ['No hay solicitudes descartadas', 'Se pueden reabrir en cualquier momento.'],
}
const mensajeWa = (s: Solicitud) => `Hola ${s.nombre.split(' ')[0]}, le escribimos de MEDIFIBRA. Recibimos su solicitud del plan ${s.plan}${s.tv ? ' con MediTV' : ''}. ¿Qué día podemos hacer la instalación?`

export default function Solicitudes({ version, crearCliente, verCliente, cambio }: { version: number; crearCliente: (s: Solicitud) => void; verCliente: (id: number) => void; cambio: () => void }) {
  const [lista, setLista] = useState<Solicitud[] | null>(null)
  const [error, setError] = useState('')
  const [estado, setEstado] = useState<EstadoSolicitud>('nueva')
  const [q, setQ] = useState('')
  const [qr, setQr] = useState(false)
  const [descartando, setDescartando] = useState<Solicitud | null>(null)
  const [ocupada, setOcupada] = useState<number | null>(null)

  const cargar = useCallback(async () => {
    try { setLista((await pedir<{ solicitudes: Solicitud[] }>('/api/solicitudes')).solicitudes); setError('') } catch (e) { setError(mensajeDe(e)) }
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado cambia al llegar la respuesta
  useEffect(() => { void cargar() }, [cargar, version])

  const mover = async (s: Solicitud, a: EstadoSolicitud, motivo = '') => {
    setOcupada(s.id)
    try {
      await pedir(`/api/solicitudes/${s.id}`, 'PUT', { estado: a, motivo })
      toast.success(a === 'contactada' ? 'Marcada como contactada' : a === 'descartada' ? 'Solicitud descartada' : 'Solicitud reabierta')
      cambio()
    } finally { setOcupada(null); await cargar() }
  }
  const intentar = (s: Solicitud, a: EstadoSolicitud) => void mover(s, a).catch(e => toast.error(mensajeDe(e)))

  const n = (e: EstadoSolicitud) => (lista ?? []).filter(s => s.estado === e).length
  const t = normalizar(q)
  const ver = (lista ?? []).filter(s => s.estado === estado && (!t || [s.nombre, s.cedula, s.celular, s.barrio, s.direccion, s.plan].some(v => normalizar(v).includes(t))))
  const dato = (titulo: string, v: string) => v ? <div className="min-w-0"><dt className="text-[13.5px] text-[var(--c-m)]">{titulo}</dt><dd className="break-words font-medium">{v}</dd></div> : null

  return (
    <div className="space-y-4">
      <Titulo titulo="Solicitudes de instalación" detalle="Personas que llenaron el formulario del QR. Revise los datos y cree el cliente.">
        <button type="button" className={bPrimario} onClick={() => setQr(true)}><QrCode className="size-4" />Ver QR y enlace</button>
      </Titulo>
      {error && !lista ? <ErrorCarga mensaje={error} reintentar={() => { setError(''); void cargar() }} /> : !lista ? <Cargando filas={3} /> : (
        <>
          {error && <Aviso>{error} Lo que ve puede estar desactualizado.</Aviso>}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <Segmentos nombre="Estado" valor={estado} cambiar={setEstado} opciones={[{ valor: 'nueva', texto: 'Nuevas', n: n('nueva') }, { valor: 'contactada', texto: 'Contactadas', n: n('contactada') }, { valor: 'convertida', texto: 'Convertidas', n: n('convertida') }, { valor: 'descartada', texto: 'Descartadas', n: n('descartada') }]} />
            <Buscador className="flex-1" texto="Nombre, cédula, celular, barrio o plan" valor={q} cambiar={setQ} />
          </div>
          {!ver.length && <section className={cTarjeta}><Vacio icono={ClipboardList} titulo={t ? 'Ninguna solicitud coincide' : VACIO[estado][0]} detalle={t ? 'Revise lo que escribió.' : VACIO[estado][1]} /></section>}
          <ul key={estado} className="grid gap-3 xl:grid-cols-2">
            {ver.map((s, i) => {
              const abierta = s.estado === 'nueva' || s.estado === 'contactada'
              return (
                <li key={s.id} style={orden(i)} className={`${cTarjeta} mf-entra flex flex-col overflow-hidden`}>
                  <div className="flex items-start justify-between gap-3 border-b border-[var(--c-b)] px-4 py-3">
                    <div className="min-w-0"><h3 className="break-words text-[17px] font-bold leading-snug">{s.nombre}</h3><p className="text-[13.5px] text-[var(--c-m)]">{tituloDia(diaDe(fechaDe(s.creado_en)))}, {horaDe(s.creado_en)}</p></div>
                    <div className="shrink-0 text-right"><p className="text-[15px] font-semibold text-[var(--c-pt)]">{s.plan}</p><p className="text-[17px] font-bold tabular-nums">{pesos(s.plan_valor)}</p></div>
                  </div>
                  <dl className="grid flex-1 grid-cols-2 content-start gap-x-4 gap-y-2.5 px-4 py-3 text-[15px]">
                    {dato('Celular', s.celular)}{dato('Cédula', s.cedula)}
                    <div className="col-span-2">{dato('Dirección', [s.direccion, s.barrio, s.comuna && `Comuna ${s.comuna.replace(/^comuna\s*/i, '')}`, s.ciudad].filter(Boolean).join(', '))}</div>
                    {s.referencia && <div className="col-span-2">{dato('Punto de referencia', s.referencia)}</div>}
                    {dato('Televisión', TV.find(x => x.valor === s.tv)?.nombre ?? '')}{dato('Otro teléfono', s.alternativo)}{dato('Correo', s.correo)}{dato('Motivo', s.motivo)}
                  </dl>
                  {s.existe && <div className="px-4 pb-3"><Aviso tipo="av">La cédula o el celular ya es de un cliente: <button type="button" className="cursor-pointer font-bold underline" onClick={() => verCliente(s.existe!.id)}>{s.existe.nombre}</button>. Confirme si es otro servicio.</Aviso></div>}
                  {s.estado !== 'convertida' && (
                    <div className="grid grid-cols-2 gap-2 border-t border-[var(--c-b)] bg-[var(--c-s2)] px-4 py-3">
                      {abierta ? <>
                        <button type="button" className={bPrimario} disabled={ocupada === s.id} onClick={() => crearCliente(s)}><UserPlus className="size-4" />Crear cliente</button>
                        <a className={bSecundario} href={`https://wa.me/57${s.celular}?text=${encodeURIComponent(mensajeWa(s))}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4 text-[var(--c-ok)]" />WhatsApp</a>
                        {s.estado === 'nueva' && <button type="button" className={bSecundario} disabled={ocupada === s.id} onClick={() => intentar(s, 'contactada')}><Phone className="size-4" />Ya la contacté</button>}
                        <button type="button" className={`${bSecundario} !text-[var(--c-er)] ${s.estado === 'contactada' ? 'col-span-2' : ''}`} disabled={ocupada === s.id} onClick={() => setDescartando(s)}><X className="size-4" />Descartar</button>
                      </> : <button type="button" className={bSecundario} disabled={ocupada === s.id} onClick={() => intentar(s, 'nueva')}><RotateCcw className="size-4" />Reabrir</button>}
                    </div>
                  )}
                  {s.estado === 'convertida' && s.client_id && <div className="border-t border-[var(--c-b)] bg-[var(--c-s2)] px-4 py-3"><button type="button" className={bSecundario} onClick={() => verCliente(s.client_id!)}>Ver cliente</button></div>}
                </li>
              )
            })}
          </ul>
        </>
      )}
      {qr && <CodigoQr cerrar={() => setQr(false)} />}
      {descartando && <Descartar s={descartando} cerrar={() => setDescartando(null)} hacer={m => mover(descartando, 'descartada', m)} />}
    </div>
  )
}

function Descartar({ s, cerrar, hacer }: { s: Solicitud; cerrar: () => void; hacer: (motivo: string) => Promise<void> }) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  return (
    <Ventana titulo="Descartar solicitud" detalle={s.nombre} cerrar={cerrar} fija={!!motivo}>
      <form className="space-y-4" onSubmit={async e => { e.preventDefault(); if (enviando) return; setEnviando(true); setError(''); try { await hacer(motivo); cerrar() } catch (x) { setError(mensajeDe(x)); setEnviando(false) } }}>
        <label className="block text-[15px] font-semibold">¿Por qué se descarta?<input autoFocus required minLength={4} maxLength={200} className={`${cCampo} mt-1.5 font-normal`} placeholder="Sin cobertura, repetida, ya no la quiere" value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
        <p className="text-[15px] text-[var(--c-m)]">Queda en la bitácora y se puede reabrir.</p>
        {error && <Aviso>{error}</Aviso>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" className={bSecundario} onClick={cerrar}>Cancelar</button><button type="submit" className={bPeligro} disabled={enviando}>{enviando ? 'Guardando' : 'Descartar'}</button></div>
      </form>
    </Ventana>
  )
}
