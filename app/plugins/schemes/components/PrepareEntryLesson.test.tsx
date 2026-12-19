import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { PrepareEntryLesson } from './PrepareEntryLesson';
import type { SchemeApplication, SchemeEntry, SchemeOfWork } from '@/app/core/types/schemes';
const post = vi.hoisted(() => vi.fn());
vi.mock('@/app/core/api/schemes', () => ({ schemesAPI: { prepareLesson: post } }));
vi.mock('next/link', () => ({ default: (props: object) => createElement('a', props) }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;
const entry = {
  id: 12,
  scheme: 3,
  week: 7,
  preparation: { state: 'available', lesson_plan: null },
} as SchemeEntry;
const application = { id: 22, cohort_subject: 99 } as SchemeApplication;
const scheme = {} as SchemeOfWork;

describe('scheme entry canonical preparation navigation', () => {
  it('links to canonical preparation for the selected secondary class without a mutation', async () => {
    let root!: ReactTestRenderer;
    await act(async () => {
      root = create(
        createElement(PrepareEntryLesson, {
          scheme,
          entry,
          application,
          returnTo: '/schemes/3?application=22',
        }),
      );
    });
    const link = root.root.findByType('a');
    const url = new URL(link.props.href, 'https://workspace.test');
    expect(url.pathname).toBe('/lesson-plans/new');
    expect(url.searchParams.get('scheme_application')).toBe('22');
    expect(url.searchParams.get('cohort_subject')).toBe('99');
    expect(url.searchParams.get('scheme_entry')).toBe('12');
    expect(url.searchParams.get('returnTo')).toBe('/schemes/3?application=22&week=7&entry=12');
    expect(post).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });
  it('renders one action without repeating the row title or inferring delivery from lifecycle', async () => {
    for (const status of ['DRAFT', 'ARCHIVED', 'USED']) {
      let root!: ReactTestRenderer;
      await act(async () => {
        root = create(
          createElement(PrepareEntryLesson, {
            scheme,
            application,
            entry: {
              ...entry,
              preparation: {
                state: 'existing',
                lesson_plan: { id: 44, title: 'Purple fractions', status },
              },
            },
          }),
        );
      });
      expect(root.root.findByType('a').props.href).toContain('/lesson-plans/44?');
      expect(root.root.findByType('a').children).toEqual([
        status === 'DRAFT' ? 'Continue preparation' : 'View lesson',
      ]);
      expect(JSON.stringify(root.toJSON())).not.toContain('Purple fractions');
      await act(async () => root.unmount());
    }
  });
  it('does not offer Prepare while context is missing, unresolved or ambiguous', async () => {
    for (const props of [
      { application: undefined, entry },
      { application, entry: { ...entry, preparation: undefined } },
      {
        application,
        entry: { ...entry, preparation: { state: 'ambiguous' as const, lesson_plan: null } },
      },
    ]) {
      let root!: ReactTestRenderer;
      await act(async () => {
        root = create(createElement(PrepareEntryLesson, { scheme, ...props }));
      });
      expect(root.root.findAllByType('a')).toHaveLength(0);
      await act(async () => root.unmount());
    }
  });
  it('rejects an external return destination', async () => {
    let root!: ReactTestRenderer;
    await act(async () => {
      root = create(
        createElement(PrepareEntryLesson, {
          scheme,
          application,
          entry,
          returnTo: 'https://evil.test/',
        }),
      );
    });
    expect(root.root.findByType('a').props.href).not.toContain('evil');
    await act(async () => root.unmount());
  });
});
it('uses completed wording only for confirmed delivery in the selected class', async () => {
  let view!: ReactTestRenderer;
  const prepared = {
    ...entry,
    preparation: {
      state: 'existing' as const,
      lesson_plan: { id: 44, title: 'Fractions', status: 'USED' },
    },
    stream_coverage: [
      { cohort_subject_id: 100, TAUGHT: 1, PARTIALLY_TAUGHT: 0, NOT_TAUGHT: 0, NOT_CONFIRMED: 0 },
    ],
  };
  await act(async () => {
    view = create(createElement(PrepareEntryLesson, { scheme, application, entry: prepared }));
  });
  expect(view.root.findByType('a').children).toEqual(['View lesson']);
  await act(async () =>
    view.update(
      createElement(PrepareEntryLesson, {
        scheme,
        application,
        entry: {
          ...prepared,
          stream_coverage: [{ ...prepared.stream_coverage[0], cohort_subject_id: 99 }],
        },
      }),
    ),
  );
  expect(view.root.findByType('a').children).toEqual(['View completed lesson']);
  await act(async () => view.unmount());
});

it('labels unallocated time as assigning content through canonical preparation', async () => {
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(PrepareEntryLesson, {
    scheme, application, entry: { ...entry, curriculum_metadata: { flexible: true } },
  })); });
  const link = view.root.findByType('a');
  expect(link.children).toEqual(['Assign content']);
  expect(link.props.href).toContain('scheme_entry=12');
  expect(link.props.href).toContain('scheme_application=22');
  await act(async () => view.unmount());
});

it('keeps previous preparation separate from new application preparation', async () => {
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(PrepareEntryLesson, {
    scheme, application, entry: { ...entry, preparation: { state: 'available', lesson_plan: null,
      previous_preparations: [{ application: 11, id: 55, title: 'Previous teaching', status: 'USED' }] } },
  })); });
  const links = view.root.findAllByType('a');
  expect(links[0].props.href).toContain('/lesson-plans/new?');
  expect(links[0].props.href).toContain('scheme_application=22');
  expect(links[1].props.href).toContain('/lesson-plans/55?');
  expect(JSON.stringify(view.toJSON())).toContain('They do not record new delivery');
  await act(async () => view.unmount());
});

it('opens combined teaching provenance without creating a second preparation', async () => {
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(PrepareEntryLesson, {
    scheme, application, entry: { ...entry, preparation: { state: 'linked_session',
      lesson_plan: { id: 55, title: 'Combined teaching', status: 'USED' } } },
  })); });
  const link = view.root.findByType('a');
  expect(link.props.href).toContain('/lesson-plans/55?');
  expect(link.children).toEqual(['View lesson']);
  expect(post).not.toHaveBeenCalled();
  await act(async () => view.unmount());
});

it('does not label partial projected coverage as complete despite taught session counts', async () => {
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(PrepareEntryLesson, {
    scheme, application, entry: { ...entry, preparation: { state: 'existing',
      lesson_plan: { id: 55, title: 'Teaching', status: 'USED' } }, stream_coverage: [{
        cohort_subject_id: 99, TAUGHT: 1, PARTIALLY_TAUGHT: 0, NOT_TAUGHT: 0,
        NOT_CONFIRMED: 0, delivery_state: 'partial' }] },
  })); });
  expect(view.root.findByType('a').children).toEqual(['View lesson']);
  await act(async () => view.unmount());
});

it('uses projected complete coverage across repeated partial teaching', async () => {
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(PrepareEntryLesson, {
    scheme, application, entry: { ...entry, preparation: { state: 'existing',
      lesson_plan: { id: 55, title: 'Teaching', status: 'USED' } }, stream_coverage: [{
        cohort_subject_id: 99, TAUGHT: 0, PARTIALLY_TAUGHT: 2, NOT_TAUGHT: 0,
        NOT_CONFIRMED: 0, delivery_state: 'delivered' }] },
  })); });
  expect(view.root.findByType('a').children).toEqual(['View completed lesson']);
  await act(async () => view.unmount());
});
