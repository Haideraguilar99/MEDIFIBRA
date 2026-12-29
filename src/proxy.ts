import { NextRequest, NextResponse } from 'next/server'
import { jwtVerify } from 'jose'

if (!process.env.JWT_SECRET) throw new Error('[proxy] JWT_SECRET no configurado')
const SECRET = new TextEncoder().encode(process.env.JWT_SECRET)

// Rutas genuinamente públicas — mínimo necesario
// NUNCA agregar rutas admin aquí sin autenticación propia en el handler
const PUBLIC = [
  '/login',
  '/api/auth/login',
  '/registro',
  '/api/registro',
  '/tecnico',
  '/api/tecnico/',
  '/orden-publica',
  '/api/orden-publica',
  '/api/cron',
  '/factura',
  '/api/factura-publica/',
]

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (PUBLIC.some(p => pathname.startsWith(p))) return NextResponse.next()

  const token = req.cookies.get('mf_token')?.value

  if (!token) {
    if (pathname.startsWith('/api/'))
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    return NextResponse.redirect(new URL('/login', req.url))
  }

  try {
    const { payload } = await jwtVerify(token, SECRET)
    // El portal /tecnico firma con esta misma llave: su sesion no sirve para entrar al panel.
    if (typeof payload.username !== 'string') throw new Error('La sesión no es de la oficina')
    return NextResponse.next()
  } catch {
    if (pathname.startsWith('/api/'))
      return NextResponse.json({ error: 'Token inválido' }, { status: 401 })
    return NextResponse.redirect(new URL('/login', req.url))
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|icon-192.png|icon-512.png|icon-maskable.png|manifest.webmanifest|sw.js|logo.png|icons|fondoM.png|QR.jpg|bancolombia.png|bre-b.png|logofact.jpeg|medifibrasas.png|medifibra_sin_fondo_1050.png|simbolo-medifibra.png).*)']
}
