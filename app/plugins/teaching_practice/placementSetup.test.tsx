import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { setupFields, setupPayload } from './placementSetupFields';
import { usePlacementSetup } from './usePlacementSetup';
import type { PlacementSnapshot } from './placementApi';

const { begin, snapshot, configure, activate, reassign } = vi.hoisted(() => ({
  begin: vi.fn(), snapshot: vi.fn(), configure: vi.fn(), activate: vi.fn(), reassign: vi.fn(),
}));
vi.mock('./placementApi', () => ({ placementAPI: { begin, snapshot, configure, activate, reassign } }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const base: PlacementSnapshot = {
  placement_id: 12, environment_id: 21, school_name: 'Placement school', revision: 3,
  validated_at: null, activated_at: null, resources: {}, truncated_resources: [],
};
const refreshLobby = vi.fn();
let state: ReturnType<typeof usePlacementSetup>;
let renderer: ReactTestRenderer;

function Consumer({ id = null }: { id?: number | null }) {
  const setup = usePlacementSetup(8, id, refreshLobby);
  useEffect(() => { state = setup; }, [setup]);
  return null;
}

beforeEach(() => {
  vi.resetAllMocks();
  snapshot.mockResolvedValue(base);
});
afterEach(async () => { if (renderer) await act(async () => renderer.unmount()); });

describe('placement setup', () => {
  it('starts with the enrolled actor’s school and resumes from the returned placement', async () => {
    begin.mockResolvedValue({ placement_id: 12, environment_id: 21 });
    await act(async () => { renderer = create(<Consumer />); });
    const school = { name: 'Placement school', reference_code: 'school-a' };
    await act(async () => state.begin(school));
    expect(begin).toHaveBeenCalledWith(8, school);
    expect(snapshot).toHaveBeenCalledWith(12);
    expect(state.snapshot?.school_name).toBe(school.name);
    expect(refreshLobby).toHaveBeenCalledOnce();
  });

  it('preserves the exact uncertain command, refreshes after replay, and activates from the live revision', async () => {
    configure.mockRejectedValueOnce(new Error('Connection interrupted')).mockResolvedValueOnce({ mutation: { replayed: true } });
    activate.mockResolvedValue({ placement_id: 12 });
    await act(async () => { renderer = create(<Consumer id={12} />); });
    await act(async () => state.activate());
    expect(activate).not.toHaveBeenCalled();
    await act(async () => state.configure('validate', {}));
    expect(state.retry).toBeTypeOf('function');
    expect(configure.mock.calls[0][1]).toMatchObject({ action: 'validate', data: {}, expected_revision: 3 });
    snapshot.mockResolvedValueOnce({ ...base, revision: 4, validated_at: '2026-12-29' });
    await act(async () => state.retry?.());
    expect(configure.mock.calls[1]).toEqual(configure.mock.calls[0]);
    expect(state.notice).toContain('earlier submission was accepted');
    snapshot.mockResolvedValueOnce({ ...base, revision: 5, validated_at: '2026-12-29', activated_at: '2026-12-29' });
    await act(async () => state.activate());
    expect(activate).toHaveBeenCalledWith(12, expect.objectContaining({ expected_revision: 4 }));
    await act(async () => state.configure('learner', {}));
    expect(configure).toHaveBeenCalledTimes(2);
  });

  it('ignores a late placement response after the placement boundary remounts', async () => {
    let resolveOld!: (value: PlacementSnapshot) => void;
    snapshot.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
      .mockResolvedValueOnce({ ...base, placement_id: 17, environment_id: 32 });
    await act(async () => { renderer = create(<Consumer key="12" id={12} />); });
    await act(async () => renderer.update(<Consumer key="17" id={17} />));
    await act(async () => resolveOld(base));
    expect(state.snapshot?.placement_id).toBe(17);
  });

  it('keeps activation locked when the backend reports configuration blockers', async () => {
    configure.mockRejectedValueOnce({ response: { status: 409, data: { error: {
      code: 'academic_configuration_incomplete', message: 'Complete the placement configuration before activation.',
      context: { blockers: ['cohort_required'] },
    } } } });
    await act(async () => { renderer = create(<Consumer id={12} />); });
    await act(async () => state.configure('validate', {}));
    expect(state.error?.serverContext?.blockers).toEqual(['cohort_required']);
    expect(state.retry).toBeNull();
    await act(async () => state.activate());
    expect(activate).not.toHaveBeenCalled();
  });

  it('scopes class subject choices to the selected class grade and curriculum', () => {
    const placement = { ...base, resources: {
      cohort: [{ id: 1, name: 'Blue', level: 'grade10', curriculum_id: 30 }],
      subject: [{ id: 4, name: 'Music', level: 'grade10', curriculum_id: 30 },
        { id: 5, name: 'Music', level: 'grade11', curriculum_id: 30 },
        { id: 6, name: 'Music', level: 'grade10', curriculum_id: 31 }],
    } };
    const fields = setupFields(placement, 'class_subject', { cohort_id: '1' });
    expect(fields.find(field => field.name === 'subject_id')?.options).toEqual([{ value: 4, label: 'Music' }]);
    expect(setupPayload(fields, { cohort_id: '1', subject_id: '4' })).toEqual({
      cohort_id: 1, subject_id: 4, is_compulsory: true,
    });
    expect(setupPayload(fields, { cohort_id: '1', subject_id: '6' })).not.toHaveProperty('subject_id');
  });
});
