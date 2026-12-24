import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Baby,
  Car,
  ClipboardCheck,
  FileText,
  HelpCircle,
  KeyRound,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Repeat,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users
} from 'lucide-react';
import { RidePreview } from '../components/brand/RidePreview';
import { CtaBand, FeatureCard, PageHero, PublicSiteLayout, SectionBlock } from '../components/PublicSite';

const safetyFeatures = [
  {
    icon: KeyRound,
    title: 'Trip codes',
    body: 'Each ride has a trip code that the driver and your child can confirm at pickup, so everyone knows they have the right ride.'
  },
  {
    icon: MessageCircle,
    title: 'Safe words',
    body: 'Rides carry a safe word your child can ask for before getting in the car. If the driver cannot give it, the child should not get in.'
  },
  {
    icon: UserCheck,
    title: 'Driver verification',
    body: 'Drivers submit an application with license, insurance, registration and identity photos. Accounts are only activated after the application is reviewed and approved.'
  },
  {
    icon: Navigation,
    title: 'Live GPS tracking',
    body: 'Once a ride is underway, parents can follow its progress on a live map and see status updates from pickup to drop-off.'
  }
];

const serviceTypes = [
  { icon: MapPin, title: 'Pickup only', body: 'A driver collects your child from a location such as school or practice.' },
  { icon: Car, title: 'Drop-off only', body: 'A driver takes your child to where they need to be.' },
  { icon: Repeat, title: 'Pickup and drop-off', body: 'A single booking that covers both legs of the trip.' },
  { icon: Baby, title: 'Stay with child and drop-off', body: 'The driver waits with your child at the destination before the drop-off leg.' }
];

const parentSteps = [
  { title: 'Create your account', body: 'Sign up as a parent and add a profile for each child you will book rides for.' },
  { title: 'Book a ride', body: 'Choose the service type, pickup and drop-off locations, and time.' },
  { title: 'Share the trip code and safe word', body: 'Go over the trip code and safe word with your child before pickup.' },
  { title: 'Follow along', body: 'Track the ride live and see each status change until your child arrives.' }
];

const driverSteps = [
  { title: 'Create a driver account', body: 'Sign up and choose the driver role.' },
  { title: 'Submit your application', body: 'Upload your license, insurance, vehicle registration and identity photos.' },
  { title: 'Wait for review', body: 'Your application is reviewed by the KidRide team before your account is activated.' },
  { title: 'Accept rides', body: 'Once approved, see open jobs and move rides through each step in the driver console.' }
];

const StepList: React.FC<{ steps: { title: string; body: string }[] }> = ({ steps }) => (
  <ol className="space-y-4">
    {steps.map((step, index) => (
      <li key={step.title} className="flex gap-4">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-ink">{index + 1}</span>
        <div>
          <p className="font-semibold text-slate-950">{step.title}</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">{step.body}</p>
        </div>
      </li>
    ))}
  </ol>
);

const Prose: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 text-sm leading-7 text-slate-600 shadow-sm sm:p-8">{children}</div>
);

const Steps: React.FC<{ steps: { title: string; body: string }[] }> = ({ steps }) => (
  <ol className="grid gap-x-8 md:grid-cols-4">
    {steps.map((step, index) => (
      <li key={step.title} className="relative flex gap-4 pb-7 last:pb-0 md:block md:pb-0">
        {index < steps.length - 1 && <span aria-hidden="true" className="absolute bottom-1 left-[17px] top-11 w-0.5 rounded bg-line md:bottom-auto md:left-12 md:right-[-24px] md:top-[17px] md:h-0.5 md:w-auto" />}
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-ink">{index + 1}</span>
        <div className="md:mt-5">
          <h3 className="text-body font-bold text-ink md:text-lead">{step.title}</h3>
          <p className="mt-1 text-[15px] leading-6 text-muted">{step.body}</p>
        </div>
      </li>
    ))}
  </ol>
);

const heading = 'text-[28px] font-extrabold leading-[1.12] tracking-[-0.025em] text-ink text-balance sm:text-[40px]';

export const LandingPage = () => {
  const [audience, setAudience] = React.useState<'parents' | 'drivers'>('parents');
  return (
    <PublicSiteLayout>
      <section className="px-3 pt-3 sm:px-4">
        <div className="kr-scene mx-auto max-w-[1360px] overflow-hidden rounded-[28px] sm:rounded-[36px]">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[1.08fr,0.92fr] lg:gap-14 lg:py-20">
            <div>
              <h1 className="text-[38px] font-extrabold leading-[1.04] tracking-[-0.035em] text-ink text-balance sm:text-[56px] lg:text-[64px]">Safe rides for your kids, with you in the loop.</h1>
              <p className="mt-5 max-w-lg text-[17px] leading-7 text-ink/75 sm:text-lead sm:leading-8">Book a reviewed driver, share a trip code and safe word, and follow the car live from pickup to drop-off.</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link to="/login?mode=signup" className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full bg-ink px-7 text-body font-bold text-white transition hover:bg-ink/90 active:scale-[0.98]">Create an account <ArrowRight size={18} /></Link>
                <Link to="/for-drivers" className="inline-flex min-h-[54px] items-center justify-center rounded-full bg-white px-7 text-body font-bold text-ink transition hover:bg-white/80 active:scale-[0.98]">Drive with KidRide</Link>
              </div>
            </div>
            <RidePreview />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-24">
        <h2 className={`max-w-xl ${heading}`}>Ways to check it is the right car.</h2>
        <div className="mt-8 grid gap-4 sm:mt-12 md:grid-cols-6">
          {safetyFeatures.map(({ icon: Icon, title, body }, index) => (
            <article key={title} className={`rounded-[24px] p-6 sm:p-8 ${[
              'bg-brand/20 md:col-span-3', 'bg-accent/20 md:col-span-3', 'bg-white ring-1 ring-line md:col-span-4', 'bg-ink text-white md:col-span-2'
            ][index]}`}>
              <Icon size={26} className={index === 3 ? 'text-brand' : 'text-brand-deep'} />
              <h3 className={`mt-5 text-[20px] font-extrabold tracking-tight ${index === 3 ? 'text-white' : 'text-ink'}`}>{title}</h3>
              <p className={`mt-2 max-w-lg text-[15px] leading-6 ${index === 3 ? 'text-white/75' : 'text-ink/70'}`}>{body}</p>
            </article>
          ))}
        </div>
        <Link to="/safety-info" className="mt-6 inline-flex min-h-[44px] items-center gap-2 text-body font-bold text-brand-deep hover:underline">How we keep rides safe <ArrowRight size={18} /></Link>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-24">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <h2 className={heading}>How it works</h2>
            <div role="group" aria-label="Show steps for" className="grid grid-cols-2 gap-1 rounded-[16px] bg-surface-2 p-1 sm:w-[260px]">
              {(['parents', 'drivers'] as const).map((key) => (
                <button key={key} type="button" aria-pressed={audience === key} onClick={() => setAudience(key)}
                  className={`min-h-[44px] rounded-control text-sm font-bold capitalize transition-colors duration-150 ${audience === key ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{key}</button>
              ))}
            </div>
          </div>
          <div className="mt-8 sm:mt-12"><Steps steps={audience === 'parents' ? parentSteps : driverSteps} /></div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-6 sm:py-24 lg:grid-cols-[0.8fr,1.2fr] lg:gap-16">
        <h2 className={heading}>One ride, or the whole school run.</h2>
        <ul className="divide-y divide-line border-y border-line">
          {serviceTypes.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4 py-5">
              <Icon size={22} className="mt-0.5 shrink-0 text-brand-deep" />
              <div><h3 className="text-body font-bold text-ink">{title}</h3><p className="mt-1 text-[15px] leading-6 text-muted">{body}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <CtaBand title="Ready for the first ride?" description="Create a parent account and add your children, or apply to drive." primary={{ to: '/login?mode=signup', label: 'Create an account' }} secondary={{ to: '/for-drivers', label: 'Learn about driving' }} />
      <div className="h-8 sm:h-16" />
    </PublicSiteLayout>
  );
};

export const MarketingAboutPage = () => (
  <PublicSiteLayout>
    <PageHero
      icon={Sparkles}
      eyebrow="About KidRide"
      title="Built for families that need predictable rides."
      description="KidRide is designed around school runs, activity drop-offs, and the extra coordination that comes with transporting children."
    />
    <SectionBlock>
      <div className="grid gap-6 md:grid-cols-2">
        <Prose>
          <h2 className="text-lg font-bold text-slate-950">What KidRide does</h2>
          <p>KidRide gives parents one place to manage child profiles, request rides, follow trip progress and keep driver details visible throughout the ride.</p>
          <p>Drivers get their own flow: an application with document review, and a driver console for accepting and progressing rides once approved.</p>
        </Prose>
        <Prose>
          <h2 className="text-lg font-bold text-slate-950">Why it exists</h2>
          <p>Most ride apps are built for adults moving themselves. KidRide assumes a parent is coordinating transport for someone else, and needs more visibility and more trust signals before a ride starts.</p>
          <p>That shapes everything from how drivers are onboarded to how a child confirms they are getting into the right car.</p>
        </Prose>
      </div>
    </SectionBlock>
    <CtaBand title="See how KidRide works" description="Start with a parent account, or learn what it takes to drive." primary={{ to: '/login?mode=signup', label: 'Sign up' }} secondary={{ to: '/safety-info', label: 'Our approach to safety' }} />
  </PublicSiteLayout>
);

export const SafetyInfoPage = () => (
  <PublicSiteLayout>
    <PageHero
      icon={ShieldCheck}
      eyebrow="Safety"
      title="Safety checks that are part of every ride."
      description="Here is what KidRide does to help parents feel confident handing off a trip, and what we recommend families do too."
    />
    <SectionBlock>
      <div className="grid gap-4 sm:grid-cols-2">
        {safetyFeatures.map((feature) => (
          <FeatureCard key={feature.title} icon={feature.icon} title={feature.title}>{feature.body}</FeatureCard>
        ))}
      </div>
    </SectionBlock>
    <SectionBlock title="Driver review">
      <Prose>
        <p>Every driver account starts as an application. Drivers upload their driver's license, proof of insurance, vehicle registration, and identity photos taken from several angles.</p>
        <p>The KidRide team reviews each application before it is approved. Drivers cannot see or accept rides until their application has been approved, and an application can be rejected at review.</p>
      </Prose>
    </SectionBlock>
    <SectionBlock title="Tips for families">
      <Prose>
        <ul className="list-disc space-y-2 pl-5">
          <li>Go over the trip code and safe word with your child before every ride.</li>
          <li>Teach your child not to get in the car if the driver cannot confirm the safe word.</li>
          <li>Check the driver and vehicle details shown in the app before pickup.</li>
          <li>Keep the ride open in the app so you can follow live status updates.</li>
          <li>In an emergency, contact local emergency services first.</li>
        </ul>
      </Prose>
    </SectionBlock>
    <CtaBand title="Questions about safety?" description="Read the FAQ or get in touch with the KidRide team." primary={{ to: '/faq', label: 'Read the FAQ' }} secondary={{ to: '/contact', label: 'Contact us' }} />
  </PublicSiteLayout>
);

export const ForDriversPage = () => (
  <PublicSiteLayout>
    <PageHero
      icon={Car}
      eyebrow="For drivers"
      title="Drive with KidRide."
      description="Help families get their kids to school, practice and activities. Every driver goes through an application and review before taking rides."
    />
    <SectionBlock title="How to become a driver">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <StepList steps={driverSteps} />
      </div>
    </SectionBlock>
    <SectionBlock title="What you will need">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FeatureCard icon={BadgeCheck} title="Driver's license">A valid license, uploaded as an image or PDF.</FeatureCard>
        <FeatureCard icon={FileText} title="Insurance">Proof of current vehicle insurance.</FeatureCard>
        <FeatureCard icon={ClipboardCheck} title="Vehicle registration">Registration for the vehicle you plan to drive.</FeatureCard>
        <FeatureCard icon={UserCheck} title="Identity photos">Photos of you from the front, left and right, taken in the app.</FeatureCard>
      </div>
    </SectionBlock>
    <SectionBlock title="On every ride">
      <Prose>
        <p>Drivers confirm the trip code with the child at pickup and should be ready to give the ride's safe word when asked. The driver console walks you through each step: arriving at pickup, picking up the child, and completing the ride.</p>
      </Prose>
    </SectionBlock>
    <CtaBand title="Ready to apply?" description="Create a driver account, then complete your application." primary={{ to: '/login?mode=signup&role=driver', label: 'Create a driver account' }} secondary={{ to: '/drive', label: 'Driver overview' }} />
  </PublicSiteLayout>
);

const faqs = [
  { q: 'Who can book a ride?', a: 'Parents and guardians with a KidRide parent account. You add a profile for each child before booking.' },
  { q: 'What service types are available?', a: 'Pickup only, drop-off only, pickup and drop-off, and stay with child and drop-off.' },
  { q: 'What is a trip code?', a: 'A code attached to each ride that the driver and your child can confirm at pickup to make sure it is the right ride.' },
  { q: 'What is a safe word?', a: 'A word attached to the ride that your child can ask the driver for. If the driver cannot give it, your child should not get in the car.' },
  { q: 'Can I see where the ride is?', a: 'Yes. While a ride is in progress you can follow it on a live map in the app, along with status updates.' },
  { q: 'How are drivers reviewed?', a: 'Drivers submit an application with their license, insurance, registration and identity photos. Their account is only activated after the KidRide team reviews and approves the application.' },
  { q: 'How do I become a driver?', a: 'Create an account with the driver role and complete the driver application. You will be able to accept rides once your application is approved.' },
  { q: 'Can I cancel a ride?', a: 'Rides can be cancelled from the app before they are completed. See the Terms of Service for details.' },
  { q: 'How is my data handled?', a: 'See our Privacy Policy for what we collect and how it is used.' }
];

export const FaqPage = () => (
  <PublicSiteLayout>
    <PageHero icon={HelpCircle} eyebrow="FAQ" title="Frequently asked questions" description="Quick answers for parents and drivers. Can't find what you need? Get in touch." />
    <SectionBlock>
      <div className="space-y-3">
        {faqs.map((item) => (
          <details key={item.q} className="group rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-950">
              {item.q}
              <span className="text-xl text-slate-400 transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-sm leading-7 text-slate-600">{item.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-6 text-sm text-slate-600">
        See also the <Link to="/privacy" className="font-semibold text-brand-deep hover:underline">Privacy Policy</Link> and{' '}
        <Link to="/terms" className="font-semibold text-brand-deep hover:underline">Terms of Service</Link>.
      </p>
    </SectionBlock>
    <CtaBand title="Still have questions?" description="See how to reach the KidRide team." primary={{ to: '/contact', label: 'Contact us' }} />
  </PublicSiteLayout>
);

export const MarketingContactPage = () => (
  <PublicSiteLayout>
    <PageHero icon={Mail} eyebrow="Contact" title="Get in touch" description="Questions about rides, driver applications or your account? Here is how to reach us." />
    <SectionBlock>
      <div className="grid gap-4 md:grid-cols-3">
        <FeatureCard icon={Mail} title="Account support">
          A public support email has not been published yet. After signing in, use the in-app Help and safety tools for current support instructions.
        </FeatureCard>
        <FeatureCard icon={Car} title="Driver applications">
          Your application status and decision are shown in the app after you sign in, on the driver application screen.
        </FeatureCard>
        <FeatureCard icon={ShieldCheck} title="Urgent safety concerns">
          If a child is in danger, contact local emergency services immediately. Emergency dispatch is not handled through KidRide.
        </FeatureCard>
      </div>
      <p className="mt-6 text-sm text-slate-600">
        Signed-in users can also use the in-app help and safety tools. Browse the <Link to="/faq" className="font-semibold text-brand-deep hover:underline">FAQ</Link> or the{' '}
        <Link to="/help" className="font-semibold text-brand-deep hover:underline">Help</Link> page for common questions.
      </p>
    </SectionBlock>
  </PublicSiteLayout>
);
