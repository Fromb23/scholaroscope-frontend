'use client';

import { resolveErrorMessage } from '@/app/core/errors';

import type { FormEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/app/components/ui/Button';
import { Card } from '@/app/components/ui/Card';
import { ErrorBanner } from '@/app/components/ui/ErrorBanner';
import { FieldLabel } from '@/app/components/ui/FieldLabel';
import { FormValidationSummary } from '@/app/components/ui/forms';
import { Input } from '@/app/components/ui/Input';
import { LessonPlanReferenceEditorSlot } from '@/app/core/components/lessonPlans/LessonPlanReferenceEditorSlot';
import {
    LESSON_PLAN_EDIT_FIELD_ORDER,
    LESSON_PLAN_FIELD_LABELS,
    validateLessonPlanEditForm,
    type LessonPlanEditField,
} from '@/app/core/components/lessonPlans/lessonPlanFormValidation';
import {
    getFormFieldErrorMessage,
    hasFormFieldErrors,
    useFormValidationFeedback,
    type FormFieldErrors,
} from '@/app/core/forms';
import { useScrollIntoViewOnMessage } from '@/app/core/hooks/useScrollIntoViewOnMessage';
import {
    referenceRecordToInput,
    validateReferencePages,
} from '@/app/core/lib/lessonPlanReferences';
import type { LessonPlanCurriculumContext } from '@/app/core/types/lessonPlanCurriculum';
import type { DraftFieldChange } from '@/app/core/drafts/classroomDraft';
import type {
    LessonPlan,
    LessonPlanUpdatePayload,
    ReferencePageInput,
} from '@/app/core/types/lessonPlans';

const TEXTAREA_CLASSNAME =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm leading-6 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y';
const EMPTY_DRAFT_FIELDS: Record<string, DraftFieldChange> = {};

interface LessonPlanFormProps {
    lessonPlan: LessonPlan;
    onSubmit: (payload: LessonPlanUpdatePayload) => Promise<LessonPlan>;
    curriculumContext?: LessonPlanCurriculumContext | null;
    curriculumContextError?: string | null;
    draftFields?: Record<string, DraftFieldChange>;
    onDraftFieldChange?: (row: string, field: string, base: unknown, local: unknown) => void;
    onClearDraftField?: (row: string, field: string) => void;
}

interface LessonPlanFormState {
    title: string;
    objectives: string[];
    prior_knowledge: string;
    learning_resources: string[];
    introduction: string;
    lesson_development: string;
    learner_activities: string;
    assessment_strategy: string;
    differentiation: string;
    conclusion: string;
}

function buildInitialState(lessonPlan: LessonPlan): LessonPlanFormState {
    return {
        title: lessonPlan.title ?? '',
        objectives: lessonPlan.objectives?.length ? lessonPlan.objectives : [''],
        prior_knowledge: lessonPlan.prior_knowledge ?? '',
        learning_resources: lessonPlan.learning_resources?.length ? lessonPlan.learning_resources : [''],
        introduction: lessonPlan.introduction ?? '',
        lesson_development: lessonPlan.lesson_development ?? '',
        learner_activities: lessonPlan.learner_activities ?? '',
        assessment_strategy: lessonPlan.assessment_strategy ?? '',
        differentiation: lessonPlan.differentiation ?? '',
        conclusion: lessonPlan.conclusion ?? '',
    };
}

function cleanStringList(values: string[]): string[] {
    return values.map((value) => value.trim()).filter(Boolean);
}

function buildInitialReferencePages(lessonPlan: LessonPlan): ReferencePageInput[] {
    const references = lessonPlan.selected_references.map(referenceRecordToInput);
    return references.length > 0 ? references : [];
}

function serializeReferencePages(referencePages: ReferencePageInput[]): string {
    return JSON.stringify(referencePages);
}

function RepeatableListField({
    label,
    description,
    values,
    addLabel,
    placeholder,
    rows = 3,
    multiline = false,
    onChange,
    onAdd,
    onRemove,
}: {
    label: string;
    description?: string;
    values: string[];
    addLabel: string;
    placeholder?: string;
    rows?: number;
    multiline?: boolean;
    onChange: (index: number, value: string) => void;
    onAdd: () => void;
    onRemove: (index: number) => void;
}) {
    return (
        <div className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                    <label className="block text-sm font-medium text-gray-700">{label}</label>
                    {description ? (
                        <p className="text-sm text-gray-500">{description}</p>
                    ) : null}
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={onAdd} className="w-full sm:w-auto">
                    <Plus className="mr-1.5 h-4 w-4" />
                    {addLabel}
                </Button>
            </div>

            <div className="space-y-3">
                {values.map((value, index) => (
                    <div key={`${label}-${index}`} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                        <div className="space-y-2">
                            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                                {label} {index + 1}
                            </p>
                            {multiline ? (
                                <textarea
                                    value={value}
                                    onChange={(event) => onChange(index, event.target.value)}
                                    placeholder={placeholder ?? `${label} ${index + 1}`}
                                    rows={rows}
                                    className={TEXTAREA_CLASSNAME}
                                />
                            ) : (
                                <Input
                                    value={value}
                                    onChange={(event) => onChange(index, event.target.value)}
                                    placeholder={placeholder ?? `${label} ${index + 1}`}
                                />
                            )}
                        </div>
                        <div className="mt-3 flex justify-end">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => onRemove(index)}
                                disabled={values.length === 1}
                                aria-label={`Remove ${label} ${index + 1}`}
                            >
                                <Trash2 className="mr-1.5 h-4 w-4" />
                                Remove
                            </Button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export function LessonPlanForm({
    lessonPlan,
    onSubmit,
    curriculumContext = null,
    curriculumContextError = null,
    draftFields = EMPTY_DRAFT_FIELDS,
    onDraftFieldChange,
    onClearDraftField,
}: LessonPlanFormProps) {
    const router = useRouter();
    const [formData, setFormData] = useState<LessonPlanFormState>(() => buildInitialState(lessonPlan));
    const initialReferencePages = useMemo(() => buildInitialReferencePages(lessonPlan), [lessonPlan]);
    const initialReferenceSignature = useMemo(
        () => serializeReferencePages(initialReferencePages),
        [initialReferencePages]
    );
    const [referencePages, setReferencePages] = useState<ReferencePageInput[]>(() => initialReferencePages);
    const [referencesDirty, setReferencesDirty] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<FormFieldErrors<LessonPlanEditField>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const formErrorRef = useScrollIntoViewOnMessage(formError);
    const {
        summaryRef,
        setFieldRef,
        focusField,
        focusFirstError,
        getFieldErrorId,
        getFieldDescribedBy,
    } = useFormValidationFeedback<LessonPlanEditField>({
        fieldErrors,
        fieldOrder: LESSON_PLAN_EDIT_FIELD_ORDER,
        fieldLabels: LESSON_PLAN_FIELD_LABELS,
        summaryId: 'lesson-plan-validation-summary',
    });
    const referencesLocked = lessonPlan.status === 'SCHEDULED';
    const conflictFields = Object.entries(draftFields).filter(([field, change]) => {
        const current = field === 'reference_pages'
            ? initialReferencePages
            : buildInitialState(lessonPlan)[field as keyof LessonPlanFormState];
        return JSON.stringify(current) !== JSON.stringify(change.base)
            && JSON.stringify(current) !== JSON.stringify(change.local);
    });
    const plannedOutcomeMap = useMemo(
        () => new Map(lessonPlan.planned_outcomes.map((outcome) => [outcome.outcome_id, outcome])),
        [lessonPlan.planned_outcomes],
    );

    useEffect(() => {
        const next = buildInitialState(lessonPlan);
        for (const field of Object.keys(next) as Array<keyof LessonPlanFormState>) {
            if (draftFields[field]) (next as unknown as Record<string, unknown>)[field] = draftFields[field].local;
        }
        setFormData(next);
        const restoredReferences = draftFields.reference_pages?.local as ReferencePageInput[] | undefined;
        setReferencePages(restoredReferences ?? initialReferencePages);
        setReferencesDirty(Boolean(restoredReferences));
        setFieldErrors({});
        setFormError(null);
    }, [initialReferencePages, lessonPlan, draftFields]);

    const persistField = (field: keyof LessonPlanFormState, value: string | string[]) => {
        onDraftFieldChange?.('plan', field, buildInitialState(lessonPlan)[field], value);
    };

    const updateField = (field: keyof LessonPlanFormState, value: string) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        persistField(field, value);
        setFieldErrors((current) => {
            if (!(field in current)) return current;
            const next = { ...current };
            delete next[field as LessonPlanEditField];
            return next;
        });
        setFormError(null);
    };

    const updateListField = (
        field: 'objectives' | 'learning_resources',
        index: number,
        value: string
    ) => {
        const next = formData[field].map((item, itemIndex) => (itemIndex === index ? value : item));
        setFormData((prev) => ({ ...prev, [field]: next }));
        persistField(field, next);
        setFormError(null);
    };

    const addListItem = (field: 'objectives' | 'learning_resources') => {
        const next = [...formData[field], ''];
        setFormData((prev) => ({ ...prev, [field]: next }));
        persistField(field, next);
    };

    const removeListItem = (field: 'objectives' | 'learning_resources', index: number) => {
        const next = formData[field].filter((_, itemIndex) => itemIndex !== index);
        const values = next.length > 0 ? next : [''];
        setFormData((prev) => ({ ...prev, [field]: values }));
        persistField(field, values);
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (conflictFields.length) {
            setFormError('The lesson plan changed. Review the fields below before saving.');
            return;
        }

        const validationErrors = validateLessonPlanEditForm({ title: formData.title });
        setFieldErrors(validationErrors);
        if (hasFormFieldErrors(validationErrors)) {
            setFormError(null);
            focusFirstError(validationErrors);
            return;
        }

        const trimmedTitle = formData.title.trim();
        const payload: LessonPlanUpdatePayload = {
            title: trimmedTitle,
            objectives: cleanStringList(formData.objectives),
            prior_knowledge: formData.prior_knowledge.trim(),
            learning_resources: cleanStringList(formData.learning_resources),
            introduction: formData.introduction.trim(),
            lesson_development: formData.lesson_development.trim(),
            learner_activities: formData.learner_activities.trim(),
            assessment_strategy: formData.assessment_strategy.trim(),
            differentiation: formData.differentiation.trim(),
            conclusion: formData.conclusion.trim(),
        };

        if (curriculumContext?.supports_reference_alignment && referencesDirty) {
            if (referencesLocked) {
                setFormError(
                    'Scheduled lesson plans lock reference scope. Reset the scheduled lesson chain before changing references.'
                );
                return;
            }

            const validatedReferences = validateReferencePages(referencePages, plannedOutcomeMap);
            if (validatedReferences.error) {
                setFormError(validatedReferences.error);
                return;
            }

            payload.reference_pages = validatedReferences.payload;
        }

        setSaving(true);
        setFormError(null);

        try {
            const updated = await onSubmit(payload);

            router.push(`/lesson-plans/${updated.id}?notice=updated`);
        } catch (err) {
            setFormError(resolveErrorMessage(err, 'Failed to save lesson plan.'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <form id="lesson-plan-form" onSubmit={handleSubmit} className="space-y-6 pb-28 md:pb-0">
            {conflictFields.length > 0 ? (
                <Card>
                    <p className="font-medium text-amber-900">Review changes made elsewhere</p>
                    {conflictFields.map(([field]) => (
                        <div key={field} className="mt-2 flex items-center justify-between gap-3 text-sm">
                            <span>{field === 'reference_pages' ? 'Reference pages' : field.replaceAll('_', ' ')}</span>
                            <Button type="button" size="sm" variant="ghost" onClick={() => {
                                onClearDraftField?.('plan', field);
                                if (field === 'reference_pages') {
                                    setReferencePages(initialReferencePages);
                                    setReferencesDirty(false);
                                } else {
                                    const current = buildInitialState(lessonPlan);
                                    setFormData((previous) => ({ ...previous, [field]: current[field as keyof LessonPlanFormState] }));
                                }
                            }}>Use current value</Button>
                        </div>
                    ))}
                </Card>
            ) : null}
            <Card>
                <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Lesson Context
                    </p>
                    <div className="grid grid-cols-1 gap-4 text-sm text-gray-700 md:grid-cols-2">
                        <div>
                            <p className="text-xs text-gray-500">Lesson</p>
                            <p className="font-medium text-gray-900">
                                {lessonPlan.session_title || lessonPlan.title || 'Not scheduled yet'}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-gray-500">Lesson Date</p>
                            <p className="font-medium text-gray-900">{lessonPlan.session_date || lessonPlan.planned_date || 'Not set'}</p>
                        </div>
                        <div>
                            <p className="text-xs text-gray-500">Cohort</p>
                            <p className="font-medium text-gray-900">{lessonPlan.cohort_name || 'Not set'}</p>
                        </div>
                        <div>
                            <p className="text-xs text-gray-500">Subject</p>
                            <p className="font-medium text-gray-900">{lessonPlan.subject_name || 'Not set'}</p>
                        </div>
                    </div>
                </div>
            </Card>

            {curriculumContextError ? (
                <Card>
                    <p className="text-sm text-amber-700">
                        Reference editing is unavailable because curriculum context could not be resolved.
                    </p>
                </Card>
            ) : null}

            {lessonPlan.cohort_subject ? (
                curriculumContext ? (
                    referencesLocked ? (
                        <Card>
                            <div className="space-y-2">
                                <p className="text-sm font-medium text-amber-800">
                                    Reference pages are locked for scheduled lesson plans.
                                </p>
                                <p className="text-sm text-amber-700">
                                    You can still update lesson content below. Reset the scheduled lesson chain before changing planned outcomes, schedule, or reference scope.
                                </p>
                            </div>
                        </Card>
                    ) : (
                        <LessonPlanReferenceEditorSlot
                            cohortSubjectId={lessonPlan.cohort_subject}
                            context={curriculumContext}
                            plannedOutcomes={lessonPlan.planned_outcomes}
                            referencePages={referencePages}
                            onReferencePagesChange={(nextValue) => {
                                setReferencePages(nextValue);
                                onDraftFieldChange?.('plan', 'reference_pages', initialReferencePages, nextValue);
                                setReferencesDirty(
                                    serializeReferencePages(nextValue) !== initialReferenceSignature
                                );
                                setFormError(null);
                            }}
                        />
                    )
                ) : curriculumContextError ? null : (
                    <Card>
                        <p className="text-sm text-amber-700">
                            Reference editing is unavailable because curriculum context could not be resolved.
                        </p>
                    </Card>
                )
            ) : null}

            <div ref={summaryRef}>
                <FormValidationSummary
                    id="lesson-plan-validation-summary"
                    title="Some fields need correction."
                    fieldErrors={fieldErrors}
                    fieldLabels={LESSON_PLAN_FIELD_LABELS}
                    onFieldClick={focusField}
                />
            </div>

            {formError ? (
                <ErrorBanner
                    ref={formErrorRef}
                    message={formError}
                    onDismiss={() => setFormError(null)}
                />
            ) : null}

            <Card>
                <div className="space-y-5">
                    <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Basic Details
                        </p>
                        <p className="text-sm text-gray-500">
                            Adjust the lesson title and teacher-facing objectives.
                        </p>
                    </div>

                    <div className="space-y-1">
                        <FieldLabel htmlFor="lesson-plan-title" required className="flex items-center gap-1 text-sm font-medium text-gray-700">
                            Title
                        </FieldLabel>
                        <textarea
                            id="lesson-plan-title"
                            ref={setFieldRef('title')}
                            value={formData.title}
                            onChange={(event) => updateField('title', event.target.value)}
                            placeholder="Lesson plan title"
                            rows={3}
                            required
                            aria-invalid={fieldErrors.title ? true : undefined}
                            aria-describedby={getFieldDescribedBy('title')}
                            className={`${TEXTAREA_CLASSNAME} ${fieldErrors.title ? 'theme-input-error' : ''}`}
                        />
                        {fieldErrors.title ? (
                            <p id={getFieldErrorId('title')} className="text-sm text-[color:var(--color-danger)]">
                                {getFormFieldErrorMessage(fieldErrors.title)}
                            </p>
                        ) : null}
                    </div>

                    <RepeatableListField
                        label="Objectives"
                        description="Keep each objective readable in full. Generated objectives can be edited line by line."
                        values={formData.objectives}
                        addLabel="Add objective"
                        placeholder="Write one lesson objective"
                        rows={3}
                        multiline
                        onChange={(index, value) => updateListField('objectives', index, value)}
                        onAdd={() => addListItem('objectives')}
                        onRemove={(index) => removeListItem('objectives', index)}
                    />
                </div>
            </Card>

            <Card>
                <div className="space-y-5">
                    <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Preparation
                        </p>
                        <p className="text-sm text-gray-500">
                            Capture what learners already know and what you need ready before class.
                        </p>
                    </div>

                    <div className="space-y-1">
                        <label className="block text-sm font-medium text-gray-700">Prior Knowledge</label>
                        <textarea
                            value={formData.prior_knowledge}
                            onChange={(event) => updateField('prior_knowledge', event.target.value)}
                            rows={4}
                            className={TEXTAREA_CLASSNAME}
                        />
                    </div>

                    <RepeatableListField
                        label="Learning Resources"
                        description="Use one item per resource so long generated resource notes stay readable."
                        values={formData.learning_resources}
                        addLabel="Add resource"
                        placeholder="Describe a learning resource"
                        rows={3}
                        multiline
                        onChange={(index, value) => updateListField('learning_resources', index, value)}
                        onAdd={() => addListItem('learning_resources')}
                        onRemove={(index) => removeListItem('learning_resources', index)}
                    />
                </div>
            </Card>

            <Card>
                <div className="space-y-5">
                    <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Lesson Flow
                        </p>
                        <p className="text-sm text-gray-500">
                            Keep the lesson narrative comfortable to read and edit from top to bottom.
                        </p>
                    </div>

                    <div className="space-y-1">
                        <label className="block text-sm font-medium text-gray-700">Introduction</label>
                        <textarea
                            value={formData.introduction}
                            onChange={(event) => updateField('introduction', event.target.value)}
                            rows={5}
                            className={TEXTAREA_CLASSNAME}
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="block text-sm font-medium text-gray-700">Lesson Development</label>
                        <textarea
                            value={formData.lesson_development}
                            onChange={(event) => updateField('lesson_development', event.target.value)}
                            rows={6}
                            className={TEXTAREA_CLASSNAME}
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="block text-sm font-medium text-gray-700">Learner Activities</label>
                        <textarea
                            value={formData.learner_activities}
                            onChange={(event) => updateField('learner_activities', event.target.value)}
                            rows={6}
                            className={TEXTAREA_CLASSNAME}
                        />
                    </div>
                </div>
            </Card>

            <Card>
                <div className="space-y-5">
                    <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Assessment and closure
                        </p>
                        <p className="text-sm text-gray-500">
                            Review how the lesson closes and how learning is checked before teaching.
                        </p>
                    </div>

                    <div className="space-y-1">
                        <label className="block text-sm font-medium text-gray-700">Assessment Strategy</label>
                        <textarea
                            value={formData.assessment_strategy}
                            onChange={(event) => updateField('assessment_strategy', event.target.value)}
                            rows={5}
                            className={TEXTAREA_CLASSNAME}
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="block text-sm font-medium text-gray-700">Differentiation</label>
                        <textarea
                            value={formData.differentiation}
                            onChange={(event) => updateField('differentiation', event.target.value)}
                            rows={5}
                            className={TEXTAREA_CLASSNAME}
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="block text-sm font-medium text-gray-700">Conclusion</label>
                        <textarea
                            value={formData.conclusion}
                            onChange={(event) => updateField('conclusion', event.target.value)}
                            rows={5}
                            className={TEXTAREA_CLASSNAME}
                        />
                    </div>
                </div>
            </Card>

            <div className="hidden flex-wrap items-center justify-end gap-3 md:flex">
                <Link href={`/lesson-plans/${lessonPlan.id}`}>
                    <Button type="button" variant="secondary">
                        Cancel
                    </Button>
                </Link>
                <Button type="submit" disabled={saving}>
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? 'Saving...' : 'Save Changes'}
                </Button>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] md:hidden">
                <div className="mx-auto flex max-w-5xl gap-3">
                    <Link href={`/lesson-plans/${lessonPlan.id}`} className="flex-1">
                        <Button type="button" variant="secondary" className="w-full">
                            Cancel
                        </Button>
                    </Link>
                    <Button type="submit" form="lesson-plan-form" className="flex-1" disabled={saving}>
                        <Save className="mr-2 h-4 w-4" />
                        {saving ? 'Saving...' : 'Save Changes'}
                    </Button>
                </div>
            </div>
        </form>
    );
}
