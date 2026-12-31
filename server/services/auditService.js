export function logAudit(
  db,
  { user, action, campaignId = null, entityType = 'campaign', entityId = null, details = {} }
) {
  const stmt = db.prepare(`
    INSERT INTO audit_logs (
      user_id, user_name, user_email, user_role, action, campaign_id, entity_type, entity_id, details_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    user?.id ?? null,
    user?.name ?? 'System',
    user?.email ?? 'system@connected.edu',
    user?.role ?? 'SYSTEM',
    action,
    campaignId ?? null,
    entityType,
    entityId !== null && entityId !== undefined ? String(entityId) : null,
    JSON.stringify(details ?? {})
  );

  return Number(info.lastInsertRowid);
}

export function formatAuditRow(row) {
  let details = {};
  try {
    details = row.details_json ? JSON.parse(row.details_json) : {};
  } catch {
    details = {};
  }
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userEmail: row.user_email,
    userRole: row.user_role,
    action: row.action,
    campaignId: row.campaign_id,
    campaignName: row.campaign_name ?? null,
    entityType: row.entity_type,
    entityId: row.entity_id,
    details,
    createdAt: row.created_at,
  };
}
