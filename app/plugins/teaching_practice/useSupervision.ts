'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/app/context/AuthContext';
import { useTPKey } from './useTPRead';
import { useTPPages } from './teachingRecords';
import { useTPCommand, type Fields, type Command } from './TPControls';
import { oversightAPI, type Target, type Professional, type Allocate } from './supervisionApi';

export function useTPPermissions() {
  const { capabilities } = useAuth();
  const keys = capabilities.authorization?.permission_keys ?? [];
  return {
    roster: keys.includes('teaching_practice.roster.view'),
    allocate: keys.includes('teaching_practice.allocation.manage'),
    history: keys.includes('teaching_practice.history.view'),
    evidence: keys.includes('teaching_practice.evidence.view'),
    visit: keys.includes('teaching_practice.supervision.manage'),
    evaluate: keys.includes('teaching_practice.evaluation.manage'),
    release: keys.includes('teaching_practice.evaluation.release'),
    self: keys.includes('teaching_practice.progress.view'),
    portfolio: keys.includes('teaching_practice.portfolio.submit'),
  };
}

export function useDiscovery<K extends Parameters<typeof oversightAPI.discover>[0]>(
  resource: K,
  params: Fields = {},
  enabled = true,
) {
  return useTPPages(
    ['discover', resource, params],
    resource,
    (after) => oversightAPI.discover(resource, params, after),
    enabled,
  );
}

export function useConfig<K extends Parameters<typeof oversightAPI.config>[1]>(
  period: number,
  resource: K,
  enabled = true,
) {
  return useTPPages(
    ['allocation', period, resource],
    resource,
    (after) => oversightAPI.config(period, resource, after),
    enabled,
  );
}

export function useProfessionalRecords<K extends Parameters<typeof oversightAPI.records>[1]>(
  target: Target,
  resource: K,
  enabled = true,
) {
  return useTPPages(
    ['records', target, resource],
    resource,
    (after) => oversightAPI.records(target, resource, after),
    enabled,
  );
}

export function useAllocation(period: number, enabled: boolean) {
  const client = useQueryClient();
  const key = useTPKey();
  return useTPCommand(
    'allocation:' + period,
    (cmd: Command<Allocate>) => oversightAPI.allocate(period, cmd),
    async (action) => {
      const affected: Record<Allocate, string> = {
        region: 'regions',
        zone: 'zones',
        rule: 'rules',
        assign: 'assignments',
        revoke: 'assignments',
        rubric: 'policy',
        allocate: '',
        auto_allocate: '',
      };
      const jobs = [];
      if (affected[action])
        jobs.push(
          client.invalidateQueries({ queryKey: [...key, 'allocation', period, affected[action]] }),
        );
      if (['assign', 'revoke', 'allocate', 'auto_allocate'].includes(action)) {
        jobs.push(client.invalidateQueries({ queryKey: [...key, 'roster', period] }));
        jobs.push(client.invalidateQueries({ queryKey: [...key, 'records', { period }] }));
      }
      return Promise.all(jobs);
    },
    enabled,
  );
}

export function useProfessionalCommand(target: Target, scope = '') {
  const client = useQueryClient();
  const key = useTPKey();
  return useTPCommand(
    'professional:' +
      [target.view, target.period, target.enrollment, target.placement, scope].join(':'),
    (cmd: Command<Professional>) => oversightAPI.professional(target, cmd),
    async (action, denied) => {
      const jobs = [
        client.invalidateQueries({
          queryKey: [...key, 'records', target, action === 'supervisions' ? 'visits' : action],
        }),
        client.invalidateQueries({ queryKey: [...key, 'records', target, 'progress'] }),
        client.invalidateQueries({ queryKey: [...key, 'roster', target.period] }),
      ];
      if (denied) jobs.push(client.invalidateQueries({ queryKey: [...key, 'discover'] }));
      return Promise.all(jobs);
    },
    target.view === 'assigned' || (target.view === 'self' && !!scope),
  );
}
