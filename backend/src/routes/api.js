const express = require('express');
const ExcelJS = require('exceljs');
const { z } = require('zod');
const crypto = require('crypto');

const { parseTireText } = require('../parser');

const router = express.Router();

function ensureGuestKey(req) {
  if (req.session.userId) return null;
  if (!req.session.guestKey) {
    req.session.guestKey = crypto.randomBytes(16).toString('hex');
  }
  return req.session.guestKey;
}

function ownerWhere(req) {
  if (req.session.userId) return { sql: 'user_id=?', params: [req.session.userId] };
  const guestKey = ensureGuestKey(req);
  return { sql: 'guest_key=?', params: [guestKey] };
}

async function getOrCreateDefaultWarehouse(req) {
  const ow = ownerWhere(req);
  const [rows] = await req.db.execute(`SELECT id, name FROM warehouses WHERE ${ow.sql} ORDER BY id ASC LIMIT 1`, ow.params);
  if (rows.length) return rows[0];

  const name = 'Warehouse 1';
  if (req.session.userId) {
    const [r] = await req.db.execute('INSERT INTO warehouses (user_id, guest_key, name) VALUES (?, NULL, ?)', [req.session.userId, name]);
    return { id: r.insertId, name };
  }
  const guestKey = ensureGuestKey(req);
  const [r] = await req.db.execute('INSERT INTO warehouses (user_id, guest_key, name) VALUES (NULL, ?, ?)', [guestKey, name]);
  return { id: r.insertId, name };
}

async function getKnownBrands(req) {
  const ow = ownerWhere(req);
  const [rows] = await req.db.execute(`SELECT name FROM brands WHERE ${ow.sql} ORDER BY name ASC`, ow.params);
  const defaults = [
    'Michelin','Pirelli','Goodyear','Continental','Bridgestone','Hankook','Dunlop','Nokian','Kumho','Yokohama','Firestone',
    'BFGoodrich','Toyo','Falken','Vredestein','Cooper','General','Uniroyal','Sava','Fulda','Barum'
  ];
  const set = new Set(defaults.map((x) => x));
  rows.forEach((r) => set.add(r.name));
  return Array.from(set);
}

async function upsertSession(req, sessionName, warehouseId) {
  const ow = ownerWhere(req);

  const [existing] = await req.db.execute(
    `SELECT id FROM sessions WHERE ${ow.sql} AND warehouse_id=? AND name=? LIMIT 1`,
    [...ow.params, warehouseId, sessionName]
  );
  if (existing.length) return existing[0].id;

  if (req.session.userId) {
    const [r] = await req.db.execute(
      'INSERT INTO sessions (user_id, guest_key, warehouse_id, name) VALUES (?, NULL, ?, ?)',
      [req.session.userId, warehouseId, sessionName]
    );
    return r.insertId;
  }
  const guestKey = ensureGuestKey(req);
  const [r] = await req.db.execute(
    'INSERT INTO sessions (user_id, guest_key, warehouse_id, name) VALUES (NULL, ?, ?, ?)',
    [guestKey, warehouseId, sessionName]
  );
  return r.insertId;
}

router.get('/health', async (req, res) => {
  await getOrCreateDefaultWarehouse(req);
  res.json({ ok: true });
});

router.post('/parse', async (req, res, next) => {
  try {
    const schema = z.object({
      raw: z.string().min(1),
      sessionName: z.string().min(1),
      warehouseId: z.number().int().optional(),
    });
    const { raw, sessionName, warehouseId } = schema.parse(req.body);

    const wh = warehouseId ? { id: warehouseId, name: null } : await getOrCreateDefaultWarehouse(req);
    const knownBrands = await getKnownBrands(req);

    const parsed = parseTireText(raw, { knownBrands, defaultWarehouse: wh.name || 'Warehouse 1' });

    // If user selected a warehouse, override all rows to that warehouse.
    // If input contains Warehouse headings, parser will set per-row warehouse.
    const rowsWithWarehouse = parsed.rows.map((r) => ({ ...r, warehouse: wh.name || r.warehouse }));

    // Save session + items
    const sessionId = await upsertSession(req, sessionName, wh.id);

    // Replace existing items (simpler + more believable for uni)
    await req.db.execute('DELETE FROM session_items WHERE session_id=?', [sessionId]);

    // Store the pasted unload quantity as truck_quantity, and default warehouse quantity to 0.
    for (const r of rowsWithWarehouse) {
      const truckQty = Number(r.quantity) || 0;
      await req.db.execute(
        'INSERT INTO session_items (session_id, brand, size, extra_info, truck_quantity, quantity) VALUES (?, ?, ?, ?, ?, 0)',
        [sessionId, r.brand, r.size, r.extra_info || '', truckQty]
      );
    }

    // Return rows with generated ids (use DB ids)
    const [items] = await req.db.execute(
      'SELECT id, brand, size, extra_info, truck_quantity, quantity FROM session_items WHERE session_id=? ORDER BY id ASC',
      [sessionId]
    );

    res.json({
      ok: true,
      sessionId,
      warehouseId: wh.id,
      rows: items,
      warnings: parsed.warnings,
      corrections: parsed.corrections,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/update', async (req, res, next) => {
  try {
    const schema = z.object({
      sessionName: z.string().min(1),
      row: z.object({
        id: z.union([z.number().int(), z.string()]),
        brand: z.string().optional(),
        size: z.string().optional(),
        extra_info: z.string().optional(),
        quantity: z.number().int().min(0),
        truck_quantity: z.number().int().min(0).optional(),
      }),
      warehouseId: z.number().int().optional(),
    });
    const { sessionName, row, warehouseId } = schema.parse(req.body);

    const wh = warehouseId ? { id: warehouseId } : await getOrCreateDefaultWarehouse(req);
    const sessionId = await upsertSession(req, sessionName, wh.id);

    // Upsert item by id if numeric, else match by brand+size
    const numericId = typeof row.id === 'number' || String(row.id).match(/^\d+$/);

    if (numericId) {
      await req.db.execute(
        'UPDATE session_items SET quantity=?, truck_quantity=COALESCE(?, truck_quantity), brand=COALESCE(?, brand), size=COALESCE(?, size), extra_info=COALESCE(?, extra_info) WHERE id=? AND session_id=?',
        [row.quantity, typeof row.truck_quantity === 'number' ? row.truck_quantity : null, row.brand || null, row.size || null, row.extra_info || null, Number(row.id), sessionId]
      );
    } else {
      // fallback
      await req.db.execute(
        'UPDATE session_items SET quantity=? WHERE session_id=? AND brand=? AND size=? LIMIT 1',
        [row.quantity, sessionId, row.brand || 'Unknown', row.size || 'N/A']
      );
    }

    // Audit log delta (optional, we don't know delta, so just log set as delta=0)
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/save', async (req, res, next) => {
  try {
    const schema = z.object({
      sessionName: z.string().min(1),
      rows: z.array(
        z.object({
          id: z.any(),
          brand: z.string(),
          size: z.string(),
          extra_info: z.string().optional(),
          truck_quantity: z.number().int().min(0).optional(),
          quantity: z.number().int().min(0),
        })
      ),
      warehouseId: z.number().int().optional(),
    });
    const { sessionName, rows, warehouseId } = schema.parse(req.body);

    const wh = warehouseId ? { id: warehouseId } : await getOrCreateDefaultWarehouse(req);
    const sessionId = await upsertSession(req, sessionName, wh.id);

    await req.db.execute('DELETE FROM session_items WHERE session_id=?', [sessionId]);
    for (const r of rows) {
      await req.db.execute(
        'INSERT INTO session_items (session_id, brand, size, extra_info, truck_quantity, quantity) VALUES (?, ?, ?, ?, ?, ?)',
        [sessionId, r.brand, r.size, r.extra_info || '', Number(r.truck_quantity) || 0, r.quantity]
      );
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/export.xlsx', async (req, res, next) => {
  try {
    const schema = z.object({
      sessionName: z.string().min(1),
      warehouseId: z.string().optional(),
    });
    const { sessionName, warehouseId } = schema.parse(req.query);

    const wh = warehouseId ? { id: Number(warehouseId) } : await getOrCreateDefaultWarehouse(req);
    const sessionId = await upsertSession(req, sessionName, wh.id);

    const [items] = await req.db.execute(
      'SELECT brand, size, extra_info, truck_quantity, quantity FROM session_items WHERE session_id=? ORDER BY brand ASC, size ASC',
      [sessionId]
    );

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('TireFlow Export');

    sheet.columns = [
      { header: 'Brand', key: 'brand', width: 22 },
      { header: 'Size', key: 'size', width: 14 },
      { header: 'Extra Info', key: 'extra_info', width: 22 },
      { header: 'Truck Qty', key: 'truck_quantity', width: 10 },
      { header: 'Warehouse Qty', key: 'quantity', width: 14 },
    ];

    sheet.addRows(items);
    sheet.getRow(1).font = { bold: true };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${sessionName.replace(/[^a-z0-9-_ ]/gi, '').slice(0, 40) || 'tireflow'}-export.xlsx"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
