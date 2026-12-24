import React from 'react';
import { Check, KeyRound, MessageCircle, ShieldCheck } from 'lucide-react';
import { BrandMark } from './BrandMark';

// A drawn example of the live tracking screen, for the home and sign-in pages.
// It is decoration: screen readers get one sentence instead of the pieces.

export const RidePreview: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div role="img" aria-label="Example of a KidRide trip: the car's position on a map, the reviewed driver, the trip code and the safe word." className={`relative mx-auto w-full max-w-[460px] ${className}`}>
    <div aria-hidden="true" className="overflow-hidden rounded-[28px] bg-white shadow-[0_30px_70px_-20px_rgba(3,105,161,0.45)] ring-1 ring-ink/5">
      <div className="relative h-[220px] overflow-hidden bg-[#DDF1FB] sm:h-[270px]">
        <svg viewBox="0 0 460 270" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          <path d="M0 214 C90 190 130 250 230 236 S390 190 460 214 V270 H0 Z" fill="#BFE3F5" />
          <rect x="28" y="24" width="96" height="62" rx="14" fill="#CFEBD8" />
          <rect x="318" y="150" width="112" height="54" rx="14" fill="#CFEBD8" />
          <g stroke="#FFFFFF" strokeLinecap="round" fill="none">
            <path d="M-10 118 H470" strokeWidth="16" />
            <path d="M160 -10 V280" strokeWidth="16" />
            <path d="M296 -10 V280" strokeWidth="12" />
            <path d="M-10 40 L470 -20" strokeWidth="8" />
            <path d="M-10 196 H470" strokeWidth="10" />
          </g>
          <path d="M64 196 H146 Q160 196 160 182 V132 Q160 118 174 118 H282 Q296 118 296 104 V52" stroke="#0369A1" strokeOpacity="0.25" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M64 196 H146 Q160 196 160 182 V132 Q160 118 174 118 H226" stroke="#0369A1" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="64" cy="196" r="9" fill="#FFFFFF" stroke="#0369A1" strokeWidth="5" />
          <path d="M296 56 c-15 -17 -21 -25 -21 -34 a21 21 0 0 1 42 0 c0 9 -6 17 -21 34 Z" fill="#14213D" />
          <circle cx="296" cy="22" r="8" fill="#FFB703" />
        </svg>
        <div className="absolute left-[39%] top-[30%]"><BrandMark size={92} /></div>
        <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-ink shadow-float">
          <span className="h-2 w-2 rounded-full bg-success" /> On the way to school
        </span>
      </div>
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-lead font-extrabold tracking-tight text-ink">Arriving in 6 min</p>
            <p className="text-sm text-muted">Maya was picked up at 7:42</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-success/10 px-3 py-1.5 text-xs font-bold text-success"><ShieldCheck size={14} /> Reviewed driver</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-surface p-3"><p className="flex items-center gap-1.5 text-xs font-semibold text-muted"><KeyRound size={13} /> Trip code</p><p className="mt-1 text-lead font-extrabold tracking-[0.14em] text-ink tabular-nums">4827</p></div>
          <div className="rounded-2xl bg-surface p-3"><p className="flex items-center gap-1.5 text-xs font-semibold text-muted"><MessageCircle size={13} /> Safe word</p><p className="mt-1 flex items-center gap-1.5 text-lead font-extrabold text-ink">Dolphin <Check size={16} className="text-success" /></p></div>
        </div>
      </div>
    </div>
  </div>
);
