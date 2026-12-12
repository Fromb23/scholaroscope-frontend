import { SessionStatusBadge } from '@/app/plugins/cbc/components/CBCComponents';
import type {
  TeachingSession,
  TeachingSessionSummary,
  OutcomeSessionWithEvidence,
} from '@/app/plugins/cbc/types/cbc';
interface Props {
  session: TeachingSession;
  links: OutcomeSessionWithEvidence[];
  summary?: TeachingSessionSummary;
  coveredCount: number;
  progress: number;
  withEvidenceCount: number;
}
export function SessionHeader({ session, links, summary, coveredCount }: Props) {
  return (
    <header className="space-y-2">
      <p className="text-sm theme-muted">Recorded evidence</p>
      <h1 className="break-words text-2xl font-bold theme-text">
        {session.title?.trim() || 'Lesson'}
      </h1>
      <div className="flex flex-wrap items-center gap-2 text-sm theme-muted">
        <span>
          {[session.cohort_name, session.subject_name, session.session_date].filter(Boolean).join(' · ')}
        </span>
        <SessionStatusBadge status={session.status} />
      </div>
      <p className="text-sm theme-muted">
        {coveredCount} of {links.length} outcomes marked taught
        {summary ? ` · ${summary.evidence.total_records} observation records` : ''}
      </p>
    </header>
  );
}
