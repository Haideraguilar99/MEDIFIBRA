import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server';
import { ESTADO_ORDEN, TAREA } from '@/lib/movimientos';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const result = await db.execute({
      sql: `SELECT
              wo.*,
              t.name         AS technician_name,
              t.cellphone    AS technician_phone,
              t.role         AS technician_role,
              t.cedula       AS technician_cedula,
              t.photo_url    AS technician_photo,
              c.name         AS client_name,
              c.address      AS client_address,
              c.cellphone    AS client_phone,
              c.plan         AS client_plan,
              c.status       AS client_status,
              c.neighborhood AS client_neighborhood,
              c.commune      AS client_commune,
              c.cedula       AS client_cedula,
              c.punto_referencia AS client_punto_referencia
            FROM work_orders wo
            LEFT JOIN technicians t ON wo.technician_id = t.id
            LEFT JOIN clients     c ON wo.client_id     = c.id
            WHERE wo.id = ?`,
      args: [id]
    });

    if (!result.rows[0]) {
      return NextResponse.json({ error: 'Orden no encontrada' }, { status: 404 });
    }
    return NextResponse.json({ workOrder: result.rows[0] });
  } catch (e) {
    console.error('[GET /api/work-orders/[id]]', e);
    return NextResponse.json({ error: 'Error' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const quien = await quienOficina();
    if (!quien) return sinSesion();
    const { id } = await params;
    const db = getDb();
    const body = await req.json();
    const {
      technician_id, client_id, task_type, task_description,
      priority, scheduled_date, scheduled_time,
      status, notes, whatsapp_tech_sent, whatsapp_client_sent, foto_referencia
    } = body;
    // tech_resultado NO se toca aqui — solo el portal tecnico lo escribe

    const previa = await db.execute({ sql: 'SELECT w.*, c.name AS cliente, t.name AS tecnico FROM work_orders w LEFT JOIN clients c ON c.id = w.client_id LEFT JOIN technicians t ON t.id = w.technician_id WHERE w.id = ?', args: [id] });
    const o = previa.rows[0];
    if (!o) return NextResponse.json({ error: 'Esa orden ya no existe' }, { status: 404 });
    let tecnicoNuevo = String(o.tecnico ?? '');
    if (Number(technician_id) !== Number(o.technician_id)) {
      const t = await db.execute({ sql: 'SELECT name FROM technicians WHERE id = ?', args: [technician_id] });
      if (!t.rows[0]) return NextResponse.json({ error: 'Ese técnico ya no existe' }, { status: 404 });
      tecnicoNuevo = String(t.rows[0].name);
    }
    const x = (v: unknown) => String(v ?? '').trim().slice(0, 120);
    const estado = (v: unknown) => ESTADO_ORDEN[x(v)] ?? x(v);
    const cambios = ([
      ['Estado', estado(o.status), estado(status || 'pending')], ['Técnico', x(o.tecnico), tecnicoNuevo], ['Tarea', TAREA[x(o.task_type)] ?? x(o.task_type), TAREA[x(task_type)] ?? x(task_type)],
      ['Fecha', x(o.scheduled_date), x(scheduled_date)], ['Hora', x(o.scheduled_time), x(scheduled_time)], ['Prioridad', x(o.priority), x(priority || 'normal')],
      ['Descripción', x(o.task_description), x(task_description)], ['Notas', x(o.notes), x(notes)],
      ['WhatsApp al cliente', Number(o.whatsapp_client_sent) ? 'Enviado' : 'Sin enviar', Number(whatsapp_client_sent) ? 'Enviado' : 'Sin enviar'],
    ] as const).filter(([, a, d]) => a !== d).map(([campo, antes, despues]) => ({ campo, antes, despues }));
    const titulo = cambios[0]?.campo === 'Estado' ? `Orden ${cambios[0].despues.toLowerCase()}` : 'Orden editada';
    const detalle = `${o.order_number ?? `n.º ${id}`}, ${o.cliente ?? 'cliente eliminado'}`;

    await db.batch([{
      sql: `UPDATE work_orders
            SET technician_id=?, client_id=?, task_type=?, task_description=?,
                priority=?, scheduled_date=?, scheduled_time=?, status=?,
                notes=?, whatsapp_tech_sent=?, whatsapp_client_sent=?,
                foto_referencia=?, updated_at=datetime('now')
            WHERE id=?`,
      args: [
        technician_id, client_id, task_type, task_description || '',
        priority || 'normal', scheduled_date || '', scheduled_time || '',
        status || 'pending', notes || '',
        whatsapp_tech_sent ?? 0, whatsapp_client_sent ?? 0,
        foto_referencia ?? '',
        id
      ]
    }, ...(cambios.length ? [movimiento({ categoria: 'ordenes', accion: 'orden_editada', titulo, detalle, quien, cliente: Number(client_id), ref: Number(id), cambios })] : [])], 'write');
    if (cambios.length) await avisar(titulo, detalle);

    return NextResponse.json({ message: 'Orden actualizada' });
  } catch (e) {
    console.error('[PUT /api/work-orders/[id]]', e);
    return NextResponse.json({ error: 'Error al actualizar orden' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const quien = await quienOficina();
    if (!quien) return sinSesion();
    const { id } = await params;
    const db = getDb();
    const previa = await db.execute({ sql: 'SELECT w.order_number, w.client_id, w.task_type, c.name AS cliente FROM work_orders w LEFT JOIN clients c ON c.id = w.client_id WHERE w.id = ?', args: [id] });
    const o = previa.rows[0];
    if (!o) return NextResponse.json({ error: 'Esa orden ya no existe' }, { status: 404 });
    const detalle = `${o.order_number ?? `n.º ${id}`}, ${TAREA[String(o.task_type)] ?? o.task_type}, ${o.cliente ?? 'cliente eliminado'}`;
    // Primero las evidencias (FK). Todo o nada.
    await db.batch([
      { sql: 'DELETE FROM service_evidence WHERE work_order_id=?', args: [id] },
      { sql: 'DELETE FROM work_orders WHERE id=?', args: [id] },
      movimiento({ categoria: 'ordenes', accion: 'orden_eliminada', titulo: 'Orden eliminada', detalle, quien, cliente: Number(o.client_id), ref: Number(id) }),
    ], 'write');
    await avisar('Orden eliminada', detalle);
    return NextResponse.json({ message: 'Orden eliminada' });
  } catch (e) {
    console.error('[DELETE /api/work-orders/[id]]', e);
    return NextResponse.json({ error: 'Error al eliminar orden' }, { status: 500 });
  }
}
