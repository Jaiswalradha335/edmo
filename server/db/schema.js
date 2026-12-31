export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('MARKETING', 'ADMISSIONS_ADVISOR')),
  department TEXT NOT NULL DEFAULT 'Connected University',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS channel_configs (
  channel_id TEXT PRIMARY KEY,
  channel_name TEXT NOT NULL,
  category TEXT NOT NULL,
  is_paid INTEGER NOT NULL CHECK (is_paid IN (0, 1)),
  cost_per_registration REAL NOT NULL CHECK (cost_per_registration >= 0),
  default_share REAL NOT NULL CHECK (default_share >= 0 AND default_share <= 1),
  description TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS event_briefs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  program TEXT NOT NULL,
  title TEXT NOT NULL,
  event_date TEXT NOT NULL,
  event_time TEXT NOT NULL,
  target_audience TEXT NOT NULL,
  registration_goal INTEGER NOT NULL CHECK (registration_goal > 0),
  paid_budget REAL NOT NULL CHECK (paid_budget >= 0),
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  brief_id INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (
    status IN ('DRAFT', 'RECOMMENDATIONS_READY', 'PLAN_APPROVED', 'ASSETS_GENERATED', 'LAUNCHED')
  ),
  plan_approved_at TEXT,
  plan_approved_by INTEGER,
  launched_at TEXT,
  launched_by INTEGER,
  ai_provider TEXT NOT NULL DEFAULT 'template',
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (brief_id) REFERENCES event_briefs(id) ON DELETE CASCADE,
  FOREIGN KEY (plan_approved_by) REFERENCES users(id),
  FOREIGN KEY (launched_by) REFERENCES users(id),
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS campaign_recommendations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  channel_id TEXT NOT NULL,
  channel_name TEXT NOT NULL,
  category TEXT NOT NULL,
  target_audience TEXT NOT NULL,
  reason TEXT NOT NULL,
  is_paid INTEGER NOT NULL CHECK (is_paid IN (0, 1)),
  suggested_budget REAL NOT NULL DEFAULT 0 CHECK (suggested_budget >= 0),
  allocated_budget REAL NOT NULL DEFAULT 0 CHECK (allocated_budget >= 0),
  cost_per_registration REAL NOT NULL DEFAULT 0 CHECK (cost_per_registration >= 0),
  estimated_registrations INTEGER NOT NULL DEFAULT 0 CHECK (estimated_registrations >= 0),
  selected INTEGER NOT NULL DEFAULT 1 CHECK (selected IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (campaign_id, channel_id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS campaign_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  channel_id TEXT NOT NULL,
  channel_name TEXT NOT NULL,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('AD_COPY', 'LANDING_PAGE', 'REGISTRATION_FORM')),
  title TEXT NOT NULL,
  content_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'NEEDS_CHANGES', 'APPROVED')),
  validation_errors_json TEXT NOT NULL DEFAULT '[]',
  is_valid INTEGER NOT NULL DEFAULT 1 CHECK (is_valid IN (0, 1)),
  generation_provider TEXT NOT NULL DEFAULT 'template',
  version INTEGER NOT NULL DEFAULT 1,
  approved_at TEXT,
  approved_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (campaign_id, channel_id, asset_type),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (approved_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS asset_approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL,
  campaign_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'INVALIDATED', 'REJECTED')),
  reason TEXT NOT NULL DEFAULT '',
  compliance_snapshot_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (asset_id) REFERENCES campaign_assets(id) ON DELETE CASCADE,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS launch_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  channel_id TEXT NOT NULL,
  channel_name TEXT NOT NULL,
  is_paid INTEGER NOT NULL CHECK (is_paid IN (0, 1)),
  allocated_budget REAL NOT NULL DEFAULT 0,
  estimated_registrations INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'LIVE',
  launched_by INTEGER NOT NULL,
  launched_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (campaign_id, channel_id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (launched_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_role TEXT NOT NULL,
  action TEXT NOT NULL,
  campaign_id INTEGER,
  entity_type TEXT NOT NULL DEFAULT 'campaign',
  entity_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_campaigns_created_at ON campaigns(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recommendations_campaign ON campaign_recommendations(campaign_id);
CREATE INDEX IF NOT EXISTS idx_assets_campaign_status ON campaign_assets(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_asset_approvals_asset ON asset_approvals(asset_id);
CREATE INDEX IF NOT EXISTS idx_asset_approvals_campaign ON asset_approvals(campaign_id);
CREATE INDEX IF NOT EXISTS idx_launch_records_campaign ON launch_records(campaign_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_campaign ON audit_logs(campaign_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
`;
