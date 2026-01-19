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

router.get('/brands', async (req, res, next) => {
  try {
    const ow = ownerWhere(req);
    const [rows] = await req.db.execute(`SELECT id, name FROM brands WHERE ${ow.sql} ORDER BY name ASC`, ow.params);
    res.json({ ok: true, brands: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/brands', async (req, res, next) => {
  try {
    const schema = z.object({ name: z.string().min(1).max(200) });
    const { name } = schema.parse(req.body);

    if (req.session.userId) {
      const [r] = await req.db.execute('INSERT INTO brands (user_id, guest_key, name) VALUES (?, NULL, ?)', [req.session.userId, name]);
      return res.json({ ok: true, brand: { id: r.insertId, name } });
    }

    const guestKey = ensureGuestKey(req);
    const [r] = await req.db.execute('INSERT INTO brands (user_id, guest_key, name) VALUES (NULL, ?, ?)', [guestKey, name]);
    return res.json({ ok: true, brand: { id: r.insertId, name } });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Brand already exists.' });
    }
    next(err);
  }
});

module.exports = router;
