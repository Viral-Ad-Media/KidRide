import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Star, X } from 'lucide-react';
import { AdminTabs } from './Admin';
import { apiRequest, getStoredToken } from '../services/api';

// Admin console: what testers sent from the feedback form on the test-apps site
// (kidride-test-apps.vercel.app/feedback) - problems, experiences and
// suggestions, with their screenshots. Mark each one seen or done and keep a note.

type Kind = 'problem' | 'experience' | 'suggestion';
type Status = 'new' | 'seen' | 'done';

interface Report {
  id: string;
  createdAt: string;
  kind: Kind;
  app: 'parent' | 'driver' | 'both' | 'other';
  rating: number | null;
  summary: string;
  details: string;
  steps: string | null;
  phoneModel: string | null;
  name: string | null;
  contact: string | null;
  userAgent: string | null;
  status: Status;
  adminNote: string | null;
  screenshots: string[];
}
interface ListResult { items: Report[]; totals: Record<Status, number> }

const KIND: Record<Kind, { label: string; cls: string }> = {
  problem: { label: 'Problem', cls: 'bg-red-50 text-red-700' },
  experience: { label: 'Experience', cls: 'bg-sky-50 text-brand-deep' },
  suggestion: { label: 'Suggestion', cls: 'bg-amber-50 text-amber-800' }
};
const APP = { parent: 'Parent app', driver: 'Driver app', both: 'Both apps', other: 'Other' } as const;
const STATUS: Record<Status, string> = { new: 'New', seen: 'Seen', done: 'Done' };
const TESTER_FORM = 'https://kidride-test-apps.vercel.app/feedback/';

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const chip = (active: boolean) => `rounded-full px-4 py-2 text-label font-semibold ${active ? 'bg-ink text-white' : 'bg-surface-2 text-muted hover:bg-line'}`;

const ReportCard: React.FC<{ report: Report; onSaved: () => void; onOpen: (url: string) => void }> = ({ report, onSaved, onOpen }) => {
  const [note, setNote] = useState(report.adminNote || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (changes: { status?: Status; adminNote?: string }) => {
    setBusy(true); setError(null);
    try {
      await apiRequest(`/admin/tester-feedback/${report.id}`, { method: 'PATCH', token: getStoredToken(), body: changes });
      onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save.'); }
    finally { setBusy(false); }
  };

  return (
    <section className={`rounded-card border bg-white p-5 ${report.status === 'new' ? 'border-brand' : 'border-line'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-0.5 text-caption font-bold ${KIND[report.kind].cls}`}>{KIND[report.kind].label}</span>
            <span className="text-caption font-semibold text-muted">{APP[report.app]}</span>
            {report.rating !== null && (
              <span className="flex items-center gap-0.5 text-amber-500" aria-label={`${report.rating} of 5 stars`}>
                {Array.from({ length: 5 }, (_, index) => <Star key={index} size={14} fill={index < report.rating! ? 'currentColor' : 'none'} />)}
              </span>
            )}
          </div>
          <h2 className="mt-2 text-lead font-extrabold tracking-tight">{report.summary}</h2>
          <p className="mt-0.5 text-caption text-muted">
            {when(report.createdAt)}
            {report.name ? ` · ${report.name}` : ''}
            {report.contact ? ` · ${report.contact}` : ''}
            {report.phoneModel ? ` · ${report.phoneModel}` : ''}
          </p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Status">
          {(Object.keys(STATUS) as Status[]).map((status) => (
            <button key={status} type="button" disabled={busy} aria-pressed={report.status === status} onClick={() => void save({ status })}
              className={`rounded-full px-3 py-1 text-caption font-semibold disabled:opacity-50 ${report.status === status ? 'bg-ink text-white' : 'bg-surface-2 text-muted'}`}>
              {STATUS[status]}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 whitespace-pre-wrap text-body">{report.details}</p>
      {report.steps && (
        <div className="mt-3">
          <p className="text-caption font-semibold text-muted">What they were doing</p>
          <p className="whitespace-pre-wrap text-label">{report.steps}</p>
        </div>
      )}

      {report.screenshots.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {report.screenshots.map((url, index) => (
            <button key={url} type="button" onClick={() => onOpen(url)} className="overflow-hidden rounded-xl border border-line" aria-label={`Open screenshot ${index + 1}`}>
              <img src={url} alt={`Screenshot ${index + 1}`} className="h-40 w-auto object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="min-w-[240px] flex-1">
          <span className="text-caption font-semibold text-muted">Team note</span>
          <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} placeholder="e.g. Fixed in the 20 Dec build"
            className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-label focus:border-brand focus:outline-none" />
        </label>
        <button type="button" disabled={busy || note === (report.adminNote || '')} onClick={() => void save({ adminNote: note })}
          className="rounded-full bg-surface-2 px-4 py-2 text-label font-semibold disabled:opacity-50">
          {busy ? 'Saving...' : 'Save note'}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-label text-danger">{error}</p>}
      {report.userAgent && <p className="mt-3 truncate text-caption text-muted" title={report.userAgent}>Device: {report.userAgent}</p>}
    </section>
  );
};

export const AdminFeedback = () => {
  const [list, setList] = useState<ListResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(() => {
    const query = new URLSearchParams();
    if (status !== 'all') query.set('status', status);
    if (kind !== 'all') query.set('kind', kind);
    return apiRequest<ListResult>(`/admin/tester-feedback${query.toString() ? `?${query.toString()}` : ''}`, { token: getStoredToken() })
      .then((result) => { setList(result); setError(null); })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load tester feedback.'));
  }, [status, kind]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div>
      <AdminTabs />
      <p className="mb-5 max-w-3xl text-label text-muted">
        Problems, experiences and suggestions sent by testers from the feedback form at{' '}
        <a href={TESTER_FORM} target="_blank" rel="noreferrer" className="font-semibold text-brand-deep underline">kidride-test-apps.vercel.app/feedback</a>.
        Mark each one Seen or Done and leave a note for the team. Screenshot links last an hour; reload the page for fresh ones.
      </p>

      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className={chip(status === 'all')} onClick={() => setStatus('all')}>All</button>
        {(Object.keys(STATUS) as Status[]).map((value) => (
          <button key={value} type="button" className={chip(status === value)} onClick={() => setStatus(value)}>
            {STATUS[value]}{list ? ` (${list.totals[value]})` : ''}
          </button>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        <button type="button" className={chip(kind === 'all')} onClick={() => setKind('all')}>Every type</button>
        {(Object.keys(KIND) as Kind[]).map((value) => (
          <button key={value} type="button" className={chip(kind === value)} onClick={() => setKind(value)}>{KIND[value].label}s</button>
        ))}
      </div>

      {error && <p role="alert" className="mb-4 text-label text-danger">{error}</p>}
      {!list && !error && <p className="flex items-center gap-2 text-label text-muted"><Loader2 size={16} className="animate-spin" /> Loading feedback...</p>}
      {list && list.items.length === 0 && <p className="text-label text-muted">Nothing here yet.</p>}

      <div className="max-w-3xl space-y-4">
        {list?.items.map((report) => <ReportCard key={`${report.id}:${report.status}:${report.adminNote || ''}`} report={report} onSaved={() => void load()} onOpen={setOpen} />)}
      </div>

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Screenshot" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setOpen(null)}>
          <button type="button" aria-label="Close" onClick={() => setOpen(null)} className="absolute right-4 top-4 rounded-full bg-white/90 p-2 text-ink"><X size={20} /></button>
          <img src={open} alt="Screenshot, full size" className="max-h-full max-w-full rounded-xl" onClick={(event) => event.stopPropagation()} />
        </div>
      )}
    </div>
  );
};
