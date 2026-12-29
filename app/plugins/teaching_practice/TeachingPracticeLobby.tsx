'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { Button } from '@/app/components/ui/Button';
import { getLobby, type Lobby, type LobbyEnrollment } from './api';
import CoordinatorConfiguration from './CoordinatorConfiguration';
import CoordinatorOverview from './CoordinatorOverview';
import { StudentRecords } from './ProfessionalRecords';
import PlacementSetup from './PlacementSetup';

const stateLabels: Record<string, string> = {
  INSTITUTIONAL_CONFIGURATION_PENDING: 'Waiting for university configuration',
  PLACEMENT_ACADEMIC_SETUP_PENDING: 'Ready to set up your placement',
  PLACEMENT_ACADEMIC_CONFIGURATION: 'Placement setup in progress',
  CONFIGURATION_VALIDATED: 'Configuration validated',
  ELIGIBLE_FOR_TEACHING_OPERATIONS: 'Placement ready for teaching',
  PERIOD_UNAVAILABLE: 'Practice period unavailable',
  ENROLLMENT_UNAVAILABLE: 'Enrollment unavailable',
};

export function canOpenPlacementSetup(row: LobbyEnrollment) {
  return row.institutional_configuration_ready && row.placement_academic_setup_available;
}

export default function TeachingPracticePage() {
  const { user, activeOrg, capabilities } = useAuth();
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selectedEnrollment, setSelectedEnrollment] = useState<number>();
  const refresh = () => setAttempt(value => value + 1);

  useEffect(() => {
    let active = true;
    getLobby().then(value => {
      if (active) { setLobby(value); setError(false); }
    }).catch(() => {
      if (active) { setLobby(null); setError(true); }
    });
    return () => { active = false; };
  }, [attempt]);

  const currentLobby = lobby?.organization_id === activeOrg?.id ? lobby : null;
  const selected = currentLobby?.enrollments.find(row => row.id === selectedEnrollment && canOpenPlacementSetup(row));
  const canActivate = capabilities.authorization?.permission_keys?.includes('teaching_practice.academics.operate') === true;

  if (capabilities.authorization?.permission_keys?.includes('teaching_practice.programme.manage')) return <CoordinatorOverview />;

  return <div className="space-y-6">
    <section className="theme-card space-y-4 rounded-lg border p-6">
      <h1 className="text-2xl font-semibold">Teaching Practice</h1>
      {error && <div role="alert">
        <p>Teaching Practice is unavailable. Please try again.</p>
        <Button type="button" onClick={refresh}>Reload Teaching Practice</Button>
      </div>}
      {!error && !currentLobby && <p role="status">Loading your university workspace…</p>}
      {currentLobby && (currentLobby.enrollments.length === 0
        ? capabilities.authorization?.permission_keys?.includes('teaching_practice.roster.view') ? null : <p>No student enrollments are available for your account.</p>
        : currentLobby.enrollments.map(row => <div key={row.id} className="space-y-2">
          <p>{stateLabels[row.state] ?? 'Placement status unavailable'}</p>
          {canOpenPlacementSetup(row) && row.id !== selectedEnrollment && <Button type="button" onClick={() => setSelectedEnrollment(row.id)}>
            {row.teaching_environment_ready ? 'View placement' : row.placement_id ? 'Resume placement setup' : 'Set up placement'}
          </Button>}
        </div>))}
    </section>
    {selected && user && <PlacementSetup key={`${currentLobby?.organization_id}:${user.id}:${selected.id}:${selected.placement_id ?? 'new'}`}
      teachingPeriodId={selected.teaching_environment_ready && canActivate ? selected.period_id : undefined}
      enrollmentId={selected.id} placementId={selected.placement_id} canActivate={canActivate} refreshLobby={refresh} />}
    {currentLobby && capabilities.authorization?.permission_keys?.includes('teaching_practice.progress.view') &&
      <StudentRecords key={currentLobby.enrollments.map(row=>row.placement_id).join(':')} />}
    <CoordinatorConfiguration />
  </div>;
}
