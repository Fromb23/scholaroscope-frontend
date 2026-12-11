import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  LESSON_TITLE_REQUIRED_MESSAGE,
  validateLessonPlanGenerationForm,
} from './lessonPlanFormValidation';

const source = () => readFileSync(
  join(process.cwd(), 'app/core/components/lessonPlans/GenerateLessonPlanPage.tsx'),
  'utf8',
);

describe('GenerateLessonPlanPage validation and error placement', () => {
  it('blank lesson title blocks generation with field validation', () => {
    expect(validateLessonPlanGenerationForm({ title: '   ' })).toEqual({
      title: LESSON_TITLE_REQUIRED_MESSAGE,
    });
  });

  it('valid lesson title can submit', () => {
    expect(validateLessonPlanGenerationForm({ title: 'Equivalent fractions' })).toEqual({});
  });

  it('shows blank lesson title inline and in the validation summary', () => {
    const pageSource = source();

    expect(pageSource).toContain('<FormValidationSummary');
    expect(pageSource).toContain("ref={setFieldRef('title')}");
    expect(pageSource).toContain('required');
    expect(pageSource).toContain('error={getFormFieldErrorMessage(fieldErrors.title)}');
    expect(pageSource).toContain('focusFirstError(validationErrors)');
  });

  it('does not create or generate when lesson title validation fails', () => {
    const pageSource = source();
    const validationIndex = pageSource.indexOf('if (hasFormFieldErrors(validationErrors))');
    const createIndex = pageSource.indexOf('const lessonPlan = await upsertDraftLessonPlan');

    expect(validationIndex).toBeGreaterThan(-1);
    expect(createIndex).toBeGreaterThan(-1);
    expect(validationIndex).toBeLessThan(createIndex);
  });

  it('sends the trimmed title and never sends undefined for blank title', () => {
    const pageSource = source();

    expect(pageSource).toContain('const trimmedTitle = title.trim();');
    expect(pageSource).toContain('title: trimmedTitle');
    expect(pageSource).not.toContain('title: title.trim() || undefined');
  });

  it('renders active lesson-plan errors in one primary banner only', () => {
    const pageSource = source();

    expect(pageSource.match(/message=\{activeErrorMessage\}/g) ?? []).toHaveLength(1);
    expect(pageSource).not.toContain('className="hidden md:flex"');
  });

  it('does not expose retry-without-AI UI because backend fallback is automatic', () => {
    const pageSource = source();

    expect(pageSource).not.toContain('showRetryWithoutAi');
    expect(pageSource).not.toContain('Generate without AI');
    expect(pageSource).not.toContain('showMissingReferenceWarning');
    expect(pageSource).not.toContain('referenceCoverage.missingOutcomes.length');
    expect(pageSource).toContain("outcome_capture_mode: 'AI_REFLECTION'");
    expect(pageSource).toContain('curriculum_scope: {');
  });

  it('does not show resolved current term as ordinary teacher UI', () => {
    const pageSource = source();

    expect(pageSource).not.toContain('Current teaching term');
    expect(pageSource).toContain('No valid current teaching term is available for this class subject.');
    expect(pageSource).toContain('term: selectedTermId');
  });

  it('preserves scheme-first redirect behavior', () => {
    const pageSource = source();

    expect(pageSource).toContain('leaveForScheme(schemeGenerationHref)');
    expect(pageSource).toContain('First document required: Scheme of Work');
  });

  it('uses canonical scope without submitting teacher-selected outcomes', () => {
    const pageSource = source();
    expect(pageSource).toContain('Choose a strand and sub-strand');
    expect(pageSource).toContain('curriculum_scope: {');
    expect(pageSource).not.toContain('planned_outcomes: plannedOutcomes');
  });

  it('uses asynchronous lesson generation job polling', () => {
    const pageSource = source();

    expect(pageSource).toContain('lessonPlanAPI.getGenerationJob');
    expect(pageSource).toContain('Queued.');
    expect(pageSource).toContain('Generating...');
    expect(pageSource).toContain('generated.result_payload.lesson_plan');
    expect(pageSource).not.toContain('generated.lesson_plan.id');
  });

  it('cancels generation polling when the page lifecycle ends', () => {
    const pageSource = source();
    expect(pageSource).toContain('generationControllerRef.current?.abort()');
    expect(pageSource).toContain('pollGenerationJob({');
    expect(pageSource).toContain('getGenerationJob(queued.job_id, signal)');
  });

  it('loads persisted gap suggestions and saves optional selections before generation', () => {
    const pageSource = source();

    expect(pageSource).toContain('useLessonGapSuggestions');
    expect(pageSource).toContain('Confirmed learning gaps');
    expect(pageSource).toContain('Follow up in this lesson');
    expect(pageSource).toContain('Full class-subject list');
    expect(pageSource).toContain('affected_learner_count');
    expect(pageSource).toContain('observed_denominator');
    expect(pageSource).toContain('followUpSelection.submit');
    expect(pageSource.indexOf('followUpSelection.submit')).toBeLessThan(
      pageSource.indexOf('generateLessonPlan(lessonPlan.id'),
    );
  });

  it('distinguishes missing class setup, assignment, curriculum, and term states', () => {
    const pageSource = source();

    expect(pageSource).toContain("'No class subjects configured'");
    expect(pageSource).toContain("'No teaching assignment'");
    expect(pageSource).toContain('All assigned curricula are currently blocked for new work.');
    expect(pageSource).toContain('title="No active term"');
    expect(pageSource).toContain('isSelfManagedTeachingAdmin');
  });
});


describe('canonical preparation recovery navigation', () => {
  it('only opens existing preparation detail when the server projects review or historical workflow', () => {
    const page = source();
    expect(page).toContain("existing.preparation?.next_action === 'REVIEW' || existing.preparation?.next_action === 'OPEN'");
    expect(page).toContain('setDraftLessonPlan({ id: existing.id');
    expect(page).toContain('if (!resumeJobId || entryCommand.hasPendingOperation) return;');
    expect(page).toContain('lessonPlanAPI.getGenerationJob(resumeJobId, controller.signal)');
  });

  it('confirms pending creation without treating persistence as review readiness', () => {
    const recovery = source().split('entryCommand.resolvePendingOperation()')[1].split('Confirm preparation')[0];
    expect(recovery).toContain('setDraftLessonPlan({ id: plan.id');
    expect(recovery).toContain('entryContext.refetch()');
    expect(recovery).not.toContain('router.push');
  });

  it('reconciles default preparation through the protected canonical generation workflow', () => {
    const page = source();
    expect(page).toContain('scheme_application: schemeRequirement.application_id!');
    expect(page).toContain('scheme_revision: preparationEntries.data!.revision');
    expect(page).toContain('scheme_entry: reconciliationEntry');
    expect(page).toContain('scheme_preparation_choice');
    expect(page).toContain('scheme_preparation_exists');
    expect(page).toContain('Which planned lesson are you preparing?');
    expect(page).not.toContain('Choose a planned scheme entry before continuing.');
  });
});
