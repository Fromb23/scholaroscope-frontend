'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { resolveTeachingError } from '@/app/core/errors';
import { AppErrorBanner } from '@/app/components/ui/errors/AppErrorBanner';
import { Button } from '@/app/components/ui/Button';
import { useTPKey } from './useTPRead';
import { placementTeachingAPI, type TeachingAction, type TeachingResource } from './placementApi';
import { useTPCommand } from './TPControls';
import type { Classroom } from './PlacementTeaching';

export type Outcome = {
  id: number;
  code: string;
  description: string;
  sub_strand_id: number;
  sub_strand__name: string;
  sub_strand__sequence: number;
  sub_strand__strand_id: number;
  sub_strand__strand__name: string;
  sub_strand__strand__sequence: number;
};
export type Planned = {
  outcome_id: number;
  text: string;
  code: string;
  strand: string;
  sub_strand: string;
  status?: string;
};
type Work = { id: number; status: string; title: string };
type Evaluation = { evaluation_type: string; total_marks: number; rubric_scale_id: number | null };
export type Records = {
  outcome: Outcome;
  rubric: {
    id: number;
    label: string;
    code: string;
    rubric_scale_id: number;
    rubric_scale__name: string;
  };
  participants: { id: number; admission_number: string; first_name: string; last_name: string };
  scheme: Work & { revision: number; archived_at: string | null };
  scheme_application: { id: number; scheme_id: number; status: string };
  portfolio_scheme: Records['scheme'];
  portfolio_entry: Pick<
    Records['entry_detail'],
    'id' | 'scheme_id' | 'week__week_number' | 'lesson' | 'lesson_learning_outcomes'
  >;
  entry_detail: {
    id: number;
    scheme_id: number;
    week__week_number: number;
    lesson: number;
    lesson_learning_outcomes: string;
    curriculum_metadata: { outcome_ids?: number[] };
    learning_experiences: string;
    key_inquiry_questions: string;
    learning_resources: string;
    assessment_methods: string;
  };
  lesson: Work & {
    session_id: number | null;
    planned_outcomes: Planned[];
    theme: string;
    introduction: string;
    lesson_development: string;
    learner_activities: string;
    assessment_strategy: string;
    differentiation: string;
    conclusion: string;
  };
  schedule: {
    id: number;
    session_type: string;
    session_date: string;
    start_time: string;
    end_time: string;
    status: string;
    attendance_revision: number;
    reflection_revision: number;
    taught_outcomes: Planned[];
  };
  reflection: { id: number; session_id: number; reflection_text: string };
  attendance: { id: number; student_id: number; status: string; notes: string };
  assessment: Work &
    Evaluation & {
      name: string;
      score_revision: number;
      assessment_date: string;
      description: string;
    };
  scores: {
    id: number;
    student_id: number;
    score: number | null;
    status: string;
    rubric_level_id: number | null;
  };
  assignment: Work &
    Evaluation & { instructions: string; marking_revision: number; due_at: string | null };
  submission: { id: number; student_id: number; text_response: string; status: string };
  progress: {
    id: number;
    student_id: number;
    learning_outcome_id: number;
    mastery_level: string;
    evidence_count: number;
  };
  evidence: {
    id: number;
    student_id: number;
    learning_outcome_id: number;
    numeric_score: number | null;
    rubric_level: number | null;
  };
  practical_evidence: {
    id: number;
    student_id: number;
    evidence_type: string;
    notes: string;
    status: string;
  };
};
export function verifyEnvironment<T extends { environment_id: number }>(
  context: Classroom,
  value: T,
) {
  if (value.environment_id !== context.environmentId) throw new Error('Placement changed');
  return value;
}
function affected(action: TeachingAction): TeachingResource[] {
  if (action === 'scheme_plan') return [];
  if (action.startsWith('scheme')) return ['scheme', 'scheme_application', 'entry_detail'];
  if (action.startsWith('lesson')) return ['lesson', 'schedule'];
  if (action.startsWith('assessment')) return ['assessment', 'scores'];
  if (action.startsWith('assignment')) return ['assignment', 'submission'];
  if (action === 'cbc_evidence') return ['evidence', 'progress', 'coverage'];
  if (action === 'practical_evidence') return ['practical_evidence'];
  if (action === 'school_year_select') return ['capabilities'];
  if (action === 'attendance_save') return ['schedule', 'attendance'];
  if (action === 'session_reflection') return ['schedule', 'reflection'];
  if (action === 'session_outcomes') return ['schedule'];
  return ['schedule', 'lesson'];
}
export function useClassroomCommands(
  context: Classroom,
  commands: TeachingAction[],
  music: boolean,
) {
  const client = useQueryClient();
  const key = useTPKey();
  const can = (action: TeachingAction) => commands.includes(action);
  const write = useTPCommand(
    'class:' +
      [
        context.periodId,
        context.enrollmentId,
        context.placementId,
        context.environmentId,
        context.classSubjectId,
        context.termId,
      ].join(':'),
    (cmd: import('./TPControls').Command<TeachingAction>) => {
      if (!can(cmd.action)) throw new Error('Teaching action unavailable');
      return placementTeachingAPI.command(context, cmd);
    },
    async (action, denied) =>
      Promise.all(
        (denied ? ['capabilities'] : affected(action)).map((resource) =>
          client.invalidateQueries({ queryKey: [...key, context, resource] }),
        ),
      ),
  );
  return { ...write, can, context, music };
}
export const ClassroomContext = createContext<ReturnType<typeof useClassroomCommands> | null>(null);
export function useClassroom() {
  const classroom = useContext(ClassroomContext);
  if (!classroom) throw new Error('Missing classroom context');
  return classroom;
}
export function useRecords<K extends keyof Records>(
  resource: K,
  parentId?: number,
  enabled = true,
) {
  const { context } = useClassroom();
  return useTPPages(
    [context, resource, parentId],
    resource,
    async (after) =>
      verifyEnvironment(
        context,
        await placementTeachingAPI.read<Records[K]>(context, resource, after, parentId),
      ),
    enabled,
  );
}

export function useTPPages<T>(
  scope: readonly unknown[],
  resource: string,
  load: (
    after: number,
  ) => Promise<{ results: T[]; next_after?: number | null; truncated?: boolean }>,
  enabled = true,
) {
  const key = useTPKey();
  const query = useInfiniteQuery({
    queryKey: [...key, ...scope],
    enabled: enabled && Boolean(key[1] && key[2]),
    initialPageParam: 0,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ pageParam }) => load(pageParam),
    getNextPageParam: (page) => page.next_after ?? undefined,
  });
  const rows = query.isError ? [] : (query.data?.pages.flatMap((page) => page.results) ?? []);
  const more = query.isError ? (
    <AppErrorBanner
      error={resolveTeachingError(query.error, { action: 'load', entityLabel: 'class records' })}
      onAction={() => void query.refetch()}
    />
  ) : query.isFetching ? (
    <p role="status">Loading {resource.replaceAll('_', ' ')}…</p>
  ) : query.hasNextPage ? (
    <Button type="button" variant="secondary" onClick={() => void query.fetchNextPage()}>
      Load more {resource.replaceAll('_', ' ')}
    </Button>
  ) : query.data?.pages.at(-1)?.truncated ? (
    <p>Showing the first 100 outcomes.</p>
  ) : null;
  return {
    rows,
    more,
    ready: query.isSuccess && !query.isFetching,
    complete: query.isSuccess && !query.hasNextPage,
  };
}
export function List({
  children,
  empty,
  more,
}: {
  children: ReactNode;
  empty: boolean;
  more: ReactNode;
}) {
  return (
    <div className="space-y-3">
      {children}
      {more}
      {empty && !more && <p>No records yet for this selection.</p>}
    </div>
  );
}
export function useRegisterBatch<T>(rows: T[]) {
  const [start, setStart] = useState(0);
  const size = 500;
  const end = Math.min(start + size, rows.length);
  return {
    start,
    batch: rows.slice(start, end),
    controls: rows.length > size && (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={!start}
          onClick={() => setStart(start - size)}
        >
          Previous learners
        </Button>
        <p>
          {start + 1} – {end} of {rows.length}. Save this batch before switching.
        </p>
        <Button
          type="button"
          variant="secondary"
          disabled={end === rows.length}
          onClick={() => setStart(end)}
        >
          Next learners
        </Button>
      </div>
    ),
  };
}

export const participantLabel = (row: Records['participants']) =>
  [row.first_name, row.last_name, '·', row.admission_number].join(' ');
export const section = 'theme-card space-y-3 rounded-lg border p-4';
