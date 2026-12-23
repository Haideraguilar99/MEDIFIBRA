import { GRUPO_SUSPENDIDO, cicloTexto, fechaTexto, pesos, type Suspendido } from './suspendidos'
import { ROJO, falta, pdfTabla, type Columna } from './pdf-tabla'

const COLUMNAS: Columna<Suspendido>[] = [
  { titulo: 'N.º', ancho: 9, celdas: (_, i) => [falta(String(i + 1))] },
  { titulo: 'Cliente', ancho: 51, celdas: c => [{ texto: c.nombre, negrita: true }, falta(c.cedula ? `C.C. ${c.cedula}` : 'Sin cédula')] },
  { titulo: 'Precinto', ancho: 23, celdas: c => [c.precinto ? { texto: c.precinto, negrita: true } : falta('Sin precinto')] },
  { titulo: 'Dirección y celular', ancho: 48, celdas: c => [{ texto: [c.direccion, c.barrio].filter(Boolean).join(', ') || 'Sin dirección' }, falta(c.celular || 'Sin celular')] },
  { titulo: 'Plan', ancho: 29, celdas: c => [{ texto: c.plan || 'Sin plan' }, falta(pesos(c.valor))] },
  { titulo: 'Facturado', ancho: 28, celdas: c => c.facturado ? [{ texto: fechaTexto(c.facturado), negrita: true }, ...(c.factura ? [falta(c.factura)] : [])] : [falta('Sin factura')] },
  { titulo: 'Venció', ancho: 24, celdas: c => c.vencio ? [{ texto: fechaTexto(c.vencio), negrita: true }, falta(`Ciclo ${cicloTexto(c.ciclo)}`)] : [falta(c.diaPago ? 'Sin ciclo vencido' : 'Sin día de pago')] },
  { titulo: 'Último pago', ancho: 23, celdas: c => [c.ultimoPago ? { texto: fechaTexto(c.ultimoPago) } : falta('Sin pagos')] },
  { titulo: 'Mora', ancho: 24.4, derecha: true, celdas: c => [
    c.mora === null ? falta('-') : { texto: `${c.mora} ${c.mora === 1 ? 'día' : 'días'}`, negrita: true, color: ROJO }, falta(GRUPO_SUSPENDIDO[c.grupo])] },
]

/** Lo que se ve en pantalla. `filtros` describe la seleccion. */
export function pdfSuspendidos(clientes: Suspendido[], filtros: string) {
  return pdfTabla({
    titulo: 'Clientes suspendidos', filtros, columnas: COLUMNAS, filas: clientes, archivo: 'suspendidos',
    resumen: [
      ['Clientes', String(clientes.length)],
      ...(['mora', 'temporal', 'detenido'] as const).map((g): [string, string] => [GRUPO_SUSPENDIDO[g], String(clientes.filter(c => c.grupo === g).length)]),
      ['Sin precinto', String(clientes.filter(c => !c.precinto).length)],
      ['Valor mensual', pesos(clientes.reduce((s, c) => s + c.valor, 0))],
    ],
  })
}
