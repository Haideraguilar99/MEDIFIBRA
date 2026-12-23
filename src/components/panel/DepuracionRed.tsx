'use client'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, CheckCircle2, ChevronRight, CircleHelp, Copy, CreditCard, FileText, Hash, Loader2, Router, UserX, WifiOff, type LucideIcon } from 'lucide-react'
import toast from 'react-hot-toast'
import { Aviso, ErrorCarga, Estado, Ventana, bPrimario, bSecundario, cCampo, cTarjeta, foco, mensajeDe, pedir } from '@/components/cajas/ui'
import { normalizar } from '@/lib/cajas'
import { GUIA, LISTA, MAX_NOTA, TIPOS, YA_CORREGIDO, mensajeTecnico, ordenRouter, textoSolucion, validarIp, type Caso, type DatosRed, type IpRouter, type Solucion, type TipoCaso } from '@/lib/depuracion-red'
import { Buscador, Cargando, Indicador, Segmentos, Titulo, Vacio, orden } from './ui'
import type { Client } from './tipos'

type Vista = 'pendientes' | 'resueltos'
type Filtro = 'todos' | TipoCaso
const ICONO: Record<TipoCaso, LucideIcon> = { suspendido_con_servicio: AlertTriangle, al_dia_cortado: WifiOff, router_sin_ficha: UserX, por_decidir: CircleHelp, sin_ip: Hash, confirmar_ip: CheckCircle2 }
const TONO = { Alta: 'er', Media: 'av', Baja: 'p' } as const
const POR_PAGINA = 40
const PIDEN_IP: TipoCaso[] = ['por_decidir', 'sin_ip', 'confirmar_ip']

/** Primero lo encendido y con nombre: es lo mas facil de reconocer y lo que mas importa. */
const peso = (r?: IpRouter) => (r?.encendido ? 2 : 0) + (r?.nombre ? 1 : 0)
const fechaHora = (utc: string) => utc ? new Date(`${utc.replace(' ', 'T')}Z`).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''
function fechaRouter(t: string) {
  const [f, h] = t.split(' ')
  const [a, m, d] = (f ?? '').split('-').map(Number)
  return a ? `${new Date(a, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}, ${h}` : ''
}
async function copiar(texto: string, aviso: string) {
  try { await navigator.clipboard.writeText(texto); toast.success(aviso) } catch { toast.error('No se pudo copiar. Seleccione el texto a mano.') }
}

export default function DepuracionRed({ clientes, ver, irPagos, cambio }: { clientes: Client[]; ver: (id: number) => void; irPagos: () => void; cambio: () => void }) {
  const [datos, setDatos] = useState<DatosRed | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [vista, setVista] = useState<Vista>('pendientes')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [visibles, setVisibles] = useState(POR_PAGINA)
  const [abierto, setAbierto] = useState<number | null>(null)
  const [guia, setGuia] = useState(false)

  const cargar = useCallback(async () => {
    try { setDatos(await pedir<DatosRed>('/api/depuracion-red')); setError('') } catch (e) { setError(mensajeDe(e)) }
  }, [])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado cambia al llegar la respuesta
    void cargar()
    const t = setInterval(() => { if (document.visibilityState !== 'hidden') void cargar() }, 60000)
    return () => clearInterval(t)
  }, [cargar])

  const router = useMemo(() => new Map((datos?.router ?? []).map(r => [r.ip, r])), [datos])
  const deVista = useMemo(() => (datos?.casos ?? []).filter(c => c.pendiente === (vista === 'pendientes')), [datos, vista])
  const buscados = useMemo(() => {
    const t = normalizar(q)
    return !t ? deVista : deVista.filter(c => [c.cliente?.nombre, c.cliente?.direccion, c.ip, c.cliente?.ip, router.get(c.ip)?.nombre].some(v => normalizar(v).includes(t)))
  }, [deVista, q, router])
  const lista = useMemo(() => buscados.filter(c => filtro === 'todos' || c.tipo === filtro).sort((a, b) => TIPOS.indexOf(a.tipo) - TIPOS.indexOf(b.tipo)
    || (vista === 'resueltos' ? b.resueltoEn.localeCompare(a.resueltoEn) : peso(router.get(b.ip)) - peso(router.get(a.ip)))), [buscados, filtro, vista, router])

  if (!datos) return (
    <div className="space-y-4"><Titulo titulo="Depuración de red" />
      {error ? <ErrorCarga mensaje={error} reintentar={() => { setError(''); void cargar() }} /> : <Cargando />}
    </div>
  )

  const n = (t: TipoCaso) => datos.casos.filter(c => c.pendiente && c.tipo === t).length
  const total = datos.casos.length, hechos = datos.casos.filter(c => !c.pendiente).length
  const avance = total ? Math.floor((hechos / total) * 100) : 100
  const elegir = (t: Filtro) => { setFiltro(t); setVista('pendientes'); setVisibles(POR_PAGINA) }
  const caso = datos.casos.find(c => c.id === abierto)
  const terminar = async (texto: string) => { setAbierto(null); toast.success(texto); cambio(); await cargar() }

  return (
    <div className="space-y-4">
      <Titulo titulo="Depuración de red" detalle="Diferencias entre las fichas de los clientes y el MikroTik. Abra cada caso y siga los pasos.">
        <button type="button" className={bSecundario} aria-expanded={guia} onClick={() => setGuia(v => !v)}><CircleHelp className="size-4" aria-hidden />{guia ? 'Ocultar guía' : 'Cómo se usa'}</button>
      </Titulo>
      {error && <Aviso>No se pudo actualizar la lista. {error}</Aviso>}
      {guia && <GuiaGeneral />}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Indicador i={0} titulo="Sin pagar" valor={n('suspendido_con_servicio')} nota="Y con servicio" icono={AlertTriangle} tono="er" ir={() => elegir('suspendido_con_servicio')} />
        <Indicador i={1} titulo="Al día" valor={n('al_dia_cortado')} nota="Pero sin servicio" icono={WifiOff} tono="er" ir={() => elegir('al_dia_cortado')} />
        <Indicador i={2} titulo="IP sin dueño" valor={n('router_sin_ficha')} nota="Saber de quién son" icono={UserX} tono="av" ir={() => elegir('router_sin_ficha')} />
        <Indicador i={3} titulo="Falta la IP" valor={n('por_decidir') + n('sin_ip')} nota="Escoger o buscar la IP" icono={Hash} ir={() => elegir(n('por_decidir') ? 'por_decidir' : 'sin_ip')} />
      </div>

      <section className={`${cTarjeta} p-3.5`} aria-label="Avance">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px]">
          <span className="font-semibold">Casos resueltos</span><span className="tabular-nums text-[var(--c-m)]">{hechos} de {total} ({avance} %)</span>
        </div>
        <div role="progressbar" aria-label="Casos resueltos" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--c-ps)]">
          <div className="mf-barra h-full rounded-full bg-[var(--c-p)] transition-[width]" style={{ width: `${avance}%` }} />
        </div>
        <p className="mt-2 text-[13.5px] text-[var(--c-m)]">Lectura del router: {fechaRouter(datos.tomado)}. Los cambios hechos después en el MikroTik no se ven aquí: confírmelos en el router antes de actuar.</p>
      </section>

      <section className={`${cTarjeta} mf-entra overflow-hidden`} style={orden(4)} aria-label="Lista de casos">
        <div className="space-y-2.5 border-b border-[var(--c-b)] p-3">
          <div className="flex flex-col gap-2.5 lg:flex-row">
            <Buscador className="flex-1" texto="Nombre, dirección o IP" valor={q} cambiar={v => { setQ(v); setVisibles(POR_PAGINA) }} />
            <Segmentos nombre="Estado de los casos" valor={vista} cambiar={v => { setVista(v); setVisibles(POR_PAGINA) }} opciones={[{ valor: 'pendientes', texto: 'Pendientes', n: total - hechos }, { valor: 'resueltos', texto: 'Resueltos', n: hechos }]} />
          </div>
          <Segmentos nombre="Tipo de caso" valor={filtro} cambiar={v => { setFiltro(v); setVisibles(POR_PAGINA) }} opciones={[{ valor: 'todos' as Filtro, texto: 'Todos', n: buscados.length },
            ...TIPOS.map(t => ({ valor: t as Filtro, texto: GUIA[t].corto, n: buscados.filter(c => c.tipo === t).length }))]} />
        </div>
        {!lista.length ? <Vacio icono={q ? CircleHelp : CheckCircle2} titulo={q ? 'Ningún caso coincide con la búsqueda' : vista === 'pendientes' ? 'No queda nada pendiente aquí' : 'Todavía no hay casos resueltos'} /> : (
          <ul className="divide-y divide-[var(--c-b)]">
            {lista.slice(0, visibles).map(c => <Fila key={c.id} caso={c} router={router.get(c.ip)} abrir={() => setAbierto(c.id)} />)}
          </ul>
        )}
      </section>
      {lista.length > visibles && <button type="button" className={`${bSecundario} w-full`} onClick={() => setVisibles(v => v + POR_PAGINA)}>Mostrar más ({lista.length - visibles} restantes)</button>}

      {caso && <DetalleCaso key={caso.id} caso={caso} router={router} clientes={clientes} cerrar={() => setAbierto(null)} listo={terminar}
        porConfirmar={caso.tipo !== 'confirmar_ip' && datos.casos.some(k => k.pendiente && k.tipo === 'confirmar_ip' && !!caso.cliente && k.cliente?.id === caso.cliente.id)}
        ver={id => { setAbierto(null); ver(id) }} irPagos={irPagos} />}
    </div>
  )
}

function Etiqueta({ tipo }: { tipo: TipoCaso }) {
  const t = TONO[GUIA[tipo].prioridad]
  return <span className="inline-flex h-7 items-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-semibold" style={{ backgroundColor: `var(--c-${t}s)`, color: `var(--c-${t === 'p' ? 'pt' : t})` }}>{GUIA[tipo].corto}</span>
}

function Fila({ caso: c, router, abrir }: { caso: Caso; router?: IpRouter; abrir: () => void }) {
  const Icono = ICONO[c.tipo], t = TONO[GUIA[c.tipo].prioridad]
  const titulo = c.cliente?.nombre ?? (c.eliminado ? 'Ficha eliminada' : router?.nombre || 'Sin nombre en el router')
  const detalle = c.cliente ? c.cliente.direccion || c.cliente.barrio || 'Sin dirección' : router ? LISTA[router.lista] : ''
  return (
    <li>
      <button type="button" onClick={abrir} className={`flex w-full cursor-pointer items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--c-s2)] sm:px-4 ${foco}`}>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: `var(--c-${t}s)`, color: `var(--c-${t === 'p' ? 'pt' : t})` }}><Icono className="size-[18px]" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug">{titulo}</span>
          <span className="block truncate text-[13.5px] text-[var(--c-m)]">{detalle}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13.5px]">
            <Etiqueta tipo={c.tipo} />
            {(c.ipFinal || c.ip) && <span className="font-semibold tabular-nums">{c.ipFinal || c.ip}</span>}
            {c.pendiente && c.tipo === 'por_decidir' && <span className="text-[var(--c-m)]">{c.opciones.length} {c.opciones.length === 1 ? 'opción' : 'opciones'}</span>}
            {c.pendiente && !c.cliente && router?.encendido && <span className="text-[var(--c-m)]">Equipo encendido</span>}
            {c.corregido && <span className="font-semibold text-[var(--c-ok)]">Ya se corrigió: falta cerrarlo</span>}
            {!c.pendiente && <span className="inline-flex items-center gap-1 font-semibold text-[var(--c-ok)]"><Check className="size-4" aria-hidden />{textoSolucion(c.tipo, c.solucion)}</span>}
          </span>
        </span>
        <span className="hidden shrink-0 text-[14px] font-semibold text-[var(--c-pt)] sm:block">{c.pendiente ? 'Resolver' : 'Ver'}</span>
        <ChevronRight className="size-5 shrink-0 text-[var(--c-m)]" aria-hidden />
      </button>
    </li>
  )
}

function GuiaGeneral() {
  return (
    <section className={`${cTarjeta} mf-entra p-4 text-[15px]`} aria-label="Cómo se usa">
      <h3 className="text-[16px] font-bold">Cómo se usa</h3>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5">
        <li>Empiece por los casos en rojo: son los que cuestan dinero o reclamos.</li>
        <li>Abra un caso. Arriba dice qué pasó y debajo, paso a paso, cómo se soluciona.</li>
        <li>Si hay que tocar el router, siga los pasos o use «Copiar mensaje para el técnico» y envíeselo.</li>
        <li>Elija la solución. El caso pasa a Resueltos con la fecha y quién lo cerró.</li>
      </ol>
      <p className="mt-3 text-[var(--c-m)]"><b className="text-[var(--c-t)]">Importante:</b> este módulo guarda la IP en la ficha, pero no corta ni reconecta a nadie. Eso se hace en el MikroTik. Si cerró un caso por error, ábralo en Resueltos y toque «Volver a pendiente».</p>
      <dl className="mt-3 grid gap-x-6 gap-y-2.5 md:grid-cols-2">
        {TIPOS.map(t => <div key={t}><dt><Etiqueta tipo={t} /></dt><dd className="mt-1 text-[var(--c-m)]">{GUIA[t].quePasa}</dd></div>)}
      </dl>
    </section>
  )
}

function Dato({ t, children }: { t: string; children: ReactNode }) {
  return <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 py-1.5"><dt className="text-[var(--c-m)]">{t}</dt><dd className="break-words font-medium">{children}</dd></div>
}
const Seccion = ({ titulo, children }: { titulo: string; children: ReactNode }) => <section><h4 className="mb-1.5 text-[15px] font-bold">{titulo}</h4>{children}</section>

function DetalleCaso({ caso: c, router, clientes, porConfirmar, cerrar, listo, ver, irPagos }: {
  caso: Caso; router: Map<string, IpRouter>; clientes: Client[]; porConfirmar: boolean
  cerrar: () => void; listo: (texto: string) => Promise<void>; ver: (id: number) => void; irPagos: () => void
}) {
  const g = GUIA[c.tipo], enRouter = router.get(c.ip)
  const [ip, setIp] = useState('')
  const [cliente, setCliente] = useState<number | null>(null)
  const [solucion, setSolucion] = useState<Solucion | null>(null)
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [reemplaza, setReemplaza] = useState(false)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (cuerpo: Record<string, unknown>, texto: string) => {
    if (enviando) return
    setEnviando(true); setError('')
    try {
      const r = await fetch(`/api/depuracion-red/${c.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
      const d = await r.json().catch(() => null)
      if (r.status === 401) throw new Error('La sesión venció. Vuelva a iniciar sesión.')
      if (!r.ok) { setReemplaza(!!d?.reemplaza); throw new Error(d?.error ?? 'No se pudo guardar. Intente de nuevo.') }
      await listo(texto)
    } catch (e) { setError(e instanceof TypeError ? 'No hay conexión. No se guardó nada.' : mensajeDe(e)); setEnviando(false) }
  }
  const guardarIp = (v: string) => {
    const limpia = validarIp(v)
    if (!limpia) { setError('Escriba la IP completa y de la red de la empresa. Por ejemplo: 172.16.50.119.'); return }
    void enviar({ accion: 'asignar_ip', ip: limpia }, `IP ${limpia} guardada en la ficha`)
  }
  const o = c.pendiente ? ordenRouter(c, enRouter?.lista) : null
  const ocupada = <Loader2 className="size-4 animate-spin" aria-hidden />

  return (
    <Ventana ancha fija={!!(ip || nota)} titulo={g.titulo} cerrar={cerrar} detalle={<span className="flex flex-wrap items-center gap-2"><Etiqueta tipo={c.tipo} /><span>Prioridad {g.prioridad.toLowerCase()}</span></span>}>
      <div className="space-y-5 text-[15px]">
        <dl className="divide-y divide-[var(--c-b)] rounded-xl border border-[var(--c-b)] px-3.5 py-1">
          {c.cliente && <>
            <Dato t="Cliente"><button type="button" onClick={() => ver(c.cliente!.id)} className={`inline-flex cursor-pointer items-center gap-1.5 text-left font-semibold text-[var(--c-pt)] hover:underline ${foco}`}>{c.cliente.nombre}<FileText className="size-4 shrink-0" aria-hidden /></button></Dato>
            <Dato t="Dirección">{c.cliente.direccion || 'Sin dirección'}{c.cliente.barrio && `, ${c.cliente.barrio}`}</Dato>
            <Dato t="En el sistema"><Estado cls={c.cliente.clase} /></Dato>
            <Dato t="IP en la ficha">{c.cliente.ip || 'Sin IP'}</Dato>
          </>}
          {c.eliminado && <Dato t="Cliente">La ficha fue eliminada</Dato>}
          {c.ip && <>
            <Dato t="IP en el router"><span className="tabular-nums">{c.ip}</span></Dato>
            <Dato t="Nombre allá">{enRouter?.nombre || 'Sin nombre'}</Dato>
            {enRouter && <Dato t="En el router">{LISTA[enRouter.lista]}{enRouter.encendido ? '. Equipo encendido en la lectura.' : '. Equipo apagado en la lectura.'}</Dato>}
          </>}
        </dl>

        {!c.pendiente ? (
          <>
            <Aviso tipo="ok">{textoSolucion(c.tipo, c.solucion)}{c.ipFinal && `: ${c.ipFinal}`}. {fechaHora(c.resueltoEn)}, por {c.resueltoPor.replace(/^admin:/, '')}.{c.nota && <span className="mt-1 block font-normal">Nota: {c.nota}</span>}</Aviso>
            {error && <Aviso>{error}</Aviso>}
            {c.solucion === 'ip_asignada'
              ? <p className="text-[var(--c-m)]">Para cambiar la IP, abra la ficha del cliente y toque Editar.</p>
              : <button type="button" className={bSecundario} disabled={enviando} onClick={() => void enviar({ accion: 'reabrir' }, 'El caso volvió a pendientes')}>Volver a pendiente</button>}
          </>
        ) : (
          <>
            {c.corregido && (
              <div className="space-y-2.5 rounded-xl border border-[var(--c-b)] p-3.5" style={{ backgroundColor: 'var(--c-oks)' }}>
                <p className="font-semibold text-[var(--c-ok)]">{c.corregido}</p>
                <button type="button" className={bPrimario} disabled={enviando} onClick={() => void enviar({ accion: 'cerrar', solucion: YA_CORREGIDO.clave }, 'Caso cerrado')}>{enviando ? ocupada : <Check className="size-4" aria-hidden />}{YA_CORREGIDO.texto}</button>
              </div>
            )}
            <Seccion titulo="Qué pasó"><p>{g.quePasa}</p>{c.motivo && <p className="mt-1.5 font-medium">{c.motivo}</p>}<p className="mt-1.5 text-[var(--c-m)]">{g.porQue}</p></Seccion>
            <Seccion titulo="Cómo se soluciona">
              <ol className="space-y-2">{g.pasos.map((p, i) => <li key={i} className="flex gap-2.5"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--c-p)] text-[13px] font-bold text-white">{i + 1}</span><span>{p}</span></li>)}</ol>
            </Seccion>

            {o && porConfirmar && <Aviso tipo="av">Antes de tocar el router: la IP de este cliente está por confirmar. Compare el nombre de la ficha con el del router.</Aviso>}
            {o && (
              <details className="group rounded-xl border border-[var(--c-b)] bg-[var(--c-s2)]">
                <summary className={`flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-xl px-3.5 font-semibold ${foco}`}><Router className="size-[18px] text-[var(--c-pt)]" aria-hidden /><span className="flex-1">Pasos en el router: {o.accion.toLowerCase()}</span><ChevronRight className="size-5 text-[var(--c-m)] transition-transform group-open:rotate-90" aria-hidden /></summary>
                <div className="space-y-3 px-3.5 pb-3.5">
                  <ol className="list-decimal space-y-1 pl-5">{o.pasos.map(p => <li key={p}>{p}</li>)}</ol>
                  <p className="text-[13.5px] text-[var(--c-m)]">Para el técnico, el mismo cambio por terminal:</p>
                  <code className="block break-all rounded-lg border border-[var(--c-b)] bg-[var(--c-s)] p-2.5 font-mono text-[13px]">{o.comando}</code>
                  <button type="button" className={bSecundario} onClick={() => void copiar(o.comando, 'Comando copiado')}><Copy className="size-4" aria-hidden />Copiar comando</button>
                </div>
              </details>
            )}
            {(o || c.tipo === 'suspendido_con_servicio' || c.tipo === 'al_dia_cortado') && (
              <div className="flex flex-wrap gap-2">
                {o && <button type="button" className={bSecundario} onClick={() => void copiar(mensajeTecnico(c, enRouter?.nombre ?? '', enRouter?.lista), 'Mensaje copiado. Péguelo en WhatsApp.')}><Copy className="size-4" aria-hidden />Copiar mensaje para el técnico</button>}
                {c.cliente && <button type="button" className={bSecundario} onClick={irPagos}><CreditCard className="size-4" aria-hidden />Ir a Pagos</button>}
              </div>
            )}

            {c.tipo === 'confirmar_ip' && c.cliente && (
              <Seccion titulo="¿Es la misma persona?">
                <button type="button" className={bPrimario} disabled={enviando} onClick={() => guardarIp(c.ip)}>{enviando ? ocupada : <Check className="size-4" aria-hidden />}Sí, es correcta</button>
              </Seccion>
            )}
            {PIDEN_IP.includes(c.tipo) && c.cliente && (
              <Seccion titulo={c.tipo === 'confirmar_ip' ? 'Si no lo es, ponga la correcta' : 'IP del cliente'}>
                <ElegirIp caso={c} router={router} clientes={clientes} valor={ip} cambiar={v => { setIp(v); setError('') }} />
                <button type="button" className={`${bPrimario} mt-3 w-full sm:w-auto`} disabled={enviando || !ip.trim()} onClick={() => guardarIp(ip)}>{enviando && ocupada}Guardar IP{validarIp(ip) && ` ${validarIp(ip)}`}</button>
              </Seccion>
            )}
            {c.tipo === 'router_sin_ficha' && (
              <Seccion titulo="Es de un cliente del sistema">
                <ElegirCliente clientes={clientes} valor={cliente} cambiar={v => { setCliente(v); setError(''); setReemplaza(false) }} />
                <button type="button" className={`${bPrimario} mt-3 w-full sm:w-auto`} disabled={enviando || !cliente} onClick={() => void enviar({ accion: 'asignar_cliente', client_id: cliente, reemplazar: reemplaza }, `IP ${c.ip} guardada en la ficha`)}>{enviando && ocupada}{reemplaza ? 'Sí, reemplazar su IP' : 'Asignar a este cliente'}</button>
              </Seccion>
            )}

            {g.soluciones.length > 0 && (
              <Seccion titulo={c.tipo === 'suspendido_con_servicio' || c.tipo === 'al_dia_cortado' ? '¿Cómo quedó?' : 'Otra solución'}>
                <div className="grid gap-2" role="radiogroup" aria-label="Solución">
                  {g.soluciones.map(s => (
                    <button key={s.clave} type="button" role="radio" aria-checked={solucion?.clave === s.clave} onClick={() => { setSolucion(s); setError('') }}
                      className={`cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition-colors ${foco} ${solucion?.clave === s.clave ? 'border-[var(--c-pt)] bg-[var(--c-ps)]' : 'border-[var(--c-bi)] hover:bg-[var(--c-s2)]'}`}>
                      <span className="block font-semibold">{s.texto}</span><span className="block text-[13.5px] text-[var(--c-m)]">{s.ayuda}</span>
                    </button>
                  ))}
                </div>
                {solucion && (
                  <div className="mt-3 space-y-3">
                    <label className="block"><span className="mb-1 block font-semibold">Nota{!solucion.nota && ' (opcional)'}</span>
                      <input className={cCampo} value={nota} maxLength={MAX_NOTA} autoComplete="off" onChange={e => setNota(e.target.value)} /></label>
                    {solucion.router && <p className="text-[13.5px] text-[var(--c-m)]">Confirme solo si el cambio ya está hecho en el MikroTik. Este botón no lo hace.</p>}
                    <button type="button" className={`${bPrimario} w-full sm:w-auto`} disabled={enviando || (!!solucion.nota && nota.trim().length < 4)} onClick={() => void enviar({ accion: 'cerrar', solucion: solucion.clave, nota }, 'Caso resuelto')}>{enviando ? ocupada : <Check className="size-4" aria-hidden />}Cerrar caso</button>
                  </div>
                )}
              </Seccion>
            )}
            {error && <Aviso>{error}</Aviso>}
          </>
        )}
      </div>
    </Ventana>
  )
}

const cOpcion = (activa: boolean) => `flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${foco} ${activa ? 'border-[var(--c-pt)] bg-[var(--c-ps)]' : 'border-[var(--c-b)] hover:bg-[var(--c-s2)]'}`

function ElegirIp({ caso, router, clientes, valor, cambiar }: { caso: Caso; router: Map<string, IpRouter>; clientes: Client[]; valor: string; cambiar: (v: string) => void }) {
  const [q, setQ] = useState('')
  const usadas = useMemo(() => new Map(clientes.filter(c => c.status !== 'disabled' && c.ip_address && c.id !== caso.cliente?.id).map(c => [c.ip_address, c.name])), [clientes, caso])
  const t = normalizar(q)
  const halladas = t.length < 2 ? [] : [...router.values()].filter(r => normalizar(`${r.nombre} ${r.ip}`).includes(t))
    .sort((a, b) => Number(usadas.has(a.ip)) - Number(usadas.has(b.ip))).slice(0, 8)
  const opcion = (r: IpRouter) => {
    const dueno = usadas.get(r.ip)
    return (
      <li key={r.ip}><button type="button" disabled={!!dueno} aria-pressed={valor === r.ip} onClick={() => cambiar(r.ip)} className={`${cOpcion(valor === r.ip)} disabled:cursor-not-allowed disabled:opacity-55`}>
        <span className="min-w-0 flex-1"><span className="block font-semibold tabular-nums">{r.ip}</span><span className="block text-[var(--c-m)]">{r.nombre || 'Sin nombre en el router'}</span>
          <span className="block text-[13.5px] text-[var(--c-m)]">{dueno ? `Ya es de ${dueno}` : LISTA[r.lista]}</span></span>
        {valor === r.ip && <Check className="size-5 shrink-0 text-[var(--c-pt)]" aria-hidden />}
      </button></li>
    )
  }
  return (
    <div className="space-y-3">
      {caso.opciones.length > 0 && <ul className="space-y-2">{caso.opciones.map(i => opcion(router.get(i) ?? { ip: i, nombre: '', lista: 'ninguna', encendido: false }))}</ul>}
      <div><p className="mb-1 font-semibold">Buscar en el router</p><Buscador texto="Nombre, apodo o referencia" valor={q} cambiar={setQ} />
        {halladas.length > 0 && <ul className="mt-2 space-y-2">{halladas.map(opcion)}</ul>}
        {t.length >= 2 && !halladas.length && <p className="mt-2 text-[var(--c-m)]">Nada coincide. Pruebe con otro nombre o con una parte.</p>}</div>
      <label className="block"><span className="mb-1 block font-semibold">O escribir la IP</span><input className={`${cCampo} tabular-nums`} inputMode="decimal" autoComplete="off" placeholder="172.16.50.119" value={valor} onChange={e => cambiar(e.target.value.replace(',', '.'))} /></label>
    </div>
  )
}

function ElegirCliente({ clientes, valor, cambiar }: { clientes: Client[]; valor: number | null; cambiar: (v: number | null) => void }) {
  const [q, setQ] = useState('')
  const t = normalizar(q)
  const elegido = clientes.find(c => c.id === valor)
  const hallados = elegido ? [elegido] : t.length < 2 ? [] : clientes.filter(c => normalizar(`${c.name} ${c.address} ${c.punto_referencia}`).includes(t)).sort((a, b) => Number(a.status === 'disabled') - Number(b.status === 'disabled')).slice(0, 8)
  return (
    <div>
      <Buscador texto="Nombre o dirección del cliente" valor={q} cambiar={v => { setQ(v); cambiar(null) }} />
      <ul className="mt-2 space-y-2">{hallados.map(c => (
        <li key={c.id}><button type="button" aria-pressed={valor === c.id} onClick={() => cambiar(valor === c.id ? null : c.id)} className={cOpcion(valor === c.id)}>
          <span className="min-w-0 flex-1"><span className="block font-semibold">{c.name}</span><span className="block text-[var(--c-m)]">{c.address || 'Sin dirección'}</span>
            <span className="block text-[13.5px] text-[var(--c-m)]">{c.status === 'disabled' ? 'Inhabilitado. ' : ''}{c.ip_address ? `Ya tiene la IP ${c.ip_address}` : 'Sin IP'}</span></span>
          {valor === c.id && <Check className="size-5 shrink-0 text-[var(--c-pt)]" aria-hidden />}
        </button></li>))}</ul>
      {t.length >= 2 && !hallados.length && <p className="mt-2 text-[var(--c-m)]">Ningún cliente coincide.</p>}
    </div>
  )
}
