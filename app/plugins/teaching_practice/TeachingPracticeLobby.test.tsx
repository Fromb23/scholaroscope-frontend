import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TeachingPracticeLobby from './TeachingPracticeLobby';

const { getLobby } = vi.hoisted(() => ({ getLobby: vi.fn() }));
vi.mock('./api', () => ({ getLobby }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1 }, activeOrg: { id: 10 }, capabilities: { authorization: { permission_keys: [] } } }),
}));
vi.mock('./CoordinatorConfiguration', () => ({ default: () => null }));
vi.mock('./PlacementSetup', () => ({ default: () => null }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let renderer: ReactTestRenderer;
afterEach(async () => { if (renderer) await act(async () => renderer.unmount()); });

describe('placement lobby progression', () => {
  it('offers begin and resume from live enrollment capabilities and denies a pending enrollment', async () => {
    const eligible = { state: 'PLACEMENT_ACADEMIC_SETUP_PENDING', institutional_configuration_ready: true,
      placement_academic_setup_available: true, teaching_environment_ready: false };
    getLobby.mockResolvedValue({
      organization_id: 10,
      enrollments: [
        { id: 4, ...eligible, placement_id: null },
        { id: 5, ...eligible, placement_id: 56 },
        { id: 6, ...eligible, institutional_configuration_ready: false, placement_id: 78 },
      ],
    });
    await act(async () => { renderer = create(<TeachingPracticeLobby />); });
    const buttons = renderer.root.findAllByType('button');
    expect(buttons.map(button => button.props.children)).toEqual(['Set up placement', 'Resume placement setup']);
    await act(async () => buttons[1].props.onClick());
    const { default: PlacementSetup } = await import('./PlacementSetup');
    expect(renderer.root.findByType(PlacementSetup).props).toMatchObject({
      enrollmentId: 5, placementId: 56, canActivate: false,
    });
  });
});
