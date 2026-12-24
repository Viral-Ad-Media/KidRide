import React, { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Input } from '../components/UIComponents';
import { Heart, Car, UserPlus, LogIn } from 'lucide-react';
import { getDefaultRouteForUser, useAuth } from '../contexts/AuthContext';
import { ApiError } from '../services/api';
import { EmailCodeForm } from '../components/EmailCodeForm';
import { BrandLockup } from '../components/brand/BrandLockup';
import { UserRole } from '../types';

type AuthMode = 'login' | 'signup';

const roleOptions = [
  {
    role: UserRole.PARENT,
    label: 'Parent',
    description: 'Book rides, add children, and track every trip.',
    icon: Heart
  },
  {
    role: UserRole.DRIVER,
    label: 'Driver',
    description: 'Create your account and continue into driver verification.',
    icon: Car
  }
];

const publicLinks = [
  { path: '/', label: 'Home' },
  { path: '/about', label: 'About' },
  { path: '/faq', label: 'FAQ' },
  { path: '/help', label: 'Help' },
  { path: '/contact', label: 'Contact' },
  { path: '/privacy', label: 'Privacy' },
  { path: '/terms', label: 'Terms' }
];

export const Welcome = () => {
  const navigate = useNavigate();
  const { login, register, requestCode } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [selectedRole, setSelectedRole] = useState<UserRole>(UserRole.PARENT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set while waiting for an emailed code. The password is only sent along to confirm a new account.
  const [codeFor, setCodeFor] = useState<{ email: string; password?: string } | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  const isSignup = mode === 'signup';

  const updateForm = (field: keyof typeof formData, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  const handleModeChange = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (isSignup && formData.password.length < 8) {
      setError('Use a password of at least 8 characters.');
      return;
    }
    if (isSignup && !acceptTerms) {
      setError('Please agree to the Terms of Service and Privacy Policy to create an account.');
      return;
    }

    if (isSignup && formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const authenticatedUser = isSignup
        ? await register({
            name: formData.name,
            email: formData.email,
            password: formData.password,
            role: selectedRole,
            acceptTerms
          })
        : await login({
            email: formData.email,
            password: formData.password
          });

      if (!authenticatedUser) {
        setCodeFor({ email: formData.email.trim(), password: formData.password });
        return;
      }

      navigate(getDefaultRouteForUser(authenticatedUser));
    } catch (authError) {
      // The right password, but the address was never confirmed: send a fresh code.
      if (authError instanceof ApiError && (authError.data as { code?: string } | null)?.code === 'email_not_confirmed') {
        try {
          await requestCode(formData.email);
          setCodeFor({ email: formData.email.trim(), password: formData.password.length >= 8 ? formData.password : undefined });
          return;
        } catch { /* fall through to the message */ }
      }
      setError(authError instanceof ApiError ? authError.message : 'Unable to complete authentication right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailCode = async () => {
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError('Enter your email address first.');
      return;
    }
    setLoading(true);
    try {
      await requestCode(formData.email);
      setCodeFor({ email: formData.email.trim() });
    } catch (codeError) {
      setError(codeError instanceof ApiError ? codeError.message : 'KidRide could not be reached. Try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand via-brand-deep to-ink px-6 py-10 text-white">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center gap-10 lg:flex-row lg:items-center lg:gap-16">
        <section className="max-w-xl">
          <div className="mb-8 inline-flex rounded-card bg-white px-5 py-4 shadow-float">
            <BrandLockup size={84} />
          </div>
          {/* The lockup above shows the name; the heading stays for screen readers. */}
          <h1 className="sr-only">KidRide</h1>
          <p className="mt-4 max-w-lg text-lg text-white/82">
            Safe, verified rides for your children, with live tracking from pickup to drop-off.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-xl">
              <p className="text-sm font-semibold text-white">Parents</p>
              <p className="mt-2 text-sm text-white/75">
                Sign up, add your children, and request rides from your live account.
              </p>
            </div>
            <div className="rounded-3xl border border-white/15 bg-slate-950/20 p-5 backdrop-blur-xl">
              <p className="text-sm font-semibold text-white">Drivers</p>
              <p className="mt-2 text-sm text-white/75">
                Create an account, finish verification, and come back with the same login later.
              </p>
            </div>
          </div>
        </section>

        <section className="w-full max-w-md rounded-[32px] bg-white p-6 text-gray-900 shadow-[0_32px_80px_rgba(7,20,60,0.35)]">
          {codeFor ? (
            <EmailCodeForm email={codeFor.email} password={codeFor.password} onDone={(signedIn) => navigate(getDefaultRouteForUser(signedIn))} onBack={() => setCodeFor(null)} />
          ) : (<>
          <div className="mb-6 flex rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleModeChange('login')}
              className={`flex-1 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                mode === 'login' ? 'bg-white text-ink shadow-sm' : 'text-slate-500'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <LogIn size={16} />
                Log In
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('signup')}
              className={`flex-1 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                mode === 'signup' ? 'bg-white text-ink shadow-sm' : 'text-slate-500'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <UserPlus size={16} />
                Sign Up
              </span>
            </button>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-3">
            {roleOptions.map(({ role, label, description, icon: Icon }) => {
              const active = selectedRole === role;

              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setSelectedRole(role);
                    setError(null);
                  }}
                  className={`rounded-3xl border p-4 text-left transition ${
                    active ? 'border-brand bg-brand/10 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-brand-deep">
                    <Icon size={20} className={role === UserRole.PARENT ? 'fill-current' : ''} />
                  </div>
                  <p className="font-semibold text-slate-900">{label}</p>
                  <p className="mt-2 text-xs leading-5 text-slate-500">{description}</p>
                </button>
              );
            })}
          </div>

          <form className="space-y-2" onSubmit={handleSubmit}>
            {isSignup && (
              <Input
                label="Full Name"
                placeholder={selectedRole === UserRole.DRIVER ? 'e.g. Taylor Brooks' : 'e.g. Jordan Lee'}
                value={formData.name}
                onChange={(event) => updateForm('name', event.target.value)}
                autoComplete="name"
                required
              />
            )}

            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={(event) => updateForm('email', event.target.value)}
              autoComplete="email"
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder={isSignup ? 'Create a secure password' : 'Enter your password'}
              value={formData.password}
              onChange={(event) => updateForm('password', event.target.value)}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
            />
            {!isSignup && (
              <div className="-mt-1 text-right">
                <Link to="/reset-password" className="text-sm font-semibold text-brand-deep hover:underline">Forgot password?</Link>
              </div>
            )}

            {isSignup && (
              <Input
                label="Confirm Password"
                type="password"
                placeholder="Repeat your password"
                value={formData.confirmPassword}
                onChange={(event) => updateForm('confirmPassword', event.target.value)}
                autoComplete="new-password"
                required
              />
            )}

            {isSignup && (
              <label className="flex items-start gap-3 rounded-2xl px-1 py-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(event) => { setAcceptTerms(event.target.checked); setError(null); }}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 accent-brand-deep"
                  required
                />
                <span>
                  I am 18 or over and agree to the{' '}
                  <Link to="/terms" target="_blank" className="font-semibold text-brand-deep hover:underline">Terms of Service</Link>{' '}and{' '}
                  <Link to="/privacy" target="_blank" className="font-semibold text-brand-deep hover:underline">Privacy Policy</Link>
                  {selectedRole === UserRole.PARENT ? ', including how my children\'s details and ride locations are used.' : '.'}
                </span>
              </label>
            )}

            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              {isSignup && selectedRole === UserRole.DRIVER
                ? 'After account creation, you will continue into the driver verification application.'
                : 'Parents and drivers use the same sign-in. We open the right screens for your account.'}
            </div>

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <Button fullWidth type="submit" disabled={loading}>
              {loading
                ? (isSignup ? 'Creating account...' : 'Signing in...')
                : (isSignup
                    ? (selectedRole === UserRole.DRIVER ? 'Create Driver Account' : 'Create Parent Account')
                    : 'Continue')}
            </Button>
            {!isSignup && (
              <button type="button" onClick={() => void handleEmailCode()} disabled={loading} className="min-h-[44px] w-full text-sm font-semibold text-brand-deep disabled:opacity-50">
                Email me a sign-in code instead
              </button>
            )}
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center">
            <p className="text-sm text-slate-500">
              {isSignup ? 'Already have an account?' : 'Need a new account?'}
            </p>
            <button
              type="button"
              onClick={() => handleModeChange(isSignup ? 'login' : 'signup')}
              className="mt-2 text-sm font-semibold text-brand-deep"
            >
              {isSignup ? 'Switch to Log In' : 'Switch to Sign Up'}
            </button>

            <button
              type="button"
              onClick={() => navigate('/drive')}
              className="mt-4 block w-full text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              Learn more about driving with KidRide
            </button>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400">
              {publicLinks.map((link) => (
                <Link key={link.path} to={link.path} className="transition hover:text-slate-600">
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
          </>)}
        </section>
      </div>
    </div>
  );
};
