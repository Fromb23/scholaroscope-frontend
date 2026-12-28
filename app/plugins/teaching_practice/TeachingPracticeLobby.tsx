'use client';

import { useEffect, useState } from 'react';
import { getLobby, type Lobby } from '@/app/plugins/teaching_practice/api';
import CoordinatorConfiguration from './CoordinatorConfiguration';

export default function TeachingPracticePage() {
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    getLobby().then((value) => { if (active) setLobby(value); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  return <div className="space-y-6"><section className="theme-card rounded-lg border p-6 space-y-4">
    <h1 className="text-2xl font-semibold">Teaching Practice</h1>
    {error && <p role="alert">Teaching Practice is unavailable. Please try again.</p>}
    {!error && !lobby && <p>Loading your university workspace…</p>}
    {lobby && (lobby.enrollments.length === 0
      ? <p>No student enrollments are available for your account.</p>
      : lobby.enrollments.map((row) => <p key={row.id}>{row.state.replaceAll('_', ' ').toLowerCase()}</p>))}
  </section><CoordinatorConfiguration /></div>;
}
