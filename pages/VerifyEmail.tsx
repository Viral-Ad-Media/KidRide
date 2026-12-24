import React, { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Input } from '../components/UIComponents';
import { AuthShell, authError, authLink, authTitle } from '../components/AuthShell';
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
    <AuthShell>
        <h1 className={authTitle}>Confirm your email</h1>
        <form className="mt-6" onSubmit={submit}>
          <Input label="Email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <Input label="Code from the email" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 10))} required />
          <Input label="Your KidRide password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
          <p className="-mt-2 mb-5 text-sm text-muted">The password you want to log in with, at least 8 characters.</p>
          {error && <p role="alert" className={authError}>{error}</p>}
          <Button type="submit" className="!text-body font-bold active:scale-[0.98]" fullWidth disabled={busy}>{busy ? 'Checking...' : 'Confirm'}</Button>
          <Link to="/login" className={`mt-5 block py-2 text-center text-sm ${authLink}`}>Back to sign in</Link>
        </form>
    </AuthShell>
  );
};
