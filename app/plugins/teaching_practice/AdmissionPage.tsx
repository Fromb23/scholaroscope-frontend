'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { AuthFrame } from '@/app/core/components/auth/AuthFrame';
import { useAuth } from '@/app/context/AuthContext';
import { admissionAPI, type AdmissionAudience, type AdmissionCredentials, type AdmissionPreview } from './admissionApi';
import { resolveErrorMessage, type ApiError } from '@/app/core/types/errors';
import './pageIdentity';

export function previewFailure(cause: ApiError): 'invalid' | 'network' | 'server' {
  const status = cause.response?.status;
  if (status === 404 || status === 410) return 'invalid';
  if (!status) return 'network';
  return 'server';
}

function AdmissionForm() {
  const params = useParams();
  const search = useSearchParams();
  const router = useRouter();
  const { login, switchOrg } = useAuth();
  const audience = params.audience === 'staff' || params.audience === 'student' ? params.audience as AdmissionAudience : null;
  const token = search.get('token') ?? '';
  const [preview, setPreview] = useState<AdmissionPreview | null>(null);
  const [previewError, setPreviewError] = useState<'invalid' | 'network' | 'server' | null>(null);
  const [step, setStep] = useState<'identity' | 'proof' | 'complete'>('identity');
  const [newAccount, setNewAccount] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [credentials, setCredentials] = useState<AdmissionCredentials>({ login_email: '', password: '', institutional_email: '' });
  const [addressId, setAddressId] = useState<number | null>(null);
  const [proofToken, setProofToken] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [campus, setCampus] = useState('');
  const [subjects, setSubjects] = useState('');
  const [county, setCounty] = useState('');
  const [constituency, setConstituency] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!audience || !token) return;
    let active = true;
    setPreview(null); setPreviewError(null);
    admissionAPI.preview(audience, token).then((value) => { if (active) setPreview(value); })
      .catch((cause: ApiError) => { if (active) setPreviewError(previewFailure(cause)); });
    return () => { active = false; };
  }, [audience, token]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try { await action(); }
    catch (cause) { setError(resolveErrorMessage(cause as ApiError, 'Admission could not continue. Check the link and your details, then try again.')); }
    finally { setBusy(false); }
  }

  function submitIdentity(event: FormEvent) {
    event.preventDefault();
    if (!audience) return;
    void run(async () => {
      if (newAccount) {
        if (credentials.password !== confirmation) { setError('Passwords do not match.'); return; }
        await admissionAPI.operate(audience, 'register', { token, first_name: firstName, last_name: lastName,
          email: credentials.institutional_email, phone, password: credentials.password, password2: confirmation });
        setCredentials({ ...credentials, login_email: credentials.institutional_email });
        setMessage('Check your institutional inbox and verify your login email. Then return here and continue.');
      } else {
        const response = await admissionAPI.operate<{ address_id: number }>(audience, 'challenge', { token, ...credentials });
        setAddressId(response.address_id); setStep('proof');
        setMessage('Check your institutional inbox for the verification link or code.');
      }
    });
  }

  async function complete() {
    if (!audience) return;
    const fields = audience === 'student' ? {
      registration_number: registrationNumber, campus,
      teaching_subjects: subjects.split(',').map((value) => value.trim()).filter(Boolean),
      placement_county: county, placement_constituency: constituency,
    } : {};
    const result = await admissionAPI.operate<{ organization_id: number }>(audience, 'complete', { token, ...credentials, ...fields });
    const { login_email, password } = credentials;
    await login(login_email, password);
    await switchOrg(result.organization_id);
    setCredentials({ login_email: '', password: '', institutional_email: '' }); setProofToken('');
    router.replace('/teaching-practice');
  }

  return <AuthFrame maxWidthClassName="max-w-xl"><div className="theme-card space-y-5 rounded-2xl p-6">
    <h1 className="text-2xl font-semibold">Teaching Practice admission</h1>
    {!audience || !token || previewError === 'invalid' ? <p role="alert">This admission link is invalid or expired.</p> : previewError === 'network' ? <p role="alert">Could not connect to the admission service. Check your connection and try again.</p> : previewError === 'server' ? <p role="alert">The admission service is temporarily unavailable. Please try again later.</p> : !preview ? <p>Loading admission details…</p> : <>
      <p>{preview.organization.name}{preview.period ? ` · ${preview.period.name}` : ''}</p>
      {error && <p role="alert" className="text-red-600">{error}</p>}
      {message && <p role="status">{message}</p>}
      {step === 'identity' && <form className="space-y-3" onSubmit={submitIdentity}>
        <label className="block"><input type="checkbox" checked={newAccount} onChange={(event) => setNewAccount(event.target.checked)} /> I need a new Scholaroscope account</label>
        {newAccount && <><label className="block text-sm font-medium">First name<input required placeholder="First name" value={firstName} onChange={(event) => setFirstName(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label>
          <label className="block text-sm font-medium">Last name<input required placeholder="Last name" value={lastName} onChange={(event) => setLastName(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label>
          <label className="block text-sm font-medium">Phone number<input required placeholder="Phone number" value={phone} onChange={(event) => setPhone(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label></>}
        {!newAccount && <label className="block text-sm font-medium">Scholaroscope login email<input required type="email" placeholder="Scholaroscope login email" value={credentials.login_email} onChange={(event) => setCredentials({ ...credentials, login_email: event.target.value })} className="theme-input mt-1 w-full rounded border p-2" /></label>}
        <label className="block text-sm font-medium">Institutional email<input required type="email" placeholder="Institutional email" value={credentials.institutional_email} onChange={(event) => setCredentials({ ...credentials, institutional_email: event.target.value, ...(newAccount ? { login_email: event.target.value } : {}) })} className="theme-input mt-1 w-full rounded border p-2" /></label>
        <label className="block text-sm font-medium">Password<input required type="password" placeholder="Password" value={credentials.password} onChange={(event) => setCredentials({ ...credentials, password: event.target.value })} className="theme-input mt-1 w-full rounded border p-2" /></label>
        {newAccount && <label className="block text-sm font-medium">Confirm password<input required type="password" placeholder="Confirm password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label>}
        <button disabled={busy} className="rounded bg-blue-700 px-4 py-2 text-white">{newAccount ? 'Create account' : 'Send institutional verification'}</button>
        {newAccount && <button type="button" className="ml-3 underline" onClick={() => { setNewAccount(false); setMessage('Once your login email is verified, request institutional verification.'); }}>I verified my account</button>}
      </form>}
      {step === 'proof' && <div className="space-y-3">
        <label className="block text-sm font-medium">Institutional proof token<input required placeholder="Verification token" value={proofToken} onChange={(event) => setProofToken(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label>
        <button disabled={busy || !proofToken} className="rounded bg-blue-700 px-4 py-2 text-white" onClick={() => void run(async () => {
          await admissionAPI.operate(audience, 'verify', { token, ...credentials, address_id: addressId, proof_token: proofToken });
          setProofToken(''); setStep('complete');
        })}>Verify address</button>
        <button disabled={busy} className="ml-3 underline" onClick={() => void run(async () => {
          const response = await admissionAPI.operate<{ address_id: number }>(audience, 'challenge', { token, ...credentials });
          setAddressId(response.address_id); setMessage('A new verification message was requested.');
        })}>Resend</button>
      </div>}
      {step === 'complete' && <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void run(complete); }}>
        {audience === 'student' && <>
          <label className="block text-sm font-medium">University registration number<input required placeholder="Registration number" value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label>
          <label className="block text-sm font-medium">Campus<input required placeholder="Campus" value={campus} onChange={(event) => setCampus(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label>
          <label className="block text-sm font-medium">Teaching subjects<input required placeholder="Teaching subjects, comma separated" value={subjects} onChange={(event) => setSubjects(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label>
          <label className="block text-sm font-medium">Placement county (optional)<input placeholder="Placement county (optional)" value={county} onChange={(event) => setCounty(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label>
          <label className="block text-sm font-medium">Placement constituency (optional)<input placeholder="Placement constituency (optional)" value={constituency} onChange={(event) => setConstituency(event.target.value)} className="theme-input mt-1 w-full rounded border p-2" /></label>
        </>}
        <button disabled={busy} className="rounded bg-blue-700 px-4 py-2 text-white">Complete admission</button>
      </form>}
    </>}
  </div></AuthFrame>;
}

export default function AdmissionPage() {
  return <Suspense fallback={<AuthFrame><p>Loading admission…</p></AuthFrame>}><AdmissionForm /></Suspense>;
}
