'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/app/context/AuthContext';
import { sanitizeAppDestination } from '@/app/core/auth/navigation';
import CoordinatorConfiguration from './CoordinatorConfiguration';
import { useTPRead } from './useTPRead';
import { tpConfigurationAPI } from './api';
import SupervisionRoster from './SupervisionRoster';

export type CoordinatorSectionName =
  'periods' | 'students' | 'lecturers' | 'regions' | 'supervision' | 'settings';
const labels: Record<CoordinatorSectionName, string> = {
  periods: 'Practice periods',
  students: 'Student teachers',
  lecturers: 'Lecturers',
  regions: 'Regions & zones',
  supervision: 'Supervision',
  settings: 'Settings',
};

export default function CoordinatorSection({ section }: { section: CoordinatorSectionName }) {
  const { capabilities } = useAuth();
  const [back, setBack] = useState('/teaching-practice');
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const period = Number(params.get('period'));
    const fallback =
      Number.isInteger(period) && period > 0
        ? `/teaching-practice?period=${period}`
        : '/teaching-practice';
    const target = sanitizeAppDestination(params.get('returnTo'), fallback);
    setBack(/^\/teaching-practice(?:\?period=[1-9]\d*)?$/.test(target) ? target : fallback);
  }, []);
  const keys = capabilities.authorization?.permission_keys ?? [];
  const needsPeriods =
    ['students', 'regions', 'supervision'].includes(section) &&
    keys.includes('teaching_practice.programme.manage');
  const periods = useTPRead(['periods'], tpConfigurationAPI.periods, needsPeriods);
  return (
    <div className="space-y-5">
      {!['students', 'regions', 'supervision'].includes(section) && (
        <>
          <Link href={back} className="theme-link text-sm">
            ← Teaching Practice overview
          </Link>
          <h1 className="text-3xl font-semibold">{labels[section]}</h1>
        </>
      )}
      {section === 'periods' && <CoordinatorConfiguration section="periods" />}
      {section === 'lecturers' && <CoordinatorConfiguration section="lecturers" />}
      {section === 'settings' && <CoordinatorConfiguration section="settings" />}
      {(section === 'students' || section === 'regions' || section === 'supervision') && (
        <>
          {needsPeriods && periods.error && (
            <p role="alert">
              Practice periods could not be loaded.{' '}
              <button onClick={periods.reload} className="underline">
                Retry
              </button>
            </p>
          )}
          {needsPeriods && !periods.data && !periods.error && (
            <p role="status">Loading practice periods…</p>
          )}
          {(!needsPeriods || periods.data) && (
            <SupervisionRoster
              periods={periods.data ?? []}
              initialTab={section === 'regions' ? 'Areas and rules' : 'Roster'}
              section={section}
              back={back}
            />
          )}
        </>
      )}
    </div>
  );
}
