import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getGeneratorStatus } from '../services/ai/index.js';
import { logAudit } from '../services/auditService.js';

export function createSettingsRouter(db) {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req, res) => {
    const channels = db
      .prepare('SELECT * FROM channel_configs ORDER BY is_paid DESC, rowid ASC')
      .all()
      .map((ch) => ({
        channelId: ch.channel_id,
        channelName: ch.channel_name,
        category: ch.category,
        isPaid: Number(ch.is_paid) === 1,
        costPerRegistration: Number(ch.cost_per_registration),
        defaultShare: Number(ch.default_share),
        description: ch.description,
        updatedAt: ch.updated_at,
      }));

    return res.json({
      ai: getGeneratorStatus(),
      channels,
    });
  });

  router.put('/channels/:channelId', requireRole('MARKETING'), (req, res) => {
    const channelId = String(req.params.channelId);
    const ch = db.prepare('SELECT * FROM channel_configs WHERE channel_id = ?').get(channelId);
    if (!ch) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Channel configuration not found.' });
    }
    if (Number(ch.is_paid) !== 1) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Organic and owned channels must keep a $0 paid cost per registration.',
      });
    }

    const cpr = Number(req.body?.costPerRegistration);
    if (Number.isNaN(cpr) || cpr <= 0 || cpr > 10000) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Cost per registration must be a positive number between 1 and 10,000.',
      });
    }

    db.prepare(`
      UPDATE channel_configs
      SET cost_per_registration = ?, updated_at = datetime('now')
      WHERE channel_id = ?
    `).run(cpr, channelId);

    logAudit(db, {
      user: req.user,
      action: 'CHANNEL_COST_UPDATED',
      entityType: 'channel_config',
      entityId: channelId,
      details: {
        channelName: ch.channel_name,
        previousCpr: Number(ch.cost_per_registration),
        newCpr: cpr,
      },
    });

    const updated = db.prepare('SELECT * FROM channel_configs WHERE channel_id = ?').get(channelId);
    return res.json({
      channel: {
        channelId: updated.channel_id,
        channelName: updated.channel_name,
        category: updated.category,
        isPaid: Number(updated.is_paid) === 1,
        costPerRegistration: Number(updated.cost_per_registration),
        defaultShare: Number(updated.default_share),
        description: updated.description,
        updatedAt: updated.updated_at,
      },
    });
  });

  return router;
}
