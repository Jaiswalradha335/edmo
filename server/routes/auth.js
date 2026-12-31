import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, signToken } from '../middleware/auth.js';
import { logAudit } from '../services/auditService.js';

export function createAuthRouter(db) {
  const router = Router();

  router.post('/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!email || !password) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Email and password are required.',
      });
    }

    const user = db
      .prepare('SELECT id, name, email, password_hash, role, department, created_at FROM users WHERE email = ?')
      .get(email);

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      createdAt: user.created_at,
    };

    const token = signToken(safeUser);

    logAudit(db, {
      user: safeUser,
      action: 'USER_LOGIN',
      entityType: 'user',
      entityId: safeUser.id,
      details: { email: safeUser.email, role: safeUser.role },
    });

    return res.json({ token, user: safeUser });
  });

  router.post('/logout', requireAuth(db), (req, res) => {
    logAudit(db, {
      user: req.user,
      action: 'USER_LOGOUT',
      entityType: 'user',
      entityId: req.user.id,
      details: { email: req.user.email },
    });
    return res.json({ ok: true, message: 'Logged out successfully.' });
  });

  router.get('/me', requireAuth(db), (req, res) => {
    return res.json({
      user: {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        department: req.user.department,
        createdAt: req.user.created_at,
      },
    });
  });

  return router;
}
