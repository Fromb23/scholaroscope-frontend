'use client';

export async function registerTeachingPracticePlugin(): Promise<void> {
  await import('./navigation');
  await import('./routeAccess');
  await import('./pageIdentity');
  await import('./pageRoutes');
}
