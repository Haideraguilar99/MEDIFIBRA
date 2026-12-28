'use client'
import NextImage from 'next/image'
import { useEffect, useState } from 'react'
import { Check, Copy, Download, ExternalLink, FileText } from 'lucide-react'
import { Aviso, Ventana, bPrimario, bSecundario, mensajeDe } from '@/components/cajas/ui'
import { ENLACE_REGISTRO, TELEFONO } from '@/lib/solicitudes'

// Correccion alta: sigue leyendo aunque el papel se raye o se manche.
const OPCIONES = { errorCorrectionLevel: 'H', margin: 3, color: { dark: '#10162a', light: '#ffffff' } } as const
const crear = async (ancho: number) => (await import('qrcode')).toDataURL(ENLACE_REGISTRO, { ...OPCIONES, width: ancho })
function bajar(url: string, nombre: string) { const a = document.createElement('a'); a.href = url; a.download = nombre; a.click() }

/** Afiche en carta para pegar en la oficina, la moto o la fachada. */
async function afiche() {
  const [{ jsPDF }, qr, r] = await Promise.all([import('jspdf'), crear(1600), fetch('/logo-reporte.png')])
  if (!r.ok) throw new Error('No se pudo cargar el logo para el afiche. Intente de nuevo.')
  const b = await r.blob()
  const logo = await new Promise<string>((ok, mal) => { const l = new FileReader(); l.onload = () => ok(String(l.result)); l.onerror = () => mal(new Error('No se pudo leer el logo.')); l.readAsDataURL(b) })
  const d = new jsPDF({ unit: 'mm', format: 'letter', compress: true })
  const W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(), c = W / 2
  const t = (texto: string, y: number, tam: number, negrita = false) => { d.setFont('helvetica', negrita ? 'bold' : 'normal'); d.setFontSize(tam); d.text(texto, c, y, { align: 'center' }) }
  d.setProperties({ title: 'Solicite su instalación', author: 'MEDIFIBRA S.A.S.' })
  d.addImage(logo, 'PNG', c - 36, 14, 72, 72 * 258 / 420)
  d.setTextColor(27, 42, 107); t('Pida su internet', 78, 44, true); t('de fibra óptica', 94, 44, true)
  d.setTextColor(16, 22, 42); t('Escanee con la cámara del celular y elija su plan', 107, 18)
  d.setFillColor(27, 42, 107); d.roundedRect(c - 58, 115, 116, 116, 5, 5, 'F')
  d.setFillColor(255, 255, 255); d.roundedRect(c - 54, 119, 108, 108, 3, 3, 'F')
  d.addImage(qr, 'PNG', c - 53, 120, 106, 106)
  d.setTextColor(93, 103, 128); t(ENLACE_REGISTRO.replace('https://', ''), 241, 15)
  d.setFillColor(27, 42, 107); d.rect(0, H - 29, W, 29, 'F'); d.setFillColor(201, 48, 44); d.rect(0, H - 31, W, 2, 'F')
  d.setTextColor(255, 255, 255); t(`WhatsApp ${TELEFONO}`, H - 11.5, 28, true)
  d.save('afiche-qr-medifibra.pdf')
}

export default function CodigoQr({ cerrar }: { cerrar: () => void }) {
  const [qr, setQr] = useState('')
  const [error, setError] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [creando, setCreando] = useState(false)
  useEffect(() => { let vivo = true; crear(720).then(u => { if (vivo) setQr(u) }, e => { console.error(e); if (vivo) setError('No se pudo crear el código QR. Cierre e intente de nuevo.') }); return () => { vivo = false } }, [])
  const hacer = async (f: () => Promise<void>) => { setError(''); setCreando(true); try { await f() } catch (e) { setError(mensajeDe(e)) } finally { setCreando(false) } }
  const copiar = async () => {
    try { await navigator.clipboard.writeText(ENLACE_REGISTRO); setCopiado(true); setTimeout(() => setCopiado(false), 2500) }
    catch { setError('El navegador no dejó copiar. Seleccione el enlace y cópielo.') }
  }
  return (
    <Ventana titulo="QR para pedir instalación" detalle="Quien lo escanea llena sus datos y elige el plan." cerrar={cerrar}
      pie={<>
        <button type="button" className={bSecundario} disabled={creando} onClick={() => void hacer(async () => bajar(await crear(1600), 'qr-medifibra.png'))}><Download className="size-4" />Imagen</button>
        <button type="button" className={bPrimario} disabled={creando} onClick={() => void hacer(afiche)}><FileText className="size-4" />{creando ? 'Creando' : 'Afiche para imprimir'}</button>
      </>}>
      <div className="flex flex-col items-center gap-4">
        <div className="grid size-64 place-items-center overflow-hidden rounded-xl border border-[var(--c-b)] bg-white">{qr ? <NextImage src={qr} alt="Código QR del formulario de instalación" width={256} height={256} unoptimized /> : <span className="mf-esqueleto size-52" />}</div>
        <p className="w-full select-all break-all rounded-lg bg-[var(--c-s2)] px-3 py-2.5 text-center text-[15px] font-semibold">{ENLACE_REGISTRO}</p>
        <div className="grid w-full grid-cols-2 gap-2">
          <button type="button" className={bSecundario} onClick={() => void copiar()}>{copiado ? <Check className="size-4 text-[var(--c-ok)]" /> : <Copy className="size-4" />}{copiado ? 'Copiado' : 'Copiar enlace'}</button>
          <a className={bSecundario} href={ENLACE_REGISTRO} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" />Ver formulario</a>
        </div>
        {error && <Aviso>{error}</Aviso>}
      </div>
    </Ventana>
  )
}
