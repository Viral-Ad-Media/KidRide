import React, { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Input } from '../components/UIComponents';
import { AuthShell, authError, authLink, authTitle } from '../components/AuthShell';
import { ApiError, apiRequest } from '../services/api';

// Forgot password: ask for a reset link by email, then (from the link) choose a new password.
export const ResetPassword: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (token && password !== confirm) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    try {
      const result = token
        ? await apiRequest<{ message: string }>('/auth/reset-password', { method: 'POST', body: { token, password } })
        : await apiRequest<{ message: string }>('/auth/forgot-password', { method: 'POST', body: { email } });
      setDone(result.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'KidRide could not be reached. Try again in a moment.');
    } finally { setBusy(false); }
  };

  return (
    <AuthShell>
        <h1 className={authTitle}>{token ? 'Choose a new password' : 'Forgot your password?'}</h1>
        {done ? (
          <>
            <p role="status" className="mt-3 text-body text-muted">{done}</p>
            <Link to="/login" className={`mt-6 inline-block text-sm ${authLink}`}>Back to sign in</Link>
          </>
        ) : (
          <form className="mt-6" onSubmit={submit}>
            {token ? (
              <>
                <Input label="New password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
                <Input label="Repeat new password" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(event) => setConfirm(event.target.value)} required />
                <p className="-mt-2 mb-5 text-sm text-muted">At least 8 characters. You will be signed out on every device.</p>
              </>
            ) : (
              <>
                <p className="mb-6 -mt-3 text-body text-muted">Enter the email you signed up with. We will send a link to choose a new password.</p>
                <Input label="Email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
              </>
            )}
            {error && <p role="alert" className={authError}>{error}</p>}
            <Button type="submit" className="!text-body font-bold active:scale-[0.98]" fullWidth disabled={busy}>{busy ? 'Please wait...' : token ? 'Save new password' : 'Send reset link'}</Button>
            <Link to="/login" className={`mt-5 block py-2 text-center text-sm ${authLink}`}>Back to sign in</Link>
          </form>
        )}
    </AuthShell>
  );
};

export default ResetPassword;
