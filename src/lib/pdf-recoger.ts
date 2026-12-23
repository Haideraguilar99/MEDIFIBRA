import { ROJO, falta, pdfTabla, type Celda, type Columna } from './pdf-tabla'
import { GRUPO_RECOGER, type Recoger } from './recoger'
import { cicloTexto, fechaTexto, pesos } from './suspendidos'

const COLUMNAS: Columna<Recoger>[] = [
  { titulo: 'N.º', ancho: 8, celdas: (_, i) => [falta(String(i + 1))] },
  { titulo: 'Cliente', ancho: 46, celdas: c => [{ texto: c.nombre, negrita: true }, falta(c.cedula ? `C.C. ${c.cedula}` : 'Sin cédula')] },
  { titulo: 'Dirección y referencia', ancho: 63, celdas: c => [{ texto: [c.direccion, c.barrio].filter(Boolean).join(', ') || 'Sin dirección' }, ...(c.referencia ? [falta(c.referencia)] : [])] },
  { titulo: 'Celular', ancho: 25, celdas: c => [c.celular ? { texto: c.celular, negrita: true } : falta('Sin celular'), ...(c.alternativo ? [falta(c.alternativo)] : [])] },
  { titulo: 'Precinto y caja', ancho: 27, celdas: c => [c.precinto ? { texto: c.precinto, negrita: true } : falta('Sin precinto'), falta(c.caja ? `Caja ${c.caja}` : 'Sin caja')] },
  { titulo: 'Equipo', ancho: 36, celdas: c => [...(c.equipos.length ? c.equipos.map((texto): Celda => ({ texto })) : [falta('Sin registrar')]), ...(c.tv ? [falta('Tiene TV: pedir decodificador')] : [])] },
  { titulo: 'Mora', ancho: 26, celdas: c => c.mora === null ? [falta('Sin dato')] : [{ texto: `${c.mora} días`, negrita: true, color: ROJO }, falta(`Desde ${cicloTexto(c.ciclo)}`)] },
  { titulo: 'Orden', ancho: 28.4, celdas: c => [{ texto: c.fallida ? 'No se logró' : GRUPO_RECOGER[c.grupo], negrita: true }, ...(c.orden ? [falta([c.orden.tecnico, fechaTexto(c.orden.fecha)].filter(Boolean).join(', '))] : [])] },
]

/** Hoja de ruta para el tecnico con lo que se ve en pantalla. */
export function pdfRecoger(clientes: Recoger[], filtros: string) {
  const n = (g: Recoger['grupo']) => String(clientes.filter(c => c.grupo === g).length)
  return pdfTabla({
    titulo: 'Equipos por recoger', filtros, columnas: COLUMNAS, filas: clientes, archivo: 'recoger-equipo',
    resumen: [['Clientes', String(clientes.length)], ['Sin orden', n('sin_orden')], ['Orden en curso', n('con_orden')], ['Por cerrar', n('recogido')], ['Valor mensual', pesos(clientes.reduce((s, c) => s + c.valor, 0))]],
  })
}
