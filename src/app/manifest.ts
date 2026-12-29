import type { MetadataRoute } from 'next'

// Permite instalar el panel. En iPhone es requisito para recibir avisos.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MEDIFIBRA', short_name: 'MEDIFIBRA', description: 'Panel de oficina de MEDIFIBRA S.A.S.', lang: 'es',
    start_url: '/dashboard', scope: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#1b2a6b',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
