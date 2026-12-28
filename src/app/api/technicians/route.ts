import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { avisar, movimiento, quienOficina, sinSesion } from '@/lib/movimientos-server';

export async function GET() {
  try {
    const db = getDb();
    const result = await db.execute(
      'SELECT * FROM technicians ORDER BY name ASC'
    );
    return NextResponse.json({ technicians: result.rows });
  } catch (e) {
    console.error('[GET /api/technicians]', e);
    return NextResponse.json({ error: 'Error al obtener técnicos' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const quien = await quienOficina();
    if (!quien) return sinSesion();
    // Validar Content-Type
    const ct = req.headers.get('content-type')
    if (!ct?.includes('application/json')) {
      return NextResponse.json({ error: 'Content-Type debe ser application/json' }, { status: 415 })
    }

    const db = getDb();
    const body = await req.json();
    const {
      name, cedula, phone, cellphone, email,
      photo_url, role, specialty, status, notes
    } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
    }

    const [result] = await db.batch([{
      sql: `INSERT INTO technicians
              (name, cedula, phone, cellphone, email, photo_url, role, specialty, status, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        name.trim(),
        cedula || '',
        phone || '',
        cellphone || '',
        email || '',
        photo_url || '',
        role || 'Técnico',
        specialty || '',
        status || 'active',
        notes || ''
      ]
    }, movimiento({ categoria: 'tecnicos', accion: 'tecnico_creado', titulo: 'Técnico nuevo', detalle: name.trim(), quien, ref: 'nuevo' })], 'write');
    await avisar('Técnico nuevo', name.trim());

    return NextResponse.json({
      id: result.lastInsertRowid?.toString() ?? '0',
      message: 'Técnico creado exitosamente'
    }, { status: 201 });
  } catch (e) {
    console.error('[POST /api/technicians]', e);
    return NextResponse.json({ error: 'Error al crear técnico' }, { status: 500 });
  }
}
