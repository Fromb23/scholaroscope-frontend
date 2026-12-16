import type { TeachingTodayContext } from '@/app/core/hooks/useTeachingToday';
import {
  buildAssignmentTeachingActionItem,
  type TeachingActionItem,
  type TeachingActionQueue,
} from './teachingActionQueue';

// Presentation only: the owning hook retains recommendation and eligibility decisions.
export function projectTeachingTodaySections(context: TeachingTodayContext): TeachingActionQueue {
  const row = (key: string, values: Partial<TeachingActionItem>): TeachingActionItem => ({
    id: key,
    objectKey: key,
    dedupeKey: key,
    objectType: 'session',
    objectId: key,
    priority: 0,
    urgency: 'info',
    title: '',
    description: '',
    primaryLabel: 'Open lesson',
    primaryHref: '/sessions',
    secondaryActions: [],
    stageLabel: '',
    source: 'teaching-today',
    createdAt: '',
    ...values,
  });
  const actions = context.incomplete.map((item) =>
    row(`session:${item.session.id}`, {
      session: item.session,
      title: item.title,
      description: item.detail,
      primaryLabel: item.actionLabel,
      primaryHref: item.actionHref,
    }),
  );
  actions.push(...context.assignmentWork.map((item) => buildAssignmentTeachingActionItem(item)));
  actions.push(
    ...context.afterTeaching.pendingAssessments.map((item) =>
      row(`assessment:${item.assessment_id}`, {
        objectType: 'assessment',
        objectId: item.assessment_id,
        title: item.assessment_name,
        description: `${item.cohort_name} - ${item.subject_name}`,
        stageLabel: 'Review',
        primaryLabel: 'Review assessment',
        primaryHref: `/assessments/${item.assessment_id}?focus=score-entry`,
      }),
    ),
  );
  const next = context.nextAction;
  const primaryAction = next
    ? row(
        next.session
          ? `session:${next.session.id}`
          : next.assignmentWork
            ? `assignment:${next.assignmentWork.assignment_id}`
            : next.key,
        {
          ...next,
          objectType: next.assignmentWork ? 'assignment' : 'session',
        },
      )
    : null;
  if (primaryAction?.session) {
    const index = actions.findIndex((item) => item.objectKey === primaryAction.objectKey);
    if (index >= 0) actions[index] = primaryAction;
    else actions.push(primaryAction);
  }
  return {
    actions: [...new Map(actions.map((item) => [item.objectKey, item])).values()],
    primaryAction,
    supportingActions: [],
    relatedPrimaryActions: [],
    suppressedObjectKeys: [],
    suppressedDedupeKeys: [],
    ownedObjectKeys: [],
    ownedDedupeKeys: [],
    unfinishedWorkCount: actions.length,
    hasUrgentAction: false,
    quiet: !next,
  };
}
