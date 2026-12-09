'use client';

import type { FormEvent } from 'react';
import { Button } from '@/app/components/ui/Button';
import { ErrorBanner } from '@/app/components/ui/ErrorBanner';
import { Input } from '@/app/components/ui/Input';
import { Select } from '@/app/components/ui/Select';
import { FormValidationSummary } from '@/app/components/ui/forms';
import Modal from '@/app/components/ui/Modal';
import { useFormValidationFeedback } from '@/app/core/forms';
import { GradingScaleEditor } from '@/app/core/components/gradePolicies/GradingScaleEditor';
import { PolicyWeightsEditor } from '@/app/core/components/gradePolicies/PolicyWeightsEditor';
import {
    useCreatePolicyForm,
    type PolicyFormState,
    type WeightEntry,
} from '@/app/core/hooks/useGradePolicies';
import {
    GuidedPolicySetup,
    PolicyHierarchyGuide,
    PolicyScopeMeaningGuide,
} from '@/app/core/components/reports/PolicyGuidance';
import { ASSESSMENT_TYPE_OPTIONS, getAssessmentTypeLabel } from '@/app/core/types/assessment';
import type { Cohort, CohortSubject, Curriculum, Term } from '@/app/core/types/academic';
import type { GradePolicy } from '@/app/core/types/gradePolicy';

const AGGREGATION_METHODS = [
    { value: 'WEIGHTED', label: 'Weighted Average' },
    { value: 'AVERAGE_PLUS_EXAM', label: 'Average CATs + Exam' },
    { value: 'PAPERS_AVERAGE', label: 'Average Papers' },
    { value: 'DROP_LOWEST', label: 'Drop Lowest CAT' },
    { value: 'EXAM_ONLY', label: 'Exam Only' },
];

const ASSESSMENT_TYPES = ASSESSMENT_TYPE_OPTIONS.map(option => option.value);

const POLICY_PRESETS: Array<{
    label: string;
    weights: Record<string, number>;
    required: string[];
}> = [
    {
        label: 'CAT 30 + Main Exam 70',
        weights: { CAT: 30, MAIN_EXAM: 70 },
        required: ['MAIN_EXAM'],
    },
    {
        label: 'CAT 40 + Main Exam 60',
        weights: { CAT: 40, MAIN_EXAM: 60 },
        required: ['MAIN_EXAM'],
    },
    {
        label: 'Main Exam only',
        weights: { MAIN_EXAM: 100 },
        required: ['MAIN_EXAM'],
    },
];

type PolicyFormField =
    | 'name'
    | 'aggregation_method'
    | 'scope'
    | 'weight_entries'
    | 'grading_scale';

const POLICY_FIELD_ORDER: PolicyFormField[] = [
    'name',
    'aggregation_method',
    'scope',
    'weight_entries',
    'grading_scale',
];

const POLICY_FIELD_LABELS: Record<PolicyFormField, string> = {
    name: 'Policy name',
    aggregation_method: 'Aggregation method',
    scope: 'Scope',
    weight_entries: 'Assessment weights',
    grading_scale: 'Grading scale',
};

interface PolicyFormModalProps {
    editingPolicy: GradePolicy | null;
    templatePolicy?: GradePolicy | null;
    cohorts: Array<Pick<Cohort, 'id' | 'name' | 'level' | 'curriculum_type'>>;
    cohortSubjects: Array<Pick<CohortSubject, 'id' | 'subject_name' | 'subject_code' | 'is_compulsory' | 'curriculum_type'>>;
    curricula: Array<Pick<Curriculum, 'id' | 'name' | 'curriculum_type'>>;
    terms: Array<Pick<Term, 'id' | 'name'>>;
    selectedCohort: number | null;
    onCohortChange: (id: number | null) => void;
    onSuccess: () => void;
    onClose: () => void;
    validateScope: (form: PolicyFormState) => string | null;
}

export function PolicyFormModal({
    editingPolicy,
    templatePolicy = null,
    cohorts,
    cohortSubjects,
    curricula,
    terms,
    selectedCohort,
    onCohortChange,
    onSuccess,
    onClose,
    validateScope,
}: PolicyFormModalProps) {
    const {
        form,
        errors,
        saving,
        saveError,
        setField,
        addWeightEntry,
        removeWeightEntry,
        updateWeightEntry,
        addGradingBand,
        removeGradingBand,
        updateGradingBand,
        toggleRequiredComponent,
        submit,
        pendingCommand,
        recoverPendingCommand,
        dismissError,
    } = useCreatePolicyForm(onSuccess, editingPolicy, { templatePolicy, validateScope });
    const {
        summaryRef,
        setFieldRef,
        focusField,
        focusFirstError,
    } = useFormValidationFeedback<PolicyFormField>({
        fieldErrors: errors,
        fieldOrder: POLICY_FIELD_ORDER,
        fieldLabels: POLICY_FIELD_LABELS,
        summaryId: 'grade-policy-validation-summary',
    });

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        const result = await submit();
        if (result.validationErrors) {
            focusFirstError(result.validationErrors);
        }
    };

    const showWeights = ['WEIGHTED', 'AVERAGE_PLUS_EXAM', 'PAPERS_AVERAGE'].includes(
        form.aggregation_method
    );
    const applyPreset = (preset: typeof POLICY_PRESETS[number]) => {
        const weightEntries: WeightEntry[] = Object.entries(preset.weights).map(([type, weight]) => ({
            type,
            weight: String(weight),
        }));
        setField('aggregation_method', 'WEIGHTED');
        setField('weight_entries', weightEntries);
        setField('required_components', [...preset.required]);
    };

    return (
        <Modal
            isOpen
            onClose={onClose}
            title={editingPolicy ? 'Edit Generic Grade Policy' : 'New Generic Grade Policy'}
            size="xl"
        >
            <form onSubmit={handleSubmit} className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
                {saveError && <ErrorBanner message={saveError} onDismiss={dismissError} />}
                {pendingCommand && (
                    <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
                        A policy save is pending. Resolve the submitted values before changing this policy again.
                        <Button type="button" onClick={() => void recoverPendingCommand()}>Resolve pending save</Button>
                    </div>
                )}

                <div ref={summaryRef}>
                    <FormValidationSummary
                        id="grade-policy-validation-summary"
                        title="Some fields need correction."
                        fieldErrors={errors}
                        fieldLabels={POLICY_FIELD_LABELS}
                        onFieldClick={focusField}
                    />
                </div>

                <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                    Generic grade policies govern the core report surface. CBC/CBE reporting is managed in CBC Academic Policies.
                </div>

                <GuidedPolicySetup />
                <PolicyHierarchyGuide />

                <div className="grid gap-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                        <Input
                            ref={setFieldRef('name')}
                            label="Policy Name"
                            value={form.name}
                            onChange={(event) => setField('name', event.target.value)}
                            placeholder="e.g., Form 4 Weighted 40/60"
                            required
                            error={errors.name}
                        />
                    </div>
                    <div className="md:col-span-2">
                        <label className="mb-1 block text-sm font-medium text-gray-700">
                            Description (Optional)
                        </label>
                        <textarea
                            value={form.description}
                            onChange={(event) => setField('description', event.target.value)}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-blue-500"
                            rows={2}
                            placeholder="Optional description"
                        />
                    </div>
                </div>

                <Select
                    ref={setFieldRef('aggregation_method')}
                    label="Aggregation Method"
                    value={form.aggregation_method}
                    onChange={(event) => setField('aggregation_method', event.target.value)}
                    required
                    error={errors.aggregation_method}
                    options={[
                        { value: '', label: 'Select method...' },
                        ...AGGREGATION_METHODS,
                    ]}
                />

                <div ref={setFieldRef('scope')} tabIndex={-1} className="border-t border-gray-100 pt-4">
                    <p className="mb-1 text-sm font-medium text-gray-700">
                        Scope
                    </p>
                    <p className="mb-3 text-sm text-gray-500">
                        Choose the narrowest scope that should own this rule. Leave all scope fields blank to make it the organization default.
                    </p>
                    <div className="mb-4">
                        <PolicyScopeMeaningGuide />
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <Select
                            label="Cohort override"
                            value={selectedCohort?.toString() ?? ''}
                            onChange={(event) => {
                                const id = event.target.value ? Number(event.target.value) : null;
                                onCohortChange(id);
                                setField('cohort', id);
                                setField('cohort_subject', null);
                            }}
                            options={[
                                { value: '', label: 'Any cohort' },
                                ...cohorts.map((cohort) => ({
                                    value: String(cohort.id),
                                    label: `${cohort.name} — ${cohort.level}`,
                                })),
                            ]}
                        />

                        <Select
                            label="Cohort subject override"
                            value={form.cohort_subject?.toString() ?? ''}
                            onChange={(event) => setField(
                                'cohort_subject',
                                event.target.value ? Number(event.target.value) : null
                            )}
                            disabled={!selectedCohort}
                            options={[
                                {
                                    value: '',
                                    label: selectedCohort ? 'Any subject' : 'Select cohort first',
                                },
                                ...cohortSubjects.map((cohortSubject) => ({
                                    value: String(cohortSubject.id),
                                    label: `Class subject: ${cohortSubject.subject_code} - ${cohortSubject.subject_name}`,
                                })),
                            ]}
                        />

                        <Select
                            label="Curriculum default"
                            value={form.curriculum?.toString() ?? ''}
                            onChange={(event) => setField(
                                'curriculum',
                                event.target.value ? Number(event.target.value) : null
                            )}
                            options={[
                                { value: '', label: 'Any curriculum' },
                                ...curricula.map((curriculum) => ({
                                    value: String(curriculum.id),
                                    label: curriculum.name,
                                })),
                            ]}
                        />

                        <Select
                            label="Term override"
                            value={form.term?.toString() ?? ''}
                            onChange={(event) => setField(
                                'term',
                                event.target.value ? Number(event.target.value) : null
                            )}
                            options={[
                                { value: '', label: 'All terms' },
                                ...terms.map((term) => ({
                                    value: String(term.id),
                                    label: term.name,
                                })),
                            ]}
                        />

                        <div className="flex items-center gap-6 pt-6">
                            <label className="flex cursor-pointer items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={form.is_default}
                                    onChange={(event) => setField('is_default', event.target.checked)}
                                    className="rounded border-gray-300"
                                />
                                <span className="text-sm text-gray-700">Organization default</span>
                            </label>
                            <label className="flex cursor-pointer items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={form.is_active}
                                    onChange={(event) => setField('is_active', event.target.checked)}
                                    className="rounded border-gray-300"
                                />
                                <span className="text-sm text-gray-700">
                                    Active
                                    <span className="ml-1 text-xs text-gray-500">
                                        Only active policies are used. Inactive policies are saved drafts or retired policies.
                                    </span>
                                </span>
                            </label>
                        </div>
                    </div>
                </div>

                {errors.scope && (
                    <p className="text-sm text-red-600">{errors.scope}</p>
                )}

                {showWeights && (
                    <div ref={setFieldRef('weight_entries')} tabIndex={-1} className="border-t border-gray-100 pt-4">
                        <div className="mb-3 flex flex-wrap gap-2">
                            {POLICY_PRESETS.map((preset) => (
                                <Button
                                    key={preset.label}
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => applyPreset(preset)}
                                >
                                    {preset.label}
                                </Button>
                            ))}
                        </div>
                        <PolicyWeightsEditor
                            entries={form.weight_entries}
                            error={errors.weight_entries}
                            onAdd={addWeightEntry}
                            onRemove={removeWeightEntry}
                            onChange={updateWeightEntry}
                        />
                    </div>
                )}

                <div className="border-t border-gray-100 pt-4">
                    <p className="mb-2 text-sm font-medium text-gray-700">
                        Required components
                        <span className="ml-1 text-xs font-normal text-gray-400">
                            These must exist before the learner&apos;s report can become final. If missing, the result stays provisional.
                        </span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {ASSESSMENT_TYPES.map((type) => (
                            <button
                                key={type}
                                type="button"
                                onClick={() => toggleRequiredComponent(type)}
                                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                                    form.required_components.includes(type)
                                        ? 'border-blue-600 bg-blue-600 text-white'
                                        : 'border-gray-300 bg-white text-gray-600 hover:border-blue-400'
                                }`}
                            >
                                {getAssessmentTypeLabel(type)}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="border-t border-gray-100 pt-4">
                    <p className="mb-3 text-sm font-medium text-gray-700">Advanced options</p>
                    <div className="grid gap-4 md:grid-cols-3">
                        <label className="flex cursor-pointer items-center gap-2 pt-6">
                            <input
                                type="checkbox"
                                checked={form.drop_lowest_cat}
                                onChange={(event) => setField('drop_lowest_cat', event.target.checked)}
                                className="rounded border-gray-300"
                            />
                            <span className="text-sm text-gray-700">Drop lowest CAT</span>
                        </label>
                        <Input
                            label="CAT score cap (%)"
                            type="number"
                            min="0"
                            max="100"
                            value={form.cap_cat_score}
                            onChange={(event) => setField('cap_cat_score', event.target.value)}
                            placeholder="e.g. 40"
                        />
                        <Input
                            label="Exam score cap (%)"
                            type="number"
                            min="0"
                            max="100"
                            value={form.cap_exam_score}
                            onChange={(event) => setField('cap_exam_score', event.target.value)}
                            placeholder="e.g. 70"
                        />
                    </div>
                </div>

                <div ref={setFieldRef('grading_scale')} tabIndex={-1} className="border-t border-gray-100 pt-4">
                    <GradingScaleEditor
                        bands={form.grading_scale}
                        error={errors.grading_scale}
                        onAdd={addGradingBand}
                        onRemove={removeGradingBand}
                        onChange={updateGradingBand}
                    />
                </div>

                <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                    <Button type="button" variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" disabled={saving}>
                        {saving
                            ? (editingPolicy ? 'Saving…' : 'Creating…')
                            : (editingPolicy ? 'Save Changes' : 'Create Generic Policy')}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
