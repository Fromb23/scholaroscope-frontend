'use client';

import { selectedSchemeWeek } from '@/app/plugins/schemes/lib/weekNavigation';
import { selectSchemeApplication, schemeApplicationMode } from '@/app/plugins/schemes/lib/applicationContext';
import { SchemeTermReview } from './SchemeTermReview';
import { resolveErrorMessage } from '@/app/core/errors';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/app/components/ui/toast/useToast';
import { useParams, usePathname, useSearchParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Info,
  ChevronDown,
  Link2,
  Save,
  NotebookPen,
} from 'lucide-react';
import { ActionMenu } from '@/app/components/ui/ActionMenu';
import { useSemanticPageTitle } from '@/app/core/pageIdentity/PageTitleProvider';
import Modal from '@/app/components/ui/Modal';
import { Badge } from '@/app/components/ui/Badge';
import { Button } from '@/app/components/ui/Button';

import { ErrorBanner } from '@/app/components/ui/ErrorBanner';
import { ErrorState } from '@/app/components/ui/ErrorState';
import { Input } from '@/app/components/ui/Input';
import { LoadingSpinner } from '@/app/components/ui/LoadingSpinner';
import { Select } from '@/app/components/ui/Select';
import { useAssistantPageContext } from '@/app/core/components/assistant/useAssistantPageContext';
import { isSafeNextPath, parseAppDestination } from '@/app/core/auth/navigation';
import {
  useSchemeDetail,
  useSchemeLifecycle,
  useSchemeSharing,
  useSchemeTeachingDetails,
} from '@/app/core/hooks/useSchemes';
import {
  captureWorkspaceAuthority,
  isWorkspaceAuthorityCurrent,
} from '@/app/core/runtime/workspaceGeneration';
import type {
  SchemeEntry,
  SchemeEntryUpdatePayload,
  SchemeWeek,
  SchemeWeekType,
} from '@/app/core/types/schemes';
import { SchemeReviewPanel } from './SchemeReviewPanel';
import { PrepareEntryLesson } from './PrepareEntryLesson';
import { useClassroomDraft, type ClassroomDraftPayload } from '@/app/core/drafts/classroomDraft';
import { useAuth } from '@/app/context/AuthContext';
import { getSchemeWeekTypeLabel } from '@/app/plugins/schemes/lib/workflow';
import { TextAreaField } from '@/app/plugins/schemes/components/TextAreaField';

const REFLECTION_NOTICE =
  'Lesson reflections appear here after they are recorded in the corresponding lesson.';

const TEACHING_FIELDS = [
  'learning_experiences',
  'key_inquiry_questions',
  'learning_resources',
  'assessment_methods',
] as const;
type TeachingField = (typeof TEACHING_FIELDS)[number];
interface EntryDraftState {
  _base?: Record<TeachingField, string>;
  learning_experiences: string;
  key_inquiry_questions: string;
  learning_resources: string;
  assessment_methods: string;
  reflection: string;
}

interface WeekDraftState {
  week_type: SchemeWeekType;
  label: string;
  notes: string;
  affects_learning: boolean;
}

function getSchemeId(rawId: string | string[] | undefined): number | null {
  const resolved = Array.isArray(rawId) ? rawId[0] : rawId;
  const numericId = Number(resolved);

  return Number.isFinite(numericId) ? numericId : null;
}

function buildEntryDraft(entry: SchemeEntry): EntryDraftState {
  const values = {
    learning_experiences: entry.learning_experiences,
    key_inquiry_questions: entry.key_inquiry_questions,
    learning_resources: entry.learning_resources,
    assessment_methods: entry.assessment_methods,
  };
  return { ...values, _base: values, reflection: entry.reflection };
}

function mergeEntryDraft(entry: SchemeEntry, draft?: EntryDraftState): EntryDraftState {
  if (!draft) return buildEntryDraft(entry);
  // Older recovered drafts have no base: retain their complete local values.
  if (!draft._base) return draft;
  const merged = buildEntryDraft(entry);
  for (const field of TEACHING_FIELDS) {
    if (draft[field] !== draft._base[field]) {
      merged[field] = draft[field];
      merged._base![field] = draft._base[field];
    }
  }
  return merged;
}

function buildWeekDraft(week: SchemeWeek): WeekDraftState {
  return {
    week_type: week.week_type,
    label: week.label,
    notes: week.notes,
    affects_learning: week.affects_learning,
  };
}

function getEntryPatch(entry: SchemeEntry, draft: EntryDraftState): SchemeEntryUpdatePayload {
  const payload: SchemeEntryUpdatePayload = {};

  if (entry.learning_experiences !== draft.learning_experiences) {
    payload.learning_experiences = draft.learning_experiences;
  }
  if (entry.key_inquiry_questions !== draft.key_inquiry_questions) {
    payload.key_inquiry_questions = draft.key_inquiry_questions;
  }
  if (entry.learning_resources !== draft.learning_resources) {
    payload.learning_resources = draft.learning_resources;
  }
  if (entry.assessment_methods !== draft.assessment_methods) {
    payload.assessment_methods = draft.assessment_methods;
  }

  return payload;
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').trim();
}

function ExpandableTextBlock({
  label,
  value,
  emptyValue = 'Not set yet',
}: {
  label: string;
  value: string;
  emptyValue?: string;
}) {
  const content = normalizeText(value);
  const [open, setOpen] = useState(false);
  const requiresModal = content.length > 220 || content.includes('\n');

  return (
    <>
      <div className="rounded-lg border theme-border bg-white px-3 py-3">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
          {requiresModal ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setOpen(true)}
              className="min-h-11 w-fit"
            >
              View more
            </Button>
          ) : null}
        </div>
        <div className="mt-2">
          {content ? (
            <p
              className={`whitespace-pre-wrap text-sm theme-text ${
                requiresModal ? 'max-h-24 overflow-hidden' : ''
              }`}
            >
              {content}
            </p>
          ) : (
            <p className="text-sm theme-subtle">{emptyValue}</p>
          )}
        </div>
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={label} size="lg">
        <p className="whitespace-pre-wrap text-sm theme-text">{content || emptyValue}</p>
      </Modal>
    </>
  );
}

function EmptyLessonState({ week }: { week: SchemeWeek }) {
  const label = week.label || getSchemeWeekTypeLabel(week.week_type);

  return (
    <div className="border-t theme-border py-3">
      <p className="text-sm font-medium theme-text">{label}</p>
      <p className="mt-1 text-sm theme-subtle">
        This week does not have lesson rows. Keep the week details here for the school record.
      </p>
      {week.notes ? (
        <p className="mt-3 whitespace-pre-wrap text-sm theme-text">{week.notes}</p>
      ) : null}
    </div>
  );
}

function SkippedTeachingNotice({
  rows,
  entries,
  weeks,
  detail,
}: {
  rows: Array<{ entry_id: number; reason: string }>;
  entries: SchemeEntry[];
  weeks: SchemeWeek[];
  detail?: string;
}) {
  const groups = new Map<string, Set<number>>();
  for (const row of rows) {
    const reason = row.reason.trim();
    if (!groups.has(reason)) groups.set(reason, new Set());
    groups.get(reason)!.add(row.entry_id);
  }
  if (!groups.size) return detail ? <p>{detail}</p> : null;
  const remainingDetail = detail
    ?.split(/(?<=\.)\s+/)
    .filter((sentence) => !groups.has(sentence.trim()))
    .join(' ');
  return (
    <>
      <p>{remainingDetail}</p>
      <div
        role="status"
        aria-label="Unchanged lessons"
        className="mt-2 flex items-start gap-2 rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-800"
      >
        <Info aria-hidden="true" className="h-4 w-4 shrink-0" />
        <div className="space-y-2">
          {Array.from(groups, ([reason, ids]) => (
            <div key={reason}>
              <p>
                {reason === 'Entries with delivery records remain unchanged.'
                  ? 'Some lessons were left unchanged because they already have linked lesson records.'
                  : reason}
              </p>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {Array.from(ids, (id) => {
                  const entry = entries.find((entry) => entry.id === id);
                  return (
                    <li key={id}>
                      {entry
                        ? `Week ${weeks.find((week) => week.id === entry.week)?.week_number ?? entry.week_number} \u00b7 Lesson ${entry.lesson}`
                        : 'Lesson position unavailable'}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export function SchemeDetailPage() {
  const params = useParams();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const safeReturnTo = useMemo(() => {
    const value = searchParams.get('returnTo');
    return parseAppDestination(value);
  }, [searchParams]);
  const currentReturnTo = useMemo(() => {
    const query = searchParams.toString();
    const candidate = query ? `${pathname}?${query}` : pathname;
    return isSafeNextPath(candidate) ? candidate : '/schemes';
  }, [pathname, searchParams]);
  const { activeOrg, user, workspaceGeneration } = useAuth();
  const schemeId = getSchemeId(params.id);
  const {
    scheme,
    weeks,
    loading,
    error,
    refetch,
    updateScheme,
    updateWeek,
    updateEntry,
    downloadSchemeDocx,
  } = useSchemeDetail(schemeId, searchParams.get('application') ?? searchParams.get('application_id'), searchParams.get('application_mode') === 'historical' ? 'historical' : 'active');

  const lifecycleCommand = useSchemeLifecycle(schemeId);
  const teaching = useSchemeTeachingDetails(
    schemeId,
    Boolean(scheme?.can_edit && !scheme?.is_historical && !scheme?.approved_revision),
  );
  const refreshedTeachingJob = useRef('');
  const explainedSharedSuggestions = useRef(false);
  const teachingBusy =
    teaching.submitting || ['QUEUED', 'PROCESSING'].includes(teaching.job?.status ?? '');
  useEffect(() => {
    const job = teaching.job;
    if (
      job &&
      ['COMPLETED', 'FAILED'].includes(job.status) &&
      refreshedTeachingJob.current !== job.job_id
    ) {
      refreshedTeachingJob.current = job.job_id;
      void refetch();
    }
  }, [teaching.job, refetch]);
  useEffect(() => {
    explainedSharedSuggestions.current = false;
    refreshedTeachingJob.current = '';
  }, [schemeId, workspaceGeneration]);
  const generateMissing = (scope: { week_id?: number; entry_id?: number }) => {
    if (!scheme || teachingBusy) return;
    if (!explainedSharedSuggestions.current) {
      if (
        !window.confirm(
          'Template teaching suggestions are shared with other classes using this scheme. Supplementary lessons affect only the selected class. Existing teaching details are preserved. Continue?',
        )
      )
        return;
      explainedSharedSuggestions.current = true;
    }
    const application = selectSchemeApplication(scheme, searchParams.get('application') ?? searchParams.get('application_id'), searchParams.get('application_mode') === 'historical')?.id;
    void teaching.generate(
      { ...scope, ...(application ? { application_id: application } : {}) },
      scheme.revision,
    );
  };

  const reviewSurface = useRef<HTMLElement>(null);
  const lessonSurface = useRef<HTMLElement>(null);
  const [reviewVisited, setReviewVisited] = useState(false);
  const [reviewMode, setReviewMode] = useState<'revision' | 'history' | null>(null);
  useEffect(() => {
    if (reviewMode !== null) reviewSurface.current?.focus();
  }, [reviewMode]);
  const [titleEditorOpen, setTitleEditorOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);
  const [savingWeekId, setSavingWeekId] = useState<number | null>(null);
  const [savingEntryId, setSavingEntryId] = useState<number | null>(null);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [conflictingScheme, setConflictingScheme] = useState<{ scheme_id: number; application_id?: number } | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [entryDrafts, setEntryDrafts] = useState<Record<number, EntryDraftState>>({});
  const [weekDrafts, setWeekDrafts] = useState<Record<number, WeekDraftState>>({});
  const teacherDraft = useClassroomDraft({
    scope:
      user?.id && activeOrg?.id && schemeId
        ? {
            userId: user.id,
            organizationId: activeOrg.id,
            domain: 'scheme-edit',
            recordId: `${schemeId}:teacher-fields`,
          }
        : null,
    enabled: Boolean(user?.id && activeOrg?.id && schemeId),
    workspaceGeneration,
    validate: (payload) =>
      !payload.rows.fields ||
      (typeof payload.rows.fields.entries?.local === 'object' &&
        typeof payload.rows.fields.weeks?.local === 'object'),
  });
  const hydratedDraft = useRef('');
  const [hydratedDraftContext, setHydratedDraftContext] = useState('');
  const draftContext = `${user?.id}:${activeOrg?.id}:${workspaceGeneration}:${schemeId}`;
  useEffect(() => {
    if (teacherDraft.storageState === 'loading' || hydratedDraft.current === draftContext) return;
    hydratedDraft.current = draftContext;
    setHydratedDraftContext(draftContext);
    const fields = teacherDraft.payload.rows.fields;
    setEntryDrafts((fields?.entries?.local as Record<number, EntryDraftState>) ?? {});
    setWeekDrafts((fields?.weeks?.local as Record<number, WeekDraftState>) ?? {});
  }, [draftContext, teacherDraft.storageState, teacherDraft.payload]);
  useEffect(() => {
    if (hydratedDraftContext !== draftContext || teacherDraft.storageState === 'loading') return;
    teacherDraft.updatePayload(
      (): ClassroomDraftPayload =>
        Object.keys(entryDrafts).length || Object.keys(weekDrafts).length
          ? {
              rows: {
                fields: {
                  entries: { base: {}, local: entryDrafts },
                  weeks: { base: {}, local: weekDrafts },
                },
              },
            }
          : { rows: {} },
    );
    // Only local editor changes publish a new snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryDrafts, weekDrafts, draftContext, hydratedDraftContext]);
  const [expandedWeekId, setExpandedWeekId] = useState<number | null>(null);
  const [editingWeekId, setEditingWeekId] = useState<number | null>(null);
  const [editingEntries, setEditingEntries] = useState<Record<string, boolean>>({});
  const [expandedTeacherFields, setExpandedTeacherFields] = useState<Record<number, boolean>>({});
  const [selectedCompatibleIds, setSelectedCompatibleIds] = useState<number[]>(() => {
    const requested = Number(searchParams.get('cohort_subject'));
    return Number.isSafeInteger(requested) && requested > 0 ? [requested] : [];
  });
  const [applicationPickerOpen, setApplicationPickerOpen] = useState(
    searchParams.get('share') === '1',
  );
  const [applyingClasses, setApplyingClasses] = useState(false);
  const actionScope = JSON.stringify([activeOrg?.id, user?.id, workspaceGeneration, schemeId]);
  const [previousActionScope, setPreviousActionScope] = useState(actionScope);
  useEffect(() => {
    if (previousActionScope === actionScope) return;
    setPreviousActionScope(actionScope);
    setActionError(null);
    setActionSuccess(null);
    setConflictingScheme(null);
    setSelectedCompatibleIds([]);
    setApplicationPickerOpen(false);
    setApplyingClasses(false);
  }, [actionScope, previousActionScope]);
  // Loading suspends discovery and visibility without dismissing navigation intent.
  // Only definitive denial consumes that intent; restored authority needs a new click.
  const assignmentDenied = !activeOrg?.id || !user?.id || !schemeId || Boolean(error)
    || searchParams.get('application_mode') === 'historical'
    || Boolean(scheme && (scheme.can_assign !== true || scheme.is_historical || scheme.archived_at))
    || (!loading && !scheme);
  const assignmentEligible = !loading && !assignmentDenied
    && previousActionScope === actionScope && scheme?.can_assign === true;
  useEffect(() => {
    if (assignmentDenied) {
      setApplicationPickerOpen(false);
      setSelectedCompatibleIds([]);
    }
  }, [assignmentDenied]);
  const sharing = useSchemeSharing(schemeId, applicationPickerOpen && assignmentEligible);
  const compatibleClasses = assignmentEligible && !sharing.targets.isFetching && !sharing.targets.error
    ? sharing.targets.data ?? [] : [];
  const loadingClasses = sharing.targets.isFetching;
  const classesError = sharing.targets.error
    ? resolveErrorMessage(sharing.targets.error, 'Compatible classes could not be loaded.')
    : null;

  const router = useRouter();
  const { showToast } = useToast();
  const showLifecycleError = (failure: unknown) => {
    const error = (failure as { response?: { data?: { error?: { code?: string; context?: {
      conflicts?: { scheme_id: number; application_id?: number }[];
    } } } } }).response?.data?.error;
    setConflictingScheme(error?.code === 'scheme_restore_conflict' ? error.context?.conflicts?.[0] ?? null : null);
    setActionError(resolveErrorMessage(failure, 'The scheme action could not be completed. Refresh and try again.'));
  };
  const completeLifecycle = async (
    result: { id: number; action: string },
    authority: ReturnType<typeof captureWorkspaceAuthority>,
  ) => {
    if (!isWorkspaceAuthorityCurrent(authority)) return;
    if (result.action !== 'delete') await refetch();
    if (!isWorkspaceAuthorityCurrent(authority)) return;
    showToast({ severity: 'success', message: result.action === 'archive'
      ? 'Scheme archived. Find it under the Archived Scheme use filter.'
      : 'Scheme updated. It may now appear under a different Scheme use filter.' });
    router.push(result.action === 'delete' ? (safeReturnTo ?? '/schemes')
      : `/schemes/${result.id}${safeReturnTo ? `?${new URLSearchParams({ returnTo: safeReturnTo })}` : ''}`);
  };
  const confirmLifecycle = async () => {
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    try {
      const result = await lifecycleCommand.resolvePendingOperation();
      if (result && isWorkspaceAuthorityCurrent(authority)) {
        await completeLifecycle(result, authority);
      }
    } catch (failure) {
      if (isWorkspaceAuthorityCurrent(authority)) showLifecycleError(failure);
    }
  };
  const serverTitle = scheme?.title;
  const titleScope = JSON.stringify([schemeId, activeOrg?.id, user?.id, workspaceGeneration]);
  const [establishedTitle, setEstablishedTitle] = useState({
    scope: titleScope,
    title: serverTitle,
  });
  if (
    establishedTitle.scope !== titleScope ||
    (serverTitle && serverTitle !== establishedTitle.title)
  ) {
    setEstablishedTitle({ scope: titleScope, title: serverTitle });
  }
  useSemanticPageTitle(
    (establishedTitle.scope === titleScope ? serverTitle || establishedTitle.title : serverTitle) ||
      'Scheme of Work',
  );
  useEffect(() => {
    if (serverTitle !== undefined) setTitleDraft(serverTitle);
  }, [schemeId, serverTitle]);

  useEffect(() => {
    if (!schemeId || weeks.length === 0) {
      return;
    }

    setExpandedWeekId(selectedSchemeWeek(weeks, searchParams.get('week'), scheme?.calendar_weeks));
    const entry = Number(searchParams.get('entry'));
    if (entry) setExpandedTeacherFields((current) => ({ ...current, [entry]: true }));
  }, [schemeId, weeks, searchParams, scheme?.calendar_weeks]);

  useEffect(() => {
    document.documentElement.style.setProperty('--assistant-widget-offset', '6rem');

    return () => {
      document.documentElement.style.removeProperty('--assistant-widget-offset');
    };
  }, []);

  const entries = useMemo(() => scheme?.entries ?? [], [scheme?.entries]);
  const entriesByWeek = useMemo(() => {
    const map = new Map<number, SchemeEntry[]>();
    entries.forEach((entry) => {
      const list = map.get(entry.week) ?? [];
      list.push(entry);
      map.set(entry.week, list);
    });
    map.forEach((weekEntries, weekId) => {
      map.set(
        weekId,
        [...weekEntries].sort((left, right) => {
          if (left.lesson === right.lesson) {
            return left.id - right.id;
          }
          return left.lesson - right.lesson;
        }),
      );
    });
    return map;
  }, [entries]);

  const exceptionalWeeks = useMemo(
    () => weeks.filter((week) => week.week_type !== 'TEACHING'),
    [weeks],
  );

  const historicalContext = searchParams.get('application_mode') === 'historical';
  const selectedApplication = selectSchemeApplication(scheme, searchParams.get('application') ?? searchParams.get('application_id'), historicalContext);
  const selectedClass = selectedApplication?.cohort_subject;
  const readOnly = historicalContext || Boolean(
    scheme?.is_historical || scheme?.archived_at || scheme?.approved_revision != null || scheme?.can_edit === false,
  );
  const isTitleDirty = Boolean(scheme && titleDraft.trim() !== scheme.title.trim());

  const openWeek = useCallback(
    (weekId: number) => {
      const query = new URLSearchParams(searchParams.toString());
      query.set('week', String(weekId));
      router.push(`${pathname}?${query}`, { scroll: false });
    },
    [searchParams, pathname, router],
  );

  const toggleTeacherFields = useCallback((entryId: number) => {
    setExpandedTeacherFields((current) => ({
      ...current,
      [entryId]: !current[entryId],
    }));
  }, []);

  const handleSaveTitle = async () => {
    if (!scheme || !isTitleDirty) {
      return;
    }

    try {
      setActionError(null);
      setSavingTitle(true);
      await updateScheme({ title: titleDraft.trim() });
      setActionSuccess('Scheme title saved.');
      setTitleEditorOpen(false);
    } catch (err) {
      setActionError(resolveErrorMessage(err, 'Could not save the scheme title.'));
    } finally {
      setSavingTitle(false);
    }
  };

  const handleSaveWeek = async (week: SchemeWeek) => {
    const draft = weekDrafts[week.id] ?? buildWeekDraft(week);
    const isDirty =
      week.week_type !== draft.week_type ||
      week.label !== draft.label ||
      week.notes !== draft.notes ||
      week.affects_learning !== draft.affects_learning;

    if (!isDirty) {
      return;
    }

    try {
      setActionError(null);
      setSavingWeekId(week.id);
      openWeek(week.id);
      await updateWeek(week.id, { notes: draft.notes });
      setWeekDrafts((current) => {
        const next = { ...current };
        delete next[week.id];
        return next;
      });
      await refetch();
      setEditingWeekId(null);
      setActionSuccess(`Week ${week.week_number} saved.`);
    } catch (err) {
      openWeek(week.id);
      setEditingWeekId(week.id);
      setActionError(resolveErrorMessage(err, 'Could not save the learning week.'));
    } finally {
      setSavingWeekId(null);
    }
  };

  const handleSaveEntry = async (entry: SchemeEntry) => {
    const draft = mergeEntryDraft(entry, entryDrafts[entry.id]);
    const payload = getEntryPatch(entry, draft);

    if (Object.keys(payload).length === 0) {
      return;
    }

    try {
      setActionError(null);
      setSavingEntryId(entry.id);
      openWeek(entry.week);
      await updateEntry(entry.id, payload);
      setEntryDrafts((current) => {
        const next = { ...current };
        delete next[entry.id];
        return next;
      });
      setActionSuccess(`Week ${entry.week_number} lesson ${entry.lesson} saved.`);
    } catch (err) {
      openWeek(entry.week);
      setExpandedTeacherFields((current) => ({ ...current, [entry.id]: true }));
      setActionError(resolveErrorMessage(err, 'Could not save the lesson draft.'));
    } finally {
      setSavingEntryId(null);
    }
  };

  const handleDownloadDocx = useCallback(async () => {
    try {
      setActionError(null);
      setDownloadingDocx(true);
      await downloadSchemeDocx();
    } catch (err) {
      setActionError(resolveErrorMessage(err, 'Could not download the Word document.'));
    } finally {
      setDownloadingDocx(false);
    }
  }, [downloadSchemeDocx]);

  const assistantContext = useMemo(
    () => ({
      pageKey: 'schemes.detail',
      pageTitle: scheme?.title ?? 'Scheme of Work',
      state: {
        is_loading: loading,
        assistant_default_mode: 'minimized',
        assistant_desktop_side: 'left',
        week_count: weeks.length,
        exceptional_week_count: exceptionalWeeks.length,
        is_historical: Boolean(scheme?.is_historical),
      },
      nextSafeAction: scheme
        ? {
            label: 'Download Word document',
            type: 'page_action' as const,
            target: 'download-scheme-docx',
            handler: () => {
              void handleDownloadDocx();
            },
          }
        : undefined,
      visibleActions: scheme
        ? [
            {
              label: 'Download Word document',
              type: 'page_action' as const,
              target: 'download-scheme-docx',
              handler: () => {
                void handleDownloadDocx();
              },
            },
          ]
        : [],
      workflowStep: 'review-scheme-weeks',
    }),
    [exceptionalWeeks.length, handleDownloadDocx, loading, scheme, weeks.length],
  );

  useAssistantPageContext(assistantContext);

  if (!schemeId) {
    return <ErrorState message="This scheme of work could not be found." fullScreen={false} />;
  }

  if (loading) {
    return <LoadingSpinner message="Loading scheme of work..." fullScreen={false} />;
  }

  if (error || !scheme) {
    if (lifecycleCommand.hasPendingOperation) return (
      <div className="space-y-3 rounded-lg border theme-border p-4">
        <p role="status">The scheme may have been removed by your original request. Confirm its result before taking another action.</p>
        {actionError ? <p role="alert">{actionError}</p> : null}
        <Button onClick={() => void confirmLifecycle()}>
          Confirm original action
        </Button>
        <Link href="/schemes">Back to schemes</Link>
      </div>
    );
    return (
      <ErrorState message={error ?? 'This scheme of work could not be found.'} fullScreen={false} />
    );
  }

  const activeApplications = (scheme.applications ?? []).filter((item) => item.status === 'ACTIVE');
  const visibleApplications = selectedApplication ? [selectedApplication] : [];
  const openApplicationPicker = () => {
    if (!assignmentEligible) return;
    setSelectedCompatibleIds([]);
    setApplicationPickerOpen(true);
  };
  const applyToClasses = async () => {
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    if (selectedCompatibleIds.length === 0) return;
    try {
      setApplyingClasses(true);
      if (!assignmentEligible) return;
      await sharing.apply(selectedCompatibleIds);
      if (!isWorkspaceAuthorityCurrent(authority)) return;
      setSelectedCompatibleIds([]);
      setApplicationPickerOpen(false);
      await refetch();
      setActionSuccess('Scheme applied to the selected classes.');
    } catch (err) {
      if (!isWorkspaceAuthorityCurrent(authority)) return;
      const conflict = (err as { response?: { data?: { error?: { code?: string; context?: { scheme_id: number; application_id?: number } } } } }).response?.data?.error;
      setConflictingScheme(conflict?.code === 'scheme_application_exists' ? conflict.context ?? null : null);
      setActionError(resolveErrorMessage(err, 'The scheme could not be applied to those classes.'));
    } finally {
      if (isWorkspaceAuthorityCurrent(authority)) setApplyingClasses(false);
    }
  };

  const filteredLessonPlansHref =
    selectedClass && !historicalContext && scheme.term
      ? `/lesson-plans?${new URLSearchParams({
          cohort_subject: String(selectedClass),
          term: String(scheme.term),
          returnTo: currentReturnTo,
        }).toString()}`
      : null;
  const backLabel = safeReturnTo?.startsWith('/admin/instructors/')
    ? 'Back to Instructor Progress'
    : safeReturnTo
      ? 'Back'
      : 'Back to Schemes';

  return (
    <div className="min-w-0 space-y-4 pb-24 lg:pb-12">
      {lifecycleCommand.hasPendingOperation ? (
        <div role="status" className="rounded-lg border theme-border p-3">
          A scheme action needs confirmation. Resolve the original request before starting another.
          <Button onClick={() => void confirmLifecycle()}>
            Confirm original action
          </Button>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Link href={safeReturnTo ?? '/schemes'}>
          <Button type="button" variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Button>
        </Link>
      </div>

      {teaching.error ? (
        <p role="alert" className="text-sm">
          {teaching.error}{' '}
          <Button
            className="min-h-11 w-fit"
            size="sm"
            variant="secondary"
            onClick={() => void teaching.reload()}
          >
            Reload progress
          </Button>
        </p>
      ) : null}
      {teaching.hasPendingOperation ? (
        <Button
          className="min-h-11 w-fit"
          size="sm"
          variant="secondary"
          disabled={teaching.submitting}
          onClick={() => void teaching.recover()}
        >
          Recover teaching detail request
        </Button>
      ) : null}
      {teaching.job ? (
        <div role="status" className="text-sm theme-subtle">
          {teaching.job.label} {teachingBusy ? `${teaching.job.progress_percent}%` : ''}
          {['QUEUED', 'PROCESSING'].includes(teaching.job.status) ? (
            <Button
              className="min-h-11 w-fit"
              size="sm"
              variant="secondary"
              onClick={() => void teaching.recoverJob()}
            >
              Recover generation
            </Button>
          ) : null}
          {teaching.job.status === 'FAILED' ? (
            <p>
              {String(
                teaching.job.error_payload.detail ?? 'Refresh and retry missing teaching details.',
              )}
            </p>
          ) : null}
          <SkippedTeachingNotice
            rows={teaching.job.result_payload.skipped ?? []}
            entries={scheme.entries ?? []}
            weeks={weeks}
            detail={teaching.job.result_payload.detail}
          />
        </div>
      ) : null}
      {actionError ? (
        <ErrorBanner
          title="Scheme update"
          message={actionError}
          onDismiss={() => setActionError(null)}
        />
      ) : null}

      {conflictingScheme ? <Link href={`/schemes/${conflictingScheme.scheme_id}?${new URLSearchParams(conflictingScheme.application_id ? { application_id: String(conflictingScheme.application_id) } : {})}`}>Open the current scheme</Link> : null}
      {actionSuccess ? (
        <ErrorBanner
          title="Saved"
          message={actionSuccess}
          variant="success"
          autoDismissMs={3000}
          onDismiss={() => setActionSuccess(null)}
        />
      ) : null}

      <header className="space-y-3">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="min-w-0 break-words text-2xl font-bold leading-tight tracking-tight theme-text lg:text-3xl">
                {scheme.title}
              </h1>
              <Badge variant={scheme.is_historical || scheme.archived_at ? 'warning' : 'success'}>
                {scheme.archived_at ? 'Archived' : scheme.status_display}
              </Badge>
            </div>
            <p className="text-sm theme-subtle">
              {activeApplications.length <= 1
                ? `${selectedApplication?.cohort_name || scheme.cohort_name} · `
                : ''}
              {scheme.term_name} · {scheme.academic_year_name}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {filteredLessonPlansHref ? (
              <Link href={filteredLessonPlansHref}>
                <Button type="button" variant="secondary" size="sm">
                  <Link2 className="h-4 w-4" />
                  Lesson plans
                </Button>
              </Link>
            ) : null}
            <ActionMenu
              ariaLabel="More scheme actions"
              items={[
                ...(['remove_application', 'delete', 'archive', 'unarchive'] as const).map((action) => {
                  const capability = scheme.lifecycle?.[action];
                  return {
                    label: (action === 'remove_application' ? 'Remove from this class' : action === 'delete' ? 'Delete shared plan' : action === 'unarchive' ? 'Restore scheme' : 'Archive scheme') + (capability?.blocked_reason ? `: ${capability.blocked_reason}` : ''),
                    disabled: !capability?.allowed || lifecycleCommand.hasPendingOperation || (action === 'remove_application' && (historicalContext || !selectedApplication)),
                    onSelect: () => {
                      const message = action === 'remove_application'
                        ? 'Remove this scheme from the selected class? The shared plan remains available to open and use again where eligible. Preparations, sessions, reflections and evidence remain retained. Other classes keep their scheme.'
                        : action === 'delete'
                          ? 'Remove this unused scheme from active lists? Its planning structure and audit records will be retained.'
                          : action === 'unarchive' ? 'Restore this shared plan and its suspended class applications? Detached classes stay detached. Elapsed terms remain read-only. An occupied teaching responsibility blocks the entire restoration.' : 'Archive this shared scheme and suspend teaching for all participating classes? Records remain readable. Restoring will restore eligible suspended classes together.';
                      if (!window.confirm(message)) return;
                      const authority = captureWorkspaceAuthority(activeOrg?.id);
                      void lifecycleCommand.submit((operation_id) => ({ operation_id, expected_revision: scheme.revision,
                        action, application: action === 'remove_application' ? selectedApplication?.id : undefined }))
                        .then((result) => completeLifecycle(result, authority))
                        .catch((error) => { if (isWorkspaceAuthorityCurrent(authority)) showLifecycleError(error); });
                    },
                  };
                }),
                {
                  label: 'Version history',
                  onSelect: () => {
                    setReviewVisited(true);
                    setReviewMode('history');
                  },
                },
                ...(!scheme.is_historical &&
                (scheme.can_edit || scheme.can_approve || scheme.can_reopen)
                  ? [
                      {
                        label: 'Revise content / review actions',
                        onSelect: () => {
                          setReviewVisited(true);
                          setReviewMode('revision');
                        },
                      },
                    ]
                  : []),
                {
                  label: downloadingDocx ? 'Downloading...' : 'Download Word document',
                  disabled: downloadingDocx || !selectedApplication,
                  onSelect: () => void handleDownloadDocx(),
                },
                ...(!readOnly ? [{ label: 'Edit title', onSelect: () => setTitleEditorOpen(true) }] : []),
                ...(!historicalContext && scheme.can_assign === true
                  ? [
                      {
                        label: scheme.usage_state === 'UNUSED' ? 'Assign to a class' : 'Use for another class',
                        onSelect: () => void openApplicationPicker(),
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        </div>

        {!historicalContext && scheme.can_assign === true ? <Button type="button" onClick={openApplicationPicker}>{scheme.usage_state === 'UNUSED' ? 'Assign to a class' : 'Use for another class'}</Button> : null}
          {historicalContext ? <Link href={`${pathname}?${new URLSearchParams(safeReturnTo ? { returnTo: safeReturnTo } : {})}`}>View shared plan</Link> : null}
          <p className="text-sm theme-subtle">{scheme.usage_state === 'UNUSED' ? 'Not assigned to any class' : scheme.usage_state === 'ACTIVE_NOT_VISIBLE' ? 'No active class applications are visible to you' : historicalContext ? 'Class application history' : !selectedApplication ? 'Inspecting shared content. Select a class for preparation or export.' : ''}</p>
        {scheme.applications.length > 0 || applicationPickerOpen ? (
          <div className="min-w-0 space-y-2 sm:max-w-lg">
            {scheme.applications.length > 0 ? (
              <Select
                label="Class"
                value={selectedApplication ? `${historicalContext ? 'historical:' : ''}${selectedApplication.id}` : ''}
                options={[
                  { value: '', label: 'Choose a class' },
                    ...scheme.applications.flatMap((item) => [
                      ...(schemeApplicationMode(scheme, item) === 'active' ? [{ value: String(item.id), label: item.cohort_name }] : []),
                      { value: `historical:${item.id}`, label: `Class history: ${item.cohort_name} · ${item.status_display ?? item.status}` },
                    ]),
                ]}
                onChange={(event) => {
                  const query = new URLSearchParams(searchParams.toString());
                  const historical = event.target.value.startsWith('historical:');
                  const id = historical ? event.target.value.split(':')[1] : event.target.value;
                  query.delete('application_id');
                  if (id) { query.set('application', id); if (historical) query.set('application_mode', 'historical'); else query.delete('application_mode'); }
                  else { query.delete('application'); query.delete('application_mode'); }
                  router.push(`${pathname}?${query}`);
                }}
              />
            ) : null}
            {applicationPickerOpen && assignmentEligible ? (
              <div className="mt-4 rounded-lg bg-gray-50 p-3">
                <p className="text-sm font-medium theme-text">Compatible assigned classes</p>
                {loadingClasses ? (
                  <p>Loading eligible classes...</p>
                ) : classesError ? (
                  <p role="alert">{classesError}</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {compatibleClasses.filter((item) => item.eligible !== false).length === 0 ? (
                      <p className="text-sm theme-subtle">
                        No additional compatible classes are available.
                      </p>
                    ) : null}
                    {compatibleClasses
                      .filter(
                        (item) =>
                          !activeApplications.some(
                            (application) => application.cohort_subject === item.id,
                          ),
                      )
                      .map((item) => (
                        <label key={item.id} className="flex items-center gap-2 text-sm theme-text">
                          <input
                            type="checkbox"
                            disabled={item.eligible === false}
                            checked={selectedCompatibleIds.includes(item.id)}
                            onChange={(event) =>
                              setSelectedCompatibleIds((current) =>
                                event.target.checked
                                  ? [...current, item.id]
                                  : current.filter((id) => id !== item.id),
                              )
                            }
                          />
                          {item.cohort_name} · {item.subject_name}
                          {item.reason ? ` - ${item.reason}` : ''}
                        </label>
                      ))}
                  </div>
                )}
                <div className="mt-3 flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void applyToClasses()}
                    disabled={
                      applyingClasses ||
                      loadingClasses ||
                      selectedCompatibleIds.length === 0 ||
                      selectedCompatibleIds.some(
                        (id) =>
                          !compatibleClasses.some(
                            (item) => item.id === id && item.eligible !== false,
                          ),
                      )
                    }
                  >
                    {applyingClasses ? 'Applying...' : 'Apply scheme'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => { setApplicationPickerOpen(false); setSelectedCompatibleIds([]); }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <section
          hidden={reviewMode === null}
          aria-label="Scheme secondary tools"
          ref={reviewSurface}
          tabIndex={-1}
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setReviewMode(null);
              requestAnimationFrame(() => lessonSurface.current?.focus());
            }}
          >
            Back to lessons (retain revision draft)
          </Button>
          {reviewVisited ? (
            <SchemeReviewPanel
              key={draftContext}
              scheme={scheme}
              onChanged={refetch}
              mode={reviewMode ?? 'revision'}
            />
          ) : null}
        </section>
        <Modal
          isOpen={titleEditorOpen}
          onClose={() => setTitleEditorOpen(false)}
          title="Edit scheme title"
        >
          {' '}
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto]">
            <Input
              label="Scheme title"
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              disabled={readOnly}
            />
            <div className="flex items-end">
              <Button
                type="button"
                onClick={() => void handleSaveTitle()}
                disabled={!isTitleDirty || savingTitle || readOnly}
              >
                <Save className="h-4 w-4" />
                {savingTitle ? 'Saving...' : 'Save title'}
              </Button>
            </div>
          </div>
        </Modal>

        {readOnly ? (
          <div className="rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-4 text-sm text-yellow-900">
            {scheme.read_only_reason || (scheme.is_historical
              ? 'This scheme is a historical record for an elapsed academic period.'
              : scheme.archived_at
                ? 'This scheme is archived. Operational use has been withdrawn.'
                : scheme.approved_revision != null
                  ? 'This scheme is governed by an approved revision. Reopen for a reviewed revision before editing.'
                  : selectedApplication?.status === 'SUSPENDED'
                    ? 'Class participation is suspended following shared scheme archiving. This context is read-only.'
                    : selectedApplication?.status === 'DETACHED'
                      ? 'This class has ceased participation. Its retained context is read-only.'
                      : 'This scheme context is read-only. Modification is currently restricted.')}
          </div>
        ) : null}
      </header>

      <nav aria-label="Scheme views" className="flex gap-2 border-b theme-border pb-3">
        {['weekly-plan', 'term-review'].map(view => <Button key={view} variant={(searchParams.get('view') ?? 'weekly-plan') === view ? 'primary' : 'secondary'} aria-pressed={(searchParams.get('view') ?? 'weekly-plan') === view} onClick={() => {
          const query = new URLSearchParams(searchParams.toString()); query.set('view', view); setReviewMode(null); router.push(`${pathname}?${query}`);
        }}>{view === 'weekly-plan' ? 'Weekly plan' : 'Term review'}</Button>)}
      </nav>
      {searchParams.get('view') === 'term-review' ? selectedApplication ? <SchemeTermReview key={selectedApplication.id} scheme={scheme.id} application={selectedApplication.id}/> : <p>Select a class to open its term review.</p> : null}

      <section
        hidden={reviewMode !== null || searchParams.get('view') === 'term-review'}
        aria-label="Selected week lessons"
        ref={lessonSurface}
        tabIndex={-1}
        className="space-y-3"
      >
        <nav
          aria-label="Scheme weeks"
          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border theme-border bg-white p-3 sm:gap-x-6 sm:px-5"
        >
          <Button
            className="min-h-11 w-fit"
            size="sm"
            variant="secondary"
            aria-label="Previous"
            disabled={weeks.findIndex((w) => w.id === expandedWeekId) <= 0}
            onClick={() => openWeek(weeks[weeks.findIndex((w) => w.id === expandedWeekId) - 1].id)}
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Previous
          </Button>
          <label className="min-w-0 text-center text-sm">
            <select
              aria-label="Select week"
              className="block min-h-11 w-full min-w-0 rounded-lg border theme-border bg-white px-1 text-sm font-semibold"
              value={expandedWeekId ?? ''}
              onChange={(event) => openWeek(Number(event.target.value))}
            >
              <option value="" disabled>
                Select a week
              </option>
              {weeks.map((week) => (
                <option key={week.id} value={week.id}>
                  Week {week.week_number} of {weeks.length}
                </option>
              ))}
            </select>
          </label>
          <Button
            className="min-h-11 w-fit"
            size="sm"
            variant="secondary"
            aria-label="Next"
            disabled={
              expandedWeekId === null ||
              weeks.findIndex((w) => w.id === expandedWeekId) >= weeks.length - 1
            }
            onClick={() => openWeek(weeks[weeks.findIndex((w) => w.id === expandedWeekId) + 1].id)}
          >
            Next
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Button>
          <div className="col-span-3 flex flex-wrap items-center justify-center gap-2 text-sm font-medium theme-text">
            {[
              scheme.calendar_weeks?.find((w) => w.id === expandedWeekId)?.start_date,
              scheme.calendar_weeks?.find((w) => w.id === expandedWeekId)?.end_date,
            ]
              .filter(Boolean)
              .map((date) =>
                new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                }),
              )
              .join(' \u2013 ')}
            {scheme.calendar_weeks?.find((w) => w.id === expandedWeekId)?.is_current ? (
              <Badge variant="success">Current week</Badge>
            ) : null}
          </div>
          {scheme.calendar_weeks?.some((w) => w.is_current && w.id !== expandedWeekId) ? (
            <Button
              className="min-h-11 w-fit"
              size="sm"
              variant="secondary"
              onClick={() => openWeek(scheme.calendar_weeks!.find((w) => w.is_current)!.id)}
            >
              <CalendarDays aria-hidden="true" className="h-4 w-4" />
              Go to current week
            </Button>
          ) : null}
        </nav>
        {expandedWeekId === null ? (
          <p role="status">
            Select a week. A valid current calendar week is not available for this view.
          </p>
        ) : null}
        <p
          role="status"
          className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700"
        >
          <Info aria-hidden="true" className="h-4 w-4 shrink-0" />
          {REFLECTION_NOTICE}
        </p>
        <div className="space-y-4">
          {weeks
            .filter((week) => week.id === expandedWeekId)
            .map((week) => {
              const weekEntries = (entriesByWeek.get(week.id) ?? []).filter(
                (entry) => entry.applicable_for_preparation !== false,
              );

              const expanded = expandedWeekId === week.id;
              const editing = editingWeekId === week.id;
              const draft = weekDrafts[week.id] ?? buildWeekDraft(week);
              const isWeekDirty =
                week.week_type !== draft.week_type ||
                week.label !== draft.label ||
                week.notes !== draft.notes ||
                week.affects_learning !== draft.affects_learning;

              return (
                <div key={week.id} className="min-w-0">
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-bold tracking-tight theme-text sm:text-2xl">
                            {scheme.calendar_weeks?.find((row) => row.id === week.id)?.is_current
                              ? "This week's lessons"
                              : `Week ${week.week_number} lessons`}
                          </h3>
                        </div>
                        <div className="text-sm theme-subtle">
                          <p>
                            {
                              weekEntries.filter(
                                (entry) => !entry.curriculum_metadata?.supplementary && !entry.curriculum_metadata?.flexible,
                              ).length
                            }{' '}
                            planned lessons &middot;{' '}
                            {
                              weekEntries.filter(
                                (entry) => entry.curriculum_metadata?.supplementary,
                              ).length
                            }{' '}
                            additional lessons &middot;{' '}
                            {weekEntries.filter((entry) => entry.curriculum_metadata?.flexible).length} unallocated slots
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {!readOnly &&
                        weekEntries.some((entry) => entry.can_enrich_teaching_details) ? (
                          <Button
                            className="min-h-11 w-fit"
                            size="sm"
                            variant="secondary"
                            disabled={teachingBusy || teaching.hasPendingOperation}
                            onClick={() => generateMissing({ week_id: week.id })}
                          >
                            {teaching.job?.status === 'FAILED' || teaching.job?.stage === 'partial'
                              ? 'Retry missing teaching details'
                              : 'Generate missing teaching details'}
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            openWeek(week.id);
                            setEditingWeekId((current) => (current === week.id ? null : week.id));
                          }}
                          disabled={readOnly}
                        >
                          <NotebookPen className="h-4 w-4" />
                          Edit week notes
                        </Button>
                      </div>
                    </div>

                    {expanded ? (
                      <div className="space-y-3">
                        {editing ? (
                          <div className="border-t theme-border py-3">
                            <div className="grid gap-4 xl:grid-cols-2">
                              <p className="text-sm theme-subtle">
                                {getSchemeWeekTypeLabel(week.week_type)} ? Managed in the term
                                calendar
                              </p>
                            </div>

                            <div className="mt-4 grid gap-4">
                              <TextAreaField
                                label="Week notes"
                                value={draft.notes}
                                onChange={(event) =>
                                  setWeekDrafts((current) => ({
                                    ...current,
                                    [week.id]: {
                                      ...draft,
                                      notes: event.target.value,
                                    },
                                  }))
                                }
                                disabled={readOnly}
                                rows={3}
                              />
                            </div>

                            <div className="mt-4 flex flex-wrap justify-end gap-2">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setEditingWeekId(null)}
                              >
                                Close
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => void handleSaveWeek(week)}
                                disabled={!isWeekDirty || savingWeekId === week.id || readOnly}
                              >
                                <Save className="h-4 w-4" />
                                {savingWeekId === week.id ? 'Saving...' : 'Save week'}
                              </Button>
                            </div>
                          </div>
                        ) : null}

                        {weekEntries.length === 0 ? (
                          <EmptyLessonState week={week} />
                        ) : (
                          <div className="space-y-2">
                            {weekEntries.map((entry) => {
                              const draftEntry = mergeEntryDraft(entry, entryDrafts[entry.id]);
                              const isDirty =
                                Object.keys(getEntryPatch(entry, draftEntry)).length > 0;
                              const showTeacherFields = expandedTeacherFields[entry.id] ?? false;
                              const entryReadOnly =
                                readOnly || Boolean(entry.teaching_fields_blocked_reason);
                              const editingEntry =
                                editingEntries[`${draftContext}:${entry.id}`] && !entryReadOnly;

                              return (
                                <div
                                  key={entry.id}
                                  className="min-w-0 rounded-xl border theme-border bg-white px-3 py-2"
                                >
                                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto_auto]">
                                    <button
                                      type="button"
                                      aria-expanded={showTeacherFields}
                                      aria-controls={`entry-${entry.id}`}
                                      className="col-span-2 flex min-h-11 min-w-0 items-start gap-3 text-left md:col-span-1"
                                      onClick={() => toggleTeacherFields(entry.id)}
                                    >
                                      <span
                                        aria-hidden="true"
                                        className="theme-brand-badge flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold"
                                      >
                                        {entry.lesson}
                                      </span>
                                      <span className="min-w-0 flex-1">
                                        <span className="break-words font-semibold">
                                          {entry.preparation?.lesson_plan?.title ||
                                            entry.sub_strand ||
                                            entry.strand ||
                                            (entry.curriculum_metadata?.flexible ? "Unallocated teaching time" : `Lesson ${entry.lesson}`)}
                                        </span>
                                        <span className="block break-words text-sm theme-subtle">
                                          {[entry.strand, entry.sub_strand]
                                            .filter(Boolean)
                                            .filter(
                                              (value, index, all) => all.indexOf(value) === index,
                                            )
                                            .join(' \u00b7 ')}
                                        </span>
                                        {isDirty ? (
                                          <Badge variant="warning">Unsaved changes</Badge>
                                        ) : null}
                                        {entry.curriculum_metadata?.supplementary ? (
                                          <Badge variant="default">Additional lesson</Badge>
                                        ) : null}
                                      </span>
                                      <ChevronDown
                                        aria-hidden="true"
                                        className={`mt-1 h-4 w-4 shrink-0 transition-transform ${showTeacherFields ? 'rotate-180' : ''}`}
                                      />
                                    </button>
                                    <div className="pl-11 md:pl-0">
                                      <Badge
                                        variant={
                                          entry.preparation?.lesson_plan?.status === 'DRAFT'
                                            ? 'warning'
                                            : entry.preparation?.lesson_plan
                                              ? 'info'
                                              : 'default'
                                        }
                                      >
                                        {entry.preparation?.lesson_plan?.status.replaceAll(
                                          '_',
                                          ' ',
                                        ) ||
                                          (entry.preparation?.state === 'available'
                                            ? entry.curriculum_metadata?.flexible ? 'Unallocated' : 'Not prepared'
                                            : 'Unavailable')}
                                      </Badge>
                                    </div>
                                    <div className="min-w-0 max-w-48 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:justify-center [&_a]:rounded-lg [&_a]:border [&_a]:border-[color:var(--color-primary)] [&_a]:px-3 [&_a]:text-center [&_a]:text-sm">
                                      {entry.preparation?.state === 'existing' ||
                                      (scheme.calendar_weeks?.find((row) => row.id === week.id)
                                        ?.can_prepare &&
                                        scheme.can_prepare === true && !historicalContext && !scheme.is_historical && !scheme.archived_at && selectedApplication?.status === 'ACTIVE') ? (
                                        <PrepareEntryLesson
                                          readOnly={historicalContext || Boolean(scheme.is_historical || scheme.archived_at) || selectedApplication?.status !== 'ACTIVE'}
                                          key={selectedApplication?.id}
                                          scheme={{ ...scheme, applications: visibleApplications }}
                                          entry={entry}
                                          application={selectedApplication}
                                          returnTo={currentReturnTo}
                                        />
                                      ) : null}
                                    </div>
                                  </div>
                                  {showTeacherFields && entry.curriculum_metadata?.flexible ? (
                                    <p className="mt-3 text-sm theme-subtle">This teaching time is available. Assign content when needed; spare time can remain unallocated.</p>
                                  ) : null}
                                  {showTeacherFields && !entry.curriculum_metadata?.flexible ? (
                                    <div
                                      id={`entry-${entry.id}`}
                                      className="mt-3 border-t theme-border pt-3"
                                    >
                                      {!readOnly && entry.can_enrich_teaching_details ? (
                                        <Button
                                          className="min-h-11 w-fit"
                                          size="sm"
                                          variant="secondary"
                                          disabled={teachingBusy || teaching.hasPendingOperation}
                                          onClick={() => generateMissing({ entry_id: entry.id })}
                                        >
                                          Generate missing details
                                        </Button>
                                      ) : null}
                                      {entry.teaching_details_blocked_reason &&
                                      entry.missing_teaching_fields?.length ? (
                                        <p className="text-sm theme-subtle">
                                          {entry.teaching_details_blocked_reason}
                                        </p>
                                      ) : null}
                                      {!entryReadOnly && !editingEntry ? (
                                        <Button
                                          className="min-h-11 w-fit"
                                          size="sm"
                                          variant="secondary"
                                          onClick={() =>
                                            setEditingEntries((current) => ({
                                              ...current,
                                              [`${draftContext}:${entry.id}`]:
                                                !current[`${draftContext}:${entry.id}`],
                                            }))
                                          }
                                        >
                                          Edit lesson fields
                                        </Button>
                                      ) : null}
                                      {entry.teaching_fields_blocked_reason ? (
                                        <p className="text-sm theme-subtle">
                                          {entry.teaching_fields_blocked_reason}
                                        </p>
                                      ) : null}
                                      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                                        <div className="space-y-3">
                                          <details>
                                            <summary>Selected class delivery</summary>
                                            {visibleApplications.map((application) => {
                                              const coverage = entry.stream_coverage?.find(
                                                (row) =>
                                                  row.cohort_subject_id ===
                                                  application.cohort_subject,
                                              );
                                              return (
                                                <p
                                                  key={application.id}
                                                  className="text-xs theme-subtle"
                                                >
                                                  {application.cohort_name} ·{' '}
                                                  {coverage
                                                    ? coverage.delivery_state
                                                      ? ({ delivered: 'Planned outcomes delivered', partial: 'Planned outcomes partly delivered', uncertain: 'Delivery recorded; outcomes need review', upcoming: 'Upcoming teaching', no_record: 'No recorded delivery' }[coverage.delivery_state])
                                                      : `${coverage.TAUGHT} taught, ${coverage.PARTIALLY_TAUGHT} partially taught, ${coverage.NOT_TAUGHT} confirmed not taught, ${coverage.NOT_CONFIRMED} delivery unconfirmed`
                                                    : 'Coverage unknown; no confirmed delivery record'}
                                                </p>
                                              );
                                            })}
                                          </details>
                                          <ExpandableTextBlock
                                            label="Strand"
                                            value={entry.strand}
                                          />
                                          <ExpandableTextBlock
                                            label="Sub-strand"
                                            value={entry.sub_strand}
                                          />
                                          <ExpandableTextBlock
                                            label="Lesson Learning Outcomes"
                                            value={entry.lesson_learning_outcomes}
                                          />
                                        </div>

                                        <div className="space-y-3">
                                          {editingEntry ? (
                                            <div className="rounded-xl border theme-border bg-white px-4 py-4">
                                              <div className="mb-4 flex items-center justify-between gap-3">
                                                <div>
                                                  <p className="text-sm font-semibold theme-text">
                                                    Teacher draft fields
                                                  </p>
                                                  <p className="mt-1 text-xs theme-subtle">
                                                    Reveal only the draft fields that the teacher
                                                    needs to refine.
                                                  </p>
                                                </div>
                                              </div>
                                              <div className="grid gap-4">
                                                <TextAreaField
                                                  label="Learning Experiences"
                                                  value={draftEntry.learning_experiences}
                                                  onChange={(event) =>
                                                    setEntryDrafts((current) => ({
                                                      ...current,
                                                      [entry.id]: {
                                                        ...draftEntry,
                                                        learning_experiences: event.target.value,
                                                      },
                                                    }))
                                                  }
                                                  disabled={entryReadOnly}
                                                />
                                                <TextAreaField
                                                  label="Key Inquiry Question(s)"
                                                  value={draftEntry.key_inquiry_questions}
                                                  onChange={(event) =>
                                                    setEntryDrafts((current) => ({
                                                      ...current,
                                                      [entry.id]: {
                                                        ...draftEntry,
                                                        key_inquiry_questions: event.target.value,
                                                      },
                                                    }))
                                                  }
                                                  disabled={entryReadOnly}
                                                />
                                                <TextAreaField
                                                  label="Learning Resources"
                                                  value={draftEntry.learning_resources}
                                                  onChange={(event) =>
                                                    setEntryDrafts((current) => ({
                                                      ...current,
                                                      [entry.id]: {
                                                        ...draftEntry,
                                                        learning_resources: event.target.value,
                                                      },
                                                    }))
                                                  }
                                                  disabled={entryReadOnly}
                                                />
                                                <TextAreaField
                                                  label="Assessment Methods"
                                                  value={draftEntry.assessment_methods}
                                                  onChange={(event) =>
                                                    setEntryDrafts((current) => ({
                                                      ...current,
                                                      [entry.id]: {
                                                        ...draftEntry,
                                                        assessment_methods: event.target.value,
                                                      },
                                                    }))
                                                  }
                                                  disabled={entryReadOnly}
                                                />
                                              </div>
                                            </div>
                                          ) : (
                                            <div className="rounded-xl border theme-border bg-white px-4 py-4 text-sm theme-subtle">
                                              <ExpandableTextBlock
                                                label="Learning Experiences"
                                                value={draftEntry.learning_experiences}
                                              />
                                              <ExpandableTextBlock
                                                label="Key Inquiry Question(s)"
                                                value={draftEntry.key_inquiry_questions}
                                              />
                                              <ExpandableTextBlock
                                                label="Learning Resources"
                                                value={draftEntry.learning_resources}
                                              />
                                              <ExpandableTextBlock
                                                label="Assessment Methods"
                                                value={draftEntry.assessment_methods}
                                              />
                                            </div>
                                          )}

                                          {entry.reflection?.trim() ? (
                                            <section
                                              aria-label="Lesson reflection"
                                              className="space-y-2 border-t theme-border pt-4"
                                            >
                                              <h4 className="text-sm font-semibold theme-text">
                                                Lesson reflection
                                              </h4>
                                              <p className="whitespace-pre-wrap break-words text-sm theme-subtle">
                                                {entry.reflection.trim()}
                                              </p>
                                            </section>
                                          ) : null}
                                        </div>
                                      </div>
                                      {editingEntry ? (
                                        <footer
                                          aria-label="Lesson editor actions"
                                          className="mt-4 flex flex-wrap gap-3 border-t theme-border pt-4"
                                        >
                                          {editingEntry ? (
                                            <Button
                                              className="min-h-11 w-fit"
                                              size="sm"
                                              onClick={() => void handleSaveEntry(entry)}
                                              disabled={!isDirty || savingEntryId === entry.id}
                                            >
                                              {savingEntryId === entry.id
                                                ? 'Saving...'
                                                : 'Save changes'}
                                            </Button>
                                          ) : null}
                                          {editingEntry ? (
                                            <Button
                                              className="min-h-11 w-fit"
                                              size="sm"
                                              variant="secondary"
                                              onClick={() => {
                                                setEntryDrafts((current) => {
                                                  const next = { ...current };
                                                  delete next[entry.id];
                                                  return next;
                                                });
                                                setEditingEntries((current) => ({
                                                  ...current,
                                                  [`${draftContext}:${entry.id}`]: false,
                                                }));
                                              }}
                                            >
                                              Cancel
                                            </Button>
                                          ) : null}
                                        </footer>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
        </div>
      </section>
    </div>
  );
}
