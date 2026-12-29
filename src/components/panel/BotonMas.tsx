'use client'
import { useEffect, useRef, useState } from 'react'
import { CreditCard, Plus, UserPlus, Wrench } from 'lucide-react'
import { foco } from '@/components/cajas/ui'

export type Accion = 'cliente' | 'pago' | 'orden'
const ACCIONES = [
  { clave: 'cliente', texto: 'Registrar cliente', icono: UserPlus },
  { clave: 'pago', texto: 'Registrar pago', icono: CreditCard },
  { clave: 'orden', texto: 'Generar orden', icono: Wrench },
] as const

/** Atajos fijos abajo a la derecha. Queda debajo de las ventanas (z-50) para no tapar un formulario. */
export default function BotonMas({ hacer, subir }: { hacer: (a: Accion) => void; subir?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus() } }
    const fuera = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false) }
    document.addEventListener('keydown', tecla)
    document.addEventListener('pointerdown', fuera)
    return () => { document.removeEventListener('keydown', tecla); document.removeEventListener('pointerdown', fuera) }
  }, [abierto])

  return (
    <div ref={caja} className={`fixed right-4 z-30 flex flex-col items-end gap-3 sm:right-6 ${subir ? 'bottom-12' : 'bottom-4 sm:bottom-6'}`} style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
      {abierto && (
        <ul aria-label="Acciones rápidas" className="mf-ventana w-60 overflow-hidden rounded-xl border border-[var(--c-b)] bg-[var(--c-s)] p-1.5 shadow-[var(--c-sg)]">
          {ACCIONES.map(({ clave, texto, icono: Icono }) => (
            <li key={clave}>
              <button type="button" onClick={() => { setAbierto(false); hacer(clave) }} className={`flex h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 text-left text-[16px] font-semibold transition-colors hover:bg-[var(--c-ps)] hover:text-[var(--c-pt)] ${foco}`}>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--c-ps)] text-[var(--c-pt)]"><Icono className="size-[18px]" aria-hidden /></span>{texto}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button ref={boton} type="button" aria-label={abierto ? 'Cerrar acciones rápidas' : 'Acciones rápidas: cliente, pago u orden'} aria-expanded={abierto} title="Acciones rápidas" onClick={() => setAbierto(v => !v)}
        className={`grid size-14 cursor-pointer place-items-center rounded-full bg-[#c9302c] text-white shadow-[0_6px_20px_rgb(16_22_42/.35)] transition-transform duration-200 hover:scale-105 active:scale-95 ${foco}`}>
        <Plus aria-hidden strokeWidth={2.75} className={`size-7 transition-transform duration-200 ${abierto ? 'rotate-45' : ''}`} />
      </button>
    </div>
  )
}
