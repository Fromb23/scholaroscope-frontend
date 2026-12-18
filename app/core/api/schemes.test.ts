import { beforeEach, describe, expect, it, vi } from 'vitest';

import { schemesAPI } from '@/app/core/api/schemes';

const { get, post, deleteRequest } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  deleteRequest: vi.fn(),
}));

vi.mock('@/app/core/api/client', () => ({
  apiClient: { get, post, delete: deleteRequest },
}));

describe('scheme application API', () => {
  it('unarchives only through the protected lifecycle endpoint', async () => {
    const payload = { action: 'unarchive' as const, operation_id: 'restore-1', expected_revision: 3 };
    post.mockResolvedValue({ data: { id: 4, revision: 4, action: 'unarchive' } });
    await schemesAPI.lifecycle(4, payload);
    expect(post).toHaveBeenCalledWith('/schemes/4/unarchive/', payload);
    expect(deleteRequest).not.toHaveBeenCalled();
  });
  it('reads the same server review projection with exact application and historical scope', async () => {
    get.mockResolvedValue({data: {metrics: {planned: 4}}});
    await schemesAPI.getTermReview(4, 9, 'partial', 2);
    expect(get).toHaveBeenCalledWith('/schemes/4/term-review/', {params: {application: 9, state: 'partial', page: 2, scope: 'all'}, signal: undefined});
    await schemesAPI.getTeacherSummary(20);
    expect(get).toHaveBeenCalledWith('/schemes/teacher-summary/', {params: {term: 20}, signal: undefined});
  });
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    deleteRequest.mockReset();
  });

  it('preserves stable application identity on detail reads', async () => {
    get.mockResolvedValue({ data: { id: 4 } });
    await schemesAPI.getScheme(4, '9');
    expect(get).toHaveBeenCalledWith('/schemes/4/', { params: { application: '9', scope: 'all' } });
  });

  it('uses the server-authorized compatibility and atomic application endpoints', async () => {
    get.mockResolvedValue({ data: [{ id: 22, cohort_name: 'Grade 10 Green' }] });
    post.mockResolvedValue({ data: [{ id: 9, cohort_subject: 22 }] });

    await expect(schemesAPI.getCompatibleCohortSubjects(4)).resolves.toEqual([
      { id: 22, cohort_name: 'Grade 10 Green' },
    ]);
    await expect(schemesAPI.applyToCohortSubjects(4, [22, 23])).resolves.toEqual([
      { id: 9, cohort_subject: 22 },
    ]);

    expect(get).toHaveBeenCalledWith('/schemes/4/compatible-cohort-subjects/', { signal: undefined });
    expect(post).toHaveBeenCalledWith('/schemes/4/applications/', {
      cohort_subject_ids: [22, 23],
    });
  });

  it('gets creation choices from the server using the selected origin class', async () => {
    get.mockResolvedValue({ data: [{ id: 22, cohort_name: 'Grade 10 Green' }] });

    await expect(schemesAPI.getGenerationCompatibleCohortSubjects(7, 3)).resolves.toEqual([
      { id: 22, cohort_name: 'Grade 10 Green' },
    ]);

    expect(get).toHaveBeenCalledWith('/schemes/compatible-cohort-subjects/', {
      params: { cohort_subject_id: 7, lessons_per_week: 3 },
    });
  });

  it('exports the explicitly selected application with blob handling', async () => {
    const blob = new Blob(['document']);
    get.mockResolvedValue({ data: blob, headers: { 'content-disposition': 'attachment; filename="class.docx"' } });
    await expect(schemesAPI.downloadSchemeDocx(4, 9)).resolves.toEqual({ blob, fileName: 'class.docx' });
    expect(get).toHaveBeenCalledWith('/schemes/4/export-docx/', {
      responseType: 'blob', params: { application: 9 },
    });
  });

  it('detaches by application identity without deleting the scheme document', async () => {
    deleteRequest.mockResolvedValue({});

    await schemesAPI.detachApplication(4, 9);

    expect(deleteRequest).toHaveBeenCalledWith('/schemes/4/applications/9/');
  });

  it('carries explicit historical application context into the download request', async () => {
    get.mockResolvedValue({ data: new Blob(['plan']), headers: {} });
    await schemesAPI.downloadSchemeDocx(4, { application_id: 9, application_mode: 'historical' });
    expect(get).toHaveBeenCalledWith('/schemes/4/export-docx/', {
      responseType: 'blob', params: { application_id: 9, application_mode: 'historical' },
    });
  });

  it('keeps shared-plan deletion separate from application removal', async () => {
    deleteRequest.mockResolvedValue({});
    const payload = { operation_id: 'delete-shared', expected_revision: 0, action: 'delete' as const };
    await schemesAPI.lifecycle(4, payload);
    expect(deleteRequest).toHaveBeenCalledWith('/schemes/4/', { data: payload });
  });
});

it('sends revision and operation identity with explicit lifecycle scope', async () => {
  deleteRequest.mockResolvedValue({ data: { id: 4, revision: 3 } });
  await schemesAPI.lifecycle(4, { action: 'remove_application', application: 9,
    operation_id: 'remove-class', expected_revision: 2 });
  expect(deleteRequest).toHaveBeenCalledWith('/schemes/4/applications/9/', { data: {
    action: 'remove_application', application: 9, operation_id: 'remove-class', expected_revision: 2,
  } });
});
