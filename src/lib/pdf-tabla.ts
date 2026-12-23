import type { jsPDF } from 'jspdf'

// Reporte en tabla, carta horizontal, con el encabezado de MEDIFIBRA. Lo usan Suspendidos y Recoger equipo.
const AZUL = [27, 42, 107] as const, ROJO = [201, 48, 44] as const
const TINTA = [16, 22, 42] as const, GRIS = [93, 103, 128] as const, LINEA = [221, 225, 235] as const
const M = 10            // margen, en mm
const PT = 0.3528       // 1 punto en mm
const INTERLINEA = 1.18

export type Celda = { texto: string; negrita?: boolean; color?: readonly [number, number, number] }
/** Los anchos deben sumar 259.4 mm (carta horizontal menos margenes). */
export type Columna<T> = { titulo: string; ancho: number; derecha?: boolean; celdas: (f: T, i: number) => Celda[] }
export const falta = (texto: string): Celda => ({ texto, color: GRIS })
export { ROJO }

async function cargarLogo(): Promise<string> {
  const r = await fetch('/logo-reporte.png')
  if (!r.ok) throw new Error('No se pudo cargar el logo para el PDF. Intente de nuevo.')
  const blob = await r.blob()
  return new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(String(l.result)); l.onerror = () => mal(new Error('No se pudo leer el logo.')); l.readAsDataURL(blob) })
}

export async function pdfTabla<T>({ titulo, filtros, columnas, filas, resumen, archivo }: {
  titulo: string; filtros: string; columnas: Columna<T>[]; filas: T[]; resumen: [string, string][]; archivo: string
}): Promise<{ doc: jsPDF; archivo: string }> {
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), cargarLogo()])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter', compress: true })
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight()
  const ahora = new Date()
  const emitido = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Bogota' }).format(ahora)
  const color = (c: readonly [number, number, number]) => doc.setTextColor(c[0], c[1], c[2])
  const letra = (tam: number, negrita = false) => { doc.setFont('helvetica', negrita ? 'bold' : 'normal'); doc.setFontSize(tam) }
  doc.setProperties({ title: titulo, author: 'MEDIFIBRA S.A.S.' })

  // ── Encabezado de la primera hoja
  doc.addImage(logo, 'PNG', M, 8, 34, 34 * 258 / 420)
  letra(15, true); color(AZUL); doc.text(titulo, 50, 15)
  letra(9); color(GRIS)
  doc.text(filtros, 50, 20.5, { maxWidth: 120 })
  letra(9, true); color(TINTA); doc.text('MEDIFIBRA S.A.S.', W - M, 12, { align: 'right' })
  letra(8.5); color(GRIS)
  ;['NIT 902060057-8', 'Medellín, Antioquia', 'WhatsApp 333 728 8745', `Emitido: ${emitido}`].forEach((t, i) => doc.text(t, W - M, 16.5 + i * 4.2, { align: 'right' }))
  doc.setFillColor(...AZUL); doc.rect(M, 33, W - 2 * M - 40, 0.9, 'F')
  doc.setFillColor(...ROJO); doc.rect(W - M - 40, 33, 40, 0.9, 'F')

  // ── Resumen
  const paso = (W - 2 * M) / resumen.length
  resumen.forEach(([t, v], i) => {
    letra(8); color(GRIS); doc.text(t, M + i * paso, 39.5)
    letra(11.5, true); color(TINTA); doc.text(v, M + i * paso, 44.6)
  })

  // ── Tabla
  const PAD = 2
  let y = 49
  const cabecera = () => {
    doc.setFillColor(...AZUL); doc.rect(M, y, W - 2 * M, 7, 'F')
    letra(8.5, true); doc.setTextColor(255, 255, 255)
    let x = M
    for (const c of columnas) { doc.text(c.titulo, c.derecha ? x + c.ancho - PAD : x + PAD, y + 4.7, { align: c.derecha ? 'right' : 'left' }); x += c.ancho }
    y += 7
  }
  cabecera()
  const TAM = 8.5, ALTO = TAM * PT * INTERLINEA
  filas.forEach((cl, i) => {
    const celdas = columnas.map(col => col.celdas(cl, i).flatMap(p => { letra(TAM, p.negrita); return (doc.splitTextToSize(p.texto, col.ancho - 2 * PAD) as string[]).map(texto => ({ ...p, texto })) }))
    const alto = Math.max(...celdas.map(l => l.length)) * ALTO + 2.8
    if (y + alto > H - 15) { doc.addPage(); y = M; cabecera() }
    if (i % 2) { doc.setFillColor(246, 247, 251); doc.rect(M, y, W - 2 * M, alto, 'F') }
    let x = M
    columnas.forEach((col, k) => {
      celdas[k].forEach((l, n) => { letra(TAM, l.negrita); color(l.color ?? TINTA); doc.text(l.texto, col.derecha ? x + col.ancho - PAD : x + PAD, y + 1.4 + TAM * PT * 0.8 + n * ALTO, { align: col.derecha ? 'right' : 'left' }) })
      x += col.ancho
    })
    y += alto
    doc.setDrawColor(...LINEA); doc.setLineWidth(0.15); doc.line(M, y, W - M, y)
  })

  // ── Pie
  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p); letra(7.5); color(GRIS)
    doc.text('MEDIFIBRA S.A.S. | Uso interno. Contiene datos personales, Ley 1581 de 2012.', M, H - 7)
    doc.text(`Página ${p} de ${paginas}`, W - M, H - 7, { align: 'right' })
  }
  return { doc, archivo: `${archivo}-medifibra-${ahora.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })}.pdf` }
}
