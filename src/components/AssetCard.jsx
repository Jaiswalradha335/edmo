import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  RefreshCw,
  Save,
  ShieldCheck,
  X,
  Eye,
  Sparkles,
} from 'lucide-react';
import { AssetStatusBadge } from './StatusBadge.jsx';
import { humanizeAssetType } from '../utils/format.js';

export function AssetCard({
  asset,
  canEdit = false,
  campaignLaunched = false,
  onSave,
  onRegenerate,
  onApprove,
  compact = false,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(asset.content || {});
  const [busy, setBusy] = useState('');
  const [expanded, setExpanded] = useState(!compact);

  useEffect(() => {
    setDraft(asset.content || {});
  }, [asset.content, asset.version]);

  const isGoogle = asset.channelId === 'google_search';
  const errors = asset.validationErrors || [];
  const hasErrors = errors.length > 0 || !asset.isValid;
  const editable = canEdit && !campaignLaunched;

  const handleSave = async () => {
    setBusy('save');
    try {
      await onSave(asset.id, draft);
      setEditing(false);
    } finally {
      setBusy('');
    }
  };

  const handleRegenerate = async () => {
    setBusy('regen');
    try {
      await onRegenerate(asset.id);
      setEditing(false);
    } finally {
      setBusy('');
    }
  };

  const handleApprove = async () => {
    setBusy('approve');
    try {
      await onApprove(asset.id);
    } finally {
      setBusy('');
    }
  };

  const headlineLen = String(draft.headline || '').length;
  const descLen = String(draft.description || '').length;

  return (
    <div
      className={`card overflow-hidden transition ${
        hasErrors ? 'border-rose-300 ring-1 ring-rose-100' : ''
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{asset.title}</h3>
            <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700">
              {humanizeAssetType(asset.assetType)}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
              <Sparkles className="h-3 w-3" />
              {asset.generationProvider} · v{asset.version}
            </span>
          </div>
          {asset.campaignName && (
            <p className="mt-0.5 text-xs text-slate-500">Campaign: {asset.campaignName}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AssetStatusBadge status={asset.status} />
          {compact && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="btn-secondary px-2.5 py-1 text-xs"
            >
              <Eye className="h-3.5 w-3.5" />
              {expanded ? 'Hide' : 'View'}
            </button>
          )}
        </div>
      </div>

      {/* Compliance Errors */}
      {hasErrors && (
        <div className="border-b border-rose-200 bg-rose-50 px-5 py-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="space-y-1">
              <div className="text-xs font-semibold text-rose-900">
                Compliance validation blocked approval ({errors.length} issue
                {errors.length === 1 ? '' : 's'})
              </div>
              <ul className="list-disc space-y-0.5 pl-4 text-xs text-rose-800">
                {errors.map((err, i) => (
                  <li key={`${err.rule}-${err.field}-${i}`}>{err.message}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Body */}
      {expanded && (
        <div className="p-5 space-y-4">
          {asset.assetType === 'AD_COPY' && (
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <label className="label">Ad Headline</label>
                  {isGoogle && (
                    <span
                      className={`text-xs font-mono font-medium ${
                        headlineLen > 30 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {headlineLen}/30 chars
                    </span>
                  )}
                </div>
                {editing ? (
                  <input
                    className={`input ${isGoogle && headlineLen > 30 ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                    value={draft.headline || ''}
                    onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                  />
                ) : (
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900">
                    {asset.content?.headline}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="label">Ad Description</label>
                  {isGoogle && (
                    <span
                      className={`text-xs font-mono font-medium ${
                        descLen > 90 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {descLen}/90 chars
                    </span>
                  )}
                </div>
                {editing ? (
                  <textarea
                    rows={3}
                    className={`input ${isGoogle && descLen > 90 ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                    value={draft.description || ''}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  />
                ) : (
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 leading-relaxed">
                    {asset.content?.description}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Call to Action</label>
                  {editing ? (
                    <input
                      className="input"
                      value={draft.callToAction || ''}
                      onChange={(e) => setDraft({ ...draft, callToAction: e.target.value })}
                    />
                  ) : (
                    <span className="inline-flex rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                      {asset.content?.callToAction}
                    </span>
                  )}
                </div>
                <div>
                  <label className="label">Target Audience</label>
                  {editing ? (
                    <input
                      className="input"
                      value={draft.targetAudience || ''}
                      onChange={(e) => setDraft({ ...draft, targetAudience: e.target.value })}
                    />
                  ) : (
                    <p className="text-sm text-slate-600">{asset.content?.targetAudience}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {asset.assetType === 'LANDING_PAGE' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Page Headline</label>
                  {editing ? (
                    <input
                      className="input"
                      value={draft.headline || ''}
                      onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                    />
                  ) : (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900">
                      {asset.content?.headline}
                    </p>
                  )}
                </div>
                <div>
                  <label className="label">Subheadline</label>
                  {editing ? (
                    <input
                      className="input"
                      value={draft.subheadline || ''}
                      onChange={(e) => setDraft({ ...draft, subheadline: e.target.value })}
                    />
                  ) : (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                      {asset.content?.subheadline}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="label">Overview</label>
                {editing ? (
                  <textarea
                    rows={3}
                    className="input"
                    value={draft.overview || ''}
                    onChange={(e) => setDraft({ ...draft, overview: e.target.value })}
                  />
                ) : (
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 leading-relaxed">
                    {asset.content?.overview}
                  </p>
                )}
              </div>

              <div>
                <label className="label">Event Highlights</label>
                {editing ? (
                  <textarea
                    rows={3}
                    className="input"
                    value={(draft.highlights || []).join('\n')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        highlights: e.target.value.split('\n').filter((line) => line.trim() !== ''),
                      })
                    }
                    placeholder="One highlight per line"
                  />
                ) : (
                  <ul className="list-disc space-y-1 rounded-lg bg-slate-50 py-2 pl-8 pr-3 text-sm text-slate-700">
                    {(asset.content?.highlights || []).map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Event Details</label>
                  {editing ? (
                    <input
                      className="input"
                      value={draft.eventDetails || ''}
                      onChange={(e) => setDraft({ ...draft, eventDetails: e.target.value })}
                    />
                  ) : (
                    <p className="text-sm text-slate-700">{asset.content?.eventDetails}</p>
                  )}
                </div>
                <div>
                  <label className="label">Primary CTA</label>
                  {editing ? (
                    <input
                      className="input"
                      value={draft.callToAction || ''}
                      onChange={(e) => setDraft({ ...draft, callToAction: e.target.value })}
                    />
                  ) : (
                    <span className="inline-flex rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
                      {asset.content?.callToAction}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="label">Compliance Disclaimer</label>
                {editing ? (
                  <input
                    className="input"
                    value={draft.disclaimer || ''}
                    onChange={(e) => setDraft({ ...draft, disclaimer: e.target.value })}
                  />
                ) : (
                  <p className="text-xs italic text-slate-500">{asset.content?.disclaimer}</p>
                )}
              </div>
            </div>
          )}

          {asset.assetType === 'REGISTRATION_FORM' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Form Title</label>
                  {editing ? (
                    <input
                      className="input"
                      value={draft.title || ''}
                      onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    />
                  ) : (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900">
                      {asset.content?.title}
                    </p>
                  )}
                </div>
                <div>
                  <label className="label">Submit Button Label</label>
                  {editing ? (
                    <input
                      className="input"
                      value={draft.submitLabel || ''}
                      onChange={(e) => setDraft({ ...draft, submitLabel: e.target.value })}
                    />
                  ) : (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                      {asset.content?.submitLabel}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="label">Form Description</label>
                {editing ? (
                  <textarea
                    rows={2}
                    className="input"
                    value={draft.description || ''}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  />
                ) : (
                  <p className="text-sm text-slate-700">{asset.content?.description}</p>
                )}
              </div>

              <div>
                <label className="label">Form Fields</label>
                <div className="flex flex-wrap gap-2">
                  {(asset.content?.fields || []).map((f, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                    >
                      {f.label}
                      {f.required && <span className="text-rose-500">*</span>}
                    </span>
                  ))}
                </div>
              </div>

              <div
                className={`rounded-lg border p-3 ${
                  draft.emailConsentRequired
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-rose-200 bg-rose-50'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    id={`consent-${asset.id}`}
                    disabled={!editing}
                    checked={Boolean(draft.emailConsentRequired)}
                    onChange={(e) =>
                      setDraft({ ...draft, emailConsentRequired: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="flex-1">
                    <label
                      htmlFor={`consent-${asset.id}`}
                      className="text-xs font-semibold text-slate-900"
                    >
                      Require explicit email-consent checkbox
                    </label>
                    {editing ? (
                      <textarea
                        rows={2}
                        className="input mt-2 text-xs"
                        value={draft.emailConsentText || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, emailConsentText: e.target.value })
                        }
                        placeholder="Enter clear email opt-in consent language..."
                      />
                    ) : (
                      <p className="mt-1 text-xs text-slate-700">
                        {asset.content?.emailConsentText || 'No email-consent wording configured.'}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Action Bar */}
          {editable && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
              <div className="flex flex-wrap items-center gap-2">
                {editing ? (
                  <>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={busy !== ''}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {busy === 'save' ? 'Saving…' : 'Save Changes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(asset.content || {});
                        setEditing(false);
                      }}
                      disabled={busy !== ''}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      disabled={busy !== ''}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={handleRegenerate}
                      disabled={busy !== ''}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${busy === 'regen' ? 'animate-spin' : ''}`} />
                      {busy === 'regen' ? 'Regenerating…' : 'Regenerate'}
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {asset.status === 'APPROVED' && !editing ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Approved{asset.approvedByName ? ` by ${asset.approvedByName}` : ''}
                  </span>
                ) : (
                  !editing && (
                    <button
                      type="button"
                      onClick={handleApprove}
                      disabled={busy !== ''}
                      className="btn-success px-3.5 py-1.5 text-xs"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {busy === 'approve' ? 'Validating…' : 'Approve Asset'}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {editing && asset.status === 'APPROVED' && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Note: Saving edits to an approved asset will invalidate its approval and require reapproval before launch.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
