import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { SchemeCard } from './SchemeCard';
import { SchemeClassList } from './SchemeClassList';
import type { SchemeOfWork } from '@/app/core/types/schemes';
vi.mock('next/link', () => ({
  default: ({ children, ...props }: import('react').AnchorHTMLAttributes<HTMLAnchorElement>) =>
    createElement('a', props, children),
}));
vi.mock('@/app/components/ui/ActionMenu', () => ({
  ActionMenu: ({
    items,
    ariaLabel,
  }: {
    items: { label: string; onSelect?: () => void; href?: string }[];
    ariaLabel: string;
  }) =>
    createElement(
      'div',
      { 'aria-label': ariaLabel },
      items.map((item) =>
        createElement('button', { key: item.label, onClick: item.onSelect }, item.label),
      ),
    ),
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
describe('shared scheme presentation', () => {
  it('opens retained applications with explicit historical context', async () => {
    let view!: ReactTestRenderer;
    await act(async () => { view = create(createElement(SchemeClassList, {
      scheme: { applications: [{ id: 31, status: 'DETACHED', cohort_name: 'East' }] } as SchemeOfWork,
      pathname: '/schemes/7', selectedId: 31, includeRetained: true,
    })); });
    const link = view.root.findByType('a');
    const query = new URL(link.props.href, 'http://localhost').searchParams;
    expect(query.get('application')).toBe('31');
    expect(query.get('application_mode')).toBe('historical');
    await act(async () => view.unmount());
  });
  it('renders one card with separate class destinations, native disclosure and occasional actions', async () => {
    const download = vi.fn(),
      open = vi.fn();
    const scheme = {
      id: 7,
      can_assign: true,
      subject_name: 'Computer Studies',
      level_label: 'Grade 11',
      entries_count: 4,
      status_display: 'Draft',
      cohort_subject: 10,
      applications: [
        { id: 31, status: 'ACTIVE', cohort_name: 'A very long class name '.repeat(12) },
        { id: 32, status: 'ACTIVE', cohort_name: '', cohort_name_snapshot: 'East' },
        { id: 33, status: 'DETACHED', cohort_name: 'Detached' },
      ],
    } as SchemeOfWork;
    let view!: ReactTestRenderer;
    await act(async () => {
      view = create(
        createElement(SchemeCard, {
          scheme,
          downloading: false,
          onDownloadDocx: download,
          onOpen: open,
          returnTo: '/schemes?cohort=2',
        }),
      );
    });
    expect(view.root.findAllByType('h3')).toHaveLength(1);
    expect(view.root.findByProps({ 'aria-label': 'More scheme actions' })).toBeDefined();
    const addClass = view.root.findAllByType('a').find((x) => x.children.includes('Use for another class'))!;
    expect(addClass.props.href).toBe('/schemes/7?returnTo=%2Fschemes%3Fcohort%3D2&share=1');
    const disclosure = view.root
      .findAllByType('button')
      .find((x) => x.props['aria-expanded'] !== undefined)!;
    expect(disclosure.props.type).toBe('button');
    expect(disclosure.props['aria-expanded']).toBe(false);
    expect(view.root.findByProps({ id: disclosure.props['aria-controls'] }).props.hidden).toBe(
      true,
    );
    // Native buttons receive Enter/Space activation through click in a browser.
    await act(async () => disclosure.props.onClick());
    expect(disclosure.props['aria-expanded']).toBe(true);
    const links = view.root
      .findAllByType('a')
      .filter((x) => String(x.props.href).includes('application='));
    expect(links).toHaveLength(2);
    expect(
      links.map((x) => new URL(x.props.href, 'http://localhost').searchParams.get('application')),
    ).toEqual(['31', '32']);
    expect(new URL(links[1].props.href, 'http://localhost').searchParams.get('returnTo')).toBe(
      '/schemes?cohort=2',
    );
    expect(JSON.stringify(view.toJSON())).toContain('East');
    expect(JSON.stringify(view.toJSON())).toContain('Term not specified');
    expect(JSON.stringify(view.toJSON())).not.toContain(' ? ');
    await act(async () =>
      view.root
        .findAllByType('button')
        .find((x) => x.children.includes('View plan'))!
        .props.onClick(),
    );
    await act(async () =>
      view.root
        .findAllByType('button')
        .find((x) => x.children.includes('Download Word document'))!
        .props.onClick(),
    );
    expect(open).toHaveBeenCalledOnce();
    expect(download).toHaveBeenCalledOnce();
    expect(JSON.stringify(view.toJSON())).not.toContain('Create independent copy');
    await act(async () => view.unmount());
  });
});
