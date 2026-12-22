'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, FileText, Loader2, Tag, UserCheck, UserX, WifiOff, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { ErrorCarga, bIcono, bPrimario, bSecundario, cCampo, cTarjeta, mensajeDe, pedir } from '@/components/cajas/ui'
import { normalizar } from '@/lib/cajas'
import { GRUPO_SUSPENDIDO, cicloTexto, fechaTexto, pesos, type GrupoSuspendido, type Suspendido } from '@/lib/suspendidos'
import { pdfSuspendidos } from '@/lib/pdf-suspendidos'
import { Buscador, Cargando, Indicador, Segmentos, Titulo, Vacio, cTh, orden } from './ui'

type Grupo = 'todos' | GrupoSuspendido
type Orden = 'mora' | 'nombre' | 'facturado'
const ORDENES: { valor: Orden; texto: string }[] = [{ valor: 'mora', texto: 'Más días de mora' }, { valor: 'facturado', texto: 'Factura más reciente' }, { valor: 'nombre', texto: 'Nombre' }]

export default function Suspendidos({ ver }: { ver: (id: number) => void }) {
  const [lista, setLista] = useState<Suspendido[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [grupo, setGrupo] = useState<Grupo>('todos')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [por, setPor] = useState<Orden>('mora')
  const [creando, setCreando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const d = await pedir<{ clientes: Suspendido[] }>('/api/suspendidos')
      setLista(d.clientes); setError('')
    } catch (e) { setError(mensajeDe(e)) }
  }, [])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado cambia al llegar la respuesta
    void cargar()
    const t = setInterval(() => { if (document.visibilityState !== 'hidden') void cargar() }, 60000)
    return () => clearInterval(t)
  }, [cargar])

  // Primero busqueda y fechas; los conteos de cada grupo respetan esos filtros.
  const base = useMemo(() => {
    const t = normalizar(q)
    return (lista ?? []).filter(c =>
      (!t || [c.nombre, c.cedula, c.precinto, c.celular, c.barrio].some(v => normalizar(v).includes(t)))
      && (!desde || (c.vencio !== '' && c.vencio >= desde)) && (!hasta || (c.vencio !== '' && c.vencio <= hasta)))
  }, [lista, q, desde, hasta])
  const visibles = useMemo(() => base.filter(c => grupo === 'todos' || c.grupo === grupo).sort((a, b) =>
    (por === 'mora' ? (b.mora ?? -1) - (a.mora ?? -1) : por === 'facturado' ? b.facturado.localeCompare(a.facturado) : 0) || a.nombre.localeCompare(b.nombre, 'es')), [base, grupo, por])

  if (!lista) return (
    <div className="space-y-4"><Titulo titulo="Clientes suspendidos" />
      {error ? <ErrorCarga mensaje={error} reintentar={() => { setError(''); void cargar() }} /> : <Cargando />}
    </div>
  )

  const n = (g: GrupoSuspendido) => base.filter(c => c.grupo === g).length
  const total = (g: GrupoSuspendido) => lista.filter(c => c.grupo === g).length
  const hay = !!(q || desde || hasta || grupo !== 'todos')
  const limpiar = () => { setQ(''); setDesde(''); setHasta(''); setGrupo('todos') }

  const descargar = async () => {
    setCreando(true)
    try {
      const filtros = [
        grupo === 'todos' ? 'Todos los suspendidos' : `Suspendidos: ${GRUPO_SUSPENDIDO[grupo].toLowerCase()}`,
        desde && `vencidos desde ${fechaTexto(desde)}`, hasta && `${desde ? '' : 'vencidos '}hasta ${fechaTexto(hasta)}`, q && `búsqueda "${q.trim()}"`,
      ].filter(Boolean).join(', ')
      const { doc, archivo } = await pdfSuspendidos(visibles, filtros)
      doc.save(archivo)
      toast.success(`PDF listo con ${visibles.length} ${visibles.length === 1 ? 'cliente' : 'clientes'}`)
    } catch (e) { toast.error(mensajeDe(e)) } finally { setCreando(false) }
  }

  const sin = (t: string) => <span className="text-[var(--c-m)]">{t}</span>
  const etiqueta = (g: GrupoSuspendido) => (
    <span className="inline-flex h-7 items-center whitespace-nowrap rounded-full px-2 text-[13px] font-semibold"
      style={g === 'temporal' ? { backgroundColor: 'var(--c-avs)', color: 'var(--c-av)' } : g === 'mora' ? { backgroundColor: 'var(--c-ers)', color: 'var(--c-er)' } : { backgroundColor: 'var(--c-ps)', color: 'var(--c-pt)' }}>{GRUPO_SUSPENDIDO[g]}</span>
  )

  return (
    <div className="space-y-4">
      <Titulo titulo="Clientes suspendidos" detalle="El PDF incluye exactamente lo que ve en la lista.">
        <button type="button" className={bPrimario} disabled={creando || !visibles.length} onClick={() => void descargar()}>
          {creando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileText className="size-4" aria-hidden />}{creando ? 'Creando PDF' : `Descargar PDF (${visibles.length})`}
        </button>
      </Titulo>
      {error && <p role="alert" className="rounded-lg bg-[var(--c-ers)] px-3 py-2 text-[15px] font-medium text-[var(--c-er)]">No se pudo actualizar la lista. {error}</p>}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Indicador i={0} titulo="Por mora" valor={total('mora')} nota="4 días o más" icono={AlertTriangle} tono="er" ir={() => setGrupo('mora')} />
        <Indicador i={1} titulo="Temporal" valor={total('temporal')} nota="De 1 a 3 días" icono={CalendarClock} tono="av" ir={() => setGrupo('temporal')} />
        <Indicador i={2} titulo="Servicio detenido" valor={total('detenido')} nota="Marcados por la oficina" icono={WifiOff} ir={() => setGrupo('detenido')} />
        <Indicador i={3} titulo="Sin precinto" valor={lista.filter(c => !c.precinto).length} nota={`de ${lista.length} suspendidos`} icono={Tag} />
      </div>

      <section className={`${cTarjeta} mf-entra overflow-hidden`} style={orden(4)} aria-label="Lista de suspendidos">
        <div className="space-y-2.5 border-b border-[var(--c-b)] p-3">
          <div className="flex flex-col gap-2.5 lg:flex-row">
            <Buscador className="flex-1" texto="Nombre, cédula, precinto o celular" valor={q} cambiar={setQ} />
            <Segmentos nombre="Tipo de suspensión" valor={grupo} cambiar={setGrupo} opciones={[{ valor: 'todos', texto: 'Todos', n: base.length },
              ...(['mora', 'temporal', 'detenido'] as const).map(g => ({ valor: g, texto: GRUPO_SUSPENDIDO[g], n: n(g) }))]} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[15px] text-[var(--c-m)]">
            <label className="flex flex-1 items-center gap-2 sm:flex-none">Venció desde<input type="date" className={`${cCampo} sm:!w-40`} value={desde} max={hasta || undefined} onChange={e => setDesde(e.target.value)} /></label>
            <label className="flex flex-1 items-center gap-2 sm:flex-none">hasta<input type="date" className={`${cCampo} sm:!w-40`} value={hasta} min={desde || undefined} onChange={e => setHasta(e.target.value)} /></label>
            <select aria-label="Ordenar por" className={`${cCampo} sm:!w-56`} value={por} onChange={e => setPor(e.target.value as Orden)}>{ORDENES.map(o => <option key={o.valor} value={o.valor}>{o.texto}</option>)}</select>
            {hay && <button type="button" className={bSecundario} onClick={limpiar}><X className="size-4" aria-hidden />Limpiar</button>}
          </div>
        </div>

        {!visibles.length ? <Vacio icono={lista.length ? UserX : UserCheck} titulo={lista.length ? 'Ningún suspendido coincide' : 'No hay clientes suspendidos'} detalle={lista.length ? 'Cambie las fechas o limpie los filtros.' : undefined} /> : (
          <>
            <div className="relative hidden overflow-x-auto lg:block">
              <table className="w-full text-[15px]">
                <thead><tr className="border-b border-[var(--c-b)] bg-[var(--c-s2)]">
                  <th className={`${cTh} !px-3`}>Cliente</th><th className={`${cTh} !px-3`}>Precinto</th><th className={`${cTh} !px-3`}>Facturado</th><th className={`${cTh} !px-3`}>Venció</th><th className={`${cTh} !px-3`}>Último pago</th><th className={`${cTh} !px-3 !text-right`}>Mora</th><th className={`${cTh} !px-3`}>Tipo</th><th className={`${cTh} !px-3 hidden !text-right 2xl:table-cell`}>Valor</th><th className={`${cTh} !px-3`}><span className="sr-only">Ver</span></th>
                </tr></thead>
                <tbody className="divide-y divide-[var(--c-b)] tabular-nums">
                  {visibles.map(c => (
                    <tr key={c.id} className="transition-colors hover:bg-[var(--c-s2)]">
                      <td className="px-3 py-2.5"><p className="font-semibold leading-snug">{c.nombre}</p><p className="text-[13.5px] text-[var(--c-m)]">{c.cedula ? `C.C. ${c.cedula}` : 'Sin cédula'}</p></td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-semibold">{c.precinto || <span className="font-normal">{sin('Sin precinto')}</span>}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{c.facturado ? <><p>{fechaTexto(c.facturado)}</p><p className="text-[13.5px] text-[var(--c-m)]">{c.factura}</p></> : sin('Sin factura')}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{c.vencio ? <><p>{fechaTexto(c.vencio)}</p><p className="text-[13.5px] text-[var(--c-m)]">Ciclo {cicloTexto(c.ciclo)}</p></> : sin(c.diaPago ? 'Sin ciclo vencido' : 'Sin día de pago')}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{fechaTexto(c.ultimoPago) || sin('Sin pagos')}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold text-[var(--c-er)]">{c.mora === null ? sin('-') : `${c.mora} ${c.mora === 1 ? 'día' : 'días'}`}</td>
                      <td className="px-3 py-2.5">{etiqueta(c.grupo)}</td>
                      <td className="hidden whitespace-nowrap px-3 py-2.5 text-right 2xl:table-cell">{pesos(c.valor)}</td>
                      <td className="py-1 pr-2 text-right"><button type="button" className={bIcono} aria-label={`Ver a ${c.nombre}`} title="Ver cliente" onClick={() => ver(c.id)}><FileText className="size-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-[var(--c-b)] lg:hidden">
              {visibles.map(c => (
                <li key={c.id}>
                  <button type="button" onClick={() => ver(c.id)} className="w-full cursor-pointer px-4 py-3 text-left text-[15px] active:bg-[var(--c-s2)]">
                    <span className="flex items-start justify-between gap-3"><b className="font-semibold leading-snug">{c.nombre}</b>{c.mora !== null && <b className="shrink-0 tabular-nums text-[var(--c-er)]">{c.mora} {c.mora === 1 ? 'día' : 'días'}</b>}</span>
                    <span className="mt-0.5 block text-[13.5px] text-[var(--c-m)]">{c.cedula ? `C.C. ${c.cedula}` : 'Sin cédula'} · {c.precinto ? `Precinto ${c.precinto}` : 'Sin precinto'}</span>
                    <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]">{etiqueta(c.grupo)}<span>{c.facturado ? `Facturado ${fechaTexto(c.facturado)}` : 'Sin factura'}</span>{c.vencio && <span>Venció {fechaTexto(c.vencio)}</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}
