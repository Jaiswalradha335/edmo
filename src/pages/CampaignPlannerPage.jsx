import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Calendar, Users, DollarSign, ArrowRight, Lightbulb } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';

const EXAMPLE_BRIEF = {
  eventType: 'Webinar',
  program: 'Online MBA',
  title: 'Discover Your Future with Online MBA',
  eventDate: '2027-01-14',
  eventTime: '6:00 PM EST',
  targetAudience: 'Working professionals interested in higher education',
  registrationGoal: '200',
  paidBudget: '4000',
};

const EMPTY_BRIEF = {
  eventType: 'Webinar',
  program: '',
  title: '',
  eventDate: '',
  eventTime: '6:00 PM EST',
  targetAudience: '',
  registrationGoal: '150',
  paidBudget: '3000',
};

export function CampaignPlannerPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_BRIEF);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const setField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const validateClient = () => {
    const next = {};
    if (!form.eventType.trim()) next.eventType = 'Select an event type.';
    if (!form.program.trim()) next.program = 'Enter the academic program name.';
    if (form.title.trim().length < 3) next.title = 'Event title must be at least 3 characters.';
    if (!form.eventDate) next.eventDate = 'Choose an event date.';
    if (!form.eventTime.trim()) next.eventTime = 'Enter an event time (e.g. 6:00 PM EST).';
    if (form.targetAudience.trim().length < 5) {
      next.targetAudience = 'Describe the target audience (at least 5 characters).';
    }
    const goal = Number(form.registrationGoal);
    if (!Number.isInteger(goal) || goal <= 0) {
      next.registrationGoal = 'Registration goal must be a positive whole number.';
    }
    const budget = Number(form.paidBudget);
    if (Number.isNaN(budget) || budget < 0) {
      next.paidBudget = 'Paid advertising budget must be 0 or greater.';
    }
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateClient();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error('Please correct the highlighted fields in the event brief.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.post('/briefs', {
        eventType: form.eventType.trim(),
        program: form.program.trim(),
        title: form.title.trim(),
        eventDate: form.eventDate,
        eventTime: form.eventTime.trim(),
        targetAudience: form.targetAudience.trim(),
        registrationGoal: Number(form.registrationGoal),
        paidBudget: Number(form.paidBudget),
      });

      const campaignId = created.campaign.id;
      await api.post(`/campaigns/${campaignId}/recommendations/generate`, {});
      toast.success('Event brief saved and channel recommendations generated.');
      navigate(`/campaigns/${campaignId}`);
    } catch (err) {
      if (err.details && typeof err.details === 'object') {
        setErrors(err.details);
      }
      toast.error(err.message || 'Could not create campaign brief.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Workflow Step Strip */}
      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
          {[
            '1. Event Brief',
            '2. Channel Recommendations',
            '3. Plan Approval',
            '4. Draft Assets',
            '5. Compliance & Approvals',
            '6. Simulated Launch',
          ].map((label, idx) => (
            <React.Fragment key={label}>
              <span
                className={`rounded-full px-3 py-1 ${
                  idx === 0
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {label}
              </span>
              {idx < 5 && <span className="text-slate-300">→</span>}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Create Event Campaign Brief</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Provide your event details to generate tailored channel recommendations and budget projections.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(EXAMPLE_BRIEF);
            setErrors({});
            toast.info('Loaded Connected University Online MBA example brief.');
          }}
          className="btn-secondary text-xs"
        >
          <Lightbulb className="h-4 w-4 text-amber-500" />
          Load Online MBA Example
        </button>
      </div>

      <form onSubmit={handleSubmit} className="card p-6 sm:p-8 space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="eventType" className="label">
              Event Type *
            </label>
            <select
              id="eventType"
              className="input"
              value={form.eventType}
              onChange={(e) => setField('eventType', e.target.value)}
            >
              <option value="Webinar">Webinar</option>
              <option value="Virtual Open House">Virtual Open House</option>
              <option value="Information Session">Information Session</option>
              <option value="Campus Tour">Campus Tour</option>
              <option value="Workshop">Workshop</option>
              <option value="Admissions Q&A">Admissions Q&amp;A</option>
            </select>
            {errors.eventType && <p className="mt-1 text-xs text-rose-600">{errors.eventType}</p>}
          </div>

          <div>
            <label htmlFor="program" className="label">
              Academic Program *
            </label>
            <input
              id="program"
              className="input"
              placeholder="e.g. Online MBA"
              value={form.program}
              onChange={(e) => setField('program', e.target.value)}
            />
            {errors.program && <p className="mt-1 text-xs text-rose-600">{errors.program}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="title" className="label">
            Event Title *
          </label>
          <input
            id="title"
            className="input"
            placeholder="e.g. Discover Your Future with Online MBA"
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
          />
          {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title}</p>}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="eventDate" className="label">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> Event Date *
              </span>
            </label>
            <input
              id="eventDate"
              type="date"
              className="input"
              value={form.eventDate}
              onChange={(e) => setField('eventDate', e.target.value)}
            />
            {errors.eventDate && <p className="mt-1 text-xs text-rose-600">{errors.eventDate}</p>}
          </div>

          <div>
            <label htmlFor="eventTime" className="label">
              Event Time *
            </label>
            <input
              id="eventTime"
              className="input"
              placeholder="e.g. 6:00 PM EST"
              value={form.eventTime}
              onChange={(e) => setField('eventTime', e.target.value)}
            />
            {errors.eventTime && <p className="mt-1 text-xs text-rose-600">{errors.eventTime}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="targetAudience" className="label">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> Target Audience *
            </span>
          </label>
          <textarea
            id="targetAudience"
            rows={3}
            className="input"
            placeholder="e.g. Working professionals interested in higher education"
            value={form.targetAudience}
            onChange={(e) => setField('targetAudience', e.target.value)}
          />
          {errors.targetAudience && (
            <p className="mt-1 text-xs text-rose-600">{errors.targetAudience}</p>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="registrationGoal" className="label">
              Registration Goal *
            </label>
            <input
              id="registrationGoal"
              type="number"
              min="1"
              step="1"
              className="input"
              placeholder="200"
              value={form.registrationGoal}
              onChange={(e) => setField('registrationGoal', e.target.value)}
            />
            {errors.registrationGoal && (
              <p className="mt-1 text-xs text-rose-600">{errors.registrationGoal}</p>
            )}
          </div>

          <div>
            <label htmlFor="paidBudget" className="label">
              <span className="inline-flex items-center gap-1">
                <DollarSign className="h-3.5 w-3.5" /> Paid Advertising Budget (USD) *
              </span>
            </label>
            <input
              id="paidBudget"
              type="number"
              min="0"
              step="50"
              className="input"
              placeholder="4000"
              value={form.paidBudget}
              onChange={(e) => setField('paidBudget', e.target.value)}
            />
            <p className="mt-1 text-xs text-slate-500">
              Organic Social Media and Email Marketing carry $0 paid media budget.
            </p>
            {errors.paidBudget && <p className="mt-1 text-xs text-rose-600">{errors.paidBudget}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY_BRIEF);
              setErrors({});
            }}
            className="btn-secondary"
          >
            Reset Form
          </button>
          <button type="submit" disabled={submitting} className="btn-primary px-6 py-2.5">
            <Sparkles className="h-4 w-4" />
            {submitting ? 'Generating Plan…' : 'Save Brief & Generate Recommendations'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
