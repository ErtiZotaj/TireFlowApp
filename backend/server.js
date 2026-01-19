require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const morgan = require('morgan');
const cors = require('cors');

const { initDb } = require('./src/db');
const authRoutes = require('./src/routes/auth');
const apiRoutes = require('./src/routes/api');
const warehouseRoutes = require('./src/routes/warehouses');
const brandRoutes = require('./src/routes/brands');

const app = express();

// Basic hardening (keep it simple for class)
app.use(helmet({ contentSecurityPolicy: false }));
app.use(morgan('dev'));
app.use(express.json({ limit: '1mb' }));

// CORS (frontend on 5173, backend on 3000)
app.use(
  cors({
    origin: 'http://localhost:5173',
    credentials: true,
  })
);

app.use(
  session({
    name: 'tireflow.sid',
    secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
    resave: false,
    saveUninitialized: false, // better than true
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: false, // set true behind HTTPS
    },
  })
);

// --- DB: init ONCE and reuse ---
let db;

async function bootDb() {
  db = await initDb();
  console.log('✅ DB initialized');
}

// Attach DB to every request (reused instance)
app.use((req, res, next) => {
  if (!db) {
    return res.status(503).json({ ok: false, error: 'DB not ready yet' });
  }
  req.db = db;
  next();
});

// Health check: confirms DB + tells you the real error if it fails
app.get('/api/health/db', async (req, res, next) => {
  try {
    // Works for mysql2 pools: pool.query returns a promise
    const [rows] = await req.db.query('SELECT 1 AS ok');
    res.json({ ok: true, rows });
  } catch (err) {
    next(err);
  }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api', apiRoutes);
app.use('/api', warehouseRoutes);
app.use('/api', brandRoutes);

// Optional: serve built frontend (only if you build it into ../frontend)
// If you're using Vite dev server on 5173, you can comment this out safely.
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

app.get('/', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

// Error handler (show real message during dev)
app.use((err, req, res, next) => {
  console.error('🔥 ERROR:', err);
  const status = err.status || 500;
  res.status(status).json({
    ok: false,
    error: err.message || 'Server error',
  });
});

const port = Number(process.env.PORT || 3000);

bootDb()
  .then(() => {
    app.listen(port, () => {
      console.log(`TireFlow running on http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error('❌ Failed to initialize DB:', err);
    process.exit(1);
  });
