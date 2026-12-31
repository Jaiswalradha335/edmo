import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, Rocket, Search } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CampaignStatusBadge } from '../components/StatusBadge.jsx';
import { formatCurrency, formatDate, formatNumber } from '../utils/format.js';

export function CampaignsPage() {
  const { isMarketing } = useAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    api
      .get(`/campaigns${qs}`)
      .then((res) => setCampaigns(res.campaigns || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  const filtered = campaigns.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.program.toLowerCase().includes(q) ||
      c.eventType.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Campaigns</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Browse, monitor, and manage Connected University event campaigns.
          </p>
        </div>
        {isMarketing && (
          <Link to="/planner" className="btn-primary">
            <Plus className="h-4 w-4" />
            Plan New Campaign
          </Link>
        )}
      </div>

      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search campaigns by title, program, or event type…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input w-full sm:w-52"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="RECOMMENDATIONS_READY">In Planning</option>
          <option value="PLAN_APPROVED">Plan Approved</option>
          <option value="ASSETS_GENERATED">Assets in Review</option>
          <option value="LAUNCHED">Launched</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Campaign</th>
                <th className="px-4 py-3">Event Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Paid Budget</th>
                <th className="px-4 py-3">Est. Regs / Goal</th>
                <th className="px-4 py-3">Assets</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-400">
                    Loading campaigns…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-400">
                    No matching campaigns found.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">
                        {c.eventType} · {c.program}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-slate-600 whitespace-nowrap">
                      {formatDate(c.eventDate)}
                      <div className="text-xs text-slate-400">{c.eventTime}</div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <CampaignStatusBadge status={c.status} />
                    </td>
                    <td className="px-4 py-4 text-slate-700">
                      <div className="font-medium">{formatCurrency(c.allocatedBudget)}</div>
                      <div className="text-xs text-slate-400">
                        of {formatCurrency(c.paidBudget)} cap
                      </div>
                    </td>
                    <td className="px-4 py-4 text-slate-700">
                      <span className="font-medium">{formatNumber(c.estimatedRegistrations)}</span>
                      <span className="text-slate-400"> / {formatNumber(c.registrationGoal)}</span>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600">
                      {c.totalAssets > 0 ? (
                        <div>
                          <span className="font-medium text-emerald-700">
                            {c.approvedAssets}/{c.totalAssets} approved
                          </span>
                          {c.invalidAssets > 0 && (
                            <div className="text-rose-600 font-medium">
                              {c.invalidAssets} with errors
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">Not generated</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {c.status === 'ASSETS_GENERATED' && isMarketing && (
                          <Link
                            to={`/campaigns/${c.id}/launch`}
                            className="btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            <Rocket className="h-3.5 w-3.5" />
                            Launch
                          </Link>
                        )}
                        <Link
                          to={`/campaigns/${c.id}`}
                          className="btn-primary px-3 py-1.5 text-xs"
                        >
                          Open <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
