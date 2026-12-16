'use client';

// ============================================================================
// app/core/components/cohorts/CohortComponents.tsx
//
// All cohort page sub-components — extracted from cohorts/page.tsx.
// No any, typed props, no direct API calls except SubjectPanel which
// needs cohort detail (not yet in a hook).
// ============================================================================

import Link from 'next/link';
import { isSelfManagedTeachingWorkspace } from '@/app/core/lib/workspaces';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, X, BookOpen, ChevronDown, ChevronRight } from 'lucide-react';
import { Badge } from '@/app/components/ui/Badge';
import { Button } from '@/app/components/ui/Button';
import { Input } from '@/app/components/ui/Input';
import { LoadingSpinner } from '@/app/components/ui/LoadingSpinner';
import { Select } from '@/app/components/ui/Select';
import Modal from '@/app/components/ui/Modal';
import { CurriculumLifecycleNotice } from '@/app/core/components/curriculum/CurriculumLifecycleNotice';
import { useCurriculumLifecycleGuard } from '@/app/core/hooks/useCurriculumLifecycleGuard';
import { ErrorBanner } from '@/app/components/ui/ErrorBanner';
import { cohortAPI } from '@/app/core/api/academic';
import { useAuth } from '@/app/context/AuthContext';
import { useSubjects } from '@/app/core/hooks/useAcademic';
import { isCbcSeniorSchoolEntity } from '@/app/core/lib/cbcSeniorSchool';
import {
    getCurriculumLevelOptions,
    isStructuredCurriculumLevel,
    normalizeAcademicLevel,
} from '@/app/core/lib/curriculumLevels';
import { resolveErrorMessage } from '@/app/core/types/errors';
import type { ApiError } from '@/app/core/types/errors';
import type {
    Cohort,
    CohortDetail,
    AcademicYear,
    Curriculum,
    CohortRolloverPreview,
    CohortRolloverResponse,
} from '@/app/core/types/academic';
import { getCurriculumBridgeName } from '@/app/core/lib/curriculumBridge';
import { getAvailableCohortSubjectOfferings } from '@/app/core/lib/cohortSubjectCompatibility';
import { renderCohortSubjectPanelExtension } from '@/app/core/registry/cohortSubjectPanels';
import { hasPermission } from '@/app/utils/permissions';
import { dashboardKeys } from '@/app/core/lib/queryKeys';
import {
    renderCohortRolloverConfiguration,
    type CohortRolloverConfigurationValue,
} from '@/app/core/registry/cohortRolloverConfiguration';

// ── SubjectPanel ──────────────────────────────────────────────────────────

interface CohortSubjectLink {
    id: number;
    subject: number;
    subject_name: string;
    subject_code: string;
    is_compulsory: boolean;
}

interface SubjectPanelProps {
    cohortId: number;
    curriculumId: number;
    curriculumType: string;
    cohortLevel: string;
    isHistorical: boolean;
    cohortName?: string;
    returnTo?: string;
    canManageSubjectOfferings?: boolean;
    onSubjectsChanged?: () => void | Promise<void>;
}

function SubjectPanel({
                               cohortId,
                               curriculumId,
                               cohortLevel,
                               curriculumType,
                               isHistorical,
                               cohortName,
                               returnTo,
                               canManageSubjectOfferings,
                               onSubjectsChanged,
                             }: SubjectPanelProps) {
  const lifecycle = useCurriculumLifecycleGuard({
    curriculumId,
    curriculumType,
    routeIntent: 'edit',
    allowWhenNoCurriculum: false,
  });
  const readOnlyMode = isHistorical || !lifecycle.allowed;
  const pluginPanelContext = {
    cohortId,
    curriculumId,
    cohortLevel,
    curriculumType,
    isHistorical: readOnlyMode,
    cohortName,
    returnTo,
    canManageSubjectOfferings,
    onSubjectsChanged,
  };
  const pluginSubjectPanel = renderCohortSubjectPanelExtension(pluginPanelContext);

  if (pluginSubjectPanel) {
    return (
      <div className="space-y-4">
        {lifecycle.curriculum && lifecycle.curriculum.offering_status !== 'ACTIVE' ? (
          <CurriculumLifecycleNotice
            status={lifecycle.curriculum.offering_status}
            surface={lifecycle.surface}
            title="Curriculum subject links"
            message={lifecycle.message}
          />
        ) : null}
        {pluginSubjectPanel}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {lifecycle.curriculum && lifecycle.curriculum.offering_status !== 'ACTIVE' ? (
        <CurriculumLifecycleNotice
          status={lifecycle.curriculum.offering_status}
          surface={lifecycle.surface}
          title="Curriculum subject links"
          message={lifecycle.message}
        />
      ) : null}
      <KernelSubjectPanel {...pluginPanelContext} />
    </div>
  );
}

function KernelSubjectPanel({
                              cohortId,
                              curriculumId,
                              cohortLevel,
                              cohortName,
                              isHistorical,
                              returnTo,
                              canManageSubjectOfferings,
                              onSubjectsChanged,
                            }: SubjectPanelProps) {
  const [detail, setDetail] = useState<CohortDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { subjects: allSubjects } = useSubjects(curriculumId);

  const loadDetail = async () => {
    setLoading(true);
    try {
      const data = await cohortAPI.getById(cohortId);
      setDetail(data);
    } catch {
      setError('Failed to load subjects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      try {
        const data = await cohortAPI.getById(cohortId);
        setDetail(data);
      } catch {
        setError('Failed to load subjects.');
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [cohortId]);

  const linkedIds = new Set((detail?.subjects ?? []).map((s: CohortSubjectLink) => s.subject));

  const unlinked = getAvailableCohortSubjectOfferings(allSubjects, linkedIds, cohortLevel);
  const catalogueHref = (() => {
    const params = new URLSearchParams({
      curriculum: String(curriculumId),
      level: normalizeAcademicLevel(cohortLevel),
      returnTo: returnTo ?? `/academic/cohorts/${cohortId}?open=subjects`,
    });
    return `/academic/subjects/catalogue?${params.toString()}`;
  })();

  const handleLink = async (subjectId: number) => {
    setWorking(true);
    setError(null);
    try {
      await cohortAPI.assignSubject(cohortId, subjectId, true);
      await loadDetail();
      await onSubjectsChanged?.();
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to link subject.'));
    } finally {
      setWorking(false);
    }
  };

  const handleUnlink = async (subjectId: number) => {
    setWorking(true);
    setError(null);
    try {
      await cohortAPI.removeSubject(cohortId, subjectId);
      await loadDetail();
      await onSubjectsChanged?.();
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to unlink subject.'));
    } finally {
      setWorking(false);
    }
  };

  if (loading) {
    return (
      <div className="py-6 text-center">
        <LoadingSpinner size="sm" fullScreen={false} message="Loading linked subjects" showMessage={false} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">
          Linked Subjects ({detail?.subjects?.length ?? 0})
        </p>

        {(detail?.subjects?.length ?? 0) === 0 ? (
          <p className="text-sm text-gray-400 text-center py-3 bg-gray-50 rounded-lg border border-dashed border-gray-200">
            No subjects linked yet
          </p>
        ) : (
          <div className="space-y-1.5">
            {(detail?.subjects ?? []).map((cs: CohortSubjectLink) => (
              <div
                key={cs.id}
                className="flex items-center justify-between px-3 py-2 bg-green-50 border border-green-100 rounded-lg"
              >
                <div className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-green-600 shrink-0" />
                  <span className="text-sm font-medium text-gray-900">
                                        {cs.subject_name}
                                    </span>
                  <span className="font-mono text-xs text-gray-400">
                                        {cs.subject_code}
                                    </span>
                  {cs.is_compulsory && (
                    <Badge variant="green" size="sm">
                      Compulsory
                    </Badge>
                  )}
                </div>

                {!isHistorical && (
                  <button
                    onClick={() => handleUnlink(cs.subject)}
                    disabled={working}
                    className="p-1 rounded text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {!isHistorical && unlinked.length > 0 && (
        <div>
          <p className="text-sm font-semibold text-gray-700 mb-2">Available to Link</p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {unlinked.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between px-3 py-2 bg-gray-50 border border-gray-100 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <div>
                                    <span className="text-sm font-medium text-gray-900">
                                        {s.name} - {s.level}
                                    </span>
                  <span className="font-mono text-xs text-gray-400 ml-2">
                                        {s.code}
                                    </span>
                </div>
                <button
                  onClick={() => handleLink(s.id)}
                  disabled={working}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                >
                  + Link
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!isHistorical && !loading && (detail?.subjects?.length ?? 0) === 0 && unlinked.length === 0 && (
        <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-950">
              No compatible subjects have been configured for {cohortName ?? 'this cohort'} yet.
            </p>
            <p className="text-sm text-amber-800">
              Existing subject offerings do not match this cohort&apos;s canonical level. Configure a compatible offering first, then return here to link it explicitly.
            </p>
          </div>
          {canManageSubjectOfferings ? (
            <Link href={catalogueHref}>
              <Button type="button" variant="secondary" size="sm">
                Select subjects from catalogue
              </Button>
            </Link>
          ) : (
            <p className="text-xs text-amber-700">
              You are not authorized to configure subject offerings. Ask a workspace manager to add compatible subjects for this cohort.
            </p>
          )}
        </div>
      )}

      {isHistorical && (
        <p className="text-xs text-gray-400 text-center py-2">
          This cohort is from a past academic year and is read-only.
        </p>
      )}
    </div>
  );
}

interface ManageCohortSubjectsModalProps {
    isOpen: boolean;
    onClose: () => void;
    cohort: CohortDetail;
    returnTo?: string;
    onSubjectsChanged?: () => void | Promise<void>;
}

export function ManageCohortSubjectsModal({
    isOpen,
    onClose,
    cohort,
    returnTo,
    onSubjectsChanged,
}: ManageCohortSubjectsModalProps) {
    const { activeOrg, capabilities } = useAuth();
    const selfManaged = isSelfManagedTeachingWorkspace({ orgType: activeOrg?.org_type, capabilities });
    const isCbcSeniorCohort = isCbcSeniorSchoolEntity(cohort);
    const hasSubjects = (cohort.subjects?.length ?? 0) > 0;
    const modalActionLabel = hasSubjects ? 'Manage Class Subjects' : 'Set Up Class Subjects';
    const canManageSubjectOfferings = Boolean(
        capabilities.can_manage_subjects
        || hasPermission(capabilities, 'academic.subjects.manage')
    );

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`${modalActionLabel} for ${cohort.name}`}
            size="lg"
        >
            <div className="space-y-4">
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700">
                    {isCbcSeniorCohort
                        ? selfManaged
                            ? 'Choose the subjects you teach. Add only the subjects you teach to this class.'
                            : 'Choose the subjects this class will offer. Required subjects are handled automatically.'
                        : 'Create or remove cohort subject offerings for this cohort. Learner participation stays under each cohort subject learner page.'}
                </div>

                <SubjectPanel
                    cohortId={cohort.id}
                    curriculumId={cohort.curriculum}
                    curriculumType={cohort.curriculum_type}
                    cohortLevel={cohort.level}
                    cohortName={cohort.name}
                    isHistorical={!cohort.is_current_year}
                    returnTo={returnTo}
                    canManageSubjectOfferings={canManageSubjectOfferings}
                    onSubjectsChanged={onSubjectsChanged}
                />
            </div>
        </Modal>
    );
}

// ── RolloverModal ─────────────────────────────────────────────────────────

interface RolloverModalProps {
    cohort: Cohort;
    onClose: () => void;
    onSuccess: () => void;
}

export function RolloverModal({ cohort, onClose, onSuccess }: RolloverModalProps) {
    const queryClient = useQueryClient();
    const lifecycle = useCurriculumLifecycleGuard({
        curriculumId: cohort.curriculum,
        curriculumType: cohort.curriculum_type,
        routeIntent: 'create',
        allowWhenNoCurriculum: false,
    });
    const [newLevel, setNewLevel] = useState('');
    const [newStream, setNewStream] = useState('');
    const [copySubjects, setCopySubjects] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<CohortRolloverResponse | null>(null);
    const [preview, setPreview] = useState<CohortRolloverPreview | null>(null);
    const [confirmedSubjects, setConfirmedSubjects] = useState(false);
    const [showConfiguration, setShowConfiguration] = useState(false);
    const [curriculumConfiguration, setCurriculumConfiguration] = useState<CohortRolloverConfigurationValue>({
        pathwayId: '',
        trackId: '',
        combinationId: '',
    });
    const structuredLevelMode = isStructuredCurriculumLevel(cohort.curriculum_type);
    const structuredLevelOptions = getCurriculumLevelOptions(cohort.curriculum_type);
    const rolloverConfiguration = renderCohortRolloverConfiguration({
        curriculumType: cohort.curriculum_type,
        destinationLevel: newLevel,
        value: curriculumConfiguration,
        disabled: saving || Boolean(result),
        onChange: (value) => {
            setCurriculumConfiguration(value);
            setPreview(null);
            setConfirmedSubjects(false);
        },
    });

    const handleRollover = async () => {
        if (!newLevel.trim()) { setError('New level is required.'); return; }
        setSaving(true); setError(null);
        try {
            const request = {
                new_level: newLevel.trim(),
                new_stream: newStream.trim() || undefined,
                copy_subjects: copySubjects,
                pathway_id: curriculumConfiguration.pathwayId
                    ? Number(curriculumConfiguration.pathwayId)
                    : undefined,
                track_id: curriculumConfiguration.trackId
                    ? Number(curriculumConfiguration.trackId)
                    : undefined,
                combination_id: curriculumConfiguration.combinationId
                    ? Number(curriculumConfiguration.combinationId)
                    : undefined,
            };
            const reviewed = preview ?? await cohortAPI.previewRollover(cohort.id, request);
            if (!preview) {
                setPreview(reviewed);
                setConfirmedSubjects(false);
                return;
            }
            const response = await cohortAPI.rollover(cohort.id, {
                ...request,
                confirm_subjects: reviewed.incompatible_subjects.length > 0
                    ? confirmedSubjects
                    : false,
            });
            setResult(response);
            await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
            onSuccess();
        } catch (err) {
            if (rolloverConfiguration) setShowConfiguration(true);
            setError(resolveErrorMessage(err as ApiError, 'Rollover failed. Please try again.'));
        } finally { setSaving(false); }
    };

    return (
        <Modal isOpen onClose={onClose} title={`Roll Over — ${cohort.name}`} size="md">
            <div className="space-y-4">
                {lifecycle.curriculum && lifecycle.curriculum.offering_status !== 'ACTIVE' ? (
                    <CurriculumLifecycleNotice
                        status={lifecycle.curriculum.offering_status}
                        surface={lifecycle.surface}
                        title="Curriculum rollover blocked"
                        message={lifecycle.message}
                    />
                ) : null}

                <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-700">
                    Creates a new cohort in the current academic year. When subjects are carried,
                    eligible teachers inherit matching destination assignments by default.
                    Students are <strong>not moved automatically</strong>. Creating an academic year alone
                    carries neither teachers nor learners; inheritance only runs through this rollover action.
                </div>

                {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

                {preview?.incompatible_subjects.length ? (
                    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        <p className="font-semibold">Confirm subjects that cannot continue</p>
                        <ul className="list-disc space-y-1 pl-5 text-xs">
                            {preview.incompatible_subjects.map((item) => (
                                <li key={item.cohort_subject_id}>
                                    {item.subject_name}: {item.message}
                                </li>
                            ))}
                        </ul>
                        <label className="flex items-start gap-2">
                            <input
                                type="checkbox"
                                checked={confirmedSubjects}
                                onChange={(event) => setConfirmedSubjects(event.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-amber-300 text-amber-700"
                            />
                            <span>I understand these subjects and their assignments will be skipped.</span>
                        </label>
                    </div>
                ) : null}

                {result ? (
                    <div className="space-y-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                        <p className="font-semibold">
                            {result.rollover.replayed ? 'Existing rollover found' : 'Cohort rollover complete'}
                        </p>
                        <p>
                            {result.rollover.inherited_assignments.length} teacher assignment{result.rollover.inherited_assignments.length === 1 ? '' : 's'} inherited.
                            {result.rollover.skipped_targets.length > 0
                                ? ` ${result.rollover.skipped_targets.length} target${result.rollover.skipped_targets.length === 1 ? '' : 's'} skipped.`
                                : ''}
                        </p>
                        {result.rollover.skipped_targets.length > 0 ? (
                            <ul className="list-disc space-y-1 pl-5 text-xs">
                                {result.rollover.skipped_targets.map((item, index) => (
                                    <li key={`${item.source_cohort_subject_id}:${item.teacher_id ?? 'target'}:${index}`}>
                                        {item.subject_name ?? 'Teaching target'}: {item.message}
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                    </div>
                ) : null}

                <p className="text-xs text-gray-500">
                    Source: <span className="font-medium text-gray-700">{cohort.name}</span>
                </p>

                {structuredLevelMode ? (
                    <Select
                        label="New Level"
                        value={newLevel}
                        onChange={e => {
                            setNewLevel(e.target.value);
                            setPreview(null);
                            setConfirmedSubjects(false);
                        }}
                        required
                        options={[
                            { value: '', label: 'Select level' },
                            ...structuredLevelOptions,
                        ]}
                    />
                ) : (
                    <Input
                        label="New Level"
                        value={newLevel}
                        onChange={e => {
                            setNewLevel(e.target.value);
                            setPreview(null);
                            setConfirmedSubjects(false);
                        }}
                        placeholder="e.g. Form 4, Grade 8"
                        required
                    />
                )}

                <Input
                    label="Stream (optional)"
                    value={newStream}
                    onChange={e => {
                        setNewStream(e.target.value);
                        setPreview(null);
                        setConfirmedSubjects(false);
                    }}
                    placeholder="e.g. Blue, East, A"
                />

                {preview?.configuration_resolution?.resolved_summary ? (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-950">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                                Pathway {preview.configuration_resolution.resolution_source === 'INHERITED'
                                    ? 'inherited'
                                    : preview.configuration_resolution.resolution_source === 'EXISTING_DESTINATION'
                                        ? 'preserved'
                                        : 'overridden'}:{' '}
                                <strong>{preview.configuration_resolution.resolved_summary.pathway_name}</strong>
                                {preview.configuration_resolution.resolved_summary.track_name
                                    ? ` Â· Track ${preview.configuration_resolution.resolved_summary.track_name}`
                                    : ''}
                                {preview.configuration_resolution.resolved_summary.combination_name
                                    || preview.configuration_resolution.resolved_summary.combination_code
                                    ? ` Â· Combination ${preview.configuration_resolution.resolved_summary.combination_name || preview.configuration_resolution.resolved_summary.combination_code}`
                                    : ''}
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setShowConfiguration((current) => !current)}
                            >
                                {showConfiguration ? 'Keep reviewed configuration' : 'Change'}
                            </Button>
                        </div>
                    </div>
                ) : rolloverConfiguration ? (
                    <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm">
                        <span>The source cohort pathway will be inherited and validated automatically.</span>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setShowConfiguration((current) => !current)}
                        >
                            {showConfiguration ? 'Collapse' : 'Change'}
                        </Button>
                    </div>
                ) : null}

                {showConfiguration ? rolloverConfiguration : null}

                <label className="flex items-center gap-3 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={copySubjects}
                        onChange={e => {
                            setCopySubjects(e.target.checked);
                            setPreview(null);
                            setConfirmedSubjects(false);
                        }}
                        className="h-4 w-4 rounded border-gray-300 text-blue-600"
                    />
                    <div>
                        <p className="text-sm font-medium text-gray-900">Carry subjects and eligible teachers</p>
                        <p className="text-xs text-gray-500">Compatible subjects and their active, eligible teacher assignments will be inherited once</p>
                    </div>
                </label>

                <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
                    <Button variant="secondary" onClick={onClose}>{result ? 'Close' : 'Cancel'}</Button>
                    {!result ? (
                        <Button
                            onClick={handleRollover}
                            disabled={
                                saving
                                || !newLevel.trim()
                                || !lifecycle.allowed
                                || Boolean(preview?.incompatible_subjects.length && !confirmedSubjects)
                            }
                        >
                            {saving
                                ? 'Rolling over...'
                                : preview
                                    ? 'Confirm and Create Cohort'
                                    : 'Review rollover'}
                        </Button>
                    ) : null}
                </div>
            </div>
        </Modal>
    );
}

// ── CohortFormModal ───────────────────────────────────────────────────────

interface CohortFormState {
    academic_year: string;
    curriculum: string;
    level: string;
    stream: string;
}

interface CohortFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    editingCohort: Cohort | null;
    academicYears: AcademicYear[];
    curricula: Curriculum[];
    lockedCurriculum?: Curriculum | null;
    onSave: (data: CohortFormState, isEdit: boolean, cohortId?: number) => Promise<void>;
    initialData: CohortFormState;
}

export function CohortFormModal({
    isOpen, onClose, editingCohort,
    academicYears, curricula, lockedCurriculum, onSave, initialData,
}: CohortFormModalProps) {
    const [formData, setFormData] = useState<CohortFormState>(initialData);
    const [formError, setFormError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [subjectPanelOpen, setSubjectPanelOpen] = useState(false);

    // Sync when initialData changes (open/close)
    useEffect(() => {
        if (isOpen) {
            setFormData(initialData);
            setFormError(null);
            setSubjectPanelOpen(false);
        }
    }, [initialData, isOpen]);

    useEffect(() => {
        if (
            isOpen &&
            !editingCohort &&
            lockedCurriculum &&
            formData.curriculum !== String(lockedCurriculum.id)
        ) {
            setFormData(prev => ({ ...prev, curriculum: String(lockedCurriculum.id) }));
        }
    }, [editingCohort, formData.curriculum, isOpen, lockedCurriculum]);

    const selectedCurriculumId = Number(formData.curriculum);
    const selectedCurriculum = curricula.find((curriculum) => curriculum.id === selectedCurriculumId) ?? null;
    const effectiveCurriculum = selectedCurriculum
        ?? (lockedCurriculum?.id === selectedCurriculumId ? lockedCurriculum : null)
        ?? null;
    const effectiveCurriculumType = effectiveCurriculum?.curriculum_type
        ?? (editingCohort?.curriculum === selectedCurriculumId ? editingCohort.curriculum_type : null);
    const structuredLevelMode = isStructuredCurriculumLevel(effectiveCurriculumType);
    const structuredLevelOptions = getCurriculumLevelOptions(effectiveCurriculumType);
    const lifecycle = useCurriculumLifecycleGuard({
        curriculumId: effectiveCurriculum?.id ?? editingCohort?.curriculum ?? null,
        curriculumType: effectiveCurriculumType ?? null,
        routeIntent: editingCohort ? 'edit' : 'create',
        allowWhenNoCurriculum: true,
    });

    useEffect(() => {
        if (!structuredLevelMode || !formData.level) {
            return;
        }

        const normalizedLevel = normalizeAcademicLevel(formData.level);
        const hasMatchingStructuredOption = structuredLevelOptions.some(
            (option) => option.value === normalizedLevel,
        );

        if (hasMatchingStructuredOption && normalizedLevel !== formData.level) {
            setFormData((prev) => ({ ...prev, level: normalizedLevel }));
        }
    }, [formData.level, structuredLevelMode, structuredLevelOptions]);

    const handleSubmit = async () => {
        if (!formData.academic_year || !formData.curriculum || !formData.level) {
            setFormError('Academic year, curriculum, and level are required.');
            return;
        }
        if (!lifecycle.allowed) {
            setFormError(lifecycle.message);
            return;
        }
        setSaving(true); setFormError(null);
        try {
            await onSave(formData, !!editingCohort, editingCohort?.id);
            if (editingCohort) {
                onClose();
            }
        } catch (err) {
            setFormError(resolveErrorMessage(err as ApiError, 'Failed to save cohort.'));
        } finally { setSaving(false); }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={editingCohort ? `Edit — ${editingCohort.name}` : 'Add New Cohort'}
            size="lg"
        >
            <div className="space-y-5">
                {effectiveCurriculum && effectiveCurriculum.offering_status !== 'ACTIVE' ? (
                    <CurriculumLifecycleNotice
                        status={effectiveCurriculum.offering_status}
                        surface={lifecycle.surface}
                        title={editingCohort ? 'Cohort updates are restricted' : 'Cohort creation is restricted'}
                        message={lifecycle.message}
                    />
                ) : null}

                <div className="grid grid-cols-2 gap-4">
                    <Select
                        label="Academic Year"
                        value={formData.academic_year}
                        onChange={e => setFormData(prev => ({ ...prev, academic_year: e.target.value }))}
                        disabled={!lifecycle.allowed}
                        required
                        options={[
                            { value: '', label: 'Select Year' },
                            ...academicYears.map(y => ({
                                value: String(y.id),
                                label: y.is_current ? `${y.name} (Current)` : y.name,
                            })),
                        ]}
                    />
                    {lockedCurriculum && !editingCohort ? (
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">
                                Curriculum
                            </label>
                            <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                                <p className="text-sm font-medium text-gray-900">{getCurriculumBridgeName(lockedCurriculum)}</p>
                            </div>
                        </div>
                    ) : (
                        <Select
                            label="Curriculum"
                            value={formData.curriculum}
                            onChange={e => setFormData(prev => ({ ...prev, curriculum: e.target.value }))}
                            disabled={!lifecycle.allowed}
                            required
                            options={[
                                { value: '', label: 'Select Curriculum' },
                                ...curricula.filter(c => c.is_active || c.id === selectedCurriculum?.id).map(c => ({
                                    value: String(c.id), label: getCurriculumBridgeName(c),
                                })),
                            ]}
                        />
                    )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                    {structuredLevelMode ? (
                        <Select
                            label="Level"
                            value={formData.level}
                            onChange={e => setFormData(prev => ({ ...prev, level: e.target.value }))}
                            disabled={!lifecycle.allowed}
                            required
                            options={[
                                { value: '', label: 'Select level' },
                                ...structuredLevelOptions,
                            ]}
                        />
                    ) : (
                        <Input
                            label="Level"
                            value={formData.level}
                            onChange={e => setFormData(prev => ({ ...prev, level: e.target.value }))}
                            disabled={!lifecycle.allowed}
                            placeholder="e.g. Form 3, Grade 10"
                            required
                        />
                    )}
                    <Input
                        label="Stream (optional)"
                        value={formData.stream}
                        onChange={e => setFormData(prev => ({ ...prev, stream: e.target.value }))}
                        disabled={!lifecycle.allowed}
                        placeholder="e.g. Blue, East, A"
                    />
                </div>

                <p className="text-xs text-gray-400">
                    Cohort name is auto-generated from level, stream, and academic year.
                </p>

                {formError ? (
                    <ErrorBanner
                        message={formError}
                        onDismiss={() => setFormError(null)}
                        compact
                    />
                ) : null}

                <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={saving || !lifecycle.allowed}>
                        {saving ? 'Saving...' : editingCohort ? 'Update Cohort' : 'Create Cohort'}
                    </Button>
                </div>

                {/* Subject panel — edit only */}
                {editingCohort && (
                    <div className="border-t border-gray-100 pt-4">
                        <button
                            type="button"
                            onClick={() => setSubjectPanelOpen(v => !v)}
                            className="w-full flex items-center gap-3 text-left"
                        >
                            <BookOpen className="h-4 w-4 text-blue-500 shrink-0" />
                            <span className="text-sm font-semibold text-gray-700 flex-1">
                                {editingCohort.is_current_year ? 'Manage Subjects' : 'View Subjects'}
                            </span>
                            <Badge variant="info" size="sm">{editingCohort.subjects_count} linked</Badge>
                            {subjectPanelOpen
                                ? <ChevronDown className="h-4 w-4 text-gray-400" />
                                : <ChevronRight className="h-4 w-4 text-gray-400" />
                            }
                        </button>
                        {subjectPanelOpen && (
                            <div className="mt-3">
                                <SubjectPanel
                                    cohortId={editingCohort.id}
                                    curriculumId={editingCohort.curriculum}
                                    curriculumType={editingCohort.curriculum_type}
                                    cohortLevel={editingCohort.level}
                                    isHistorical={!editingCohort.is_current_year}
                                />
                            </div>
                        )}
                    </div>
                )}

                {!editingCohort && (
                    <p className="text-xs text-gray-400 text-center">
                        Open the cohort page after creation to complete class subject setup.
                    </p>
                )}
            </div>
        </Modal>
    );
}
