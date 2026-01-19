const express = require('express');
const { z } = require('zod');
const crypto = require('crypto');

const router = express.Router();

function ensureGuestKey(req) {
  if (req.session.userId) return null;
  if (!req.session.guestKey) req.session.guestKey = crypto.randomBytes(16).toString('hex');
  return req.session.guestKey;
}

function ownerWhere(req) {
  if (req.session.userId) return { sql: 'user_id=?', params: [req.session.userId] };
  return { sql: 'guest_key=?', params: [ensureGuestKey(req)] };
}

router.get('/warehouses', async (req, res, next) => {
  try {
    const ow = ownerWhere(req);
    const [rows] = await req.db.execute(`SELECT id, name, created_at FROM warehouses WHERE ${ow.sql} ORDER BY id ASC`, ow.params);
    if (!rows.length) {
      // auto create default
      if (req.session.userId) {
        await req.db.execute('INSERT INTO warehouses (user_id, guest_key, name) VALUES (?, NULL, ?)', [req.session.userId, 'Warehouse 1']);
      } else {
        await req.db.execute('INSERT INTO warehouses (user_id, guest_key, name) VALUES (NULL, ?, ?)', [ensureGuestKey(req), 'Warehouse 1']);
      }
      const [rows2] = await req.db.execute(`SELECT id, name, created_at FROM warehouses WHERE ${ow.sql} ORDER BY id ASC`, ow.params);
      return res.json({ ok: true, warehouses: rows2 });
    }
    res.json({ ok: true, warehouses: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/warehouses', async (req, res, next) => {
  try {
    const schema = z.object({ name: z.string().min(1).max(100) });
    const { name } = schema.parse(req.body);

    if (req.session.userId) {
      const [r] = await req.db.execute('INSERT INTO warehouses (user_id, guest_key, name) VALUES (?, NULL, ?)', [req.session.userId, name]);
      return res.json({ ok: true, warehouse: { id: r.insertId, name } });
    }

    const guestKey = ensureGuestKey(req);
    const [r] = await req.db.execute('INSERT INTO warehouses (user_id, guest_key, name) VALUES (NULL, ?, ?)', [guestKey, name]);
    return res.json({ ok: true, warehouse: { id: r.insertId, name } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
