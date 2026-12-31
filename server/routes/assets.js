import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getContentGenerator } from '../services/ai/index.js';
import { logAudit } from '../services/auditService.js';
import { formatAssetRow, validateAssetCompliance } from '../services/complianceEngine.js';

export function createAssetsRouter(db) {
  const router = Router();
  router.use(requireAuth(db));

  // List assets (optional filters)
  router.get('/', (req, res) => {
    const conditions = [];
    const params = [];

    if (req.query.campaignId) {
      conditions.push('a.campaign_id = ?');
      params.push(Number(req.query.campaignId));
    }
    if (req.query.status) {
      conditions.push('a.status = ?');
      params.push(String(req.query.status).toUpperCase());
    }
    if (req.query.assetType) {
      conditions.push('a.asset_type = ?');
      params.push(String(req.query.assetType).toUpperCase());
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(`
        SELECT
          a.*,
          c.name AS campaign_name,
          c.status AS campaign_status,
          u.name AS approved_by_name
        FROM campaign_assets a
        JOIN campaigns c ON c.id = a.campaign_id
        LEFT JOIN users u ON u.id = a.approved_by
        ${where}
        ORDER BY a.updated_at DESC, a.id DESC
      `)
      .all(...params);

    return res.json({ assets: rows.map(formatAssetRow) });
  });

  // Get single asset with approval history
  router.get('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid asset ID.' });
    }
    const row = db
      .prepare(`
        SELECT
          a.*,
          c.name AS campaign_name,
          c.status AS campaign_status,
          u.name AS approved_by_name
        FROM campaign_assets a
        JOIN campaigns c ON c.id = a.campaign_id
        LEFT JOIN users u ON u.id = a.approved_by
        WHERE a.id = ?
      `)
      .get(id);

    if (!row) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Asset not found.' });
    }

    const approvals = db
      .prepare(`
        SELECT ap.*, u.name AS user_name, u.email AS user_email, u.role AS user_role
        FROM asset_approvals ap
        LEFT JOIN users u ON u.id = ap.user_id
        WHERE ap.asset_id = ?
        ORDER BY ap.created_at DESC, ap.id DESC
      `)
      .all(id)
      .map((ap) => ({
        id: ap.id,
        decision: ap.decision,
        reason: ap.reason,
        userName: ap.user_name,
        userEmail: ap.user_email,
        userRole: ap.user_role,
        createdAt: ap.created_at,
      }));

    return res.json({ asset: formatAssetRow(row), approvals });
  });

  // Live server-side compliance validation check
  router.post('/:id/validate', (req, res) => {
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM campaign_assets WHERE id = ?').get(id);
    if (!row) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Asset not found.' });
    }

    const contentToCheck = req.body?.content && typeof req.body.content === 'object'
      ? req.body.content
      : row.content_json;

    const result = validateAssetCompliance({
      assetType: row.asset_type,
      channelId: row.channel_id,
      content: contentToCheck,
    });

    return res.json(result);
  });

  // Edit asset content (invalidates existing approval and forces reapproval!)
  router.put('/:id', requireRole('MARKETING'), (req, res) => {
    const id = Number(req.params.id);
    const content = req.body?.content;
    if (!content || typeof content !== 'object' || Array.isArray(content)) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'A valid "content" object is required.',
      });
    }

    const row = db.prepare('SELECT * FROM campaign_assets WHERE id = ?').get(id);
    if (!row) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Asset not found.' });
    }

    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(row.campaign_id);
    if (campaign?.status === 'LAUNCHED') {
      return res.status(409).json({
        error: 'CAMPAIGN_LAUNCHED',
        message: 'Cannot edit assets of a launched campaign.',
      });
    }

    const validation = validateAssetCompliance({
      assetType: row.asset_type,
      channelId: row.channel_id,
      content,
    });

    const wasApproved = row.status === 'APPROVED';
    const nextStatus = validation.isValid ? 'DRAFT' : 'NEEDS_CHANGES';

    db.transaction(() => {
      db.prepare(`
        UPDATE campaign_assets
        SET content_json = ?,
            status = ?,
            validation_errors_json = ?,
            is_valid = ?,
            version = version + 1,
            approved_at = NULL,
            approved_by = NULL,
            updated_at = datetime('now')
        WHERE id = ?
      `).run(
        JSON.stringify(content),
        nextStatus,
        JSON.stringify(validation.errors),
        validation.isValid ? 1 : 0,
        id
      );

      db.prepare("UPDATE campaigns SET updated_at = datetime('now') WHERE id = ?").run(
        row.campaign_id
      );

      if (wasApproved) {
        db.prepare(`
          INSERT INTO asset_approvals (asset_id, campaign_id, user_id, decision, reason, compliance_snapshot_json)
          VALUES (?, ?, ?, 'INVALIDATED', 'Approved asset was edited and requires reapproval.', ?)
        `).run(id, row.campaign_id, req.user.id, JSON.stringify(validation.errors));
      }

      logAudit(db, {
        user: req.user,
        action: 'ASSET_EDITED',
        campaignId: row.campaign_id,
        entityType: 'asset',
        entityId: id,
        details: {
          assetTitle: row.title,
          channelName: row.channel_name,
          approvalInvalidated: wasApproved,
          isValid: validation.isValid,
          errorCount: validation.errors.length,
        },
      });
    });

    const updated = db
      .prepare(`
        SELECT a.*, c.name AS campaign_name, c.status AS campaign_status, u.name AS approved_by_name
        FROM campaign_assets a
        JOIN campaigns c ON c.id = a.campaign_id
        LEFT JOIN users u ON u.id = a.approved_by
        WHERE a.id = ?
      `)
      .get(id);

    return res.json({
      asset: formatAssetRow(updated),
      approvalInvalidated: wasApproved,
      validation,
    });
  });

  // Regenerate a single asset (never auto-approves!)
  router.post('/:id/regenerate', requireRole('MARKETING'), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const row = db.prepare('SELECT * FROM campaign_assets WHERE id = ?').get(id);
      if (!row) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Asset not found.' });
      }

      const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(row.campaign_id);
      if (campaign?.status === 'LAUNCHED') {
        return res.status(409).json({
          error: 'CAMPAIGN_LAUNCHED',
          message: 'Cannot regenerate assets for a launched campaign.',
        });
      }

      const brief = db.prepare('SELECT * FROM event_briefs WHERE id = ?').get(campaign.brief_id);
      const generator = getContentGenerator(req.body?.provider || campaign.ai_provider);
      const seed = Number(row.version) || 1;

      let newContent;
      if (row.asset_type === 'AD_COPY') {
        const rec = db
          .prepare('SELECT * FROM campaign_recommendations WHERE campaign_id = ? AND channel_id = ?')
          .get(row.campaign_id, row.channel_id);
        newContent = await generator.generateAdCopy(
          brief,
          rec || { channel_id: row.channel_id, channel_name: row.channel_name },
          seed
        );
      } else if (row.asset_type === 'LANDING_PAGE') {
        newContent = await generator.generateLandingPage(brief, seed);
      } else {
        newContent = await generator.generateRegistrationForm(brief, seed);
      }

      const validation = validateAssetCompliance({
        assetType: row.asset_type,
        channelId: row.channel_id,
        content: newContent,
      });

      const wasApproved = row.status === 'APPROVED';
      const nextStatus = validation.isValid ? 'DRAFT' : 'NEEDS_CHANGES';

      db.transaction(() => {
        db.prepare(`
          UPDATE campaign_assets
          SET content_json = ?,
              status = ?,
              validation_errors_json = ?,
              is_valid = ?,
              generation_provider = ?,
              version = version + 1,
              approved_at = NULL,
              approved_by = NULL,
              updated_at = datetime('now')
          WHERE id = ?
        `).run(
          JSON.stringify(newContent),
          nextStatus,
          JSON.stringify(validation.errors),
          validation.isValid ? 1 : 0,
          generator.providerName,
          id
        );

        db.prepare("UPDATE campaigns SET updated_at = datetime('now') WHERE id = ?").run(
          row.campaign_id
        );

        if (wasApproved) {
          db.prepare(`
            INSERT INTO asset_approvals (asset_id, campaign_id, user_id, decision, reason, compliance_snapshot_json)
            VALUES (?, ?, ?, 'INVALIDATED', 'Asset regenerated; requires reapproval.', ?)
          `).run(id, row.campaign_id, req.user.id, JSON.stringify(validation.errors));
        }

        logAudit(db, {
          user: req.user,
          action: 'ASSET_REGENERATED',
          campaignId: row.campaign_id,
          entityType: 'asset',
          entityId: id,
          details: {
            assetTitle: row.title,
            channelName: row.channel_name,
            provider: generator.providerName,
            newVersion: Number(row.version) + 1,
            approvalInvalidated: wasApproved,
          },
        });
      });

      const updated = db
        .prepare(`
          SELECT a.*, c.name AS campaign_name, c.status AS campaign_status, u.name AS approved_by_name
          FROM campaign_assets a
          JOIN campaigns c ON c.id = a.campaign_id
          LEFT JOIN users u ON u.id = a.approved_by
          WHERE a.id = ?
        `)
        .get(id);

      return res.json({
        asset: formatAssetRow(updated),
        validation,
      });
    } catch (err) {
      return next(err);
    }
  });

  // Approve an individual asset (always re-runs compliance checks on the server)
  router.post('/:id/approve', requireRole('MARKETING'), (req, res) => {
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM campaign_assets WHERE id = ?').get(id);
    if (!row) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Asset not found.' });
    }

    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(row.campaign_id);
    if (campaign?.status === 'LAUNCHED') {
      return res.status(409).json({
        error: 'CAMPAIGN_LAUNCHED',
        message: 'Campaign is already launched.',
      });
    }

    // Re-validate stored DB content strictly on the server — ignore any client validation flags
    const validation = validateAssetCompliance(row);

    if (!validation.isValid) {
      db.transaction(() => {
        db.prepare(`
          UPDATE campaign_assets
          SET status = 'NEEDS_CHANGES',
              validation_errors_json = ?,
              is_valid = 0,
              approved_at = NULL,
              approved_by = NULL,
              updated_at = datetime('now')
          WHERE id = ?
        `).run(JSON.stringify(validation.errors), id);

        db.prepare(`
          INSERT INTO asset_approvals (asset_id, campaign_id, user_id, decision, reason, compliance_snapshot_json)
          VALUES (?, ?, ?, 'REJECTED', 'Blocked by server-side compliance validation.', ?)
        `).run(id, row.campaign_id, req.user.id, JSON.stringify(validation.errors));
      });

      const blocked = db
        .prepare(`
          SELECT a.*, c.name AS campaign_name, c.status AS campaign_status, u.name AS approved_by_name
          FROM campaign_assets a
          JOIN campaigns c ON c.id = a.campaign_id
          LEFT JOIN users u ON u.id = a.approved_by
          WHERE a.id = ?
        `)
        .get(id);

      return res.status(422).json({
        error: 'COMPLIANCE_VALIDATION_FAILED',
        message: `Approval blocked: ${validation.errors.length} compliance error${validation.errors.length === 1 ? '' : 's'} must be resolved first.`,
        validationErrors: validation.errors,
        asset: formatAssetRow(blocked),
      });
    }

    db.transaction(() => {
      db.prepare(`
        UPDATE campaign_assets
        SET status = 'APPROVED',
            validation_errors_json = '[]',
            is_valid = 1,
            approved_at = datetime('now'),
            approved_by = ?,
            updated_at = datetime('now')
        WHERE id = ?
      `).run(req.user.id, id);

      db.prepare("UPDATE campaigns SET updated_at = datetime('now') WHERE id = ?").run(
        row.campaign_id
      );

      db.prepare(`
        INSERT INTO asset_approvals (asset_id, campaign_id, user_id, decision, reason, compliance_snapshot_json)
        VALUES (?, ?, ?, 'APPROVED', 'Passed all server-side compliance checks.', '[]')
      `).run(id, row.campaign_id, req.user.id);

      logAudit(db, {
        user: req.user,
        action: 'ASSET_APPROVED',
        campaignId: row.campaign_id,
        entityType: 'asset',
        entityId: id,
        details: {
          assetTitle: row.title,
          channelName: row.channel_name,
          version: row.version,
        },
      });
    });

    const approved = db
      .prepare(`
        SELECT a.*, c.name AS campaign_name, c.status AS campaign_status, u.name AS approved_by_name
        FROM campaign_assets a
        JOIN campaigns c ON c.id = a.campaign_id
        LEFT JOIN users u ON u.id = a.approved_by
        WHERE a.id = ?
      `)
      .get(id);

    return res.json({
      asset: formatAssetRow(approved),
      validation,
    });
  });

  return router;
}
