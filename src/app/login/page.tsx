'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import NextImage from 'next/image'
import { Check, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { bIcono, bPrimario, cCampo, tema } from '@/components/cajas/ui'
import { orden } from '@/components/panel/ui'

const NAME_MAP: Record<string, string> = {
  'MDF.Admin26':   'Ana María Ibarguen',
  'medardo':       'Medardo Mosquera',
  'haider':        'Haider Aguilar',
}

const MAX_ATTEMPTS = 5
const LOCKOUT_MS   = 10 * 60 * 1000
const STORAGE_KEY  = 'mf_login_guard'

function readGuard() {
  if (typeof window === 'undefined') return { attempts: 0, lockoutUntil: 0 }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : { attempts: 0, lockoutUntil: 0 }
  } catch { return { attempts: 0, lockoutUntil: 0 } }
}
function writeGuard(d: { attempts: number; lockoutUntil: number }) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(d))
}

export default function LoginPage() {
  const router = useRouter()
  const [loading,      setLoading]      = useState(false)
  const [showPass,     setShowPass]     = useState(false)
  const [form,         setForm]         = useState({ username: '', password: '' })
  const [errorMsg,     setErrorMsg]     = useState<string | null>(null)
  const [welcome,      setWelcome]      = useState<string | null>(null)
  const [attempts,     setAttempts]     = useState(0)
  const [lockoutUntil, setLockoutUntil] = useState(0)
  const [countdown,    setCountdown]    = useState(0)

  useEffect(() => {
    const g = readGuard()
    setAttempts(g.attempts)
    setLockoutUntil(g.lockoutUntil)
  }, [])

  useEffect(() => {
    if (lockoutUntil <= Date.now()) { setCountdown(0); return }
    const tick = () => {
      const rem = Math.max(0, lockoutUntil - Date.now())
      setCountdown(rem)
      if (rem === 0) { setAttempts(0); writeGuard({ attempts: 0, lockoutUntil: 0 }) }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [lockoutUntil])

  const isLocked = countdown > 0
  const fmt = (ms: number) => {
    const m = Math.floor(ms / 60000)
    const s = Math.floor((ms % 60000) / 1000)
    return `${m}:${String(s).padStart(2, '0')}`
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (isLocked || loading) return
    setErrorMsg(null)
    setLoading(true)
    try {
      const res  = await fetch('/api/auth/login', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        const next = attempts + 1
        let until  = lockoutUntil
        if (next >= MAX_ATTEMPTS) {
          until = Date.now() + LOCKOUT_MS
          setLockoutUntil(until)
        }
        setAttempts(next)
        writeGuard({ attempts: next, lockoutUntil: until })
        setErrorMsg(
          next >= MAX_ATTEMPTS
            ? 'Acceso bloqueado 10 minutos por múltiples intentos fallidos.'
            : `Credenciales incorrectas. Intento ${next} de ${MAX_ATTEMPTS}.`
        )
      } else {
        writeGuard({ attempts: 0, lockoutUntil: 0 })
        const uname = (data.user?.username ?? '') as string
        const dname = NAME_MAP[uname] ?? uname
        setWelcome(`Bienvenida, ${dname}`)
        setTimeout(() => { router.push('/dashboard'); router.refresh() }, 900)
      }
    } catch {
      setErrorMsg('No hay conexión. Revise internet.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={tema(false)} className="flex min-h-dvh bg-white">
      <div aria-hidden className="mf-aparece hidden flex-1 bg-cover bg-left lg:block" style={{ backgroundImage: "url('/fondoM.png')" }} />

      <main className="relative flex w-full flex-col justify-center border-[var(--c-b)] px-6 py-10 sm:px-12 lg:max-w-[440px] lg:border-l lg:shadow-[var(--c-sg)]">
        <span aria-hidden className="absolute inset-x-0 top-0 flex h-1 lg:hidden"><span className="flex-1 bg-[#1b2a6b]" /><span className="w-1/4 bg-[#c9302c]" /></span>

        {welcome && (
          <div role="status" className="mf-aparece absolute inset-0 z-50 flex flex-col items-center justify-center bg-white p-8 text-center">
            <span className="mf-ventana mb-4 grid size-14 place-items-center rounded-full bg-[var(--c-oks)] text-[var(--c-ok)]"><Check className="size-7" /></span>
            <p className="text-[20px] font-bold">{welcome}</p>
            <p className="mt-1 text-[15px] text-[var(--c-m)]">Abriendo el panel</p>
          </div>
        )}

        <div className="mx-auto w-full max-w-[340px]">
          <NextImage src="/medifibra_sin_fondo_1050.png" alt="MEDIFIBRA" width={168} height={103} priority className="mf-entra mb-7 lg:hidden" />
          <div className="mf-entra" style={orden(1)}>
            <h1 className="text-[26px] font-bold tracking-tight">Ingreso al sistema</h1>
            <p className="mt-1 text-[15px] text-[var(--c-m)]">Acceso exclusivo para personal autorizado.</p>
          </div>

          {attempts > 0 && !isLocked && (
            <div className="mt-5" aria-hidden>
              <div className="flex gap-1">{Array.from({ length: MAX_ATTEMPTS }).map((_, i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < attempts ? 'bg-[var(--c-r)]' : 'bg-[var(--c-b)]'}`} />)}</div>
            </div>
          )}
          {isLocked && (
            <div role="alert" className="mt-5 flex gap-2.5 rounded-lg bg-[var(--c-ers)] px-3 py-2.5 text-[15px] text-[var(--c-er)]">
              <Lock className="mt-0.5 size-4 shrink-0" />
              <p><b className="block">Acceso bloqueado</b>Intente de nuevo en <b className="tabular-nums">{fmt(countdown)}</b></p>
            </div>
          )}
          {errorMsg && !isLocked && <p role="alert" className="mt-3 rounded-lg bg-[var(--c-ers)] px-3 py-2 text-[15px] font-medium text-[var(--c-er)]">{errorMsg}</p>}

          <form onSubmit={handleLogin} className="mf-entra mt-6 space-y-4" style={orden(2)}>
            <label className="block text-[15px] font-semibold">Usuario
              <input type="text" required autoComplete="username" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} disabled={isLocked} className={`${cCampo} mt-1.5 !h-11 font-normal`} />
            </label>
            <label className="block text-[15px] font-semibold">Contraseña
              <span className="relative mt-1.5 block">
                <input type={showPass ? 'text' : 'password'} required autoComplete="current-password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} disabled={isLocked} className={`${cCampo} !h-11 !pr-11 font-normal`} />
                <button type="button" aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPass(s => !s)} className={`${bIcono} absolute right-1 top-1`}>{showPass ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
              </span>
            </label>
            <button type="submit" disabled={loading || isLocked} className={`${bPrimario} !h-11 w-full`}>
              {loading && <Loader2 className="size-4 animate-spin" />}{loading ? 'Verificando' : isLocked ? `Bloqueado ${fmt(countdown)}` : 'Ingresar'}
            </button>
          </form>
          <p className="mt-8 text-center text-[13.5px] text-[var(--c-m)]">Medifibra S.A.S., NIT 902060057-8</p>
        </div>
      </main>
    </div>
  )
}
