'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthFrame } from '@/app/core/components/auth/AuthFrame';

function AddressProof() {
  const search = useSearchParams();
  const token = search.get('token');
  return <AuthFrame><div className="theme-card space-y-4 rounded-2xl p-6">
    <h1 className="text-xl font-semibold">Verify your institutional address</h1>
    {token ? <><p>Return to your Teaching Practice admission tab and enter this verification token. Keep this page private.</p>
      <button className="rounded bg-blue-700 px-4 py-2 text-white" onClick={() => void navigator.clipboard.writeText(token)}>Copy verification token</button></>
      : <p role="alert">This verification link is incomplete.</p>}
  </div></AuthFrame>;
}

export default function AddressProofPage() {
  return <Suspense fallback={<AuthFrame><p>Loading verification…</p></AuthFrame>}><AddressProof /></Suspense>;
}
