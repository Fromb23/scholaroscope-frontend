import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import CoordinatorSection from './CoordinatorSection';
import SupervisionRoster from './SupervisionRoster';

const { permissions, read } = vi.hoisted(() => ({ permissions: [] as string[], read: vi.fn() }));
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => ({ capabilities: { authorization: { permission_keys: permissions } } }) }));
vi.mock('./useTPRead', () => ({ useTPRead: read }));
vi.mock('./SupervisionRoster', () => ({ default: vi.fn(() => null) }));
vi.mock('./CoordinatorConfiguration', () => ({ default: () => null }));
vi.mock('next/link', () => ({ default: () => null }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
Object.assign(globalThis, { window: { location: { search: '' } } });

describe('Teaching Practice supervision entry', () => {
  it('opens lecturer scoped discovery without requiring coordinator period access', async () => {
    permissions.splice(0, permissions.length, 'teaching_practice.roster.view');
    read.mockReturnValue({ data: undefined, error: undefined });
    let root: ReturnType<typeof create> | undefined;
    await act(async () => { root = create(<CoordinatorSection section="supervision" />); });
    expect(read).toHaveBeenCalledWith(['periods'], expect.any(Function), false);
    expect(root!.root.findByType(SupervisionRoster).props.periods).toEqual([]);
    expect(JSON.stringify(root!.toJSON())).not.toContain('Loading practice periods');
    await act(async () => { root!.unmount(); });
  });
});
