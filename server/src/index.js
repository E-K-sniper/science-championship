import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
try { process.loadEnvFile(); } catch {}
import authRoutes from './routes/auth.js';
import contentRoutes, { publicRouter } from './routes/content.js';
import assessmentRoutes from './routes/assessments.js';
import progressRoutes from './routes/progress.js';
import adminRoutes from './routes/admin.js';
import competitionRoutes from './routes/competitions.js';
import db from './db.js';
import { seedIfEmpty } from './seed.js';
import { teacherTokenOk } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;
const isServerless = Boolean(process.env.VERCEL);

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Platform open/close switch (teacher-controlled via settings.platform_open)
let openCache = { v: true, t: 0 };
async function platformOpen() {
  if (Date.now() - openCache.t < 10000) return openCache.v;
  try {
    const r = await db.prepare("SELECT value FROM settings WHERE key='platform_open'").get();
    let v = true;
    if (r) { try { v = JSON.parse(r.value) !== false; } catch { v = r.value !== 'false'; } }
    openCache = { v, t: Date.now() };
  } catch { openCache = { v: true, t: Date.now() }; }
  return openCache.v;
}

app.use('/api', async (req, res, next) => {
  const p = req.path;
  if (p === '/health' || p === '/public/info' || p.startsWith('/auth')) return next();
  if (!(await platformOpen())) {
    if (teacherTokenOk(req)) return next();
    return res.status(503).json({ error: 'closed', message: 'المنصة مغلقة مؤقتًا' });
  }
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use('/api/public', publicRouter);
app.use('/api/auth', authRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api', contentRoutes);
app.use('/api', progressRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/competitions', competitionRoutes);

// Central error handler (async errors forwarded by express-async-errors)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('API error:', err);
  if (res.headersSent) return;
  res.status(500).json({ error: 'خطأ في الخادم، حاولي مرة أخرى' });
});

// Serve built client in production (skipped on serverless — Vercel CDN serves it)
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (!isServerless && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// Auto-seed on first run (empty database)
await seedIfEmpty();

if (!isServerless) {
  app.listen(PORT, () => {
    console.log(`🚀 Science Championship API running on http://localhost:${PORT}`);
  });
}

export default app;
