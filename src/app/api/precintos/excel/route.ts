import ExcelJS from 'exceljs'
import { db } from '@/lib/db'
import { getCC } from '@/lib/classification'
import { errorServidor, exigirOficina, fallo, leerCuerpo } from '@/lib/cajas-server'

const COLUMNAS = [
  ['Nombre', 36], ['Cédula', 16], ['Dirección', 40], ['Barrio', 22],
  ['Precinto', 18], ['Caja', 14], ['IP', 17], ['IP confirmada en sitio', 26], ['Estado', 24],
] as const

/** Recibe los id que la pantalla tiene filtrados, en su mismo orden. */
export async function POST(req: Request) {
  const s = await exigirOficina()
  if ('rechazo' in s) return s.rechazo
  const b = await leerCuerpo(req)
  const ids = Array.isArray(b?.ids) ? b.ids.filter((n): n is number => Number.isInteger(n)) : []
  if (!ids.length) return fallo('No hay clientes para exportar.', 400)

  try {
    const r = await db.execute(`
      SELECT c.id, c.name, c.cedula, c.address, c.neighborhood, c.classification, c.precinto, c.ip_address, c.ip_confirmada, c.ip_confirmada_por, k.numero
      FROM clients c LEFT JOIN cajas k ON k.id = c.caja_id`)
    const porId = new Map(r.rows.map(f => [Number(f.id), f]))

    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Precintos y cajas', {
      views: [{ state: 'frozen', ySplit: 1 }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:1' },
    })
    ws.columns = COLUMNAS.map(([header, width]) => ({ header, width }))
    ws.getRow(1).height = 24
    ws.getRow(1).eachCell(c => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A6B' } }
      c.alignment = { vertical: 'middle' }
    })
    for (const id of ids) {
      const f = porId.get(id)
      if (!f) continue
      const t = (v: unknown) => (v == null ? '' : String(v))
      ws.addRow([t(f.name), t(f.cedula), t(f.address), t(f.neighborhood), t(f.precinto), t(f.numero), t(f.ip_address), t(f.ip_address) && t(f.ip_address) === t(f.ip_confirmada) ? `Sí, ${t(f.ip_confirmada_por)}` : 'No', getCC(t(f.classification)).label])
        .alignment = { vertical: 'top', wrapText: true }
    }
    ws.autoFilter = { from: 'A1', to: 'I1' }

    const datos = await wb.xlsx.writeBuffer()
    return new Response(new Uint8Array(datos as ArrayBuffer).buffer as ArrayBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="precintos-y-cajas.xlsx"',
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    return errorServidor(e, 'POST /api/precintos/excel')
  }
}
