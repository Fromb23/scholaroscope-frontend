'use client';

import { useRef } from 'react';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';

type UploadContent = {
  operation_id: string;
  expected_revision: 0;
  evidenceId: number;
  expected_version: string;
  digest: string;
  name: string;
  size: number;
  caption: string;
};

type UploadInput = {
  evidenceId: number;
  expectedVersion: string;
  file: File;
  caption?: string;
  onUploadProgress?: (percent: number) => void;
};

export function usePracticalUploadCommand<TResult>(
  family: 'fine-arts' | 'music',
  sessionId: number,
  execute: (content: UploadContent, file: File, onUploadProgress?: (percent: number) => void) => Promise<TResult>,
) {
  const selectedFile = useRef<File | null>(null);
  const progress = useRef<UploadInput['onUploadProgress']>(undefined);
  const command = useProtectedCommand<UploadContent, TResult>({
    domain: 'cbc-practical-upload',
    recordId: `${family}:${sessionId}`,
    execute: (content) => {
      if (!selectedFile.current) throw new Error('Reselect the original file to retry this upload.');
      return execute(content, selectedFile.current, progress.current);
    },
  });

  const upload = async (input: UploadInput) => {
    const digestBytes = await crypto.subtle.digest('SHA-256', await input.file.arrayBuffer());
    const digest = Array.from(new Uint8Array(digestBytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
    const pending = command.currentPendingOperation();
    if (pending && (
      pending.evidenceId !== input.evidenceId
      || pending.digest !== digest
      || pending.name !== input.file.name
      || pending.size !== input.file.size
      || pending.caption !== (input.caption ?? '')
    )) {
      throw new Error('Reselect the original file and evidence for the pending upload.');
    }
    selectedFile.current = input.file;
    progress.current = input.onUploadProgress;
    try {
      return await command.submit((operation_id) => ({
        operation_id, expected_revision: 0, evidenceId: input.evidenceId,
        expected_version: input.expectedVersion, digest,
        name: input.file.name, size: input.file.size, caption: input.caption ?? '',
      }));
    } finally {
      selectedFile.current = null;
      progress.current = undefined;
    }
  };

  return { upload, pendingOperation: command.pendingOperation };
}
