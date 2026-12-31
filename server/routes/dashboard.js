import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { formatAuditRow } from '../services/auditService.js';

export function createDashboardRouter(db) {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req, res) => {
    const statusRows = db
      .prepare('SELECT status, COUNT(*) AS count FROM campaigns GROUP BY status')
      .all();

    const statusCounts = {
      DRAFT: 0,
      RECOMMENDATIONS_READY: 0,
      PLAN_APPROVED: 0,
      ASSETS_GENERATED: 0,
      LAUNCHED: 0,
    };
    for (const r of statusRows) {
      statusCounts[r.status] = Number(r.count);
    }

    const totalCampaigns = Object.values(statusCounts).reduce((s, n) => s + n, 0);
    const draftCampaigns = statusCounts.DRAFT + statusCounts.RECOMMENDATIONS_READY;
    const launchedCampaigns = statusCounts.LAUNCHED;

    // Pending approvals = assets not approved + unapproved plans with recommendations
    const pendingAssetApprovals = db
      .prepare("SELECT COUNT(*) AS count FROM campaign_assets WHERE status != 'APPROVED'")
      .get().count;

    const pendingPlanApprovals = db
      .prepare("SELECT COUNT(*) AS count FROM campaigns WHERE status = 'RECOMMENDATIONS_READY'")
      .get().count;

    // Approved campaigns = campaigns where plan is approved AND all assets exist and are approved (not launched yet),
    // or status = PLAN_APPROVED (plus any ASSETS_GENERATED with 0 pending assets)
    const allNonLaunched = db
      .prepare("SELECT id, status FROM campaigns WHERE status IN ('PLAN_APPROVED', 'ASSETS_GENERATED')")
      .all();
    let approvedCampaigns = 0;
    for (const c of allNonLaunched) {
      if (c.status === 'PLAN_APPROVED') {
        approvedCampaigns += 1;
      } else {
        const assetStats = db
          .prepare(`
            SELECT COUNT(*) AS total,
                   SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END) AS approved
            FROM campaign_assets WHERE campaign_id = ?
          `)
          .get(c.id);
        if (assetStats.total > 0 && assetStats.total === assetStats.approved) {
          approvedCampaigns += 1;
        }
      }
    }

    const budgetRow = db
      .prepare(`
        SELECT
          COALESCE(SUM(CASE WHEN r.is_paid = 1 AND r.selected = 1 THEN r.allocated_budget ELSE 0 END), 0) AS total_budget,
          COALESCE(SUM(CASE WHEN r.selected = 1 THEN r.estimated_registrations ELSE 0 END), 0) AS estimated_registrations
        FROM campaign_recommendations r
      `)
      .get();

    const campaignPerfRows = db
      .prepare(`
        SELECT
          c.id,
          c.name,
          c.status,
          b.event_date,
          b.program,
          b.registration_goal,
          b.paid_budget,
          COALESCE((
            SELECT SUM(allocated_budget) FROM campaign_recommendations r
            WHERE r.campaign_id = c.id AND r.selected = 1 AND r.is_paid = 1
          ), 0) AS allocated_budget,
          COALESCE((
            SELECT SUM(estimated_registrations) FROM campaign_recommendations r
            WHERE r.campaign_id = c.id AND r.selected = 1
          ), 0) AS estimated_registrations,
          COALESCE((SELECT COUNT(*) FROM campaign_assets a WHERE a.campaign_id = c.id), 0) AS total_assets,
          COALESCE((SELECT COUNT(*) FROM campaign_assets a WHERE a.campaign_id = c.id AND a.status = 'APPROVED'), 0) AS approved_assets,
          c.updated_at
        FROM campaigns c
        JOIN event_briefs b ON b.id = c.brief_id
        ORDER BY c.updated_at DESC, c.id DESC
        LIMIT 8
      `)
      .all();

    const recentActivityRows = db
      .prepare(`
        SELECT al.*, c.name AS campaign_name
        FROM audit_logs al
        LEFT JOIN campaigns c ON c.id = al.campaign_id
        ORDER BY al.created_at DESC, al.id DESC
        LIMIT 10
      `)
      .all();

    const statusDistribution = [
      { key: 'DRAFT', name: 'Draft', value: statusCounts.DRAFT, color: '#64748b' },
      {
        key: 'RECOMMENDATIONS_READY',
        name: 'In Planning',
        value: statusCounts.RECOMMENDATIONS_READY,
        color: '#f59e0b',
      },
      {
        key: 'PLAN_APPROVED',
        name: 'Plan Approved',
        value: statusCounts.PLAN_APPROVED,
        color: '#3b82f6',
      },
      {
        key: 'ASSETS_GENERATED',
        name: 'Assets in Review',
        value: statusCounts.ASSETS_GENERATED,
        color: '#6366f1',
      },
      { key: 'LAUNCHED', name: 'Launched', value: statusCounts.LAUNCHED, color: '#10b981' },
    ].filter((item) => item.value > 0);

    const complianceErrorCount = db
      .prepare('SELECT COUNT(*) AS count FROM campaign_assets WHERE is_valid = 0')
      .get().count;

    return res.json({
      stats: {
        totalCampaigns,
        draftCampaigns,
        pendingApprovals: Number(pendingAssetApprovals) + Number(pendingPlanApprovals),
        pendingAssetApprovals: Number(pendingAssetApprovals),
        pendingPlanApprovals: Number(pendingPlanApprovals),
        approvedCampaigns,
        launchedCampaigns,
        totalAdvertisingBudget: Number(budgetRow.total_budget || 0),
        estimatedRegistrations: Number(budgetRow.estimated_registrations || 0),
        complianceErrors: Number(complianceErrorCount),
      },
      statusDistribution,
      performanceChart: campaignPerfRows
        .slice()
        .reverse()
        .map((r) => ({
          id: r.id,
          name: r.name.length > 22 ? `${r.name.slice(0, 22)}…` : r.name,
          fullName: r.name,
          budget: Number(r.allocated_budget),
          estimatedRegistrations: Number(r.estimated_registrations),
          registrationGoal: Number(r.registration_goal),
        })),
      recentCampaigns: campaignPerfRows.slice(0, 6).map((r) => ({
        id: r.id,
        name: r.name,
        program: r.program,
        eventDate: r.event_date,
        status: r.status,
        paidBudget: Number(r.paid_budget),
        allocatedBudget: Number(r.allocated_budget),
        estimatedRegistrations: Number(r.estimated_registrations),
        registrationGoal: Number(r.registration_goal),
        totalAssets: Number(r.total_assets),
        approvedAssets: Number(r.approved_assets),
        updatedAt: r.updated_at,
      })),
      recentActivity: recentActivityRows.map(formatAuditRow),
    });
  });

  return router;
}
