import React, { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { Button, Input } from '../components/UIComponents';
import { getDefaultRouteForUser, useAuth } from '../contexts/AuthContext';
import { ApiError } from '../services/api';
import { EmailCodeForm } from '../components/EmailCodeForm';
import { AuthShell, authError, authLink as linkClass, authTitle } from '../components/AuthShell';
import { UserRole } from '../types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const roles = [{ role: UserRole.PARENT, label: "I'm a parent" }, { role: UserRole.DRIVER, label: "I'm a driver" }];

/** Sign in or create an account. `?mode=signup&role=driver` opens it ready for a new driver. */
export const Welcome = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { login, register, requestCode } = useAuth();
  const isSignup = params.get('mode') === 'signup';
  const [role, setRole] = useState<UserRole>(params.get('role') === 'driver' ? UserRole.DRIVER : UserRole.PARENT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set while waiting for an emailed code. The password is only sent along to confirm a new account.
  const [codeFor, setCodeFor] = useState<{ email: string; password?: string } | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const update = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm((current) => ({ ...current, [field]: event.target.value }));

  useEffect(() => { setError(null); }, [isSignup]);
  useEffect(() => { if (params.get('role') === 'driver') setRole(UserRole.DRIVER); }, [params]);

  const problem = (err: unknown) => (err instanceof ApiError ? err.message : 'KidRide could not be reached. Try again in a moment.');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (isSignup && form.password.length < 8) { setError('Use a password of at least 8 characters.'); return; }
    if (isSignup && !acceptTerms) { setError('Please agree to the Terms of Service and Privacy Policy to create an account.'); return; }
    setLoading(true);
    try {
      const user = isSignup
        ? await register({ name: form.name, email: form.email, password: form.password, role, acceptTerms })
        : await login({ email: form.email, password: form.password });
      if (!user) { setCodeFor({ email: form.email.trim(), password: form.password }); return; }
      navigate(getDefaultRouteForUser(user));
    } catch (authError) {
      // The right password, but the address was never confirmed: send a fresh code.
      if (authError instanceof ApiError && (authError.data as { code?: string } | null)?.code === 'email_not_confirmed') {
        try {
          await requestCode(form.email);
          setCodeFor({ email: form.email.trim(), password: form.password.length >= 8 ? form.password : undefined });
          return;
        } catch { /* fall through to the message */ }
      }
      setError(problem(authError));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailCode = async () => {
    setError(null);
    if (!EMAIL.test(form.email.trim())) { setError('Enter your email address first.'); return; }
    setLoading(true);
    try {
      await requestCode(form.email);
      setCodeFor({ email: form.email.trim() });
    } catch (codeError) {
      setError(problem(codeError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell hideFooter={isSignup && !codeFor}>
          {codeFor ? (
            <EmailCodeForm email={codeFor.email} password={codeFor.password} onDone={(signedIn) => navigate(getDefaultRouteForUser(signedIn))} onBack={() => setCodeFor(null)} />
          ) : (<>
            <h1 className={authTitle}>{isSignup ? 'Create your account' : 'Welcome back'}</h1>
            <p className="kr-auth-intro mt-2 text-body text-muted">
              {!isSignup ? 'Sign in to see your rides.' : role === UserRole.DRIVER ? 'Next, you will complete a short driver application.' : 'Add your children and book their first ride.'}
            </p>

            <form className="kr-auth-form mt-6" onSubmit={handleSubmit}>
              {isSignup && (<>
                <div role="radiogroup" aria-label="Account type" className="mb-4 grid grid-cols-2 gap-1 rounded-[16px] bg-surface-2 p-1">
                  {roles.map((option) => (
                    <button key={option.role} type="button" role="radio" aria-checked={role === option.role} onClick={() => setRole(option.role)}
                      className={`min-h-[44px] rounded-control text-sm font-semibold transition-colors duration-150 ${role === option.role ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
                      {option.label}
                    </button>
                  ))}
                </div>
                <Input label="Full name" placeholder="e.g. Jordan Lee" value={form.name} onChange={update('name')} autoComplete="name" required />
              </>)}

              <Input label="Email" type="email" placeholder="you@example.com" value={form.email} onChange={update('email')} autoComplete="email" required />

              <div className="relative">
                {!isSignup && <Link to="/reset-password" className={`absolute right-0 top-0 z-10 text-sm ${linkClass}`}>Forgot?</Link>}
                <Input label="Password" type={revealed ? 'text' : 'password'} placeholder={isSignup ? 'At least 8 characters' : 'Your password'} value={form.password} onChange={update('password')}
                  autoComplete={isSignup ? 'new-password' : 'current-password'} className="pr-12" required />
                <button type="button" onClick={() => setRevealed((value) => !value)} aria-label={revealed ? 'Hide password' : 'Show password'} className="absolute bottom-1 right-1 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:text-ink">
                  {revealed ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {isSignup && (
                <label className="mb-4 flex items-start gap-3 text-[13px] leading-5 text-muted">
                  <input type="checkbox" checked={acceptTerms} onChange={(event) => { setAcceptTerms(event.target.checked); setError(null); }} className="h-5 w-5 shrink-0 accent-brand-deep" required />
                  <span>
                    I am 18 or over and agree to the <Link to="/terms" target="_blank" className={linkClass}>Terms of Service</Link> and <Link to="/privacy" target="_blank" className={linkClass}>Privacy Policy</Link>
                    {role === UserRole.PARENT ? ", including how my children's details and ride locations are used." : '.'}
                  </span>
                </label>
              )}

              {error && <p role="alert" className={authError}>{error}</p>}

              <Button fullWidth type="submit" disabled={loading} className="!text-body font-bold active:scale-[0.98]">
                {loading ? (isSignup ? 'Creating account...' : 'Signing in...') : isSignup ? 'Create account' : 'Sign in'}
              </Button>
              {!isSignup && (
                <Button fullWidth variant="secondary" onClick={() => void handleEmailCode()} disabled={loading} type="button" className="mt-3 !text-body active:scale-[0.98]">Email me a code</Button>
              )}
            </form>

            <p className="kr-auth-switch mt-4 text-center text-sm text-muted">
              {isSignup ? 'Already have an account? ' : 'New to KidRide? '}
              <button type="button" onClick={() => setParams(isSignup ? {} : { mode: 'signup' }, { replace: true })} className={`min-h-[44px] ${linkClass}`}>{isSignup ? 'Sign in' : 'Create an account'}</button>
            </p>
          </>)}
    </AuthShell>
  );
};
