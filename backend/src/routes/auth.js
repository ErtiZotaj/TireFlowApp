const express = require('express');
const bcrypt = require('bcrypt');
const { z } = require('zod');

const router = express.Router();

function setUserSession(req, user) {
  req.session.userId = user.id;
  req.session.guestKey = null;
}

router.post('/register', async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(6),
    });
    const { email, password } = schema.parse(req.body);

    const hash = await bcrypt.hash(password, 10);

    const [r] = await req.db.execute(
      'INSERT INTO users (email, password_hash, is_admin) VALUES (?, ?, 0)',
      [email.toLowerCase(), hash]
    );

    setUserSession(req, { id: r.insertId });
    return res.json({ ok: true });
  } catch (err) {
    // Duplicate email
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Email already registered.' });
    }
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const { email, password } = schema.parse(req.body);

    const [rows] = await req.db.execute('SELECT id, password_hash, is_admin FROM users WHERE email=?', [email.toLowerCase()]);
    if (!rows.length) return res.status(401).json({ ok: false, error: 'Invalid email or password.' });

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ ok: false, error: 'Invalid email or password.' });

    setUserSession(req, user);
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

router.get('/me', async (req, res) => {
  if (!req.session.userId) {
    return res.json({ ok: true, user: null, guest: true });
  }
  const [rows] = await req.db.execute('SELECT id, email, is_admin, created_at FROM users WHERE id=?', [req.session.userId]);
  return res.json({ ok: true, user: rows[0] || null, guest: false });
});

module.exports = router;
