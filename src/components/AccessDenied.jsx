import React from 'react';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { humanizeRole } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';

export function AccessDenied({
  title = 'Access Restricted',
  message = 'You do not have permission to access the Campaign Planner. This feature is restricted to Marketing role accounts.',
}) {
  const { user } = useAuth();
  return (
    <div className="mx-auto max-w-xl py-12">
      <div className="card p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-semibold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        {user && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            Signed in as {user.email} · Role: {humanizeRole(user.role)}
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">
          This restriction is enforced on both the frontend interface and backend API endpoints (HTTP 403 Forbidden).
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/dashboard" className="btn-primary">
            <ArrowLeft className="h-4 w-4" />
            Return to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
