import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Input, FileUpload, CameraCapture, VerificationPhotos } from '../components/UIComponents';
import { ArrowLeft, Car, ShieldCheck, CheckCircle, AlertCircle, Home } from 'lucide-react';
import { getDefaultRouteForUser, useAuth } from '../contexts/AuthContext';
import { ApiError, apiRequest, getStoredToken } from '../services/api';
import { WrongPhotoError, uploadVerification } from '../services/verification';
import { EmailCodeForm } from '../components/EmailCodeForm';
import { DriverApplicationStatus } from '../components/DriverApplicationStatus';
import { UserRole } from '../types';
import { US_STATES } from '../services/plates';
import { lookupVin, normalizeVin, validVin, vinError } from '../services/vin';

interface PhotoState { checking?: boolean; problem?: string; wrong?: boolean }

export const DriverSignup = () => {
  const navigate = useNavigate();
  const { user, register, submitDriverApplication, refreshUser, logout } = useAuth();
  const requiresAccountCreation = !user;
  // The account is made at step 1 and its email confirmed there, before any photo is sent.
  const [codeSent, setCodeSent] = useState(false);
  // Photos are sent and checked as they are chosen: 'checking', or what is wrong with them.
  // Only a wrong photo stops the application; one that did not arrive is sent again with it.
  const [photoState, setPhotoState] = useState<Record<string, PhotoState>>({});
  const photoStates: PhotoState[] = Object.values(photoState);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [acceptTerms, setAcceptTerms] = useState(false);
  // The answer of the last VIN lookup: what was found, or why nothing was.
  const [vinResult, setVinResult] = useState<{ found: boolean; message: string } | null>(null);
  const [vinLoading, setVinLoading] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    make: '',
    model: '',
    year: '',
    color: '',
    plate: '',
    plateState: '',
    vin: '',
    licenseExpiresOn: '',
    insuranceExpiresOn: '',
    licenseDoc: null as File | null,
    insuranceDoc: null as File | null,
    registrationDoc: null as File | null,
    carFront: null as File | null,
    carBack: null as File | null,
    carSide: null as File | null,
    carPlate: null as File | null,
    verificationPhotos: null as VerificationPhotos | null
  });

  // After a rejection: documents the admin accepted carry over, and the ones to send again come with a note.
  const [approvedDocs, setApprovedDocs] = useState<string[]>([]);
  const [reupload, setReupload] = useState<{ kind: string; label: string; note: string | null }[]>([]);
  useEffect(() => {
    if (user?.role !== UserRole.DRIVER || user.driverApplicationStatus !== 'rejected') return;
    let active = true;
    apiRequest<{ approvedDocuments?: string[]; reupload?: { kind: string; label: string; note: string | null }[] }>('/users/driver-application', { token: getStoredToken() })
      .then((info) => { if (active) { setApprovedDocs(info.approvedDocuments || []); setReupload(info.reupload || []); } })
      .catch(() => undefined);
    return () => { active = false; };
  }, [user?.role, user?.driverApplicationStatus]);
  const accepted = (kind: string) => approvedDocs.includes(kind);
  const facesAccepted = ['photo_front', 'photo_left', 'photo_right'].every(accepted);
  const reuploadNote = (kind: string) => {
    const item = reupload.find((entry) => entry.kind === kind);
    return item ? `Please upload again${item.note ? `: ${item.note}` : '.'}` : null;
  };

  useEffect(() => {
    if (!user) {
      return;
    }

    setFormData((current) => ({
      ...current,
      fullName: current.fullName || user.name,
      email: current.email || user.email,
      // Re-applying after a rejection starts from the details already on file.
      phone: current.phone || user.phone || '',
      make: current.make || user.vehicle?.make || '',
      model: current.model || user.vehicle?.model || '',
      year: current.year || user.vehicle?.year || '',
      color: current.color || user.vehicle?.color || '',
      plate: current.plate || user.vehicle?.plate || '',
      plateState: current.plateState || user.vehicle?.plateState || '',
      vin: current.vin || user.vehicle?.vin || ''
    }));
  }, [user]);

  const today = new Date().toISOString().slice(0, 10);
  const isStep1Valid =
    formData.phone.trim() !== '' &&
    (!requiresAccountCreation ||
      (
        formData.fullName.trim() !== '' &&
        formData.email.trim() !== '' &&
        formData.password.length >= 8 &&
        acceptTerms
      ));

  const isStep2Valid =
    validVin(formData.vin) &&
    formData.make.trim() !== '' &&
    formData.model.trim() !== '' &&
    formData.year.trim() !== '' &&
    formData.color.trim() !== '' &&
    formData.plate.trim() !== '' &&
    formData.plateState !== '' &&
    formData.licenseExpiresOn > today &&
    formData.insuranceExpiresOn > today;

  const DOC_FIELDS = [
    ['license', 'licenseDoc'], ['insurance', 'insuranceDoc'], ['registration', 'registrationDoc'],
    ['car_front', 'carFront'], ['car_back', 'carBack'], ['car_side', 'carSide'], ['car_plate', 'carPlate']
  ] as const;
  const isStep3Valid =
    DOC_FIELDS.every(([kind, field]) => accepted(kind) || formData[field] !== null) &&
    (facesAccepted || formData.verificationPhotos !== null) &&
    photoStates.every((state) => !state.checking && !state.wrong);

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  // Fills in make, model and year from the VIN; the driver can still change them.
  const handleVinLookup = async () => {
    setVinLoading(true);
    setVinResult(null);
    try {
      const car = await lookupVin(formData.vin);
      setFormData((current) => ({ ...current, make: car.make, model: car.model || current.model, year: car.year }));
      const body = car.bodyClass ? `, ${car.bodyClass.toLowerCase()}` : '';
      setVinResult({ found: true, message: `Found a ${car.year} ${car.make} ${car.model}${body}. Check the details below.` });
    } catch (lookupError) {
      setVinResult({ found: false, message: lookupError instanceof Error ? lookupError.message : 'The VIN lookup did not work. Type the car details in yourself.' });
    } finally {
      setVinLoading(false);
    }
  };

  // Newest choice per box, so a slow answer about an earlier photo is ignored.
  const latest = useRef<Record<string, unknown>>({});
  const checkUploads = async (key: string, items: [string, File | string][]) => {
    latest.current[key] = items;
    setPhotoState((current) => ({ ...current, [key]: { checking: true } }));
    const results = await Promise.allSettled(items.map(([kind, source]) => uploadVerification(kind, source)));
    if (latest.current[key] !== items) return;
    const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
    setPhotoState((current) => ({ ...current, [key]: failed ? { problem: failed.reason instanceof Error ? failed.reason.message : 'This photo could not be sent. Try again.', wrong: failed.reason instanceof WrongPhotoError } : {} }));
  };

  const handleFileSelect = (kind: string, field: keyof typeof formData, file: File) => {
    setFormData((current) => ({ ...current, [field]: file }));
    void checkUploads(kind, [[kind, file]]);
  };

  const handlePhotosCaptured = (photos: VerificationPhotos) => {
    setFormData((current) => ({ ...current, verificationPhotos: photos }));
    void checkUploads('faces', [['photo_front', photos.front], ['photo_left', photos.left], ['photo_right', photos.right]]);
  };

  const photoStatus = (key: string) => {
    const state = photoState[key];
    if (state?.checking) return <p role="status" className="mt-2 text-xs font-medium text-slate-500">Checking this photo...</p>;
    if (state?.problem) return <p role="alert" className="mt-2 text-sm font-medium text-red-600">{state.problem}</p>;
    return null;
  };

  const createAccount = async () => {
    setLoading(true);
    setError(null);
    try {
      const created = await register({ name: formData.fullName, email: formData.email, password: formData.password, role: UserRole.DRIVER, acceptTerms });
      if (created) setStep(2);
      else setCodeSent(true);
    } catch (accountError) {
      setError(accountError instanceof ApiError ? accountError.message : 'Your account could not be created. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    setError(null);

    if (step === 1 && isStep1Valid) {
      if (requiresAccountCreation) { void createAccount(); return; }
      setStep(2);
    }

    if (step === 2 && isStep2Valid) {
      setStep(3);
    }
  };

  const handleBack = () => {
    setError(null);
    setStep((current) => current - 1);
  };

  const handleSubmit = async () => {
    if (!isStep3Valid) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const documents: Record<string, string> = {};
      // Only new uploads are sent; documents already accepted are kept by the server.
      const files: Record<string, File | string> = {};
      for (const [kind, field] of DOC_FIELDS) { const file = formData[field]; if (file) files[kind] = file; }
      if (formData.verificationPhotos) Object.assign(files, { photo_front: formData.verificationPhotos.front, photo_left: formData.verificationPhotos.left, photo_right: formData.verificationPhotos.right });
      for (const [kind, file] of Object.entries(files)) documents[kind] = await uploadVerification(kind, file);
      await submitDriverApplication({
        documents,
        phone: formData.phone,
        licenseExpiresOn: formData.licenseExpiresOn,
        insuranceExpiresOn: formData.insuranceExpiresOn,
        vehicle: {
          make: formData.make,
          model: formData.model,
          year: formData.year,
          color: formData.color,
          plate: formData.plate,
          plateState: formData.plateState,
          vin: normalizeVin(formData.vin)
        }
      });

      setSubmitted(true);
    } catch (submissionError) {
      // Upload errors are written for the applicant and name the failing document.
      setError(
        submissionError instanceof ApiError || submissionError instanceof Error
          ? submissionError.message
          : 'Driver application submission failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleExit = () => {
    if (step > 1) {
      handleBack();
      return;
    }

    if (user?.role === UserRole.PARENT) {
      navigate('/profile');
      return;
    }

    navigate('/drive');
  };

  // Unapproved drivers are always routed here, so this page must offer a way out.
  const signedInBar = user && (
    <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-6 pt-4 text-xs text-gray-500">
      <span className="truncate">Signed in as <span className="font-semibold text-gray-700">{user.email}</span></span>
      <span className="flex shrink-0 gap-3">
        <button type="button" onClick={() => { logout(); navigate('/login'); }} className="font-semibold text-brand-deep hover:underline">Sign out</button>
      </span>
    </div>
  );

  const checkStatus = async () => {
    setCheckingStatus(true);
    setStatusNote(null);
    try {
      const latest = await refreshUser();
      if (latest?.driverApplicationStatus === 'approved' && latest.isVerifiedDriver) {
        navigate('/driver-dashboard');
      } else if (latest?.driverApplicationStatus === 'pending') {
        setStatusNote('Still under review. We will check again whenever you come back.');
      }
    } catch {
      setStatusNote('Could not check your status right now. Please try again.');
    } finally {
      setCheckingStatus(false);
    }
  };

  if (user?.role === UserRole.DRIVER && user.driverApplicationStatus === 'pending' && !submitted) {
    return (
      <div>
      {signedInBar}
      <div className="mx-auto max-w-md p-6">
        <h2 className="mb-4 text-xl font-bold">Your driver application</h2>
        <DriverApplicationStatus onCheckStatus={() => void checkStatus()} checking={checkingStatus} note={statusNote} />
      </div>
      </div>
    );
  }

  if (submitted) {
    const successDestination = user?.role === UserRole.PARENT ? '/profile' : (user ? getDefaultRouteForUser(user) : '/driver-dashboard');

    return (
      <div className="min-h-screen bg-white">
      {signedInBar}
      <div className="min-h-[80vh] bg-white flex flex-col items-center justify-center p-6 text-center animate-fade-in">
        <div className="w-24 h-24 bg-green-50 text-green-500 rounded-full flex items-center justify-center mb-6 shadow-sm">
          <CheckCircle size={48} />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Application Received!</h1>
        <p className="text-gray-600 max-w-sm mb-8">
          Your application has been submitted. Your documents are awaiting manual review. Ride offers are unavailable until your account is approved.
        </p>
        <Button onClick={() => (user?.role === UserRole.DRIVER ? setSubmitted(false) : navigate(successDestination))} className="flex items-center gap-2">
          <Home size={20} />
          {user?.role === UserRole.PARENT ? 'Return to Profile' : 'View Application Status'}
        </Button>
      </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-20">
      <div className="sticky top-0 bg-white/80 backdrop-blur-md z-10 border-b border-gray-100 p-4">
        <div className="max-w-md mx-auto flex items-center gap-4">
          <button onClick={handleExit} className="p-2 hover:bg-gray-100 rounded-full">
            <ArrowLeft size={24} />
          </button>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Driver Application</h1>
            <p className="text-xs text-gray-500">Step {step} of 3</p>
          </div>
        </div>
      </div>

      {signedInBar}
      <div className="max-w-md mx-auto p-6 space-y-6">
        {step === 1 && user?.driverApplicationStatus === 'rejected' && <DriverApplicationStatus />}

        {step === 1 && codeSent && !user && (
          <EmailCodeForm email={formData.email.trim()} password={formData.password} onDone={() => { setCodeSent(false); setStep(2); }} onBack={() => setCodeSent(false)} />
        )}

        {step === 1 && !(codeSent && !user) && (
          <div className="animate-fade-in space-y-6">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-brand/10 text-brand-deep rounded-full flex items-center justify-center mx-auto mb-4">
                <ShieldCheck size={32} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Let&apos;s get you verified</h2>
              <p className="text-gray-500 mt-2">
                {requiresAccountCreation
                  ? 'Create your driver account and start the verification process.'
                  : 'Continue your verification using the account you are already signed into.'}
              </p>
            </div>

            <div className="space-y-4">
              {requiresAccountCreation ? (
                <>
                  <Input
                    label="Full Name"
                    placeholder="e.g. Jane Doe"
                    value={formData.fullName}
                    onChange={(event) => handleInputChange('fullName', event.target.value)}
                    autoComplete="name"
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="jane@example.com"
                    value={formData.email}
                    onChange={(event) => handleInputChange('email', event.target.value)}
                    autoComplete="email"
                  />
                  <Input
                    label="Password"
                    type="password"
                    placeholder="Create a secure password"
                    value={formData.password}
                    onChange={(event) => handleInputChange('password', event.target.value)}
                    autoComplete="new-password"
                  />
                </>
              ) : (
                <div className="rounded-2xl border border-brand/30 bg-brand/10 p-4">
                  <p className="text-sm font-semibold text-brand-deep">{user?.name}</p>
                  <p className="mt-1 text-sm text-brand-deep">{user?.email}</p>
                </div>
              )}

              <Input
                label="Phone Number"
                type="tel"
                placeholder="(555) 123-4567"
                value={formData.phone}
                onChange={(event) => handleInputChange('phone', event.target.value)}
                autoComplete="tel"
              />

              {requiresAccountCreation && (
                <label className="flex items-start gap-3 text-sm text-gray-600">
                  <input type="checkbox" checked={acceptTerms} onChange={(event) => setAcceptTerms(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-deep" />
                  <span>
                    I am 18 or over and agree to the{' '}
                    <Link to="/terms" target="_blank" className="font-semibold text-brand-deep hover:underline">Terms of Service</Link>{' '}and{' '}
                    <Link to="/privacy" target="_blank" className="font-semibold text-brand-deep hover:underline">Privacy Policy</Link>, including identity, document and background checks.
                  </span>
                </label>
              )}

            </div>

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <div className="pt-4">
              <Button fullWidth onClick={handleNext} disabled={!isStep1Valid || loading}>
                {loading ? 'Creating your account...' : requiresAccountCreation ? 'Create Account' : 'Next: Vehicle Details'}
              </Button>
              {!isStep1Valid && (
                <p className="text-center text-xs text-slate-500 mt-2 flex items-center justify-center gap-1">
                  <AlertCircle size={12} />
                  {requiresAccountCreation
                    ? 'Fill in every field (password: 8 characters or more) and agree to the terms to continue'
                    : 'Add your phone number to continue'}
                </p>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="animate-fade-in space-y-6">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-brand/10 text-brand-deep rounded-full flex items-center justify-center mx-auto mb-4">
                <Car size={32} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Your Vehicle</h2>
              <p className="text-gray-500 mt-2">What will you be driving?</p>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-end gap-3">
                  <Input
                    label="VIN"
                    placeholder="17 letters and numbers"
                    value={formData.vin}
                    maxLength={17}
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={!!vinError(formData.vin)}
                    aria-describedby="vin-help"
                    className="font-mono uppercase"
                    onChange={(event) => {
                      handleInputChange('vin', normalizeVin(event.target.value).slice(0, 17));
                      setVinResult(null);
                    }}
                  />
                  <Button type="button" variant="secondary" className="mb-4 shrink-0" disabled={!validVin(formData.vin) || vinLoading} onClick={() => void handleVinLookup()}>
                    {vinLoading ? 'Looking up…' : 'Look up'}
                  </Button>
                </div>
                <p id="vin-help" className={`-mt-2 text-xs ${vinError(formData.vin) ? 'text-danger' : 'text-muted'}`}>
                  {vinError(formData.vin) || 'On your registration, insurance card or the driver-side dashboard.'}
                </p>
                {vinResult && (
                  <p role="status" className={`mt-3 rounded-2xl px-4 py-3 text-sm ${vinResult.found ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>
                    {vinResult.message}
                  </p>
                )}
              </div>
              <Input
                label="Vehicle Make"
                placeholder="e.g. Toyota"
                value={formData.make}
                onChange={(event) => handleInputChange('make', event.target.value)}
              />
              <Input
                label="Vehicle Model"
                placeholder="e.g. Sienna"
                value={formData.model}
                onChange={(event) => handleInputChange('model', event.target.value)}
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Year"
                  placeholder="2020"
                  value={formData.year}
                  onChange={(event) => handleInputChange('year', event.target.value)}
                />
                <Input
                  label="Color"
                  placeholder="Silver"
                  value={formData.color}
                  onChange={(event) => handleInputChange('color', event.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="License Plate"
                  placeholder="ABC-1234"
                  value={formData.plate}
                  onChange={(event) => handleInputChange('plate', event.target.value)}
                />
                <div className="mb-4 w-full">
                  <label htmlFor="plate-state" className="mb-2 block text-sm font-semibold text-ink">Plate State</label>
                  <select
                    id="plate-state"
                    value={formData.plateState}
                    onChange={(event) => handleInputChange('plateState', event.target.value)}
                    className="h-[52px] w-full rounded-input border border-transparent bg-surface-2 px-4 text-ink transition-all focus:border-brand-deep focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-deep/15"
                  >
                    <option value="">Choose</option>
                    {Object.entries(US_STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Licence expires"
                  type="date"
                  min={today}
                  value={formData.licenseExpiresOn}
                  onChange={(event) => handleInputChange('licenseExpiresOn', event.target.value)}
                />
                <Input
                  label="Insurance expires"
                  type="date"
                  min={today}
                  value={formData.insuranceExpiresOn}
                  onChange={(event) => handleInputChange('insuranceExpiresOn', event.target.value)}
                />
              </div>
              <p className="text-xs text-muted">We will remind you to send new photos before either expires.</p>
            </div>

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <div className="pt-4">
              <Button fullWidth onClick={handleNext} disabled={!isStep2Valid}>
                Next: Documents
              </Button>
              {!isStep2Valid && (
                <p className="text-center text-xs text-slate-500 mt-2 flex items-center justify-center gap-1">
                  <AlertCircle size={12} />
                  Fill in every vehicle field, a valid VIN and future expiry dates to continue
                </p>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="animate-fade-in space-y-6">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle size={32} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Final Step</h2>
              <p className="text-gray-500 mt-2">Upload documents and verify identity.</p>
            </div>

            <div className="space-y-4">
              {reupload.length > 0 && (
                <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  KidRide asked you to upload again: {reupload.map((item) => item.label).join(', ')}. Everything else you sent was accepted.
                </div>
              )}
              {([
                ['license', 'licenseDoc', 'Driver\'s License (Front)', 'image/jpeg,image/png,image/webp,application/pdf'],
                ['insurance', 'insuranceDoc', 'Vehicle Insurance', 'image/jpeg,image/png,image/webp,application/pdf'],
                ['registration', 'registrationDoc', 'Vehicle Registration', 'image/jpeg,image/png,image/webp,application/pdf'],
                ['car_front', 'carFront', 'Car photo: front', 'image/jpeg,image/png,image/webp'],
                ['car_back', 'carBack', 'Car photo: back', 'image/jpeg,image/png,image/webp'],
                ['car_side', 'carSide', 'Car photo: side', 'image/jpeg,image/png,image/webp'],
                ['car_plate', 'carPlate', 'Licence plate (close up, readable)', 'image/jpeg,image/png,image/webp']
              ] as const).map(([kind, field, label, accept]) => (
                accepted(kind) ? (
                  <p key={kind} className="flex items-center gap-2 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"><CheckCircle size={16} /> {label}: accepted, no need to upload again</p>
                ) : (
                  <div key={kind}>
                    <FileUpload label={label} accept={accept} invalid={!!photoState[kind]?.wrong} onFileSelect={(file) => handleFileSelect(kind, field, file)} />
                    {photoStatus(kind)}
                    {reuploadNote(kind) && <p className="-mt-2 mb-2 text-xs font-medium text-amber-700">{reuploadNote(kind)}</p>}
                  </div>
                )
              ))}

              <div className="border-t border-gray-100 pt-4">
                {facesAccepted ? (
                  <p className="flex items-center gap-2 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"><CheckCircle size={16} /> Face photos and selfie: accepted</p>
                ) : (
                  <>
                    <p className="mb-2 text-sm font-semibold text-gray-700">Selfie and face photos</p>
                    {['photo_front', 'photo_left', 'photo_right'].map((kind) => reuploadNote(kind) && <p key={kind} className="mb-2 text-xs font-medium text-amber-700">{reuploadNote(kind)}</p>)}
                    <CameraCapture onCapture={handlePhotosCaptured} />
                    {photoStatus('faces')}
                    {formData.verificationPhotos && !photoState.faces?.checking && !photoState.faces?.problem && (
                      <p className="text-center text-xs text-green-600 mt-2 flex items-center justify-center gap-1 font-medium">
                        <CheckCircle size={12} />
                        3D photos captured
                      </p>
                    )}
                  </>
                )}
              </div>

              <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600">
                <p>By submitting, you consent to manual document review. Approval requires the operator to complete their verification process.</p>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <div className="pt-4">
              <Button fullWidth onClick={handleSubmit} disabled={!isStep3Valid || loading}>
                {loading
                  ? 'Submitting application...'
                  : 'Submit Application'}
              </Button>
              {!isStep3Valid && (
                <p className="text-center text-xs text-slate-500 mt-2 flex items-center justify-center gap-1">
                  <AlertCircle size={12} />
                  {photoStates.some((state) => state.checking) ? 'Checking your photos' : photoStates.some((state) => state.wrong) ? 'Replace the photos marked above to submit' : 'Add every document and the face photos to submit'}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
