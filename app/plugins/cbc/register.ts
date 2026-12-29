'use client';

export async function registerCbcPlugin(): Promise<void> {
  await import('./registry/curriculumModalExtension');
  await import('./registry/assessmentPolicyPreviewExtension');
  await import('./registry/cohortSubjectPanelExtension');
  await import('./registry/cohortCurriculumSetupExtension');
  await import('./registry/cohortRolloverConfigurationExtension');
  await import('./registry/navigationExtension');
  await import('./registry/pageIdentityExtension');
  await import('./registry/providerExtension');
  await import('./registry/routeAccessExtension');
  await import('./registry/pageRoutes');
  await import('./registry/teachingRouteExtension');
  await import('./registry/fineArtsPracticalExtensions');
  await import('./registry/practicalExtensions');
  await import('./registry/learnerExtension');
}
