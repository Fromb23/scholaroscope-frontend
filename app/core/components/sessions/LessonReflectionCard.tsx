'use client';

import { useState } from 'react';
import { CheckCircle2, MessageSquareText } from 'lucide-react';
import { Card } from '@/app/components/ui/Card';
import { Button } from '@/app/components/ui/Button';
import { useLessonReflectionCommand } from '@/app/core/hooks/useSessions';
import { resolveTeachingError, type AppError } from '@/app/core/errors';
import { InlineActionError } from '@/app/components/ui/errors';
import type {
  LessonReflectionSource,
  RecordLessonReflectionResponse,
} from '@/app/core/types/session';

interface Props {
  sessionId: number;
  source: LessonReflectionSource;
  revision: number;
  editable: boolean;
  evidenceSummary?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  title?: string;
  description?: string;
  onSaved?: (response: RecordLessonReflectionResponse) => void;
}

const SUGGESTED_PROMPTS = [
  'What went well in this lesson?',
  'What did learners struggle with?',
  'What should be revisited next lesson?',
];

export function LessonReflectionCard({
  sessionId,
  source,
  revision,
  editable,
  evidenceSummary,
  metadata,
  title = 'Lesson reflection',
  description = 'Capture a short teaching reflection for this lesson. It updates the linked lesson plan automatically.',
  onSaved,
}: Props) {
  const command = useLessonReflectionCommand(sessionId);
  const [reflection, setReflection] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [lastSavedReflection, setLastSavedReflection] = useState<string | null>(null);

  const cleanedReflection = reflection.trim();
  const canSave =
    editable &&
    !command.hasPendingOperation &&
    cleanedReflection.length > 0 &&
    !isSaving &&
    cleanedReflection !== lastSavedReflection;

  const save = async (resolvePending: boolean) => {
    if (isSaving || (!resolvePending && !canSave)) {
      return;
    }

    try {
      setIsSaving(true);
      setError(null);
      setSavedMessage(null);

      const response = resolvePending
        ? await command.resolvePendingOperation()
        : await command.submit((operationId) => ({
            operation_id: operationId,
            expected_revision: revision,
            reflection: cleanedReflection,
            source,
            evidence_summary: evidenceSummary,
            metadata,
          }));
      if (!response) return;

      setSavedMessage(response.detail);
      if (response.mutation.response_is_current) setLastSavedReflection(response.reflection);
      onSaved?.(response);
    } catch (saveError: unknown) {
      setError(resolveTeachingError(saveError, {
        action: 'save',
        entityLabel: 'lesson reflection',
        role: 'INSTRUCTOR',
      }));
    } finally {
      setIsSaving(false);
    }
  };

  if (!editable && !command.hasPendingOperation && !error) return null;

  return (
    <Card className="border-amber-500/20">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-2.5">
            <MessageSquareText className="h-5 w-5 text-[color:var(--color-warning)]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold theme-text">{title}</h3>
            <p className="mt-1 text-sm theme-muted">{description}</p>
          </div>
        </div>

        {editable ? (
          <>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setReflection((current) => (current ? `${current}\n${prompt} ` : `${prompt} `))}
                  className="theme-focus-ring theme-surface-muted rounded-lg border border-amber-500/20 px-3 py-1.5 text-sm theme-text transition-colors hover:border-amber-500/40 hover:bg-amber-500/10"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium theme-text">Reflection</label>
              <textarea
                value={reflection}
                onChange={(event) => setReflection(event.target.value)}
                rows={5}
                className="theme-focus-ring theme-input w-full resize-y rounded-lg px-3 py-2 text-sm"
                placeholder="Note what worked, what needs follow-up, and what to revisit."
              />
            </div>
          </>
        ) : null}

        {error ? (
          <InlineActionError
            error={error}
            onDismiss={() => setError(null)}
            onRetry={() => void save(command.hasPendingOperation)}
          />
        ) : null}

        {savedMessage ? (
          <div className="theme-success-surface flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[color:var(--color-success)]" />
            <span>{savedMessage}</span>
          </div>
        ) : null}

        <div className="flex justify-end">
          {command.hasPendingOperation ? (
            <Button size="sm" onClick={() => void save(true)} disabled={isSaving}>
              Resolve pending reflection
            </Button>
          ) : editable ? (
            <Button variant="primary" size="sm" onClick={() => void save(false)} disabled={!canSave}>
              {isSaving ? 'Saving...' : 'Save reflection'}
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
