import React, { FormEvent, useEffect, useState } from 'react';
import { Button, Input } from './UIComponents';
import { useAuth } from '../contexts/AuthContext';
import { ApiError } from '../services/api';
import { User } from '../types';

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
    <form className="space-y-2" onSubmit={submit}>
      <h2 className="text-xl font-bold text-gray-900">Check your email</h2>
      <p className="pb-2 text-sm text-slate-600">
        Enter the code we sent to <span className="break-all font-semibold text-slate-900">{email}</span>. It can take a minute, and may be in your spam folder.
      </p>
      <Input
        label="Code"
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 10))}
        inputMode="numeric"
        autoComplete="one-time-code"
        className="text-center text-xl font-semibold tracking-[0.3em]"
        aria-label="Code from your email"
        autoFocus
        required
      />
      {notice && <p role="status" className="rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-700">{notice}</p>}
      {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}
      <Button type="submit" fullWidth disabled={busy || code.length < 6}>{busy ? 'Checking...' : 'Continue'}</Button>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm font-semibold">
        {onBack ? <button type="button" onClick={onBack} className="min-h-[44px] text-slate-500">{backLabel}</button> : <span />}
        <button type="button" onClick={() => void resend()} disabled={wait > 0} className="min-h-[44px] text-brand-deep disabled:text-slate-400">
          {wait > 0 ? `Send again in ${wait}s` : 'Send a new code'}
        </button>
      </div>
    </form>
  );
};
