import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { logAudit } from '../services/auditService.js';

function validateBriefInput(body) {
  const errors = {};
  const eventType = String(body?.eventType ?? body?.event_type ?? '').trim();
  const program = String(body?.program ?? '').trim();
  const title = String(body?.title ?? '').trim();
  const eventDate = String(body?.eventDate ?? body?.event_date ?? '').trim();
  const eventTime = String(body?.eventTime ?? body?.event_time ?? '').trim();
  const targetAudience = String(body?.targetAudience ?? body?.target_audience ?? '').trim();
  const registrationGoal = Number(body?.registrationGoal ?? body?.registration_goal);
  const paidBudget = Number(body?.paidBudget ?? body?.paid_budget);

  if (!eventType) errors.eventType = 'Event type is required.';
  if (!program) errors.program = 'Academic program is required.';
  if (!title || title.length < 3) errors.title = 'Event title must be at least 3 characters.';
  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    errors.eventDate = 'Valid event date (YYYY-MM-DD) is required.';
  }
  if (!eventTime) errors.eventTime = 'Event time is required.';
  if (!targetAudience || targetAudience.length < 5) {
    errors.targetAudience = 'Target audience description must be at least 5 characters.';
  }
  if (!Number.isInteger(registrationGoal) || registrationGoal < 1 || registrationGoal > 100000) {
    errors.registrationGoal = 'Registration goal must be a whole number greater than 0.';
  }
  if (Number.isNaN(paidBudget) || paidBudget < 0 || paidBudget > 10000000) {
    errors.paidBudget = 'Paid advertising budget must be 0 or greater.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      eventType,
      program,
      title,
      eventDate,
      eventTime,
      targetAudience,
      registrationGoal,
      paidBudget,
    },
  };
}

export function formatBriefRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    eventType: row.event_type,
    program: row.program,
    title: row.title,
    eventDate: row.event_date,
    eventTime: row.event_time,
    targetAudience: row.target_audience,
    registrationGoal: Number(row.registration_goal),
    paidBudget: Number(row.paid_budget),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createBriefsRouter(db) {
  const router = Router();

  router.use(requireAuth(db));
  // Planner & event brief APIs are restricted strictly to MARKETING role
  router.use(requireRole('MARKETING'));

  router.get('/', (req, res) => {
    const rows = db
      .prepare('SELECT * FROM event_briefs ORDER BY created_at DESC, id DESC')
      .all();
    return res.json({ briefs: rows.map(formatBriefRow) });
  });

  router.get('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid brief ID.' });
    }
    const row = db.prepare('SELECT * FROM event_briefs WHERE id = ?').get(id);
    if (!row) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Event brief not found.' });
    }
    return res.json({ brief: formatBriefRow(row) });
  });

  router.post('/', (req, res) => {
    const { isValid, errors, data } = validateBriefInput(req.body);
    if (!isValid) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Please fix the highlighted event brief fields.',
        details: errors,
      });
    }

    const result = db.transaction(() => {
      const briefRes = db
        .prepare(`
          INSERT INTO event_briefs (
            event_type, program, title, event_date, event_time, target_audience, registration_goal, paid_budget, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          data.eventType,
          data.program,
          data.title,
          data.eventDate,
          data.eventTime,
          data.targetAudience,
          data.registrationGoal,
          data.paidBudget,
          req.user.id
        );
      const briefId = Number(briefRes.lastInsertRowid);

      const campRes = db
        .prepare(`
          INSERT INTO campaigns (brief_id, name, status, created_by)
          VALUES (?, ?, 'DRAFT', ?)
        `)
        .run(briefId, data.title, req.user.id);
      const campaignId = Number(campRes.lastInsertRowid);

      logAudit(db, {
        user: req.user,
        action: 'CAMPAIGN_CREATED',
        campaignId,
        entityType: 'campaign',
        entityId: campaignId,
        details: {
          title: data.title,
          eventType: data.eventType,
          program: data.program,
          paidBudget: data.paidBudget,
          registrationGoal: data.registrationGoal,
        },
      });

      const brief = db.prepare('SELECT * FROM event_briefs WHERE id = ?').get(briefId);
      const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
      return { brief: formatBriefRow(brief), campaign };
    });

    return res.status(201).json({
      brief: result.brief,
      campaign: {
        id: result.campaign.id,
        briefId: result.campaign.brief_id,
        name: result.campaign.name,
        status: result.campaign.status,
        aiProvider: result.campaign.ai_provider,
        createdAt: result.campaign.created_at,
        updatedAt: result.campaign.updated_at,
      },
    });
  });

  return router;
}
