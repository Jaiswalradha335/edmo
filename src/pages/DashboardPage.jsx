import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  Megaphone,
  FileEdit,
  Clock,
  CheckCircle2,
  Rocket,
  DollarSign,
  Users,
  Sparkles,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CampaignStatusBadge } from '../components/StatusBadge.jsx';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  humanizeAction,
} from '../utils/format.js';

export function DashboardPage() {
  const { isMarketing } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card h-24 animate-pulse bg-slate-100" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="card h-72 animate-pulse bg-slate-100 lg:col-span-2" />
          <div className="card h-72 animate-pulse bg-slate-100" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card p-6 text-center text-rose-700 bg-rose-50 border-rose-200">
        {error}
      </div>
    );
  }

  const stats = data.stats;
  const kpis = [
    {
      label: 'Total Campaigns',
      value: formatNumber(stats.totalCampaigns),
      icon: Megaphone,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Draft Campaigns',
      value: formatNumber(stats.draftCampaigns),
      icon: FileEdit,
      tone: 'bg-slate-100 text-slate-600',
    },
    {
      label: 'Pending Approvals',
      value: formatNumber(stats.pendingApprovals),
      icon: Clock,
      tone: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Approved Campaigns',
      value: formatNumber(stats.approvedCampaigns),
      icon: CheckCircle2,
      tone: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Launched Campaigns',
      value: formatNumber(stats.launchedCampaigns),
      icon: Rocket,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Total Ad Budget',
      value: formatCurrency(stats.totalAdvertisingBudget),
      icon: DollarSign,
      tone: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Est. Registrations',
      value: formatNumber(stats.estimatedRegistrations),
      icon: Users,
      tone: 'bg-cyan-50 text-cyan-600',
    },
    {
      label: 'Compliance Issues',
      value: formatNumber(stats.complianceErrors),
      icon: AlertTriangle,
      tone: stats.complianceErrors > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Admissions Campaign Overview</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Live metrics computed directly from Connected University SQLite records.
          </p>
        </div>
        {isMarketing && (
          <Link to="/planner" className="btn-primary">
            <Sparkles className="h-4 w-4" />
            New Campaign Brief
          </Link>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="card p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">{label}</div>
              <div className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{value}</div>
            </div>
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Campaign Performance: Estimated Registrations vs. Goal
              </h3>
              <p className="text-xs text-slate-500">
                Based on allocated budgets and selected channels
              </p>
            </div>
          </div>
          {data.performanceChart.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              No campaign data yet. Create an event brief to get started.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.performanceChart} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.75rem',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="estimatedRegistrations"
                    name="Est. Registrations"
                    fill="#4f46e5"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="registrationGoal"
                    name="Goal"
                    fill="#cbd5e1"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Campaign Status Distribution</h3>
            <p className="text-xs text-slate-500">Live count by workflow stage</p>
          </div>
          {data.statusDistribution.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              No campaigns found.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.statusDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {data.statusDistribution.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.75rem',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom grid: Recent Campaigns + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent Campaigns</h3>
            <Link
              to="/campaigns"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Campaign</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Budget</th>
                  <th className="px-4 py-3">Est. Regs</th>
                  <th className="px-4 py-3">Assets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentCampaigns.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-400">
                      No campaigns created yet.
                    </td>
                  </tr>
                ) : (
                  data.recentCampaigns.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/campaigns/${c.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-600"
                        >
                          {c.name}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {c.program} · {formatDate(c.eventDate)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <CampaignStatusBadge status={c.status} />
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-700">
                        {formatCurrency(c.allocatedBudget || c.paidBudget)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {formatNumber(c.estimatedRegistrations)}{' '}
                        <span className="text-xs text-slate-400">/ {c.registrationGoal}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {c.totalAssets > 0 ? `${c.approvedAssets}/${c.totalAssets} approved` : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent Activity</h3>
            <Link
              to="/audit"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Audit log <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentActivity.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-400">
                No recent activity recorded.
              </div>
            ) : (
              data.recentActivity.slice(0, 7).map((item) => (
                <div key={item.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {humanizeAction(item.action)}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 truncate">
                    {item.campaignName ? `${item.campaignName} · ` : ''}
                    {item.userName}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
