import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getContentGenerator } from '../services/ai/index.js';
import { logAudit } from '../services/auditService.js';
import { formatAssetRow, validateAssetCompliance } from '../services/complianceEngine.js';
import {
  calculateEstimatedRegistrations,
  formatRecommendationRow,
  generateRecommendationsForBrief,
  summarizeRecommendations,
} from '../services/recommendationEngine.js';
import { formatBriefRow } from './briefs.js';

function getCampaignFull(db, campaignId) {
  const row = db
    .prepare(`
      SELECT
        c.*,
        u_created.name AS created_by_name,
        u_plan.name AS plan_approved_by_name,
        u_launch.name AS launched_by_name
      FROM campaigns c
      LEFT JOIN users u_created ON u_created.id = c.created_by
      LEFT JOIN users u_plan ON u_plan.id = c.plan_approved_by
      LEFT JOIN users u_launch ON u_launch.id = c.launched_by
      WHERE c.id = ?
    `)
    .get(campaignId);

  if (!row) return null;

  const briefRow = db.prepare('SELECT * FROM event_briefs WHERE id = ?').get(row.brief_id);
  const recRows = db
    .prepare('SELECT * FROM campaign_recommendations WHERE campaign_id = ? ORDER BY is_paid DESC, id ASC')
    .all(campaignId);
  const assetRows = db
    .prepare(`
      SELECT a.*, u.name AS approved_by_name
      FROM campaign_assets a
      LEFT JOIN users u ON u.id = a.approved_by
      WHERE a.campaign_id = ?
      ORDER BY
        CASE a.asset_type
          WHEN 'AD_COPY' THEN 1
          WHEN 'LANDING_PAGE' THEN 2
          WHEN 'REGISTRATION_FORM' THEN 3
        END,
        a.id ASC
    `)
    .all(campaignId);
  const launchRows = db
    .prepare(`
      SELECT l.*, u.name AS launched_by_name
      FROM launch_records l
      LEFT JOIN users u ON u.id = l.launched_by
      WHERE l.campaign_id = ?
      ORDER BY l.is_paid DESC, l.id ASC
    `)
    .all(campaignId);

  const recommendations = recRows.map(formatRecommendationRow);
  const assets = assetRows.map(formatAssetRow);
  const summary = summarizeRecommendations(recommendations, briefRow);

  const requiredAssets = computeRequiredAssetKeys(recommendations);
  const existingKeys = new Set(assets.map((a) => `${a.channelId}:${a.assetType}`));
  const missingAssets = requiredAssets.filter((reqKey) => !existingKeys.has(reqKey.key));

  const assetStats = {
    total: assets.length,
    approved: assets.filter((a) => a.status === 'APPROVED').length,
    pending: assets.filter((a) => a.status !== 'APPROVED').length,
    withErrors: assets.filter((a) => !a.isValid || a.validationErrors.length > 0).length,
    missingRequired: missingAssets.length,
    missingDetails: missingAssets,
  };

  return {
    campaign: {
      id: row.id,
      briefId: row.brief_id,
      name: row.name,
      status: row.status,
      planApprovedAt: row.plan_approved_at,
      planApprovedBy: row.plan_approved_by,
      planApprovedByName: row.plan_approved_by_name,
      launchedAt: row.launched_at,
      launchedBy: row.launched_by,
      launchedByName: row.launched_by_name,
      aiProvider: row.ai_provider,
      createdBy: row.created_by,
      createdByName: row.created_by_name,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    brief: formatBriefRow(briefRow),
    recommendations,
    recommendationSummary: summary,
    assets,
    assetStats,
    launchRecords: launchRows.map((l) => ({
      id: l.id,
      campaignId: l.campaign_id,
      channelId: l.channel_id,
      channelName: l.channel_name,
      isPaid: Number(l.is_paid) === 1,
      allocatedBudget: Number(l.allocated_budget),
      estimatedRegistrations: Number(l.estimated_registrations),
      status: l.status,
      launchedBy: l.launched_by,
      launchedByName: l.launched_by_name,
      launchedAt: l.launched_at,
    })),
  };
}

function computeRequiredAssetKeys(recommendations) {
  const keys = [];
  const selectedPaid = recommendations.filter(
    (r) => Boolean(r.selected) && Boolean(r.isPaid ?? r.is_paid)
  );
  for (const r of selectedPaid) {
    const channelId = r.channelId ?? r.channel_id;
    const channelName = r.channelName ?? r.channel_name;
    keys.push({
      key: `${channelId}:AD_COPY`,
      channelId,
      channelName,
      assetType: 'AD_COPY',
    });
  }
  keys.push({
    key: 'landing_page:LANDING_PAGE',
    channelId: 'landing_page',
    channelName: 'Landing Page',
    assetType: 'LANDING_PAGE',
  });
  keys.push({
    key: 'registration_form:REGISTRATION_FORM',
    channelId: 'registration_form',
    channelName: 'Registration Form',
    assetType: 'REGISTRATION_FORM',
  });
  return keys;
}

export function createCampaignsRouter(db) {
  const router = Router();
  router.use(requireAuth(db));

  // List campaigns with aggregated budget/registration/asset metrics (read-only for both roles)
  router.get('/', (req, res) => {
    const statusFilter = req.query.status ? String(req.query.status).toUpperCase() : null;
    const params = [];
    let where = '';
    if (statusFilter) {
      where = 'WHERE c.status = ?';
      params.push(statusFilter);
    }

    const rows = db
      .prepare(`
        SELECT
          c.*,
          b.event_type, b.program, b.title, b.event_date, b.event_time, b.target_audience,
          b.registration_goal, b.paid_budget,
          u.name AS created_by_name,
          COALESCE((
            SELECT SUM(allocated_budget) FROM campaign_recommendations r
            WHERE r.campaign_id = c.id AND r.selected = 1 AND r.is_paid = 1
          ), 0) AS allocated_budget,
          COALESCE((
            SELECT SUM(estimated_registrations) FROM campaign_recommendations r
            WHERE r.campaign_id = c.id AND r.selected = 1
          ), 0) AS estimated_registrations,
          COALESCE((
            SELECT COUNT(*) FROM campaign_recommendations r
            WHERE r.campaign_id = c.id AND r.selected = 1
          ), 0) AS selected_channels,
          COALESCE((SELECT COUNT(*) FROM campaign_assets a WHERE a.campaign_id = c.id), 0) AS total_assets,
          COALESCE((SELECT COUNT(*) FROM campaign_assets a WHERE a.campaign_id = c.id AND a.status = 'APPROVED'), 0) AS approved_assets,
          COALESCE((SELECT COUNT(*) FROM campaign_assets a WHERE a.campaign_id = c.id AND a.is_valid = 0), 0) AS invalid_assets
        FROM campaigns c
        JOIN event_briefs b ON b.id = c.brief_id
        LEFT JOIN users u ON u.id = c.created_by
        ${where}
        ORDER BY c.updated_at DESC, c.id DESC
      `)
      .all(...params);

    const campaigns = rows.map((r) => ({
      id: r.id,
      briefId: r.brief_id,
      name: r.name,
      status: r.status,
      eventType: r.event_type,
      program: r.program,
      eventDate: r.event_date,
      eventTime: r.event_time,
      targetAudience: r.target_audience,
      registrationGoal: Number(r.registration_goal),
      paidBudget: Number(r.paid_budget),
      allocatedBudget: Number(r.allocated_budget),
      estimatedRegistrations: Number(r.estimated_registrations),
      selectedChannels: Number(r.selected_channels),
      totalAssets: Number(r.total_assets),
      approvedAssets: Number(r.approved_assets),
      invalidAssets: Number(r.invalid_assets),
      planApprovedAt: r.plan_approved_at,
      launchedAt: r.launched_at,
      aiProvider: r.ai_provider,
      createdByName: r.created_by_name,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));

    return res.json({ campaigns });
  });

  // Get full campaign details
  router.get('/:id', (req, res) => {
    const campaignId = Number(req.params.id);
    if (!Number.isInteger(campaignId)) {
      return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid campaign ID.' });
    }
    const data = getCampaignFull(db, campaignId);
    if (!data) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Campaign not found.' });
    }
    return res.json(data);
  });

  // Planner endpoint explicitly blocked for ADMISSIONS_ADVISOR
  router.get('/:id/planner', requireRole('MARKETING'), (req, res) => {
    const campaignId = Number(req.params.id);
    if (!Number.isInteger(campaignId)) {
      return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid campaign ID.' });
    }
    const data = getCampaignFull(db, campaignId);
    if (!data) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Campaign not found.' });
    }
    return res.json(data);
  });

  // Generate 4-6 channel recommendations for a campaign brief
  router.post('/:id/recommendations/generate', requireRole('MARKETING'), (req, res) => {
    const campaignId = Number(req.params.id);
    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
    if (!campaign) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Campaign not found.' });
    }
    if (campaign.status === 'LAUNCHED') {
      return res.status(409).json({
        error: 'CAMPAIGN_LAUNCHED',
        message: 'Cannot regenerate recommendations for a launched campaign.',
      });
    }

    const brief = db.prepare('SELECT * FROM event_briefs WHERE id = ?').get(campaign.brief_id);
    const generated = generateRecommendationsForBrief(db, brief);

    db.transaction(() => {
      db.prepare('DELETE FROM campaign_recommendations WHERE campaign_id = ?').run(campaignId);

      const insert = db.prepare(`
        INSERT INTO campaign_recommendations (
          campaign_id, channel_id, channel_name, category, target_audience, reason, is_paid,
          suggested_budget, allocated_budget, cost_per_registration, estimated_registrations, selected
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const r of generated) {
        insert.run(
          campaignId,
          r.channel_id,
          r.channel_name,
          r.category,
          r.target_audience,
          r.reason,
          r.is_paid,
          r.suggested_budget,
          r.allocated_budget,
          r.cost_per_registration,
          r.estimated_registrations,
          r.selected
        );
      }

      const nextStatus = campaign.status === 'DRAFT' ? 'RECOMMENDATIONS_READY' : campaign.status;
      db.prepare("UPDATE campaigns SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
        nextStatus,
        campaignId
      );

      logAudit(db, {
        user: req.user,
        action: 'RECOMMENDATIONS_GENERATED',
        campaignId,
        entityType: 'campaign',
        entityId: campaignId,
        details: {
          channelCount: generated.length,
          paidBudget: Number(brief.paid_budget),
          channels: generated.map((g) => g.channel_name),
        },
      });
    });

    return res.json(getCampaignFull(db, campaignId));
  });

  // Bulk update recommendation selections and/or budgets
  router.patch('/:id/recommendations', requireRole('MARKETING'), (req, res) => {
    const campaignId = Number(req.params.id);
    const updates = Array.isArray(req.body?.updates) ? req.body.updates : null;
    if (!updates || updates.length === 0) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Provide a non-empty "updates" array of recommendation changes.',
      });
    }

    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
    if (!campaign) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Campaign not found.' });
    }
    if (campaign.status === 'LAUNCHED') {
      return res.status(409).json({
        error: 'CAMPAIGN_LAUNCHED',
        message: 'Cannot modify recommendations for a launched campaign.',
      });
    }

    const brief = db.prepare('SELECT * FROM event_briefs WHERE id = ?').get(campaign.brief_id);
    const currentRecs = db
      .prepare('SELECT * FROM campaign_recommendations WHERE campaign_id = ?')
      .all(campaignId);

    if (currentRecs.length === 0) {
      return res.status(400).json({
        error: 'NO_RECOMMENDATIONS',
        message: 'Generate recommendations before updating budgets or selections.',
      });
    }

    const recMap = new Map(currentRecs.map((r) => [r.id, { ...r }]));
    const changedSelections = [];
    const changedBudgets = [];

    for (const u of updates) {
      const rec = recMap.get(Number(u.id));
      if (!rec) {
        return res.status(404).json({
          error: 'NOT_FOUND',
          message: `Recommendation ID ${u.id} not found for this campaign.`,
        });
      }

      if (u.selected !== undefined) {
        const nextSel = u.selected ? 1 : 0;
        if (nextSel !== rec.selected) {
          changedSelections.push({
            channel: rec.channel_name,
            selected: Boolean(nextSel),
          });
        }
        rec.selected = nextSel;
      }

      if (u.allocatedBudget !== undefined || u.allocated_budget !== undefined) {
        const rawBudget = Number(u.allocatedBudget ?? u.allocated_budget);
        if (Number.isNaN(rawBudget) || rawBudget < 0) {
          return res.status(400).json({
            error: 'INVALID_BUDGET',
            message: `Budget for ${rec.channel_name} must be a non-negative number.`,
          });
        }
        const nextBudget = rec.is_paid ? Math.round(rawBudget * 100) / 100 : 0;
        if (nextBudget !== Number(rec.allocated_budget)) {
          changedBudgets.push({
            channel: rec.channel_name,
            previousBudget: Number(rec.allocated_budget),
            newBudget: nextBudget,
          });
        }
        rec.allocated_budget = nextBudget;
        rec.estimated_registrations = calculateEstimatedRegistrations(
          rec.allocated_budget,
          rec.cost_per_registration,
          Number(rec.is_paid) === 1
        );
      }
    }

    // Enforce total selected paid budget <= event brief paid budget
    const totalSelectedPaid = Array.from(recMap.values())
      .filter((r) => r.selected === 1 && Number(r.is_paid) === 1)
      .reduce((sum, r) => sum + Number(r.allocated_budget), 0);

    if (totalSelectedPaid > Number(brief.paid_budget)) {
      return res.status(400).json({
        error: 'BUDGET_EXCEEDED',
        message: `Selected paid budget ($${totalSelectedPaid.toLocaleString()}) exceeds the event paid budget ($${Number(brief.paid_budget).toLocaleString()}).`,
        details: {
          selectedPaidBudget: totalSelectedPaid,
          eventPaidBudget: Number(brief.paid_budget),
          overage: totalSelectedPaid - Number(brief.paid_budget),
        },
      });
    }

    db.transaction(() => {
      const updateStmt = db.prepare(`
        UPDATE campaign_recommendations
        SET selected = ?, allocated_budget = ?, estimated_registrations = ?, updated_at = datetime('now')
        WHERE id = ? AND campaign_id = ?
      `);

      for (const r of recMap.values()) {
        updateStmt.run(
          r.selected,
          r.allocated_budget,
          r.estimated_registrations,
          r.id,
          campaignId
        );
      }

      db.prepare("UPDATE campaigns SET updated_at = datetime('now') WHERE id = ?").run(campaignId);

      if (changedSelections.length > 0) {
        logAudit(db, {
          user: req.user,
          action: 'CAMPAIGN_SELECTION_UPDATED',
          campaignId,
          entityType: 'recommendation',
          details: { changes: changedSelections },
        });
      }
      if (changedBudgets.length > 0) {
        logAudit(db, {
          user: req.user,
          action: 'BUDGET_UPDATED',
          campaignId,
          entityType: 'recommendation',
          details: {
            changes: changedBudgets,
            totalSelectedPaidBudget: totalSelectedPaid,
          },
        });
      }
    });

    return res.json(getCampaignFull(db, campaignId));
  });

  // Update a single recommendation selection or budget
  router.patch('/:id/recommendations/:recId', requireRole('MARKETING'), (req, res) => {
    const campaignId = Number(req.params.id);
    const recId = Number(req.params.recId);
    req.body = {
      updates: [
        {
          id: recId,
          ...(req.body?.selected !== undefined ? { selected: req.body.selected } : {}),
          ...(req.body?.allocatedBudget !== undefined
            ? { allocatedBudget: req.body.allocatedBudget }
            : {}),
          ...(req.body?.allocated_budget !== undefined
            ? { allocatedBudget: req.body.allocated_budget }
            : {}),
        },
      ],
    };

    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
    if (!campaign) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Campaign not found.' });
    }
    if (campaign.status === 'LAUNCHED') {
      return res.status(409).json({
        error: 'CAMPAIGN_LAUNCHED',
        message: 'Cannot modify recommendations for a launched campaign.',
      });
    }

    const brief = db.prepare('SELECT * FROM event_briefs WHERE id = ?').get(campaign.brief_id);
    const target = db
      .prepare('SELECT * FROM campaign_recommendations WHERE id = ? AND campaign_id = ?')
      .get(recId, campaignId);
    if (!target) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Recommendation not found.' });
    }

    const u = req.body.updates[0];
    const nextSelected = u.selected !== undefined ? (u.selected ? 1 : 0) : target.selected;
    let nextBudget = Number(target.allocated_budget);
    if (u.allocatedBudget !== undefined) {
      const parsed = Number(u.allocatedBudget);
      if (Number.isNaN(parsed) || parsed < 0) {
        return res.status(400).json({
          error: 'INVALID_BUDGET',
          message: 'Allocated budget must be a non-negative number.',
        });
      }
      nextBudget = Number(target.is_paid) === 1 ? Math.round(parsed * 100) / 100 : 0;
    }

    const otherPaidTotal = db
      .prepare(`
        SELECT COALESCE(SUM(allocated_budget), 0) AS total
        FROM campaign_recommendations
        WHERE campaign_id = ? AND id != ? AND selected = 1 AND is_paid = 1
      `)
      .get(campaignId, recId).total;

    const newTotalPaid =
      otherPaidTotal + (nextSelected === 1 && Number(target.is_paid) === 1 ? nextBudget : 0);

    if (newTotalPaid > Number(brief.paid_budget)) {
      return res.status(400).json({
        error: 'BUDGET_EXCEEDED',
        message: `Selected paid budget ($${newTotalPaid.toLocaleString()}) exceeds the event paid budget ($${Number(brief.paid_budget).toLocaleString()}).`,
        details: {
          selectedPaidBudget: newTotalPaid,
          eventPaidBudget: Number(brief.paid_budget),
          overage: newTotalPaid - Number(brief.paid_budget),
        },
      });
    }

    const nextEstimated = calculateEstimatedRegistrations(
      nextBudget,
      target.cost_per_registration,
      Number(target.is_paid) === 1
    );

    db.transaction(() => {
      db.prepare(`
        UPDATE campaign_recommendations
        SET selected = ?, allocated_budget = ?, estimated_registrations = ?, updated_at = datetime('now')
        WHERE id = ? AND campaign_id = ?
      `).run(nextSelected, nextBudget, nextEstimated, recId, campaignId);

      db.prepare("UPDATE campaigns SET updated_at = datetime('now') WHERE id = ?").run(campaignId);

      if (nextSelected !== target.selected) {
        logAudit(db, {
          user: req.user,
          action: 'CAMPAIGN_SELECTION_UPDATED',
          campaignId,
          entityType: 'recommendation',
          entityId: recId,
          details: { channel: target.channel_name, selected: Boolean(nextSelected) },
        });
      }
      if (nextBudget !== Number(target.allocated_budget)) {
        logAudit(db, {
          user: req.user,
          action: 'BUDGET_UPDATED',
          campaignId,
          entityType: 'recommendation',
          entityId: recId,
          details: {
            channel: target.channel_name,
            previousBudget: Number(target.allocated_budget),
            newBudget: nextBudget,
            estimatedRegistrations: nextEstimated,
            totalSelectedPaidBudget: newTotalPaid,
          },
        });
      }
    });

    return res.json(getCampaignFull(db, campaignId));
  });

  // Explicit plan approval gate before asset generation
  router.post('/:id/approve-plan', requireRole('MARKETING'), (req, res) => {
    const campaignId = Number(req.params.id);
    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
    if (!campaign) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Campaign not found.' });
    }
    if (campaign.status === 'LAUNCHED') {
      return res.status(409).json({
        error: 'CAMPAIGN_LAUNCHED',
        message: 'Campaign has already been launched.',
      });
    }

    const brief = db.prepare('SELECT * FROM event_briefs WHERE id = ?').get(campaign.brief_id);
    const recs = db
      .prepare('SELECT * FROM campaign_recommendations WHERE campaign_id = ?')
      .all(campaignId);
    const selected = recs.filter((r) => Number(r.selected) === 1);

    if (selected.length === 0) {
      return res.status(400).json({
        error: 'NO_CHANNELS_SELECTED',
        message: 'Select at least one marketing channel before approving the campaign plan.',
      });
    }

    const summary = summarizeRecommendations(recs, brief);
    if (summary.exceedsBudget) {
      return res.status(400).json({
        error: 'BUDGET_EXCEEDED',
        message: `Selected paid budget ($${summary.totalBudget.toLocaleString()}) exceeds the event budget ($${summary.eventPaidBudget.toLocaleString()}).`,
      });
    }

    db.transaction(() => {
      const nextStatus =
        campaign.status === 'ASSETS_GENERATED' ? 'ASSETS_GENERATED' : 'PLAN_APPROVED';
      db.prepare(`
        UPDATE campaigns
        SET status = ?, plan_approved_at = datetime('now'), plan_approved_by = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(nextStatus, req.user.id, campaignId);

      logAudit(db, {
        user: req.user,
        action: 'PLAN_APPROVED',
        campaignId,
        entityType: 'campaign',
        entityId: campaignId,
        details: {
          selectedChannels: selected.map((s) => s.channel_name),
          totalPaidBudget: summary.totalBudget,
          estimatedRegistrations: summary.totalEstimatedRegistrations,
          registrationGoal: summary.registrationGoal,
        },
      });
    });

    return res.json(getCampaignFull(db, campaignId));
  });

  // Generate campaign assets (STRICTLY requires approved campaign plan)
  router.post('/:id/assets/generate', requireRole('MARKETING'), async (req, res, next) => {
    try {
      const campaignId = Number(req.params.id);
      const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
      if (!campaign) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Campaign not found.' });
      }
      if (campaign.status === 'LAUNCHED') {
        return res.status(409).json({
          error: 'CAMPAIGN_LAUNCHED',
          message: 'Cannot generate assets for a launched campaign.',
        });
      }
      if (!campaign.plan_approved_at || campaign.status === 'DRAFT' || campaign.status === 'RECOMMENDATIONS_READY') {
        return res.status(400).json({
          error: 'PLAN_NOT_APPROVED',
          message: 'Campaign plan must be approved before generating draft assets.',
        });
      }

      const brief = db.prepare('SELECT * FROM event_briefs WHERE id = ?').get(campaign.brief_id);
      const selectedPaid = db
        .prepare(`
          SELECT * FROM campaign_recommendations
          WHERE campaign_id = ? AND selected = 1 AND is_paid = 1
          ORDER BY id ASC
        `)
        .all(campaignId);

      const requestedProvider = req.body?.provider || campaign.ai_provider;
      const generator = getContentGenerator(requestedProvider);
      const usedProvider = generator.providerName;

      const assetsToUpsert = [];
      for (const ch of selectedPaid) {
        const content = await generator.generateAdCopy(brief, ch, 0);
        const validation = validateAssetCompliance({
          assetType: 'AD_COPY',
          channelId: ch.channel_id,
          content,
        });
        assetsToUpsert.push({
          channelId: ch.channel_id,
          channelName: ch.channel_name,
          assetType: 'AD_COPY',
          title: `${ch.channel_name} Ad Copy`,
          content,
          validation,
        });
      }

      const lpContent = await generator.generateLandingPage(brief, 0);
      assetsToUpsert.push({
        channelId: 'landing_page',
        channelName: 'Landing Page',
        assetType: 'LANDING_PAGE',
        title: 'Event Landing Page',
        content: lpContent,
        validation: validateAssetCompliance({
          assetType: 'LANDING_PAGE',
          channelId: 'landing_page',
          content: lpContent,
        }),
      });

      const formContent = await generator.generateRegistrationForm(brief, 0);
      assetsToUpsert.push({
        channelId: 'registration_form',
        channelName: 'Registration Form',
        assetType: 'REGISTRATION_FORM',
        title: 'Student Registration Form',
        content: formContent,
        validation: validateAssetCompliance({
          assetType: 'REGISTRATION_FORM',
          channelId: 'registration_form',
          content: formContent,
        }),
      });

      db.transaction(() => {
        // Remove obsolete AD_COPY assets if user deselected a paid channel before regenerating
        const activePaidChannelIds = new Set(selectedPaid.map((c) => c.channel_id));
        const existingAds = db
          .prepare("SELECT id, channel_id FROM campaign_assets WHERE campaign_id = ? AND asset_type = 'AD_COPY'")
          .all(campaignId);
        for (const ad of existingAds) {
          if (!activePaidChannelIds.has(ad.channel_id)) {
            db.prepare('DELETE FROM campaign_assets WHERE id = ?').run(ad.id);
          }
        }

        const findExisting = db.prepare(
          'SELECT id, version, status FROM campaign_assets WHERE campaign_id = ? AND channel_id = ? AND asset_type = ?'
        );
        const insertAsset = db.prepare(`
          INSERT INTO campaign_assets (
            campaign_id, channel_id, channel_name, asset_type, title, content_json, status,
            validation_errors_json, is_valid, generation_provider, version
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `);
        const updateAsset = db.prepare(`
          UPDATE campaign_assets
          SET channel_name = ?, title = ?, content_json = ?, status = ?,
              validation_errors_json = ?, is_valid = ?, generation_provider = ?,
              version = ?, approved_at = NULL, approved_by = NULL, updated_at = datetime('now')
          WHERE id = ?
        `);
        const recordInvalidation = db.prepare(`
          INSERT INTO asset_approvals (asset_id, campaign_id, user_id, decision, reason, compliance_snapshot_json)
          VALUES (?, ?, ?, 'INVALIDATED', 'Draft regenerated; requires reapproval.', ?)
        `);

        for (const a of assetsToUpsert) {
          const nextStatus = a.validation.isValid ? 'DRAFT' : 'NEEDS_CHANGES';
          const existing = findExisting.get(campaignId, a.channelId, a.assetType);
          if (existing) {
            updateAsset.run(
              a.channelName,
              a.title,
              JSON.stringify(a.content),
              nextStatus,
              JSON.stringify(a.validation.errors),
              a.validation.isValid ? 1 : 0,
              usedProvider,
              Number(existing.version) + 1,
              existing.id
            );
            if (existing.status === 'APPROVED') {
              recordInvalidation.run(
                existing.id,
                campaignId,
                req.user.id,
                JSON.stringify(a.validation.errors)
              );
            }
          } else {
            insertAsset.run(
              campaignId,
              a.channelId,
              a.channelName,
              a.assetType,
              a.title,
              JSON.stringify(a.content),
              nextStatus,
              JSON.stringify(a.validation.errors),
              a.validation.isValid ? 1 : 0,
              usedProvider
            );
          }
        }

        db.prepare(`
          UPDATE campaigns
          SET status = 'ASSETS_GENERATED', ai_provider = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(usedProvider, campaignId);

        logAudit(db, {
          user: req.user,
          action: 'ASSETS_GENERATED',
          campaignId,
          entityType: 'campaign',
          entityId: campaignId,
          details: {
            provider: usedProvider,
            assetCount: assetsToUpsert.length,
            assets: assetsToUpsert.map((a) => ({ channel: a.channelName, type: a.assetType })),
          },
        });
      });

      return res.status(201).json(getCampaignFull(db, campaignId));
    } catch (err) {
      return next(err);
    }
  });

  // Simulated campaign launch (strict transactional checks + duplicate prevention)
  router.post('/:id/launch', requireRole('MARKETING'), (req, res) => {
    const campaignId = Number(req.params.id);

    try {
      const launchedSummary = db.transaction(() => {
        const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
        if (!campaign) {
          const e = new Error('NOT_FOUND');
          e.status = 404;
          e.code = 'NOT_FOUND';
          e.userMessage = 'Campaign not found.';
          throw e;
        }
        if (campaign.status === 'LAUNCHED' || campaign.launched_at) {
          const e = new Error('ALREADY_LAUNCHED');
          e.status = 409;
          e.code = 'ALREADY_LAUNCHED';
          e.userMessage = 'This campaign has already been launched. Duplicate launches are not allowed.';
          throw e;
        }
        if (!campaign.plan_approved_at) {
          const e = new Error('PLAN_NOT_APPROVED');
          e.status = 400;
          e.code = 'PLAN_NOT_APPROVED';
          e.userMessage = 'Campaign plan must be approved before launching.';
          throw e;
        }

        const selectedRecs = db
          .prepare('SELECT * FROM campaign_recommendations WHERE campaign_id = ? AND selected = 1')
          .all(campaignId);
        if (selectedRecs.length === 0) {
          const e = new Error('NO_CHANNELS_SELECTED');
          e.status = 400;
          e.code = 'NO_CHANNELS_SELECTED';
          e.userMessage = 'At least one marketing channel must be selected before launch.';
          throw e;
        }

        const requiredKeys = computeRequiredAssetKeys(selectedRecs);
        const assets = db
          .prepare('SELECT * FROM campaign_assets WHERE campaign_id = ?')
          .all(campaignId);
        const assetByKey = new Map(
          assets.map((a) => [`${a.channel_id}:${a.asset_type}`, a])
        );

        const missing = [];
        const unapproved = [];
        const invalid = [];

        for (const reqAsset of requiredKeys) {
          const asset = assetByKey.get(reqAsset.key);
          if (!asset) {
            missing.push(reqAsset.channelName);
            continue;
          }
          if (asset.status !== 'APPROVED') {
            unapproved.push({ id: asset.id, title: asset.title, status: asset.status });
          }
          // Re-run compliance checks server-side at launch time
          const check = validateAssetCompliance(asset);
          if (!check.isValid) {
            invalid.push({ id: asset.id, title: asset.title, errors: check.errors });
          }
        }

        if (missing.length > 0) {
          const e = new Error('MISSING_ASSETS');
          e.status = 400;
          e.code = 'MISSING_ASSETS';
          e.userMessage = `Required assets are missing: ${missing.join(', ')}. Generate all assets before launching.`;
          e.details = { missing };
          throw e;
        }
        if (unapproved.length > 0) {
          const e = new Error('UNAPPROVED_ASSETS');
          e.status = 400;
          e.code = 'UNAPPROVED_ASSETS';
          e.userMessage = `${unapproved.length} required asset${unapproved.length === 1 ? ' is' : 's are'} not approved yet. Approve all assets before launch.`;
          e.details = { unapproved };
          throw e;
        }
        if (invalid.length > 0) {
          const e = new Error('COMPLIANCE_FAILED');
          e.status = 422;
          e.code = 'COMPLIANCE_FAILED';
          e.userMessage = 'One or more assets failed compliance checks and must be fixed and reapproved before launch.';
          e.details = { invalid };
          throw e;
        }

        const launchedAt = new Date().toISOString();
        db.prepare(`
          UPDATE campaigns
          SET status = 'LAUNCHED', launched_at = ?, launched_by = ?, updated_at = ?
          WHERE id = ?
        `).run(launchedAt, req.user.id, launchedAt, campaignId);

        const insertLaunch = db.prepare(`
          INSERT INTO launch_records (
            campaign_id, channel_id, channel_name, is_paid, allocated_budget, estimated_registrations, status, launched_by, launched_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'LIVE', ?, ?)
        `);

        for (const r of selectedRecs) {
          insertLaunch.run(
            campaignId,
            r.channel_id,
            r.channel_name,
            r.is_paid,
            r.allocated_budget,
            r.estimated_registrations,
            req.user.id,
            launchedAt
          );
        }

        const totalBudget = selectedRecs
          .filter((r) => Number(r.is_paid) === 1)
          .reduce((s, r) => s + Number(r.allocated_budget), 0);
        const totalEstimated = selectedRecs.reduce(
          (s, r) => s + Number(r.estimated_registrations),
          0
        );

        logAudit(db, {
          user: req.user,
          action: 'CAMPAIGN_LAUNCHED',
          campaignId,
          entityType: 'campaign',
          entityId: campaignId,
          details: {
            launchedAt,
            channelsLaunched: selectedRecs.map((r) => r.channel_name),
            totalPaidBudget: totalBudget,
            estimatedRegistrations: totalEstimated,
            simulated: true,
          },
        });

        return { launchedAt, channelsLaunched: selectedRecs.length, totalBudget, totalEstimated };
      });

      return res.json({
        ...getCampaignFull(db, campaignId),
        launchSummary: launchedSummary,
      });
    } catch (err) {
      if (err?.status && err?.code) {
        return res.status(err.status).json({
          error: err.code,
          message: err.userMessage,
          ...(err.details ? { details: err.details } : {}),
        });
      }
      throw err;
    }
  });

  return router;
}
