export function calculateEstimatedRegistrations(allocatedBudget, costPerRegistration, isPaid) {
  if (!isPaid || !costPerRegistration || costPerRegistration <= 0) {
    return 0;
  }
  const budget = Math.max(0, Number(allocatedBudget) || 0);
  return Math.floor(budget / Number(costPerRegistration));
}

function buildChannelReason(channelId, brief) {
  const eventType = brief.event_type.toLowerCase();
  const program = brief.program;
  const audience = brief.target_audience;
  switch (channelId) {
    case 'meta':
      return `Broad visual reach across Facebook and Instagram to engage ${audience} exploring ${program} via mobile lead forms.`;
    case 'linkedin':
      return `Precision targeting by job title, industry, and seniority ideal for reaching ${audience} considering ${program}.`;
    case 'google_search':
      return `Captures high-intent search queries from prospective students actively researching ${program} and upcoming ${eventType}s.`;
    case 'retargeting':
      return `Re-engages high-intent visitors who viewed "${brief.title}" details and converts undecided prospects before the event.`;
    case 'organic_social':
      return `Builds university credibility and drives zero-cost awareness through faculty teasers, countdowns, and peer shares.`;
    case 'email':
      return `Nurtures warm CRM inquiries and existing opt-in subscribers at zero paid media cost with reminders leading up to the ${eventType}.`;
    default:
      return `Recommended channel to support ${program} ${eventType} registrations.`;
  }
}

export function generateRecommendationsForBrief(db, brief) {
  const configs = db
    .prepare('SELECT * FROM channel_configs ORDER BY is_paid DESC, rowid ASC')
    .all();

  const paidBudget = Math.max(0, Number(brief.paid_budget) || 0);
  const paidConfigs = configs.filter((c) => Number(c.is_paid) === 1);
  const totalShare = paidConfigs.reduce((sum, c) => sum + Number(c.default_share || 0), 0) || 1;

  // Allocate suggested budgets proportionally in whole dollars without exceeding paidBudget
  let remaining = Math.floor(paidBudget);
  const suggestedByChannel = new Map();

  paidConfigs.forEach((ch, idx) => {
    let amount;
    if (idx === paidConfigs.length - 1) {
      amount = Math.max(0, remaining);
    } else {
      const share = Number(ch.default_share || 0) / totalShare;
      amount = Math.floor((paidBudget * share) / 50) * 50;
      if (amount > remaining) amount = remaining;
      remaining -= amount;
    }
    suggestedByChannel.set(ch.channel_id, amount);
  });

  return configs.map((ch) => {
    const isPaid = Number(ch.is_paid) === 1;
    const suggested = isPaid ? suggestedByChannel.get(ch.channel_id) || 0 : 0;
    const cpr = isPaid ? Number(ch.cost_per_registration) : 0;
    const estimatedRegs = calculateEstimatedRegistrations(suggested, cpr, isPaid);

    return {
      channel_id: ch.channel_id,
      channel_name: ch.channel_name,
      category: ch.category,
      target_audience:
        ch.channel_id === 'retargeting'
          ? `Landing page visitors interested in ${brief.program} who did not register`
          : ch.channel_id === 'email'
            ? `Existing CRM inquiries and opted-in subscribers interested in ${brief.program}`
            : brief.target_audience,
      reason: buildChannelReason(ch.channel_id, brief),
      is_paid: isPaid ? 1 : 0,
      suggested_budget: suggested,
      allocated_budget: suggested,
      cost_per_registration: cpr,
      estimated_registrations: estimatedRegs,
      selected: 1,
    };
  });
}

export function summarizeRecommendations(recommendations, brief) {
  const selectedRecs = recommendations.filter((r) => Boolean(r.selected));
  const totalPaidBudgetAllocated = selectedRecs
    .filter((r) => Boolean(r.isPaid ?? r.is_paid))
    .reduce((sum, r) => sum + Number(r.allocatedBudget ?? r.allocated_budget ?? 0), 0);

  const eventBudget = Number(brief.paid_budget ?? brief.paidBudget ?? 0);
  const remainingBudget = eventBudget - totalPaidBudgetAllocated;
  const totalEstimatedRegistrations = selectedRecs.reduce(
    (sum, r) => sum + Number(r.estimatedRegistrations ?? r.estimated_registrations ?? 0),
    0
  );
  const registrationGoal = Number(brief.registration_goal ?? brief.registrationGoal ?? 0);

  return {
    selectedCount: selectedRecs.length,
    selectedPaidCount: selectedRecs.filter((r) => Boolean(r.isPaid ?? r.is_paid)).length,
    selectedOrganicCount: selectedRecs.filter((r) => !Boolean(r.isPaid ?? r.is_paid)).length,
    totalBudget: totalPaidBudgetAllocated,
    eventPaidBudget: eventBudget,
    remainingBudget,
    exceedsBudget: totalPaidBudgetAllocated > eventBudget,
    totalEstimatedRegistrations,
    registrationGoal,
    goalDelta: totalEstimatedRegistrations - registrationGoal,
    meetsGoal: totalEstimatedRegistrations >= registrationGoal,
  };
}

export function formatRecommendationRow(row) {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    channelId: row.channel_id,
    channelName: row.channel_name,
    category: row.category,
    targetAudience: row.target_audience,
    reason: row.reason,
    isPaid: Number(row.is_paid) === 1,
    suggestedBudget: Number(row.suggested_budget),
    allocatedBudget: Number(row.allocated_budget),
    costPerRegistration: Number(row.cost_per_registration),
    estimatedRegistrations: Number(row.estimated_registrations),
    selected: Number(row.selected) === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
