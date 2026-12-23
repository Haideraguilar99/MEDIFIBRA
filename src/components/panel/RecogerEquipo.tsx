'use client'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, ClipboardCheck, ClipboardList, FileText, Loader2, MessageCircle, PackageCheck, PackageOpen, Pencil, Wrench } from 'lucide-react'
import toast from 'react-hot-toast'
import { Aviso, ErrorCarga, Ventana, bPrimario, bSecundario, cCampo, cTarjeta, foco, mensajeDe, pedir } from '@/components/cajas/ui'
import { normalizar } from '@/lib/cajas'
import { pdfRecoger } from '@/lib/pdf-recoger'
import { GRUPO_RECOGER, SITUACION, type GrupoRecoger, type Recoger } from '@/lib/recoger'
import { cicloTexto, fechaTexto, pesos } from '@/lib/suspendidos'
import { Buscador, Cargando, Indicador, Segmentos, Titulo, Vacio, orden } from './ui'

type Grupo = 'todos' | GrupoRecoger
const GRUPOS = ['sin_orden', 'con_orden', 'recogido'] as const
const TONO: Record<GrupoRecoger, string> = { sin_orden: 'er', con_orden: 'av', recogido: 'ok' }
type Acciones = { ver: (id: number) => void; editar: (id: number) => void; whatsapp: (id: number) => void; irOrdenes: () => void }

export default function RecogerEquipo(acciones: Acciones) {
  const [lista, setLista] = useState<Recoger[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [grupo, setGrupo] = useState<Grupo>('todos')
  const [abierto, setAbierto] = useState<number | null>(null)
  const [asignando, setAsignando] = useState<Recoger | null>(null)
  const [creando, setCreando] = useState(false)

  const cargar = useCallback(async () => {
    try { setLista((await pedir<{ clientes: Recoger[] }>('/api/recoger')).clientes); setError('') } catch (e) { setError(mensajeDe(e)) }
  }, [])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado cambia al llegar la respuesta
    void cargar()
    const t = setInterval(() => { if (document.visibilityState !== 'hidden') void cargar() }, 60000)
    return () => clearInterval(t)
  }, [cargar])

  const base = useMemo(() => {
    const t = normalizar(q)
    return (lista ?? []).filter(c => !t || [c.nombre, c.cedula, c.celular, c.precinto, c.caja, c.barrio, c.direccion, c.referencia, c.ip].some(v => normalizar(v).includes(t)))
  }, [lista, q])
  const visibles = useMemo(() => base.filter(c => grupo === 'todos' || c.grupo === grupo).sort((a, b) => GRUPOS.indexOf(a.grupo) - GRUPOS.indexOf(b.grupo) || (b.mora ?? -1) - (a.mora ?? -1)), [base, grupo])

  if (!lista) return (
    <div className="space-y-4"><Titulo titulo="Recoger equipo" />{error ? <ErrorCarga mensaje={error} reintentar={() => { setError(''); void cargar() }} /> : <Cargando />}</div>
  )
  const n = (g: GrupoRecoger) => lista.filter(c => c.grupo === g).length

  const descargar = async () => {
    setCreando(true)
    try {
      const { doc, archivo } = await pdfRecoger(visibles, [grupo === 'todos' ? 'Todos los equipos por recoger' : GRUPO_RECOGER[grupo], q && `búsqueda "${q.trim()}"`].filter(Boolean).join(', '))
      doc.save(archivo)
      toast.success(`PDF listo con ${visibles.length} ${visibles.length === 1 ? 'cliente' : 'clientes'}`)
    } catch (e) { toast.error(mensajeDe(e)) } finally { setCreando(false) }
  }

  return (
    <div className="space-y-4">
      <Titulo titulo="Recoger equipo" detalle="Clientes con 60 días o más de mora, o marcados por la oficina, a los que hay que retirarles el equipo.">
        <button type="button" className={bPrimario} disabled={creando || !visibles.length} onClick={() => void descargar()}>
          {creando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileText className="size-4" aria-hidden />}{creando ? 'Creando PDF' : `Descargar PDF (${visibles.length})`}
        </button>
      </Titulo>
      {error && <Aviso>No se pudo actualizar la lista. {error}</Aviso>}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Indicador i={0} titulo="Por recoger" valor={n('sin_orden') + n('con_orden')} nota={`de ${lista.length} en la lista`} icono={PackageOpen} ir={() => setGrupo('todos')} />
        <Indicador i={1} titulo="Sin orden" valor={n('sin_orden')} nota="Falta asignar técnico" icono={ClipboardList} tono="er" ir={() => setGrupo('sin_orden')} />
        <Indicador i={2} titulo="Orden en curso" valor={n('con_orden')} nota="Ya tienen técnico" icono={Wrench} tono="av" ir={() => setGrupo('con_orden')} />
        <Indicador i={3} titulo="Recogidos" valor={n('recogido')} nota="Falta cerrar la ficha" icono={PackageCheck} tono="ok" ir={() => setGrupo('recogido')} />
      </div>

      <section className={`${cTarjeta} mf-entra overflow-hidden`} style={orden(4)} aria-label="Equipos por recoger">
        <div className="flex flex-col gap-2.5 border-b border-[var(--c-b)] p-3 lg:flex-row">
          <Buscador className="flex-1" texto="Nombre, cédula, dirección, precinto o IP" valor={q} cambiar={setQ} />
          <Segmentos nombre="Estado del retiro" valor={grupo} cambiar={setGrupo} opciones={[{ valor: 'todos' as Grupo, texto: 'Todos', n: base.length }, ...GRUPOS.map(g => ({ valor: g as Grupo, texto: GRUPO_RECOGER[g], n: base.filter(c => c.grupo === g).length }))]} />
        </div>
        {!visibles.length ? <Vacio icono={PackageCheck} titulo={lista.length ? 'Ningún cliente coincide' : 'No hay equipos por recoger'} detalle={lista.length ? 'Cambie la búsqueda o el filtro.' : undefined} /> : (
          <ul className="divide-y divide-[var(--c-b)]">
            {visibles.map(c => <Fila key={c.id} c={c} abierto={abierto === c.id} alternar={() => setAbierto(a => (a === c.id ? null : c.id))} asignar={() => setAsignando(c)} acciones={acciones} />)}
          </ul>
        )}
      </section>
      {asignando && <CrearOrden cliente={asignando} cerrar={() => setAsignando(null)} listo={async numero => { setAsignando(null); toast.success(`Orden ${numero} creada`); await cargar() }} />}
    </div>
  )
}

const Tel = ({ n }: { n: string }) => <a href={`tel:${n}`} className="font-semibold tabular-nums text-[var(--c-pt)] hover:underline">{n}</a>
function Bloque({ titulo, datos }: { titulo: string; datos: [string, ReactNode][] }) {
  return (
    <section><h4 className="mb-1 text-[13.5px] font-semibold text-[var(--c-r)]">{titulo}</h4>
      <dl className="text-[15px]">{datos.map(([t, v]) => <div key={t} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 py-1"><dt className="text-[var(--c-m)]">{t}</dt><dd className="break-words font-medium">{v || <span className="font-normal text-[var(--c-m)]">Sin dato</span>}</dd></div>)}</dl>
    </section>
  )
}

function Fila({ c, abierto, alternar, asignar, acciones }: { c: Recoger; abierto: boolean; alternar: () => void; asignar: () => void; acciones: Acciones }) {
  const o = c.orden, t = TONO[c.grupo]
  const cuando = o ? [fechaTexto(o.fecha), o.hora].filter(Boolean).join(', ') : ''
  return (
    <li>
      <button type="button" aria-expanded={abierto} onClick={alternar} className={`flex w-full cursor-pointer items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--c-s2)] sm:px-4 ${foco}`}>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug">{c.nombre}</span>
          <span className="block truncate text-[13.5px] text-[var(--c-m)]">{[c.direccion, c.barrio].filter(Boolean).join(', ') || 'Sin dirección'}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13.5px]">
            <span className="inline-flex h-7 items-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-semibold" style={{ backgroundColor: `var(--c-${t}s)`, color: `var(--c-${t})` }}>{GRUPO_RECOGER[c.grupo]}</span>
            {c.grupo === 'con_orden' && <span>{o?.tecnico || 'Sin técnico'}{cuando && `, ${cuando}`}</span>}
            {c.fallida && <span className="font-semibold text-[var(--c-er)]">El último intento no se logró</span>}
          </span>
        </span>
        <span className="shrink-0 text-right">{c.mora !== null && <><b className="block tabular-nums text-[var(--c-er)]">{c.mora} días</b><span className="block text-[13px] text-[var(--c-m)]">de mora</span></>}</span>
        <ChevronDown className={`size-5 shrink-0 text-[var(--c-m)] transition-transform ${abierto ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {abierto && (
        <div className="mf-aparece space-y-4 border-t border-[var(--c-b)] bg-[var(--c-s2)] px-3 py-4 sm:px-4">
          {c.grupo === 'recogido' && <Aviso tipo="ok">El técnico ya hizo el retiro{o?.terminada && ` el ${fechaTexto(o.terminada)}`}. Compruebe que el equipo llegó y pase la ficha a Inhabilitado para cerrarlo.</Aviso>}
          {c.fallida && <Aviso>El retiro del {fechaTexto(o!.terminada || o!.fecha) || 'último intento'} no se logró.{o?.notas && ` ${o.notas}`} Llame al cliente y cree una orden nueva.</Aviso>}
          <div className="grid gap-x-8 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
            <Bloque titulo="Dónde y con quién" datos={[['Cédula', c.cedula], ['Celular', c.celular && <Tel n={c.celular} />], ['Alternativo', c.alternativo && <Tel n={c.alternativo} />], ['Dirección', c.direccion], ['Referencia', c.referencia], ['Barrio', c.barrio]]} />
            <Bloque titulo="Qué hay que recoger" datos={[['Equipo', c.equipos.length > 0 && c.equipos.map(e => <span key={e} className="block">{e}</span>)], ['Televisión', c.tv ? 'Sí: pedir el decodificador' : 'No'], ['Precinto', c.precinto], ['Caja', c.caja], ['IP', c.ip], ['Instalado', fechaTexto(c.instalado) || c.instalado]]} />
            <Bloque titulo="Cuánto debe" datos={[['Último pago', fechaTexto(c.ultimoPago) || 'Sin pagos'], ['Debe desde', cicloTexto(c.ciclo)], ['Meses vencidos', c.meses || ''], ['Plan', c.plan && `${c.plan}, ${pesos(c.valor)}`], ['Estimado', c.meses > 0 && `${pesos(c.meses * c.valor)} (meses por plan)`], ['En el sistema', SITUACION[c.situacion] ?? c.situacion]]} />
          </div>
          {o && c.grupo === 'con_orden' && <p className="text-[15px]"><b>Orden {o.numero}</b>: {o.tecnico || 'sin técnico'}, {o.estado === 'in_progress' ? 'en proceso' : 'pendiente'}{cuando ? `, para el ${cuando}` : ', sin fecha'}.</p>}
          {(c.motivo || c.notas) && <p className="whitespace-pre-wrap text-[15px]"><b>Notas: </b>{[c.motivo, c.notas].filter(Boolean).join('\n')}</p>}
          <div className="flex flex-wrap gap-2">
            {c.grupo === 'sin_orden' && <button type="button" className={bPrimario} onClick={asignar}><ClipboardCheck className="size-4" aria-hidden />Crear orden de retiro</button>}
            {c.grupo === 'con_orden' && <button type="button" className={bPrimario} onClick={acciones.irOrdenes}><Wrench className="size-4" aria-hidden />Ver en Técnicos y órdenes</button>}
            {c.grupo === 'recogido' && <button type="button" className={bPrimario} onClick={() => acciones.editar(c.id)}><Pencil className="size-4" aria-hidden />Cerrar la ficha</button>}
            <button type="button" className={bSecundario} disabled={!c.celular} onClick={() => acciones.whatsapp(c.id)}><MessageCircle className="size-4 text-[var(--c-ok)]" aria-hidden />WhatsApp</button>
            <button type="button" className={bSecundario} onClick={() => acciones.ver(c.id)}><FileText className="size-4" aria-hidden />Ver ficha</button>
          </div>
        </div>
      )}
    </li>
  )
}

type Tecnico = { id: number; name: string; status: string }
/** Usa la misma ruta de Tecnicos y ordenes: al tecnico le llega el aviso de siempre. */
function CrearOrden({ cliente: c, cerrar, listo }: { cliente: Recoger; cerrar: () => void; listo: (numero: string) => Promise<void> }) {
  const [tecnicos, setTecnicos] = useState<Tecnico[] | null>(null)
  const [tecnico, setTecnico] = useState('')
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [notas, setNotas] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { pedir<{ technicians: Tecnico[] }>('/api/technicians').then(d => setTecnicos(d.technicians.filter(t => t.status === 'active'))).catch(e => setError(mensajeDe(e))) }, [])

  const guardar = async () => {
    setEnviando(true); setError('')
    try {
      const d = await pedir<{ order_number: string }>('/api/work-orders', 'POST', {
        technician_id: Number(tecnico), client_id: c.id, task_type: 'RETIRO_EQUIPOS', priority: 'normal', scheduled_date: fecha, scheduled_time: hora, notes: notas.trim(),
        task_description: ['Retirar los equipos del servicio.', c.equipos.length ? `Equipo: ${c.equipos.join('; ')}.` : 'Anotar marca y serial del equipo.', c.tv ? 'Pedir también el decodificador de TV.' : '', c.precinto ? `Precinto ${c.precinto}.` : '', c.caja ? `Caja ${c.caja}.` : ''].filter(Boolean).join(' '),
      })
      await listo(d.order_number)
    } catch (e) { setError(mensajeDe(e)); setEnviando(false) }
  }
  const campo = (t: string, x: ReactNode) => <label className="block text-[15px] font-semibold"><span className="mb-1 block">{t}</span>{x}</label>
  return (
    <Ventana titulo="Crear orden de retiro" detalle={c.nombre} cerrar={cerrar} fija={!!(tecnico || notas)}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!enviando && tecnico) void guardar() }}>
        {campo('Técnico', <select required className={cCampo} value={tecnico} onChange={e => setTecnico(e.target.value)}><option value="">{tecnicos ? 'Elija el técnico' : 'Cargando técnicos'}</option>{tecnicos?.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>)}
        <div className="grid gap-4 sm:grid-cols-2">
          {campo('Fecha (opcional)', <input type="date" className={cCampo} value={fecha} onChange={e => setFecha(e.target.value)} />)}
          {campo('Hora (opcional)', <input type="time" className={cCampo} value={hora} onChange={e => setHora(e.target.value)} />)}
        </div>
        {campo('Notas para el técnico (opcional)', <textarea rows={3} maxLength={500} className={`${cCampo} !h-auto resize-y py-2 font-normal`} value={notas} onChange={e => setNotas(e.target.value)} />)}
        <p className="text-[13.5px] text-[var(--c-m)]">Al crearla, el técnico recibe el aviso en su celular.</p>
        {error && <Aviso>{error}</Aviso>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={bSecundario} onClick={cerrar}>Cancelar</button>
          <button type="submit" className={bPrimario} disabled={enviando || !tecnico}>{enviando && <Loader2 className="size-4 animate-spin" aria-hidden />}{enviando ? 'Creando' : 'Crear orden'}</button>
        </div>
      </form>
    </Ventana>
  )
}
