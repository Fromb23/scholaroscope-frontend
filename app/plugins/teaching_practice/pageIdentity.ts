'use client';

import { registerPageIdentityRoute } from '@/app/core/pageIdentity/pageIdentity';

registerPageIdentityRoute({
  pattern: /^\/teaching-practice$/,
  descriptor: { pageKind: 'teaching_practice.workspace', displayLabel: 'Teaching Practice overview' },
});
for (const [path, label] of Object.entries({ periods: 'Practice periods', students: 'Student teachers', lecturers: 'Lecturers', regions: 'Regions & zones', supervision: 'Supervision', settings: 'Teaching Practice settings' })) {
  registerPageIdentityRoute({ pattern: new RegExp(`^/teaching-practice/${path}$`), descriptor: { pageKind: `teaching_practice.${path}`, displayLabel: label } });
}
registerPageIdentityRoute({
  pattern: /^\/teaching-practice\/staff$/,
  descriptor: { pageKind: 'teaching_practice.staff_admission', displayLabel: 'Teaching Practice staff admission' },
});
registerPageIdentityRoute({
  pattern: /^\/teaching-practice\/student$/,
  descriptor: { pageKind: 'teaching_practice.student_admission', displayLabel: 'Teaching Practice student admission' },
});
