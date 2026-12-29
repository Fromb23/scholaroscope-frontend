'use client';

import { registerPageIdentityRoute } from '@/app/core/pageIdentity/pageIdentity';

registerPageIdentityRoute({
  pattern: /^\/teaching-practice$/,
  descriptor: { pageKind: 'teaching_practice.workspace', displayLabel: 'Teaching Practice' },
});
registerPageIdentityRoute({
  pattern: /^\/teaching-practice\/staff$/,
  descriptor: { pageKind: 'teaching_practice.staff_admission', displayLabel: 'Teaching Practice staff admission' },
});
registerPageIdentityRoute({
  pattern: /^\/teaching-practice\/student$/,
  descriptor: { pageKind: 'teaching_practice.student_admission', displayLabel: 'Teaching Practice student admission' },
});
