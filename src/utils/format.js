export function formatCurrency(value, { decimals = 0 } = {}) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(Number(value) || 0);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  // Handle pure YYYY-MM-DD safely in local display without timezone drift
  const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return String(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  // Normalize SQLite datetime('now') UTC strings
  const normalized =
    typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(dateStr)
      ? `${dateStr.replace(' ', 'T')}Z`
      : dateStr;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(dateStr);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function humanizeAction(action) {
  if (!action) return 'Activity';
  return action
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function humanizeRole(role) {
  if (role === 'MARKETING') return 'Marketing';
  if (role === 'ADMISSIONS_ADVISOR') return 'Admissions Advisor';
  return role || 'Unknown';
}

export function humanizeCampaignStatus(status) {
  const map = {
    DRAFT: 'Draft',
    RECOMMENDATIONS_READY: 'In Planning',
    PLAN_APPROVED: 'Plan Approved',
    ASSETS_GENERATED: 'Assets in Review',
    LAUNCHED: 'Launched',
  };
  return map[status] || status || 'Draft';
}

export function humanizeAssetStatus(status) {
  const map = {
    DRAFT: 'Draft',
    NEEDS_CHANGES: 'Needs changes',
    APPROVED: 'Approved',
  };
  return map[status] || status || 'Draft';
}

export function humanizeAssetType(type) {
  const map = {
    AD_COPY: 'Ad Copy',
    LANDING_PAGE: 'Landing Page',
    REGISTRATION_FORM: 'Registration Form',
  };
  return map[type] || type;
}
