import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CoordinatorConfiguration from './CoordinatorConfiguration';

const api = vi.hoisted(() => ({
  periods: vi.fn(),
  createPeriod: vi.fn(),
  updatePeriod: vi.fn(),
  invitations: vi.fn(),
  invite: vi.fn(),
  revokeInvitation: vi.fn(),
  links: vi.fn(),
  issueLink: vi.fn(),
  revokeLink: vi.fn(),
}));
vi.mock('./api', () => ({ tpConfigurationAPI: api }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    capabilities: {
      authorization: {
        permission_keys: [
          'teaching_practice.programme.manage',
          'teaching_practice.staff.invite',
          'teaching_practice.links.manage',
        ],
      },
    },
  }),
}));
vi.mock('./SupervisionRoster', () => ({ default: () => null }));
vi.mock('@/app/components/ui/actions/ResponsiveActionSheet', () => ({
  ResponsiveActionSheet: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div>{children}</div> : null,
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let renderer: ReactTestRenderer | undefined;
afterEach(async () => {
  if (renderer) await act(async () => renderer!.unmount());
  vi.clearAllMocks();
});
const content = () => JSON.stringify(renderer?.toJSON());
const button = (label: string) =>
  renderer!.root
    .findAllByType('button')
    .filter((node) =>
      [node.props.children]
        .flat()
        .filter((child): child is string => typeof child === 'string')
        .join('')
        .includes(label),
    )
    .at(-1);
const click = async (label: string) => {
  await act(async () => button(label)!.props.onClick());
};

describe('Teaching Practice management actions', () => {
  it('creates a period in a dialog and confirms closing it', async () => {
    api.periods.mockResolvedValue([]);
    api.createPeriod.mockResolvedValue({
      id: 2,
      name: 'Term A',
      code: 'A',
      starts_on: '2027-01-01',
      ends_on: '2027-04-01',
      status: 'DRAFT',
      configuration_ready: false,
    });
    api.updatePeriod.mockResolvedValue({
      id: 2,
      name: 'Term A',
      code: 'A',
      starts_on: '2027-01-01',
      ends_on: '2027-04-01',
      status: 'OPEN',
      configuration_ready: false,
    });
    await act(async () => {
      renderer = create(<CoordinatorConfiguration section="periods" />);
    });
    await click('Create practice period');
    expect(content()).toContain('Unique code');
    const fields = renderer!.root.findAllByType('input');
    await act(async () => {
      for (const [index, value] of ['Term A', 'A', '2027-01-01', '2027-04-01'].entries())
        fields[index].props.onChange({ target: { value } });
    });
    await act(async () =>
      renderer!.root.findByType('form').props.onSubmit({ preventDefault() {} }),
    );
    expect(api.createPeriod).toHaveBeenCalledWith({
      name: 'Term A',
      code: 'A',
      starts_on: '2027-01-01',
      ends_on: '2027-04-01',
    });
    expect(content()).toContain('Term A');
    await click('Open period');
    await click('Close period');
    expect(content()).toContain('Close Term A?');
    expect(api.updatePeriod).toHaveBeenCalledTimes(1);
    await click('Close period');
    expect(api.updatePeriod).toHaveBeenCalledTimes(2);
  });

  it('keeps a generated link available only from the issuance response', async () => {
    api.periods.mockResolvedValue([{ id: 3, name: 'Term B', status: 'OPEN' }]);
    api.links.mockResolvedValue([]);
    api.issueLink.mockResolvedValue({ enrollment_url: 'https://example.test/enroll/once' });
    await act(async () => {
      renderer = create(<CoordinatorConfiguration section="settings" />);
    });
    expect(content()).not.toContain('enroll/once');
    const select = renderer!.root.findByType('select');
    await act(async () => select.props.onChange({ target: { value: '3' } }));
    await act(async () =>
      renderer!.root.findByType('form').props.onSubmit({ preventDefault() {} }),
    );
    expect(api.issueLink).toHaveBeenCalledWith(3, 14);
    expect(content()).toContain('Copy this link now');
    expect(
      renderer!.root
        .findAllByType('input')
        .some((node) => node.props.value === 'https://example.test/enroll/once'),
    ).toBe(true);
  });

  it('requires a reason and confirmation before revoking a link', async () => {
    api.periods.mockResolvedValue([{ id: 3, name: 'Term B', status: 'OPEN' }]);
    api.links.mockResolvedValueOnce([{ id: 8, period_id: 3, expires_at: '2030-01-01T00:00:00Z', revoked_at: null }]).mockResolvedValue([]);
    api.revokeLink.mockResolvedValue({});
    await act(async () => { renderer = create(<CoordinatorConfiguration section="settings" />); });
    await click('Revoke');
    expect(api.revokeLink).not.toHaveBeenCalled();
    expect(button('Confirm revoke')!.props.disabled).toBe(true);
    const reason = renderer!.root.findAllByType('input').find(node => node.props.value === '');
    await act(async () => reason!.props.onChange({ target: { value: 'Issued in error' } }));
    await click('Confirm revoke');
    expect(api.revokeLink).toHaveBeenCalledWith(8, 'Issued in error');
  });
});
