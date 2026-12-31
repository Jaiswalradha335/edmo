import React from 'react';
import { humanizeAssetStatus, humanizeCampaignStatus } from '../utils/format.js';

const CAMPAIGN_STYLES = {
  DRAFT: 'bg-slate-100 text-slate-700 ring-slate-200',
  RECOMMENDATIONS_READY: 'bg-amber-50 text-amber-800 ring-amber-200',
  PLAN_APPROVED: 'bg-blue-50 text-blue-700 ring-blue-200',
  ASSETS_GENERATED: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  LAUNCHED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

const ASSET_STYLES = {
  DRAFT: 'bg-slate-100 text-slate-700 ring-slate-200',
  NEEDS_CHANGES: 'bg-rose-50 text-rose-700 ring-rose-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

const DOT_COLORS = {
  DRAFT: 'bg-slate-400',
  RECOMMENDATIONS_READY: 'bg-amber-500',
  PLAN_APPROVED: 'bg-blue-500',
  ASSETS_GENERATED: 'bg-indigo-500',
  LAUNCHED: 'bg-emerald-500',
  NEEDS_CHANGES: 'bg-rose-500',
  APPROVED: 'bg-emerald-500',
};

export function CampaignStatusBadge({ status }) {
  const cls = CAMPAIGN_STYLES[status] || CAMPAIGN_STYLES.DRAFT;
  const dot = DOT_COLORS[status] || DOT_COLORS.DRAFT;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {humanizeCampaignStatus(status)}
    </span>
  );
}

export function AssetStatusBadge({ status }) {
  const cls = ASSET_STYLES[status] || ASSET_STYLES.DRAFT;
  const dot = DOT_COLORS[status] || DOT_COLORS.DRAFT;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {humanizeAssetStatus(status)}
    </span>
  );
}
