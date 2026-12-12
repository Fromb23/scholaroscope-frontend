import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

import { AcademicYearTransitionAction } from './AcademicYearsPage';
import type { AcademicYear } from '@/app/core/types/academic';

const baseYear = {
  id: 2,
  name: '2027 test',
  curriculum: 7,
  start_date: '2027-01-01',
  end_date: '2027-12-31',
  is_current: true,
  terms_count: 1,
  cohorts_count: 0,
  created_at: '',
  updated_at: '',
  deletion: { eligible: false, code: null, reason: null, removes: [], blockers: [] },
  current_eligibility: 'ELIGIBLE',
  current_ineligibility_reason: null,
  can_set_current: true,
  transition_eligibility: {
    mode: 'CURRENT_TRANSITION',
    can_execute: true,
    reason: null,
    effective_date: '2027-02-01',
  },
  transition_progress: { count: 0, latest_transition_id: null, latest_status: null },
} satisfies AcademicYear;

describe('AcademicYearTransitionAction', () => {
  it('omits starting without a source while keeping an accessible explanation', async () => {
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(AcademicYearTransitionAction, {
        year: { ...baseYear, transition_eligibility: { ...baseYear.transition_eligibility, can_execute: false, reason: 'No eligible earlier academic year is available to transition from.' } },
        canManage: true, onOpen: vi.fn(),
      }));
    });
    expect(renderer.root.findAllByType('button')).toHaveLength(0);
    expect(JSON.stringify(renderer.toJSON())).toContain('No eligible earlier academic year');
  });
  it('renders and opens for an eligible current destination year', async () => {
    const onOpen = vi.fn();
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(AcademicYearTransitionAction, {
        year: baseYear,
        canManage: true,
        onOpen,
      }));
    });
    const button = renderer.root.findByType('button');
    expect(button.children.flat(Infinity).join('')).toContain('Transition learners into this year');
    await act(async () => button.props.onClick());
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('keeps saved results openable for an ended year and renders the reason', async () => {
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(AcademicYearTransitionAction, {
        year: {
          ...baseYear,
          is_current: false,
          transition_eligibility: {
            mode: 'ENDED',
            can_execute: false,
            reason: 'This academic year has ended and is historical.',
            effective_date: null,
          },
          transition_progress: { count: 1, latest_transition_id: 9, latest_status: 'COMPLETED' },
        },
        canManage: true,
        onOpen: vi.fn(),
      }));
    });
    expect(renderer.root.findAllByType('button')).toHaveLength(1);
    expect(renderer.root.findAllByType('span')[0].children.join('')).toContain('ended');
  });
});
