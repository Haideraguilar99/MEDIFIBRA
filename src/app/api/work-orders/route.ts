import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server';
import { TAREA } from '@/lib/movimientos';

function buildOrderNumber(id: bigint | number): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `OS-${y}${m}${day}-${String(id).padStart(4, '0')}`;
}

async function sendPushToTechnician(
  technicianId: number,
  orderId: string,
  orderNumber: string,
  clientName: string
): Promise<void> {
  const url = 'https://medifibra-tecnico.vercel.app/api/push/send';
  const payload = {
    title: 'Nueva orden asignada',
    body: `Orden #${orderNumber} - ${clientName}`,
    technician_id: technicianId,
    order_id: orderId,
    order_number: orderNumber
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json() as { ok?: boolean; sent?: number; failed?: number; error?: string };

    if (!res.ok) {
      console.error(`[push] HTTP ${res.status} — ${data.error ?? 'sin detalle'}`);
      return;
    }

    if (data.sent === 0) {
      console.warn(`[push] tecnico ${technicianId} sin suscripcion activa`);
    } else {
      console.log(`[push] OK — tecnico ${technicianId} orden ${orderNumber} sent:${data.sent}`);
    }
  } catch (err) {
    console.error(`[push] fetch error para tecnico ${technicianId}:`, err);
  }
}

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const techId = searchParams.get('technician_id');
    const status = searchParams.get('status');
    const limit = Number(searchParams.get('limit') ?? 100);

    let sql = `
      SELECT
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
      WHERE wo.is_secondary = 0
    `;
    const args: (string | number)[] = [];

    if (techId) { sql += ' AND wo.technician_id = ?'; args.push(techId); }
    if (status) { sql += ' AND wo.status = ?';        args.push(status); }

    sql += ' ORDER BY wo.created_at DESC LIMIT ?';
    args.push(limit);

    const result = await db.execute({ sql, args });
    return NextResponse.json({ workOrders: result.rows });
  } catch (e) {
    console.error('[GET /api/work-orders]', e);
    return NextResponse.json({ error: 'Error al obtener ordenes' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const quien = await quienOficina();
    if (!quien) return sinSesion();
    const db = getDb();
    const body = await req.json();
    const {
      technician_id, client_id, task_type,
      task_description, priority,
      scheduled_date, scheduled_time,
      notes, created_by, foto_referencia
    } = body;

    if (!technician_id || !client_id || !task_type) {
      return NextResponse.json(
        { error: 'technician_id, client_id y task_type son requeridos' },
        { status: 400 }
      );
    }

    const is_secondary = body.is_secondary ? 1 : 0;

    // Obtener nombre del cliente para el push
    const clientResult = await db.execute({
      sql: 'SELECT name FROM clients WHERE id = ?',
      args: [client_id]
    });
    const clientName = (clientResult.rows[0]?.name as string) ?? 'Cliente';

    const tecnico = await db.execute({ sql: 'SELECT name FROM technicians WHERE id = ?', args: [technician_id] });
    if (!tecnico.rows[0]) return NextResponse.json({ error: 'Ese técnico ya no existe' }, { status: 404 });
    const titulo = is_secondary ? 'Técnico agregado a una orden' : `Orden nueva: ${TAREA[task_type] ?? task_type}`;
    const detalle = `${clientName}, para ${tecnico.rows[0].name}${scheduled_date ? `, ${scheduled_date}` : ''}`;
    const [result] = await db.batch([{
      sql: `INSERT INTO work_orders
              (technician_id, client_id, task_type, task_description,
               priority, scheduled_date, scheduled_time, notes, created_by, status, is_secondary, foto_referencia)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      args: [
        technician_id, client_id, task_type,
        task_description || '', priority || 'normal',
        scheduled_date || '', scheduled_time || '',
        notes || '', created_by || 'Ana Maria Ibarguen',
        is_secondary, foto_referencia || ''
      ]
    }, movimiento({ categoria: 'ordenes', accion: 'orden_creada', titulo, detalle, quien, cliente: Number(client_id), ref: 'nuevo' })], 'write');

    const newId = result.lastInsertRowid ?? BigInt(0);
    const orderNumber = buildOrderNumber(newId);

    await db.execute({
      sql: 'UPDATE work_orders SET order_number=? WHERE id=?',
      args: [orderNumber, newId.toString()]
    });

    // Push server-to-server al tecnico de esta orden
    {
      await sendPushToTechnician(
        Number(technician_id),
        newId.toString(),
        orderNumber,
        clientName
      );
    }

    // Push para técnicos adicionales (is_secondary=1)
    // body.extra_technician_ids es un array de IDs enviado desde TecnicosTab
    const extraIds: number[] = Array.isArray(body.extra_technician_ids)
      ? body.extra_technician_ids.map(Number).filter((n: number) => !isNaN(n) && n > 0)
      : [];

    for (const extraId of extraIds) {
      // Crear orden secundaria para el técnico adicional
      const secResult = await db.execute({
        sql: `INSERT INTO work_orders
                (technician_id, client_id, task_type, task_description,
                 priority, scheduled_date, scheduled_time, notes, created_by, status, is_secondary, foto_referencia)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 1, ?)`,
        args: [
          extraId, client_id, task_type,
          task_description || '', priority || 'normal',
          scheduled_date || '', scheduled_time || '',
          notes || '', created_by || 'Ana Maria Ibarguen',
          foto_referencia || ''
        ]
      });
      const secId = secResult.lastInsertRowid ?? BigInt(0);
      const secNumber = buildOrderNumber(secId);
      await db.execute({
        sql: 'UPDATE work_orders SET order_number=? WHERE id=?',
        args: [secNumber, secId.toString()]
      });
      // Push al técnico secundario con su propia orden
      await sendPushToTechnician(extraId, secId.toString(), secNumber, clientName);
    }

    await avisar(titulo, detalle);
    return NextResponse.json({
      id: newId.toString(),
      order_number: orderNumber,
      message: 'Orden creada exitosamente'
    }, { status: 201 });

  } catch (e) {
    console.error('[POST /api/work-orders]', e);
    return NextResponse.json({ error: 'Error al crear orden' }, { status: 500 });
  }
}
