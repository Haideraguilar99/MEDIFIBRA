import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './globals.css'

const inter = localFont({
  variable: '--font-inter',
  display: 'swap',
  src: [
    { path: './fonts/Inter-Regular.woff2', weight: '400' },
    { path: './fonts/Inter-Medium.woff2', weight: '500' },
    { path: './fonts/Inter-SemiBold.woff2', weight: '600' },
    { path: './fonts/Inter-Bold.woff2', weight: '700' },
  ],
})

export const metadata: Metadata = {
  title: 'MEDIFIBRA — Sistema de Gestión',
  description: 'Plataforma de administración de clientes y servicios de fibra óptica',
  // Los iconos salen de src/app: favicon.ico, icon.png y apple-icon.png.
  appleWebApp: { capable: true, title: 'MEDIFIBRA' },
  openGraph: {
    title: 'MEDIFIBRA S.A.S | Recordatorio de pago',
    description: 'Plataforma de administración de clientes y servicios de fibra óptica',
    images: [{ url: 'https://medifibra-filc.vercel.app/medifibra-og.jpg', width: 512, height: 512, alt: 'Medifibra S.A.S' }],
    siteName: 'MEDIFIBRA — Sistema de Gestión',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  )
}
