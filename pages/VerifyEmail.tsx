import React, { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Input } from '../components/UIComponents';
import { BrandLockup } from '../components/brand/BrandLockup';
import { getDefaultRouteForUser, useAuth } from '../contexts/AuthContext';
import { ApiError } from '../services/api';

// Linked from the confirmation email, for app versions with nowhere to type the code.
export const VerifyEmail: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { verifyCode } = useAuth();
  const [email, setEmail] = useState(params.get('email') || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      navigate(getDefaultRouteForUser(await verifyCode({ email, code, password })));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'KidRide could not be reached. Try again in a moment.');
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand via-brand-deep to-ink px-4 py-10">
      <section className="w-full max-w-md rounded-[32px] bg-white p-6 text-gray-900 shadow-[0_32px_80px_rgba(7,20,60,0.35)]">
        <div className="mb-6"><BrandLockup size={56} /></div>
        <h1 className="text-xl font-bold">Confirm your email</h1>
        <form className="mt-4 space-y-2" onSubmit={submit}>
          <Input label="Email Address" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <Input label="Code from the email" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 10))} required />
          <Input label="Your KidRide password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
          <p className="text-xs text-slate-500">The password you want to log in with, at least 8 characters.</p>
          {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}
          <Button type="submit" fullWidth disabled={busy}>{busy ? 'Checking...' : 'Confirm'}</Button>
          <Link to="/login" className="block pt-2 text-center text-sm font-semibold text-brand-deep">Back to log in</Link>
        </form>
      </section>
    </div>
  );
};
