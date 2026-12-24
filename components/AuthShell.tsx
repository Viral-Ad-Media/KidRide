import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLockup } from './brand/BrandLockup';
import { RidePreview } from './brand/RidePreview';

/** Frame for every signed-out account page: the form on white, the ride picture beside it on wide screens. */
export const AuthShell: React.FC<{ children: React.ReactNode; /** Sign-up links the legal pages itself and needs the room. */ hideFooter?: boolean }> = ({ children, hideFooter = false }) => (
  <div className="min-h-[100dvh] bg-white lg:grid lg:grid-cols-[minmax(0,1fr),minmax(0,1.05fr)]">
    <main className="kr-auth flex min-h-[100dvh] flex-col px-6 py-6 sm:px-10">
      <Link to="/" className="self-start rounded-xl" aria-label="KidRide home"><BrandLockup size={64} /></Link>
      <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-6">{children}</div>
      {!hideFooter && <p className="flex justify-center gap-6 text-sm text-muted">
        <Link to="/help" className="py-2 hover:text-ink">Help</Link><Link to="/privacy" className="py-2 hover:text-ink">Privacy</Link><Link to="/terms" className="py-2 hover:text-ink">Terms</Link>
      </p>}
    </main>
    <aside className="hidden p-4 lg:block">
      <div className="kr-scene sticky top-4 flex h-[calc(100dvh-2rem)] flex-col items-center justify-center gap-10 overflow-hidden rounded-[32px] px-10">
        <RidePreview />
        <p className="max-w-[420px] text-center text-title font-extrabold tracking-tight text-ink text-balance">Know where they are, from pickup to drop-off.</p>
      </div>
    </aside>
  </div>
);

export const authTitle = 'text-headline font-extrabold text-ink sm:text-[32px]';
export const authError = 'mb-4 rounded-input bg-danger/10 px-4 py-3 text-sm font-medium text-danger';
export const authLink = 'font-semibold text-brand-deep hover:underline';
