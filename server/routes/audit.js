import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { formatAuditRow } from '../services/auditService.js';

export function createAuditRouter(db) {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req, res) => {
    const conditions = [];
    const params = [];

    if (req.query.search) {
      const q = `%${String(req.query.search).trim()}%`;
      conditions.push(
        '(al.action LIKE ? OR al.user_name LIKE ? OR al.user_email LIKE ? OR al.details_json LIKE ? OR c.name LIKE ?)'
      );
      params.push(q, q, q, q, q);
    }
    if (req.query.action) {
      conditions.push('al.action = ?');
      params.push(String(req.query.action).trim());
    }
    if (req.query.userId) {
      conditions.push('al.user_id = ?');
      params.push(Number(req.query.userId));
    }
    if (req.query.campaignId) {
      conditions.push('al.campaign_id = ?');
      params.push(Number(req.query.campaignId));
    }
    if (req.query.from) {
      conditions.push('date(al.created_at) >= date(?)');
      params.push(String(req.query.from));
    }
    if (req.query.to) {
      conditions.push('date(al.created_at) <= date(?)');
      params.push(String(req.query.to));
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = db
      .prepare(`
        SELECT al.*, c.name AS campaign_name
        FROM audit_logs al
        LEFT JOIN campaigns c ON c.id = al.campaign_id
        ${where}
        ORDER BY al.created_at DESC, al.id DESC
        LIMIT ?
      `)
      .all(...params, limit);

    const actions = db
      .prepare('SELECT DISTINCT action FROM audit_logs ORDER BY action ASC')
      .all()
      .map((r) => r.action);

    const users = db
      .prepare('SELECT id, name, email, role FROM users ORDER BY name ASC')
      .all();

    return res.json({
      logs: rows.map(formatAuditRow),
      filters: { actions, users },
    });
  });

  return router;
}
