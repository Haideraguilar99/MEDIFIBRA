import { Box, ClipboardList, CreditCard, HardHat, Settings, UserRound, Wrench, type LucideIcon } from 'lucide-react'
import { horaDe, type Categoria, type Movimiento } from '@/lib/movimientos'

export const ICONO: Record<Categoria, LucideIcon> = { pagos: CreditCard, clientes: UserRound, solicitudes: ClipboardList, ordenes: Wrench, red: Box, tecnicos: HardHat, sistema: Settings }
const TONO: Record<Categoria, string> = { pagos: 'ok', clientes: 'p', solicitudes: 'r', ordenes: 'av', red: 'p', tecnicos: 'p', sistema: 'gris' }
const color = (c: Categoria) => { const t = TONO[c]; return t === 'gris' ? { backgroundColor: 'var(--c-s2)', color: 'var(--c-m)' } : { backgroundColor: `var(--c-${t}s)`, color: `var(--c-${t === 'p' ? 'pt' : t})` } }

/** Un movimiento en una linea: que paso, a quien, quien lo hizo y a que hora. */
export function FilaMovimiento({ m, nuevo }: { m: Movimiento; nuevo?: boolean }) {
  const Icono = ICONO[m.categoria] ?? Settings
  return (
    <>
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg" style={color(m.categoria)}><Icono className="size-4" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <b className="min-w-0 break-words text-[15px] font-semibold">{m.titulo}{nuevo && <span className="ml-1.5 inline-block size-2 rounded-full bg-[#c9302c] align-middle"><span className="sr-only">Sin leer</span></span>}</b>
          <span className="shrink-0 text-[13.5px] tabular-nums text-[var(--c-m)]">{horaDe(m.creado_en)}</span>
        </span>
        {m.detalle && <span className="block break-words text-[14.5px]">{m.detalle}</span>}
        <span className="block text-[13.5px] text-[var(--c-m)]">{m.autor}</span>
      </span>
    </>
  )
}
