import React, { FormEvent, useEffect, useState } from 'react';
import { Button, Input } from './UIComponents';
import { useAuth } from '../contexts/AuthContext';
import { ApiError } from '../services/api';
import { User } from '../types';
import { authError, authTitle } from './AuthShell';

interface EmailCodeFormProps {
  email: string;
  /** The password chosen at sign-up. Confirming a new account saves it. */
  password?: string;
  onDone: (user: User) => void;
  onBack?: () => void;
  backLabel?: string;
}

const RESEND_WAIT = 30;

/** Type the code KidRide emailed: confirms a new account, or signs in without a password. */
export const EmailCodeForm: React.FC<EmailCodeFormProps> = ({ email, password, onDone, onBack, backLabel = 'Use a different email' }) => {
  const { verifyCode, requestCode } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [wait, setWait] = useState(RESEND_WAIT);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const problem = (err: unknown) => (err instanceof ApiError ? err.message : 'KidRide could not be reached. Try again in a moment.');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      onDone(await verifyCode({ email, code, password }));
    } catch (err) {
      setError(problem(err));
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(null);
    setNotice(null);
    setWait(RESEND_WAIT);
    try {
      await requestCode(email);
      setCode('');
      setNotice('We sent a new code. Only the newest one works.');
    } catch (err) {
      setError(problem(err));
    }
  };

  return (
    <form onSubmit={submit}>
      <h1 className={authTitle}>Check your email</h1>
      <p className="mb-6 mt-2 text-body text-muted">
        Enter the code we sent to <span className="inline-block max-w-full break-words align-bottom font-semibold text-ink">{email}</span>. It can take a minute, and may be in your spam folder.
      </p>
      <Input
        label="Code"
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 10))}
        inputMode="numeric"
        autoComplete="one-time-code"
        className="!h-16 text-center text-[26px] font-extrabold tracking-[0.3em] tabular-nums"
        aria-label="Code from your email"
        autoFocus
        required
      />
      {notice && <p role="status" className="mb-4 rounded-input bg-success/10 px-4 py-3 text-sm font-medium text-success">{notice}</p>}
      {error && <p role="alert" className={authError}>{error}</p>}
      <Button type="submit" className="!text-body font-bold active:scale-[0.98]" fullWidth disabled={busy || code.length < 6}>{busy ? 'Checking...' : 'Continue'}</Button>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm font-semibold">
        {onBack ? <button type="button" onClick={onBack} className="min-h-[44px] text-muted hover:text-ink">{backLabel}</button> : <span />}
        <button type="button" onClick={() => void resend()} disabled={wait > 0} className="min-h-[44px] text-brand-deep disabled:text-muted">
          {wait > 0 ? `Send again in ${wait}s` : 'Send a new code'}
        </button>
      </div>
    </form>
  );
};
