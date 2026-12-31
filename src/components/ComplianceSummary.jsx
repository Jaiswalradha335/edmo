import React from 'react';
import { CheckCircle2, Clock, AlertTriangle } from 'lucide-react';

export function ComplianceSummary({ stats }) {
  if (!stats) return null;
  const approved = stats.approved ?? 0;
  const pending = stats.pending ?? 0;
  const withErrors = stats.withErrors ?? 0;
  const total = stats.total ?? 0;
  const pct = total > 0 ? Math.round((approved / total) * 100) : 0;

  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <div className="card p-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div>
          <div className="text-2xl font-bold text-slate-900">{approved}</div>
          <div className="text-xs font-medium text-slate-500">Approved Assets</div>
        </div>
      </div>

      <div className="card p-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
          <Clock className="h-5 w-5" />
        </div>
        <div>
          <div className="text-2xl font-bold text-slate-900">{pending}</div>
          <div className="text-xs font-medium text-slate-500">Pending Assets</div>
        </div>
      </div>

      <div className="card p-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <div className="text-2xl font-bold text-slate-900">{withErrors}</div>
          <div className="text-xs font-medium text-slate-500">Validation Errors</div>
        </div>
      </div>

      <div className="card p-4 flex flex-col justify-center">
        <div className="flex items-center justify-between text-xs font-medium text-slate-600">
          <span>Approval Progress</span>
          <span className="font-semibold text-slate-900">{pct}%</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-1.5 text-[11px] text-slate-500">
          {approved} of {total} assets approved
        </div>
      </div>
    </div>
  );
}
