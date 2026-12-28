'use client'
import NextImage from 'next/image'
import { useRef, useState, type HTMLInputTypeAttribute } from 'react'
import { Check, MessageCircle } from 'lucide-react'
import { Aviso, bPrimario, bSecundario, cCampo, cTarjeta, tema } from '@/components/cajas/ui'
import { TELEFONO, TV, validarSolicitud, type Campo, type PlanPublico } from '@/lib/solicitudes'

const INICIAL = { plan: '', tv: 0, nombre: '', cedula: '', celular: '', alternativo: '', correo: '', direccion: '', barrio: '', comuna: '', ciudad: 'Medellín', referencia: '', autoriza: false, sitio: '' }
type Texto = Exclude<keyof typeof INICIAL, 'tv' | 'autoriza' | 'plan'>
const pesos = (n: number) => `$${n.toLocaleString('es-CO')}`
const WA = `https://wa.me/57${TELEFONO.replace(/\D/g, '')}`
const paso = 'flex items-center gap-2.5 text-[19px] font-bold'
const numero = 'grid size-8 shrink-0 place-items-center rounded-full bg-[#1b2a6b] text-[15px] font-bold text-white'
const opcion = (si: boolean) => `relative flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3.5 transition-all duration-150 active:scale-[.99] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--c-pt)] ${si ? 'border-[#1b2a6b] bg-[var(--c-ps)] shadow-[var(--c-so)]' : 'border-[var(--c-b)] bg-[var(--c-s)] hover:border-[var(--c-bi)]'}`

export default function Formulario({ planes }: { planes: PlanPublico[] }) {
  const [f, setF] = useState(INICIAL)
  const [error, setError] = useState<{ campo?: Campo; texto: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [listo, setListo] = useState<{ numero?: number } | null>(null)
  const ref = useRef<HTMLFormElement>(null)
  const plan = planes.find(p => p.nombre === f.plan)
  const poner = (c: Partial<typeof INICIAL>) => { setF(p => ({ ...p, ...c })); if (error) setError(null) }

  const mostrar = (campo: Campo | undefined, texto: string) => {
    setError({ campo, texto })
    if (campo) requestAnimationFrame(() => { const e = ref.current?.querySelector<HTMLElement>(`[name="${campo}"]`); e?.focus({ preventScroll: true }); e?.scrollIntoView({ block: 'center', behavior: 'smooth' }) })
  }
  const enviar = async () => {
    if (enviando) return
    const v = validarSolicitud(f)
    if ('error' in v) { mostrar(v.campo, v.error); return }
    setEnviando(true); setError(null)
    try {
      const r = await fetch('/api/registro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) })
      const d = await r.json().catch(() => null)
      if (r.ok && d?.ok) { setListo({ numero: d.numero }); window.scrollTo(0, 0) }
      else mostrar(d?.campo, d?.error ?? 'No se pudo enviar la solicitud. Intente de nuevo.')
    } catch { mostrar(undefined, 'No hay conexión. Sus datos siguen aquí: revise internet y toque Enviar otra vez.') } finally { setEnviando(false) }
  }

  const campo = (k: Texto, etiqueta: string, o: { ayuda?: string; tipo?: HTMLInputTypeAttribute; modo?: 'numeric' | 'email'; max: number; auto?: string; ancho?: boolean }) => (
    <label className={`block text-[16px] font-semibold ${o.ancho ? 'sm:col-span-2' : ''}`}>{etiqueta}
      <input name={k} type={o.tipo ?? 'text'} inputMode={o.modo} maxLength={o.max} autoComplete={o.auto ?? 'off'} placeholder={o.ayuda} value={f[k]} aria-invalid={error?.campo === k}
        onChange={e => poner({ [k]: o.modo === 'numeric' ? e.target.value.replace(/\D/g, '') : e.target.value })} className={`${cCampo} mt-1.5 !h-12 !text-[17px] font-normal ${error?.campo === k ? '!border-[var(--c-er)]' : ''}`} />
      {error?.campo === k && <span role="alert" className="mt-1 block text-[15px] text-[var(--c-er)]">{error.texto}</span>}
    </label>
  )
  const mal = (k: Campo) => error?.campo === k && <Aviso>{error.texto}</Aviso>

  return (
    <div style={{ ...tema(false), backgroundColor: 'var(--c-bg)' }} className="min-h-dvh">
      <header className="relative overflow-hidden bg-white shadow-[var(--c-so)]">
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-4 py-4">
          <NextImage src="/medifibra_sin_fondo_1050.png" alt="MEDIFIBRA" width={132} height={82} priority />
          <div className="min-w-0"><h1 className="text-[22px] font-bold leading-tight tracking-tight sm:text-[27px]">Pida su internet de fibra</h1><p className="mt-0.5 text-[16px] text-[var(--c-m)]">Llene sus datos en un minuto.</p></div>
        </div>
        <div aria-hidden className="flex h-1"><span className="flex-1 bg-[#1b2a6b]" /><span className="w-1/5 bg-[#c9302c]" /></div>
      </header>

      <main className="mx-auto max-w-2xl p-4 pb-10">
        {listo ? (
          <section role="status" className={`${cTarjeta} mf-entra flex flex-col items-center px-6 py-10 text-center`}>
            <span className="grid size-16 place-items-center rounded-full bg-[var(--c-oks)] text-[var(--c-ok)]"><Check className="size-8" strokeWidth={3} aria-hidden /></span>
            <h2 className="mt-4 text-[25px] font-bold">Recibimos su solicitud</h2>
            {listo.numero && <p className="mt-1 text-[17px] text-[var(--c-m)]">Número <b className="text-[var(--c-t)]">{listo.numero}</b></p>}
            <p className="mt-3 max-w-md text-[17px] leading-relaxed">Le escribiremos al <b>{f.celular}</b> para confirmar la cobertura y programar la instalación.</p>
            <a href={WA} target="_blank" rel="noopener noreferrer" className={`${bSecundario} mt-6 !h-12 !text-[16px]`}><MessageCircle className="size-5 text-[var(--c-ok)]" aria-hidden />WhatsApp {TELEFONO}</a>
          </section>
        ) : (
          <form ref={ref} noValidate className="space-y-4" onSubmit={e => { e.preventDefault(); void enviar() }}>
            <fieldset className={`${cTarjeta} mf-entra space-y-3.5 p-4 sm:p-5`}>
              <legend className="sr-only">Plan</legend>
              <h2 className={paso}><span aria-hidden className={numero}>1</span>Elija su plan</h2>
              {mal('plan')}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {planes.map(p => (
                  <label key={p.nombre} className={opcion(f.plan === p.nombre)}>
                    <input type="radio" name="plan" value={p.nombre} checked={f.plan === p.nombre} onChange={() => poner({ plan: p.nombre })} className="size-5 shrink-0 accent-[#1b2a6b]" />
                    <span className="flex flex-1 items-baseline justify-between gap-2"><span className="text-[22px] font-bold leading-none">{p.mbps}<span className="ml-1 text-[15px] font-semibold text-[var(--c-m)]">Mbps</span></span><span className="text-right text-[18px] font-bold tabular-nums">{pesos(p.valor)}<span className="text-[14px] font-medium text-[var(--c-m)]"> /mes</span></span></span>
                  </label>
                ))}
              </div>
              <h3 className="pt-1 text-[16px] font-semibold">¿Quiere televisión?</h3>
              {mal('tv')}
              <div className="grid gap-2.5 sm:grid-cols-3">
                {TV.map(t => (
                  <label key={t.valor} className={opcion(f.tv === t.valor)}>
                    <input type="radio" name="tv" checked={f.tv === t.valor} onChange={() => poner({ tv: t.valor })} className="size-5 shrink-0 accent-[#1b2a6b]" />
                    <span className="text-[16px] font-semibold leading-tight">{t.nombre}{t.valor > 0 && <span className="block text-[15px] font-medium text-[var(--c-m)]">+{pesos(t.valor)} /mes</span>}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className={`${cTarjeta} mf-entra p-4 sm:p-5`} style={{ '--i': 1 } as React.CSSProperties}>
              <legend className="sr-only">Sus datos</legend>
              <h2 className={`${paso} mb-3.5`}><span aria-hidden className={numero}>2</span>Sus datos</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {campo('nombre', 'Nombre completo', { max: 100, auto: 'name', ancho: true, ayuda: 'Como aparece en la cédula' })}
                {campo('cedula', 'Cédula', { max: 10, modo: 'numeric', ayuda: 'Solo números' })}
                {campo('celular', 'Celular con WhatsApp', { max: 10, modo: 'numeric', tipo: 'tel', auto: 'tel-national', ayuda: '3001234567' })}
                {campo('alternativo', 'Otro teléfono (opcional)', { max: 10, modo: 'numeric', tipo: 'tel' })}
                {campo('correo', 'Correo (opcional)', { max: 100, modo: 'email', tipo: 'email', auto: 'email' })}
              </div>
            </fieldset>

            <fieldset className={`${cTarjeta} mf-entra p-4 sm:p-5`} style={{ '--i': 2 } as React.CSSProperties}>
              <legend className="sr-only">Dirección</legend>
              <h2 className={`${paso} mb-3.5`}><span aria-hidden className={numero}>3</span>¿Dónde lo instalamos?</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {campo('direccion', 'Dirección', { max: 200, auto: 'street-address', ancho: true, ayuda: 'Calle, número, piso o apartamento' })}
                {campo('barrio', 'Barrio', { max: 80 })}
                {campo('comuna', 'Comuna (opcional)', { max: 40 })}
                {campo('referencia', 'Punto de referencia (opcional)', { max: 160, ancho: true, ayuda: 'Casa azul, frente a la tienda' })}
              </div>
            </fieldset>

            <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden"><label>No llene esta casilla<input tabIndex={-1} autoComplete="off" value={f.sitio} onChange={e => setF(p => ({ ...p, sitio: e.target.value }))} /></label></div>

            <section className={`${cTarjeta} mf-entra space-y-4 p-4 sm:p-5`} style={{ '--i': 3 } as React.CSSProperties}>
              {plan && <p className="flex items-baseline justify-between gap-3 border-b border-[var(--c-b)] pb-3.5 text-[17px]"><span>{plan.mbps} Mbps{f.tv > 0 && ` y ${TV.find(t => t.valor === f.tv)?.nombre}`}</span><b className="shrink-0 text-[23px] tabular-nums">{pesos(plan.valor + f.tv)}<span className="text-[15px] font-medium text-[var(--c-m)]"> /mes</span></b></p>}
              <label className="flex cursor-pointer items-start gap-3 text-[15.5px] leading-relaxed">
                <input type="checkbox" name="autoriza" checked={f.autoriza} onChange={e => poner({ autoriza: e.target.checked })} className="mt-1 size-5 shrink-0 accent-[#1b2a6b]" />
                <span>Autorizo a MEDIFIBRA S.A.S. (NIT 902060057-8) a usar estos datos para atender mi solicitud, instalar el servicio y contactarme, según la Ley 1581 de 2012. Puedo pedir que los corrijan o los borren al {TELEFONO}.</span>
              </label>
              {mal('autoriza')}
              {error && !error.campo && <Aviso>{error.texto}</Aviso>}
              <button type="submit" disabled={enviando} className={`${bPrimario} !h-14 w-full !text-[18px]`}>{enviando ? 'Enviando' : 'Enviar solicitud'}</button>
              <p className="text-center text-[15px] text-[var(--c-m)]">La instalación depende de la cobertura en su dirección.</p>
            </section>
          </form>
        )}
      </main>
    </div>
  )
}
