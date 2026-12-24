import { plateText } from '../services/plates';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ExternalLink, FileText, Loader2, RefreshCw, X, XCircle } from 'lucide-react';
import { ConfirmModal, Modal, StatusChip } from '../components/UIComponents';
import { ScheduleChip } from '../components/UpcomingRides';
import { AdminPaymentLine } from '../components/payments/AdminPaymentLine';
import { ApiError, RideScope } from '../services/api';
import {
  AdminRide,
  ApplicationStatus,
  DOCUMENT_LABELS,
  DocumentKey,
  DriverApplicationDetail,
  DriverApplicationSummary,
  TERMINAL_RIDE_STATUSES,
  adminCancelRide,
  adminOverrideRideStatus,
  blockUser,
  fetchManagedUsers,
  ManagedUser,
  ManagedUserPage,
  RatingSummary,
  revokeDriverApproval,
  unblockUser,
  errorMessage,
  fetchAdminRides,
  fetchDriverApplicationDetail,
  runAutoReview,
  AutoReview,
  fetchDriverApplications,
  reviewDriverApplication,
  reviewDocument,
  DocumentReview,
  RideIncident,
  fetchRideIncidents,
  resolveRideIncidents,
  DriverApplicationVehicle
} from '../services/adminApi';
import { SAFETY_ALERT_LABELS } from '../components/SafetyActions';
import { RideStatus } from '../types';
import { FareBreakdown } from '../components/FareBreakdown';
import { ChatRecordButton } from '../components/ChatRecordButton';
import { formatRidePrice, rideChildNames, rideEarnings } from '../utils/rideData';

const formatDate = (value?: string | null) => {
  if (!value) return 'Unknown';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

export const AdminTabs = () => {
  const cls = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-ink text-white' : 'bg-surface-2 text-muted hover:bg-line'}`;
  return (
    <div className="mb-6 flex flex-wrap gap-2">
      <NavLink to="/admin" end className={cls}>Driver applications</NavLink>
      <NavLink to="/admin/drivers" className={cls}>Drivers</NavLink>
      <NavLink to="/admin/parents" className={cls}>Parents</NavLink>
      <NavLink to="/admin/rides" className={cls}>Rides</NavLink>
      <NavLink to="/admin/live-map" className={cls}>Live map</NavLink>
      <NavLink to="/admin/pricing" className={cls}>Pricing</NavLink>
      <NavLink to="/admin/promotions" className={cls}>Promotions</NavLink>
      <NavLink to="/admin/safety" className={cls}>Safety</NavLink>
      <NavLink to="/admin/verification" className={cls}>Verification</NavLink>
      <NavLink to="/admin/feedback" className={cls}>Tester feedback</NavLink>
    </div>
  );
};

const ErrorBox: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-label text-danger">
    <span className="flex items-start gap-2"><AlertTriangle size={18} className="mt-0.5 shrink-0" />{message}</span>
    {onRetry && (
      <button type="button" onClick={onRetry} className="font-semibold underline">Retry</button>
    )}
  </div>
);

const Loading: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted"><Loader2 size={18} className="animate-spin" />{label}</div>
);

const Empty: React.FC<{ label: string }> = ({ label }) => (
  <div className="rounded-card border border-dashed border-line py-12 text-center text-sm text-muted">{label}</div>
);

interface ConfirmState {
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  // Shown on the button while the action runs, e.g. "Approving...".
  busyLabel?: string;
  tone: 'danger' | 'primary';
  onConfirm: () => Promise<void>;
}

const ConfirmDialog: React.FC<{ state: ConfirmState | null; onClose: () => void }> = ({ state, onClose }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBusy(false);
    setError(null);
  }, [state]);

  if (!state) return null;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await state.onConfirm();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <ConfirmModal
      open
      title={state.title}
      body={state.body}
      confirmLabel={state.confirmLabel}
      busyLabel={state.busyLabel}
      tone={state.tone}
      busy={busy}
      error={error}
      onConfirm={() => void run()}
      onClose={onClose}
    />
  );
};

/* ---------------- Driver applications ---------------- */

const applicationTabs: ApplicationStatus[] = ['pending', 'approved', 'rejected'];

const isPdf = (url: string) => /\.pdf($|\?)/i.test(url.split('#')[0]) || /application%2Fpdf|content-type=application\/pdf/i.test(url);

const DocumentTile: React.FC<{ docKey: DocumentKey; url?: string | null; review?: DocumentReview; onDecide?: (status: 'approved' | 'reupload' | 'clear', note?: string) => Promise<void> }> = ({ docKey, url, review, onDecide }) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [tileError, setTileError] = useState<string | null>(null);
  const label = DOCUMENT_LABELS[docKey];
  const decide = async (status: 'approved' | 'reupload' | 'clear', text?: string) => {
    if (!onDecide) return;
    setBusy(true); setTileError(null);
    try { await onDecide(status, text); setAsking(false); setNote(''); }
    catch (err) { setTileError(errorMessage(err, 'Could not save.')); }
    finally { setBusy(false); }
  };
  const border = review?.status === 'approved' ? 'border-success' : review?.status === 'reupload' ? 'border-warning' : 'border-line';
  return (
    <div className={`rounded-card border bg-surface-2 p-3 ${border}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        {review && <span className={`text-xs font-semibold ${review.status === 'approved' ? 'text-success' : 'text-warning'}`}>{review.status === 'approved' ? 'Accepted' : 'Upload again'}</span>}
      </div>
      {!url ? (
        <p className="py-6 text-center text-sm text-muted">Not provided</p>
      ) : isPdf(url) || failed ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl bg-white py-6 text-sm font-semibold text-brand-deep hover:underline">
          <FileText size={18} /> Open document <ExternalLink size={14} />
        </a>
      ) : (
        <a href={url} target="_blank" rel="noopener noreferrer" className="relative block">
          {!loaded && <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-white text-xs text-muted">Loading preview...</span>}
          <img src={url} alt={label} loading="lazy" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} className="h-44 w-full rounded-xl bg-white object-contain" />
        </a>
      )}
      {review?.status === 'reupload' && review.note && <p className="mt-2 text-xs text-warning">Note: {review.note}</p>}
      {url && onDecide && (
        asking ? (
          <div className="mt-2 space-y-2">
            <input value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} placeholder="What to fix, e.g. blurry, expired" aria-label={`Note for ${label}`} className="w-full rounded-xl border border-line px-3 py-2 text-xs" />
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void decide('reupload', note.trim())} className="flex-1 rounded-full bg-warning/15 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-50">Ask again</button>
              <button type="button" disabled={busy} onClick={() => setAsking(false)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted">Cancel</button>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex gap-2">
            {review?.status !== 'approved' && <button type="button" disabled={busy} onClick={() => void decide('approved')} className="flex-1 rounded-full bg-success/10 px-3 py-1.5 text-xs font-semibold text-success disabled:opacity-50">Looks good</button>}
            {review?.status !== 'reupload' && <button type="button" disabled={busy} onClick={() => setAsking(true)} className="flex-1 rounded-full bg-warning/15 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-50">Ask to upload again</button>}
            {review && <button type="button" disabled={busy} onClick={() => void decide('clear')} className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted">Undo</button>}
          </div>
        )
      )}
      {tileError && <p className="mt-1 text-xs text-danger">{tileError}</p>}
    </div>
  );
};

/** What the free US VIN database said about the car, next to what the driver typed. */
const VinLine: React.FC<{ vehicle: DriverApplicationVehicle }> = ({ vehicle }) => {
  if (!vehicle.vin) return <p className="mt-1 text-sm text-warning">No VIN given. Check the registration photo by hand.</p>;
  const check = vehicle.vinCheck;
  const found = check?.decoded ? [check.decoded.year, check.decoded.make, check.decoded.model].filter(Boolean).join(' ') + (check.decoded.bodyClass ? ` (${check.decoded.bodyClass})` : '') : '';
  const [tone, text] = check?.status === 'matched' ? ['text-success', `matches ${found}`]
    : check?.status === 'mismatch' ? ['text-danger', `belongs to a ${found}: the ${(check.mismatches || []).join(', ')} typed in ${(check.mismatches || []).length > 1 ? 'differ' : 'differs'}`]
    : check?.status === 'unknown' ? ['text-warning', 'is not in the US VIN database. Check the registration photo.']
    : ['text-warning', 'could not be looked up when sent. Check the registration photo.'];
  return (
    <p className="mt-1 text-sm text-muted">
      VIN <span className="font-mono">{vehicle.vin}</span> <span className={`font-semibold ${tone}`}>{text}</span>
    </p>
  );
};

const AUTO_STATUS: Record<string, { label: string; className: string }> = {
  passed: { label: 'Passed', className: 'bg-emerald-50 text-success' },
  waiting: { label: 'Waiting for driver', className: 'bg-amber-50 text-warning' },
  failed: { label: 'Failed', className: 'bg-red-50 text-danger' },
  needs_admin: { label: 'Check by eye', className: 'bg-amber-50 text-warning' },
  on_hold: { label: 'On hold', className: 'bg-slate-100 text-muted' }
};
const AUTO_DECISION: Record<AutoReview['decision'], string> = {
  waiting: 'Waiting for the driver to finish their steps. It approves itself once everything passes.',
  needs_admin: 'Needs you: something failed or could not be checked automatically. Look at the photos and decide.',
  ready: 'Every check passed. Automatic approval is off, so approve it below.',
  approved: 'Approved automatically.'
};

/** The automatic checks for the current submission, with a button to run them again. */
const AutoReviewBox: React.FC<{ applicationId: string; review: AutoReview | null; pending: boolean; onRan: () => void }> = ({ applicationId, review, pending, onRan }) => {
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const run = async () => {
    setRunning(true); setRunError(null);
    try { await runAutoReview(applicationId); onRan(); }
    catch (err) { setRunError(errorMessage(err, 'Could not run the checks.')); }
    finally { setRunning(false); }
  };
  return (
    <div className="mt-5 rounded-card border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">Automatic checks</h4>
        {pending && (
          <button type="button" onClick={() => void run()} disabled={running} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-deep hover:underline disabled:opacity-50">
            <RefreshCw size={12} className={running ? 'animate-spin' : ''} /> {running ? 'Running...' : 'Run checks again'}
          </button>
        )}
      </div>
      {review ? (
        <>
          <p className="mt-1 text-xs text-muted">{AUTO_DECISION[review.decision]} Last run {formatDate(review.checkedAt)}.{review.note ? ` ${review.note}` : ''}</p>
          <ul className="mt-3 space-y-2">
            {review.steps.map((step) => {
              const look = AUTO_STATUS[step.status] || AUTO_STATUS.needs_admin;
              return (
                <li key={step.key} className="flex flex-wrap items-start gap-2 text-sm">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${look.className}`}>{look.label}</span>
                  <span className="font-medium text-ink">{step.label}</span>
                  {step.note && <span className="text-muted">· {step.note}</span>}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-xs text-muted">Not run yet for this submission.</p>
      )}
      {runError && <p role="alert" className="mt-2 text-xs text-danger">{runError}</p>}
    </div>
  );
};

const ApplicationDetailPanel: React.FC<{
  application: DriverApplicationSummary;
  onClose: () => void;
  onReviewed: (decision?: 'approved' | 'rejected') => void;
  setConfirm: (state: ConfirmState | null) => void;
}> = ({ application, onClose, onReviewed, setConfirm }) => {
  const [detail, setDetail] = useState<DriverApplicationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<number>(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDetail(await fetchDriverApplicationDetail(application.id));
      setLoadedAt(Date.now());
    } catch (err) {
      setError(errorMessage(err, 'Could not load application.'));
    } finally {
      setLoading(false);
    }
  }, [application.id]);

  useEffect(() => {
    setNotice(null);
    void load();
  }, [load]);

  const linksMayBeExpired = loadedAt > 0 && Date.now() - loadedAt > 4.5 * 60 * 1000;
  const isPending = application.driverApplicationStatus === 'pending';
  const reuploadCount = (Object.values(detail?.reviews || {}) as (DocumentReview | undefined)[]).filter((review) => review?.status === 'reupload').length;

  const rejectReason = useRef('');

  const startReview = (status: 'approved' | 'rejected') => {
    if (!detail) return;
    rejectReason.current = '';
    const approve = status === 'approved';
    setConfirm({
      title: approve ? `Approve ${application.name}?` : `Reject ${application.name}?`,
      tone: approve ? 'primary' : 'danger',
      confirmLabel: approve ? 'Approve driver' : 'Reject application',
      busyLabel: approve ? 'Checking documents and approving...' : 'Sending back...',
      body: approve ? (
        <>
          <p>Approving activates this driver account so they can see and accept rides with children.</p>
          <p className="font-semibold text-warning">
            Only approve after the operator's real background check and document verification have been completed and passed outside this app. Reviewing the uploaded images here is not a background check.
          </p>
        </>
      ) : (
        <>
          <p>{reuploadCount > 0
            ? `The driver is asked to upload ${reuploadCount} document${reuploadCount > 1 ? 's' : ''} again, with your notes. Documents you accepted carry over, so they only send the rest.`
            : 'The applicant will be marked as rejected and will not be able to accept rides. They can fix their details and apply again.'}</p>
          <label className="block text-sm font-semibold text-ink">
            Reason (shown to the driver)
            <textarea maxLength={500} rows={3} onChange={(event) => { rejectReason.current = event.target.value; }} placeholder="e.g. The insurance document is unreadable. Please upload a clear photo." className="mt-2 w-full rounded-card border border-line p-3 text-sm font-normal" />
          </label>
        </>
      ),
      onConfirm: async () => {
        try {
          await reviewDriverApplication(application.id, status, detail.submittedAt, status === 'rejected' ? rejectReason.current.trim() : undefined);
          onReviewed(status);
        } catch (err) {
          if (err instanceof ApiError && err.status === 409) {
            setNotice(`${err.message || 'This application changed since you opened it.'} The latest version has been reloaded; please review it again.`);
            setConfirm(null);
            void load();
            onReviewed();
            return;
          }
          throw err;
        }
      }
    });
  };

  return (
    <div className="rounded-card border border-line bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="truncate text-xl font-bold text-ink">{application.name}</h3>
          <p className="mt-1 break-all text-sm text-muted">{application.email}{application.phone ? ` - ${application.phone}` : ''}</p>
          <p className="mt-1 text-xs text-muted">Submitted {formatDate(detail?.submittedAt ?? application.submittedAt)}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close detail" className="text-muted hover:text-ink"><X size={20} /></button>
      </div>

      {application.vehicle && (
        <p className="mt-3 text-sm text-muted">
          Vehicle: {[application.vehicle.color, application.vehicle.year, application.vehicle.make, application.vehicle.model].filter(Boolean).join(' ') || 'Not provided'}
          {application.vehicle.plate ? ` (${plateText(application.vehicle)})` : ''}
        </p>
      )}
      {application.vehicle && <VinLine vehicle={application.vehicle} />}

      {notice && <p className="mt-4 text-label font-semibold text-warning">{notice}</p>}

      {detail && <AutoReviewBox applicationId={application.id} review={detail.autoReview} pending={isPending} onRan={() => { void load(); onReviewed(); }} />}

      <div className="mt-5">
        {loading ? <Loading label="Loading documents..." /> : error ? <ErrorBox message={error} onRetry={load} /> : detail && (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>Document links expire 5 minutes after loading.</span>
              <button type="button" onClick={load} className="inline-flex items-center gap-1 font-semibold text-brand-deep hover:underline"><RefreshCw size={12} /> Refresh links</button>
            </div>
            {linksMayBeExpired && <p className="mb-3 text-xs font-medium text-warning">Links may have expired. Refresh to view documents.</p>}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(DOCUMENT_LABELS) as DocumentKey[]).map((key) => (
                <DocumentTile
                  key={`${key}-${loadedAt}`}
                  docKey={key}
                  url={detail.documents[key]}
                  review={detail.reviews[key]}
                  onDecide={isPending ? async (status, note) => {
                    const reviews = await reviewDocument(application.id, key, status, note);
                    setDetail((current) => (current ? { ...current, reviews } : current));
                  } : undefined}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {isPending ? (
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button type="button" disabled={!detail || loading || reuploadCount > 0} title={reuploadCount > 0 ? 'Some documents are marked "upload again"' : undefined} onClick={() => startReview('approved')} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-success px-5 py-3 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-50">
            <CheckCircle2 size={18} /> Approve
          </button>
          <button type="button" disabled={!detail || loading} onClick={() => startReview('rejected')} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-danger px-5 py-3 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-50">
            <XCircle size={18} /> {reuploadCount > 0 ? `Send back: re-upload ${reuploadCount}` : 'Reject'}
          </button>
        </div>
      ) : (
        <p className="mt-6 text-sm text-muted">This application is <strong className="capitalize">{application.driverApplicationStatus}</strong>.</p>
      )}
    </div>
  );
};

export const AdminApplications = () => {
  const [status, setStatus] = useState<ApplicationStatus>('pending');
  const [items, setItems] = useState<DriverApplicationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<DriverApplicationSummary | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  // Switching tabs while a slow request is in flight must not let the old reply win.
  const latestRequest = useRef(0);
  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchDriverApplications(status);
      if (request === latestRequest.current) setItems(result);
    } catch (err) {
      if (request === latestRequest.current) setError(errorMessage(err, 'Could not load driver applications.'));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    setSelected(null);
    void load();
  }, [load]);

  return (
    <div>
      <AdminTabs />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist">
          {applicationTabs.map((tab) => (
            <button key={tab} type="button" role="tab" aria-selected={status === tab} onClick={() => { setFlash(null); setStatus(tab); }}
              className={`rounded-full px-4 py-2 text-sm font-semibold capitalize transition ${status === tab ? 'bg-brand text-ink' : 'bg-white text-muted ring-1 ring-line hover:bg-surface-2'}`}>
              {tab}
            </button>
          ))}
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><RefreshCw size={16} /> Refresh</button>
      </div>

      {flash && <p className="mb-4 text-label font-semibold text-success">{flash}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr),minmax(0,1.4fr)]">
        <div>
          {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={load} /> : items.length === 0 ? (
            <Empty label={`No ${status} applications.`} />
          ) : (
            <ul className="space-y-2">
              {items.map((app) => (
                <li key={app.id}>
                  <button type="button" onClick={() => setSelected(app)}
                    className={`w-full rounded-card border p-4 text-left transition ${selected?.id === app.id ? 'border-brand bg-brand/10' : 'border-line bg-white hover:border-muted/40'}`}>
                    <p className="font-semibold text-ink">{app.name}</p>
                    <p className="mt-1 truncate text-sm text-muted">{app.email}</p>
                    <p className="mt-1 text-xs text-muted">Submitted {formatDate(app.submittedAt)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          {selected ? (
            <ApplicationDetailPanel
              key={selected.id}
              application={selected}
              onClose={() => setSelected(null)}
              setConfirm={setConfirm}
              onReviewed={(decision) => {
                if (decision) {
                  setFlash(`${selected.name} was ${decision}.`);
                  setSelected(null);
                }
                void load();
              }}
            />
          ) : (
            <Empty label="Select an application to view documents." />
          )}
        </div>
      </div>

      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
};

/* ---------------- Rides ---------------- */

const incidentLine = (incident: RideIncident) => {
  const d = incident.details as Record<string, string | number | boolean | undefined>;
  const who = incident.reporterRole === 'system' ? 'Automatic' : incident.reporterRole ? `By the ${incident.reporterRole}` : '';
  const what = incident.kind === 'trip_code' ? `Wrong code, try ${d.attempt} of ${d.maxAttempts}${d.locked ? ' (locked)' : ''}`
    : incident.kind === 'off_route' ? `${d.milesFromRoute} mi from the route`
    : incident.kind === 'stalled' ? `Stopped ${d.stoppedMinutes} min`
    : incident.kind === 'overshoot' ? `${d.metersPastDropoff} m past the drop-off`
    : incident.kind === 'frequent_stops' ? `${d.stops} stops on this trip`
    : incident.kind === 'gps_jump' ? `Jumped ${d.km} km in ${d.seconds} s`
    : d.note ? `"${d.note}"` : 'SOS pressed';
  const where = incident.location ? ` · at ${incident.location.latitude.toFixed(4)}, ${incident.location.longitude.toFixed(4)}` : '';
  return `${new Date(incident.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${SAFETY_ALERT_LABELS[incident.kind]} · ${what}${who ? ` · ${who}` : ''}${where}`;
};

// The ride's safety incidents, newest first, and the button that clears its flag.
const RideIncidents: React.FC<{ ride: AdminRide; onResolved: () => void }> = ({ ride, onResolved }) => {
  const [incidents, setIncidents] = useState<RideIncident[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!ride.safetyAlert) return;
    fetchRideIncidents(ride.id).then(setIncidents).catch(() => setIncidents([]));
  }, [ride.id, ride.safetyAlert, ride.safetyAlertAt]);
  if (!ride.safetyAlert) return null;
  const resolve = async () => {
    setBusy(true); setError(null);
    try { await resolveRideIncidents(ride.id); onResolved(); }
    catch (err) { setError(errorMessage(err, 'Could not update the incident.')); }
    finally { setBusy(false); }
  };
  return (
    <div className="mt-2 max-w-xl rounded-card border border-danger/40 bg-danger/5 px-3 py-2 text-xs">
      <ul className="space-y-1 text-ink">
        {(incidents || []).filter((incident) => !incident.resolvedAt).map((incident) => <li key={incident.id}>{incidentLine(incident)}</li>)}
        {incidents === null && <li className="text-muted">Loading incidents...</li>}
      </ul>
      {error && <p className="mt-1 text-danger">{error}</p>}
      <button type="button" disabled={busy} onClick={() => void resolve()} className="mt-2 rounded-full bg-ink px-3 py-1.5 font-semibold text-white disabled:opacity-50">{busy ? 'Saving...' : 'Mark handled'}</button>
    </div>
  );
};

const scopes: RideScope[] = ['active', 'upcoming', 'past', 'all'];
const allStatuses = Object.values(RideStatus) as RideStatus[];

export const AdminRides = () => {
  const [scope, setScope] = useState<RideScope>('active');
  const [statusFilter, setStatusFilter] = useState<RideStatus | 'any'>('any');
  const [rides, setRides] = useState<AdminRide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [overrideChoice, setOverrideChoice] = useState<Record<string, RideStatus>>({});
  const [flash, setFlash] = useState<string | null>(null);

  const latestRequest = useRef(0);
  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAdminRides(scope, 100);
      if (request === latestRequest.current) setRides(result);
    } catch (err) {
      if (request === latestRequest.current) setError(errorMessage(err, 'Could not load rides.'));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [scope]);

  useEffect(() => { void load(); }, [load]);

  const [bookingFilter, setBookingFilter] = useState<'all' | 'scheduled' | 'needs_attention'>('all');
  const scheduledCount = rides.filter((ride) => ride.isScheduled).length;
  const attentionCount = rides.filter((ride) => ride.scheduleState === 'needs_attention').length;
  const visible = rides
    .filter((ride) => statusFilter === 'any' || ride.status === statusFilter)
    .filter((ride) => bookingFilter === 'all' || (bookingFilter === 'scheduled' ? ride.isScheduled : ride.scheduleState === 'needs_attention'));

  const askCancel = (ride: AdminRide) => setConfirm({
    title: 'Cancel this ride?',
    tone: 'danger',
    confirmLabel: 'Cancel ride',
    body: (
      <>
        <p>Ride {ride.tripCode ? <strong>{ride.tripCode}</strong> : ride.id} is currently <strong>{ride.status.replace(/_/g, ' ')}</strong>.</p>
        {ride.status === RideStatus.IN_PROGRESS && (
          <p className="font-semibold text-warning">The child has already been picked up. Make sure the parent and driver have been contacted and the child's safety is confirmed before cancelling.</p>
        )}
        <p>Cancelled rides cannot be reopened.</p>
      </>
    ),
    onConfirm: async () => {
      await adminCancelRide(ride.id);
      setFlash('Ride cancelled.');
      await load();
    }
  });

  const askOverride = (ride: AdminRide) => {
    const target = overrideChoice[ride.id];
    if (!target || target === ride.status) return;
    setConfirm({
      title: 'Override ride status?',
      tone: TERMINAL_RIDE_STATUSES.includes(target) ? 'danger' : 'primary',
      confirmLabel: 'Set status',
      body: (
        <>
          <p>Change status from <strong>{ride.status.replace(/_/g, ' ')}</strong> to <strong>{target.replace(/_/g, ' ')}</strong>.</p>
          <p>This bypasses the normal driver flow. Parents and drivers will see the new status.</p>
          {TERMINAL_RIDE_STATUSES.includes(target) && <p className="font-medium text-danger">This is a final status; the ride cannot be reopened afterwards.</p>}
        </>
      ),
      onConfirm: async () => {
        await adminOverrideRideStatus(ride.id, target);
        setFlash('Ride status updated.');
        await load();
      }
    });
  };

  return (
    <div>
      <AdminTabs />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {scopes.map((s) => (
            <button key={s} type="button" onClick={() => { setFlash(null); setScope(s); }}
              className={`rounded-full px-4 py-2 text-sm font-semibold capitalize transition ${scope === s ? 'bg-brand text-ink' : 'bg-white text-muted ring-1 ring-line hover:bg-surface-2'}`}>
              {s}
            </button>
          ))}
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><RefreshCw size={16} /> Refresh</button>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {(['any', ...allStatuses] as const).map((s) => {
          const count = s === 'any' ? rides.length : rides.filter((r) => r.status === s).length;
          return (
            <button key={s} type="button" onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${statusFilter === s ? 'bg-ink text-white' : 'bg-surface-2 text-muted hover:bg-line'}`}>
              {s === 'any' ? 'All statuses' : s.replace(/_/g, ' ')} ({count})
            </button>
          );
        })}
      </div>

      <div className="mb-5 flex flex-wrap gap-2" aria-label="Booked for later">
        {([['all', 'Now and later', rides.length], ['scheduled', 'Scheduled', scheduledCount], ['needs_attention', 'Needs attention', attentionCount]] as const).map(([value, label, count]) => (
          <button key={value} type="button" onClick={() => setBookingFilter(value)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${bookingFilter === value ? (value === 'needs_attention' ? 'bg-danger text-white' : 'bg-brand-deep text-white') : value === 'needs_attention' && count > 0 ? 'bg-danger/10 text-danger hover:bg-danger/15' : 'bg-surface-2 text-muted hover:bg-line'}`}>
            {label} ({count})
          </button>
        ))}
      </div>

      {flash && <p className="mb-4 text-label font-semibold text-success">{flash}</p>}

      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={load} /> : visible.length === 0 ? (
        <Empty label="No rides match these filters." />
      ) : (
        <ul className="space-y-3">
          {visible.map((ride) => {
            const terminal = TERMINAL_RIDE_STATUSES.includes(ride.status);
            return (
              <li key={ride.id} className="rounded-card border border-line bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip status={ride.status} />
                      {ride.isScheduled && <ScheduleChip state={ride.scheduleState === 'needs_attention' ? 'needs_attention' : 'scheduled'} />}
                      {ride.safetyAlert && <span className="inline-flex items-center gap-1 rounded-full bg-danger px-2.5 py-0.5 text-xs font-bold text-white"><AlertTriangle size={12} />{SAFETY_ALERT_LABELS[ride.safetyAlert]}</span>}
                      {ride.cancelReason === 'no_show' && <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-muted">No-show</span>}
                      <span className="text-xs font-semibold uppercase text-muted">{ride.serviceType.replace(/_/g, ' ')}</span>
                    </div>
                    <p className="mt-2 break-words text-sm font-semibold text-ink">{ride.pickupLocation || 'Unknown pickup'} &rarr; {ride.dropoffLocation || 'Unknown drop-off'}</p>
                    <p className="mt-1 text-xs text-muted">
                      Pickup {formatDate(ride.pickupTime)}
                      {rideChildNames(ride) ? ` - ${(ride.childIds?.length || 1) > 1 ? 'Children' : 'Child'}: ${rideChildNames(ride)}` : ''}
                      {ride.parentName ? ` - Parent: ${ride.parentName}` : ''}
                      {` - Driver: ${ride.driver?.name || (ride.driverId ? ride.driverId : 'unassigned')}`}
                    </p>
                    <p className="mt-1 text-xs text-muted">ID {ride.id}{ride.tripCode ? ` - Trip code ${ride.tripCode}` : ''}</p>
                    <p className="mt-1 text-xs text-muted">
                      <span className="font-semibold text-ink">Fare {formatRidePrice(ride.price, 'not set', ride.currency)}</span>
                      {` - Driver ${formatRidePrice(rideEarnings(ride), '-', ride.currency)}`}
                      {ride.fare ? (ride.fare.distanceSource === 'none' ? ' - distance unknown' : ` - ${ride.fare.miles.toFixed(1)} mi, ${ride.fare.minutes} min${ride.fare.distanceSource === 'estimate' ? ' (estimated)' : ''}`) : ' - flat price'}
                      {ride.cancellationFee ? ` - Cancellation fee ${formatRidePrice(ride.cancellationFee, '', ride.currency)}` : ''}
                    </p>
                    <AdminPaymentLine ride={ride} onChanged={(message) => { setFlash(message); void load(); }} />
                    <RideIncidents ride={ride} onResolved={() => { setFlash('Incident marked handled.'); void load(); }} />
                    {ride.fare && (
                      <details className="mt-1 max-w-sm text-xs">
                        <summary className="cursor-pointer font-semibold text-brand-deep">Fare breakdown</summary>
                        <FareBreakdown fare={ride.fare} currency={ride.currency} className="mt-1" />
                      </details>
                    )}
                  </div>
                  {/* What the parent and the driver wrote to each other, for looking into an incident or a complaint. */}
                  {ride.driver ? <ChatRecordButton rideId={ride.id} /> : null}
                  {!terminal && (
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                      <select
                        aria-label="Override status"
                        value={overrideChoice[ride.id] || ride.status}
                        onChange={(e) => setOverrideChoice((prev) => ({ ...prev, [ride.id]: e.target.value as RideStatus }))}
                        className="rounded-full border border-line bg-white px-3 py-2 text-sm"
                      >
                        {allStatuses.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                      </select>
                      <button type="button" disabled={!overrideChoice[ride.id] || overrideChoice[ride.id] === ride.status} onClick={() => askOverride(ride)}
                        className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Set status</button>
                      <button type="button" onClick={() => askCancel(ride)} className="rounded-full bg-danger/10 px-4 py-2 text-sm font-semibold text-danger hover:bg-danger/15">Cancel ride</button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {!loading && !error && rides.length >= 100 && <p className="mt-4 text-xs text-muted">Showing the first 100 rides for this scope.</p>}

      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
};

// --- Drivers and parents ---

const formatDay = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

const ratingLabel = (rating?: RatingSummary) => (rating?.count && rating.average !== null ? `★ ${rating.average.toFixed(1)} (${rating.count} ${rating.count === 1 ? 'rating' : 'ratings'})` : 'No ratings yet');

const Detail: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div><dt className="text-xs text-muted">{label}</dt><dd className="mt-0.5 text-sm font-medium text-ink">{value}</dd></div>
);

const PAGE_SIZE = 20;

const vehicleText = (user: ManagedUser) => {
  const text = [user.vehicle?.color, user.vehicle?.year, user.vehicle?.make, user.vehicle?.model].filter(Boolean).join(' ');
  return text ? `${text}${user.vehicle?.plate ? ` (${plateText(user.vehicle)})` : ''}` : 'Not provided';
};

const applicationLabel = (status?: string) => (status === 'none' || !status ? 'Not applied' : status === 'rejected' ? 'Not approved' : status === 'approved' ? 'Approved' : 'Pending');

const ManagedUsersPage: React.FC<{ role: 'driver' | 'parent' }> = ({ role }) => {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ManagedUserPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [viewing, setViewing] = useState<ManagedUser | null>(null);
  const reason = useRef('');
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchManagedUsers(role, { search, page, pageSize: PAGE_SIZE });
      if (request === latestRequest.current) setData(result);
    } catch (err) {
      if (request === latestRequest.current) setError(errorMessage(err, `Could not load ${role}s.`));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [role, search, page]);

  // A new search, page or tab never shows the previous list under the new heading.
  useEffect(() => { setData(null); }, [role, search, page]);
  useEffect(() => { void load(); }, [load]);
  // Search as you type, after a short pause.
  useEffect(() => {
    if (searchInput.trim() === search) return undefined;
    const timer = window.setTimeout(() => { setPage(1); setSearch(searchInput.trim()); }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const reasonField = (label: string, placeholder: string) => (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <textarea maxLength={500} rows={3} placeholder={placeholder} onChange={(event) => { reason.current = event.target.value; }} className="mt-2 w-full rounded-card border border-line p-3 text-sm font-normal" />
    </label>
  );

  const requireReason = () => {
    const value = reason.current.trim();
    if (!value) throw new Error('Please enter a reason.');
    return value;
  };

  const askBlock = (user: ManagedUser) => {
    reason.current = '';
    setConfirm({
      title: `Block ${user.name}?`,
      tone: 'danger',
      confirmLabel: 'Block account',
      body: (
        <>
          <p>They are signed out on every device straight away and cannot log in until you unblock them.</p>
          {reasonField('Reason (internal)', 'e.g. Reported unsafe driving on 20 Oct')}
        </>
      ),
      onConfirm: async () => {
        await blockUser(user.id, requireReason());
        setFlash(`${user.name} was blocked.`);
        void load();
      }
    });
  };

  const askUnblock = (user: ManagedUser) => setConfirm({
    title: `Unblock ${user.name}?`,
    tone: 'primary',
    confirmLabel: 'Unblock account',
    body: <p>They will be able to log in again.{role === 'driver' ? ' Their driver approval is unchanged.' : ''}</p>,
    onConfirm: async () => {
      await unblockUser(user.id);
      setFlash(`${user.name} was unblocked.`);
      void load();
    }
  });

  const askRevoke = (user: ManagedUser) => {
    reason.current = '';
    setConfirm({
      title: `Revoke ${user.name}'s driver approval?`,
      tone: 'danger',
      confirmLabel: 'Revoke approval',
      body: (
        <>
          <p>They stop receiving ride offers immediately. Their application is marked "Not approved" and they can apply again.</p>
          {reasonField('Reason (shown to the driver)', 'e.g. Insurance has expired. Please upload a current policy.')}
        </>
      ),
      onConfirm: async () => {
        await revokeDriverApproval(user.id, requireReason());
        setFlash(`${user.name}'s approval was revoked.`);
        void load();
      }
    });
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const noun = role === 'driver' ? 'drivers' : 'parents';

  return (
    <div>
      <AdminTabs />
      <form
        className="mb-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          setFlash(null);
          // Same search and page: reload anyway so Search always shows fresh data.
          if (searchInput.trim() === search && page === 1) void load();
          else { setPage(1); setSearch(searchInput.trim()); }
        }}
      >
        <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder={`Search ${noun} by name or email`} className="flex-1 rounded-full border border-line bg-white px-4 py-2.5 text-sm" />
        <button type="submit" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink/90">Search</button>
        <button type="button" onClick={() => void load()} className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-muted hover:text-ink"><RefreshCw size={16} /> Refresh</button>
      </form>
      {flash && <p className="mb-4 text-label font-semibold text-success">{flash}</p>}
      {data && (
        <p className="mb-3 flex flex-wrap items-center gap-3 text-xs text-muted">
          <span>{data.total} {noun}{search ? ` matching "${search}"` : ''}</span>
          {role === 'driver' && data.onlineCount !== undefined && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-success"><span className="h-2 w-2 rounded-full bg-success" />{data.onlineCount} online now</span>
          )}
        </p>
      )}

      {loading && !data ? <Loading label={`Loading ${noun}...`} /> : error ? <ErrorBox message={error} onRetry={load} /> : !data?.users.length ? <Empty label={`No ${noun} found.`} /> : (
        <div className="space-y-3">
          {data.users.map((user) => {
            const approved = user.driverApplicationStatus === 'approved';
            return (
              <div key={user.id} className={`rounded-card border bg-white p-5 ${user.isBlocked ? 'border-danger/40' : 'border-line'}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold text-ink">{user.name}</p>
                    <p className="break-all text-sm text-muted">{user.email}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {user.isBlocked && <span className="rounded-full bg-danger/10 px-3 py-1 text-xs font-semibold text-danger">Blocked</span>}
                    {role === 'driver' && user.driverApplicationStatus === 'approved' && (
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${user.isOnline ? 'bg-success/10 text-success' : 'bg-surface-2 text-muted'}`} title={user.lastOnlineAt ? `Last seen ${new Date(user.lastOnlineAt).toLocaleString()}` : 'Not seen online yet'}>
                        <span className={`h-2 w-2 rounded-full ${user.isOnline ? 'bg-success' : 'bg-muted/60'}`} />{user.isOnline ? 'Online' : 'Offline'}
                      </span>
                    )}
                    {role === 'driver' && (
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${approved ? 'bg-success/10 text-success' : user.driverApplicationStatus === 'pending' ? 'bg-warning/10 text-warning' : user.driverApplicationStatus === 'rejected' ? 'bg-danger/10 text-danger' : 'bg-surface-2 text-muted'}`}>
                        {applicationLabel(user.driverApplicationStatus)}
                      </span>
                    )}
                  </div>
                </div>

                <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Detail label="Phone" value={user.phone || 'Not added'} />
                  <Detail label="Joined" value={formatDay(user.joinedAt) || 'Unknown'} />
                  {role === 'driver' ? (
                    <>
                      <Detail label="Vehicle" value={vehicleText(user)} />
                      <Detail label="Rating" value={ratingLabel(user.rating)} />
                      <Detail label="Completed rides" value={user.completedRides ?? 0} />
                      <Detail label="Applied" value={formatDay(user.submittedAt) || 'Not yet'} />
                      <Detail label={approved ? 'Approved' : 'Last decision'} value={formatDay(user.reviewedAt) || (approved ? 'Date not recorded' : 'None yet')} />
                    </>
                  ) : (
                    <>
                      <Detail label="Children" value={user.children ?? 0} />
                      <Detail label="Rides booked" value={user.rides ?? 0} />
                    </>
                  )}
                </dl>
                {user.reviewNote && <p className="mt-3 text-caption text-muted">Review note: {user.reviewNote}</p>}
                {user.isBlocked && user.blockedReason && <p className="mt-3 text-caption text-danger">Blocked{formatDay(user.blockedAt) ? ` on ${formatDay(user.blockedAt)}` : ''}: {user.blockedReason}</p>}

                <div className="mt-4 flex flex-wrap gap-2">
                  {role === 'driver' && user.submittedAt && (
                    <button type="button" onClick={() => setViewing(user)} className="rounded-full bg-surface-2 px-4 py-2 text-sm font-semibold text-ink hover:bg-line">View documents</button>
                  )}
                  {role === 'driver' && approved && (
                    <button type="button" onClick={() => askRevoke(user)} className="rounded-full bg-warning/10 px-4 py-2 text-sm font-semibold text-warning hover:bg-warning/15">Revoke approval</button>
                  )}
                  {user.isBlocked ? (
                    <button type="button" onClick={() => askUnblock(user)} className="rounded-full bg-success/10 px-4 py-2 text-sm font-semibold text-success hover:bg-success/15">Unblock</button>
                  ) : (
                    <button type="button" onClick={() => askBlock(user)} className="rounded-full bg-danger/10 px-4 py-2 text-sm font-semibold text-danger hover:bg-danger/15">Block</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {data && data.total > PAGE_SIZE && (
        <div className="mt-6 flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} className="rounded-full border border-line px-4 py-2 font-semibold disabled:opacity-40">Previous</button>
          <span className="text-muted">Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)} className="rounded-full border border-line px-4 py-2 font-semibold disabled:opacity-40">Next</button>
        </div>
      )}

      <Modal open={!!viewing} onClose={() => setViewing(null)} maxWidth="max-w-4xl" labelledBy="driver-documents">
        {viewing && (
          <ApplicationDetailPanel
            application={{ id: viewing.id, name: viewing.name, email: viewing.email, phone: viewing.phone || '', vehicle: viewing.vehicle, driverApplicationStatus: viewing.driverApplicationStatus || 'none', submittedAt: viewing.submittedAt || null }}
            onClose={() => setViewing(null)}
            onReviewed={() => { setViewing(null); void load(); }}
            setConfirm={setConfirm}
          />
        )}
      </Modal>
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
};

export const AdminDrivers = () => <ManagedUsersPage role="driver" />;
export const AdminParents = () => <ManagedUsersPage role="parent" />;
