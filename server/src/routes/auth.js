import { Router } from 'express';
import db from '../db.js';
import { signToken, checkPassword, hashPassword, authRequired, requireTeacher } from '../auth.js';

const router = Router();

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'البريد وكلمة المرور مطلوبان' });
  const user = await db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
  if (!user || !user.active || !checkPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
  }
  const token = signToken(user);
  res.json({
    token,
    user: { id: user.id, email: user.email, display_name: user.display_name, role: user.role, class_id: user.class_id },
  });
});

// Student self-registration: name required, everything else optional
router.post('/register', async (req, res) => {
  const { display_name, email, password, class_name } = req.body || {};
  const name = String(display_name || '').trim();
  if (!name) return res.status(400).json({ error: 'الاسم مطلوب' });

  let em = String(email || '').trim().toLowerCase();
  if (em && !em.includes('@')) em = '';
  if (!em) em = `guest_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@students.local`;
  if (await db.prepare('SELECT id FROM users WHERE email=?').get(em)) {
    return res.status(400).json({ error: 'البريد مستخدم مسبقًا، جرّبي اسمًا آخر' });
  }

  const pw = password && String(password).length >= 6 ? String(password) : '123456';

  let classId = null;
  if (class_name) {
    classId = (await db.prepare('SELECT id FROM classes WHERE name=?').get(String(class_name).trim()))?.id || null;
  }
  if (!classId) classId = (await db.prepare('SELECT id FROM classes ORDER BY id LIMIT 1').get())?.id || null;

  const info = await db.prepare("INSERT INTO users (email, password_hash, display_name, role, class_id) VALUES (?, ?, ?, 'student', ?)")
    .run(em, hashPassword(pw), name, classId);
  const user = { id: info.lastInsertRowid, email: em, display_name: name, role: 'student', class_id: classId };
  res.json({ token: signToken(user), user, login: { email: em, password: pw } });
});

router.get('/me', authRequired, async (req, res) => {
  const className = req.user.class_id
    ? (await db.prepare('SELECT name FROM classes WHERE id=?').get(req.user.class_id))?.name
    : null;
  res.json({ ...req.user, class_name: className });
});

router.post('/change-password', authRequired, async (req, res) => {
  const { current, next } = req.body || {};
  const user = await db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!checkPassword(current || '', user.password_hash)) {
    return res.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة' });
  }
  if (!next || next.length < 6) return res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل' });
  await db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(next), user.id);
  res.json({ ok: true });
});

// Teacher resets a student password
router.post('/reset-password/:userId', authRequired, requireTeacher, async (req, res) => {
  const { password } = req.body || {};
  if (!password || password.length < 6) return res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' });
  const target = await db.prepare('SELECT role FROM users WHERE id=?').get(req.params.userId);
  if (!target) return res.status(404).json({ error: 'المستخدمة غير موجودة' });
  await db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(password), req.params.userId);
  res.json({ ok: true });
});

export default router;
