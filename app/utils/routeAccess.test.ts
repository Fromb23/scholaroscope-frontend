import { describe, expect, it } from 'vitest';

import {
  getRouteRules,
  getUnauthorizedRouteFallback,
  routeAllowedForContext,
  routeAllowedForRole,
  resolveWorkspaceHomeRoute,
} from './routeAccess';
import type { OperatingContext, WorkspaceCapabilities } from './authorityTypes';
import '@/app/plugins/teaching_practice/routeAccess';

function capabilities(keys: string[] = [], overrides: Partial<WorkspaceCapabilities> = {}): WorkspaceCapabilities {
  return {
    can_teach: false,
    can_manage_staff: false,
    can_manage_academic_setup: false,
    can_manage_assessments: false,
    can_manage_learners: false,
    can_manage_cohorts: false,
    can_manage_subjects: false,
    can_view_reports: false,
    can_manage_plugins: false,
    is_workspace_owner: false,
    authorization: {
      enforced: true,
      permission_keys: keys,
      roles: [],
      admin_slots: null,
      migration_state: null,
    },
    ...overrides,
  } as WorkspaceCapabilities;
}

function canAccess(
  path: string,
  operatingContext: OperatingContext | null,
  caps: WorkspaceCapabilities,
  orgType: string | null = 'INSTITUTION',
) {
  return routeAllowedForContext(path, { operatingContext, capabilities: caps, orgType });
}

function getMatchedRule(path: string) {
  const pathname = new URL(path, 'https://example.test').pathname;
  return getRouteRules().find((rule) => rule.pattern.test(pathname));
}

describe('route access', () => {
  it('dispatches admission-only workspaces only with effective TP capability and lobby permission', () => {
    const tp = capabilities(['teaching_practice.lobby.view'], {
      workspace_mode: 'ADMISSION_ONLY',
      workspace_behavior: 'ADMISSION_ONLY',
      product_capabilities: { teaching_practice: { enabled: true } },
      authorization: { enforced: true, permission_keys: ['teaching_practice.lobby.view'], operating_contexts: [], roles: [] },
    });
    expect(resolveWorkspaceHomeRoute(tp, null)).toBe('/teaching-practice');
    expect(canAccess('/dashboard', null, tp)).toBe(true);
    expect(canAccess('/dashboard/admin', null, tp)).toBe(false);
    expect(canAccess('/academic', null, tp)).toBe(false);
    expect(canAccess('/teaching-practice', null, tp)).toBe(true);
    expect(canAccess('/teaching-practice/unknown', null, tp)).toBe(false);

    const revokedPermission = capabilities([], { ...tp, authorization: { ...tp.authorization!, permission_keys: [] } });
    const revokedCapability = capabilities(['teaching_practice.lobby.view'], {
      ...tp, product_capabilities: { teaching_practice: { enabled: false } },
    });
    expect(resolveWorkspaceHomeRoute(revokedPermission, null)).toBeNull();
    expect(resolveWorkspaceHomeRoute(revokedCapability, null)).toBeNull();
    expect(canAccess('/teaching-practice', null, revokedPermission)).toBe(false);
    expect(canAccess('/teaching-practice', null, revokedCapability)).toBe(false);
  });

  it('requires exact permissions for coordinator destinations', () => {
    const tp = capabilities(['teaching_practice.lobby.view'], { workspace_mode: 'ADMISSION_ONLY', product_capabilities: { teaching_practice: { enabled: true } } });
    const routes = [
      ['/teaching-practice/periods', 'teaching_practice.programme.manage'],
      ['/teaching-practice/students', 'teaching_practice.roster.view'],
      ['/teaching-practice/lecturers', 'teaching_practice.staff.invite'],
      ['/teaching-practice/regions', 'teaching_practice.allocation.manage'],
      ['/teaching-practice/supervision', 'teaching_practice.roster.view'],
      ['/teaching-practice/settings', 'teaching_practice.links.manage'],
    ];
    for (const [route, permission] of routes) {
      expect(canAccess(route, null, tp)).toBe(false);
      expect(canAccess(route, null, { ...tp, authorization: { ...tp.authorization!, permission_keys: ['teaching_practice.lobby.view', permission] } })).toBe(true);
    }
  });

  it('keeps school, freelance and Principal workspace homes distinct', () => {
    const ordinary = capabilities();
    expect(resolveWorkspaceHomeRoute(ordinary, 'WORKSPACE_MANAGEMENT')).toBe('/dashboard/admin');
    expect(resolveWorkspaceHomeRoute(ordinary, 'MY_TEACHING')).toBe('/dashboard/instructor');
    expect(resolveWorkspaceHomeRoute(ordinary, 'INSTITUTION_OVERSIGHT')).toBe('/principal');
    expect(resolveWorkspaceHomeRoute(ordinary, null)).toBeNull();
  });

  it('denies a plugin route when its explicit capability is disabled', () => {
    const disabled = capabilities(['schemes.view'], {
      product_capabilities: { schemes: { enabled: false } },
    });
    expect(canAccess('/schemes', 'MY_TEACHING', disabled)).toBe(false);
  });

  it.each(['coordinator', 'lecturer', 'student teacher'])(
    'uses the same exact TP entry grant for a %s', () => {
      const tp = capabilities(['teaching_practice.lobby.view'], {
        workspace_mode: 'ADMISSION_ONLY',
        product_capabilities: { teaching_practice: { enabled: true } },
      });
      expect(resolveWorkspaceHomeRoute(tp, null)).toBe('/teaching-practice');
    },
  );
  it('requires the backend oversight context for the Principal route', () => {
    const principalCaps = capabilities(['reports.view', 'workspace.view']);

    expect(canAccess('/principal', 'INSTITUTION_OVERSIGHT', principalCaps)).toBe(true);
    expect(canAccess('/principal', 'WORKSPACE_MANAGEMENT', principalCaps)).toBe(false);
    expect(canAccess('/principal', 'MY_TEACHING', principalCaps)).toBe(false);
    expect(routeAllowedForRole('/principal', 'ADMIN')).toBe(false);
    expect(getUnauthorizedRouteFallback('INSTITUTION_OVERSIGHT', '/principal')).toBe(
      '/principal',
    );
  });

  it('uses context and capability for teaching routes', () => {
    const teachingCaps = capabilities(['lessons.view'], { can_teach: true });

    expect(canAccess('/dashboard/instructor', 'MY_TEACHING', teachingCaps)).toBe(true);
    expect(canAccess('/dashboard/instructor', 'WORKSPACE_MANAGEMENT', teachingCaps)).toBe(false);
    expect(routeAllowedForRole('/dashboard/instructor', 'INSTRUCTOR')).toBe(false);
  });

  it('uses permissions for report routes', () => {
    const reportCaps = capabilities(['reports.view']);
    const route = '/reports/learners/9/assessments?assessment=22';

    expect(getMatchedRule(route)?.requiredAnyPermission).toContain('reports.view');
    expect(canAccess(route, 'MY_TEACHING', reportCaps)).toBe(true);
    expect(canAccess(route, 'WORKSPACE_MANAGEMENT', capabilities())).toBe(false);
  });

  it('allows teaching actors to open teaching cohort-subject compatibility reports', () => {
    const teachingCaps = capabilities([], { can_teach: true });

    expect(canAccess(
      '/reports/instructor/cohort-subjects/3?authority_mode=teaching',
      'MY_TEACHING',
      teachingCaps,
    )).toBe(true);
    expect(canAccess(
      '/reports/cohort-subjects/3?authority_mode=teaching',
      'MY_TEACHING',
      teachingCaps,
    )).toBe(true);
    expect(canAccess('/reports/instructor/cohort-subjects/3', 'MY_TEACHING', teachingCaps)).toBe(true);
  });

  it('denies teaching cohort-subject compatibility reports without can_teach', () => {
    expect(canAccess(
      '/reports/instructor/cohort-subjects/3?authority_mode=teaching',
      'MY_TEACHING',
      capabilities(['reports.view']),
    )).toBe(false);
  });

  it('allows workspace managers with reports.view to open supervised cohort-subject routes', () => {
    const reportCaps = capabilities(['reports.view']);

    expect(canAccess(
      '/reports/cohort-subjects/3?authority_mode=supervision',
      'WORKSPACE_MANAGEMENT',
      reportCaps,
    )).toBe(true);
    expect(canAccess(
      '/reports/instructor/cohort-subjects/3?authority_mode=supervision',
      'WORKSPACE_MANAGEMENT',
      reportCaps,
    )).toBe(true);
  });

  it('allows Principal oversight to open canonical supervised reports only with reports.view', () => {
    expect(canAccess(
      '/reports/cohort-subjects/3?authority_mode=supervision',
      'INSTITUTION_OVERSIGHT',
      capabilities(['reports.view']),
    )).toBe(true);
    expect(canAccess(
      '/reports/cohort-subjects/3?authority_mode=supervision',
      'INSTITUTION_OVERSIGHT',
      capabilities([]),
    )).toBe(false);
  });

  it('denies supervised cohort-subject routes without reports.view', () => {
    expect(canAccess(
      '/reports/cohort-subjects/3?authority_mode=supervision',
      'WORKSPACE_MANAGEMENT',
      capabilities([], { can_teach: true }),
    )).toBe(false);
    expect(canAccess(
      '/reports/instructor/cohort-subjects/3?authority_mode=supervision',
      'WORKSPACE_MANAGEMENT',
      capabilities([], { can_teach: true }),
    )).toBe(false);
  });

  it('does not grant supervision by appending authority_mode outside management context', () => {
    expect(canAccess(
      '/reports/instructor/cohort-subjects/3?authority_mode=supervision',
      'MY_TEACHING',
      capabilities(['reports.view'], { can_teach: true }),
    )).toBe(false);
    expect(canAccess(
      '/reports/cohort-subjects/3?authority_mode=supervision',
      'MY_TEACHING',
      capabilities(['reports.view'], { can_teach: true }),
    )).toBe(false);
  });

  it('keeps other instructor report paths teaching-only', () => {
    expect(canAccess(
      '/reports/instructor/attendance-risk?authority_mode=supervision',
      'WORKSPACE_MANAGEMENT',
      capabilities(['reports.view']),
    )).toBe(false);
    expect(canAccess(
      '/reports/instructor/cohort-subjects/3/class-report?authority_mode=supervision',
      'WORKSPACE_MANAGEMENT',
      capabilities(['reports.view']),
    )).toBe(false);
  });

  it('requires workspace-scoped reports.compute for the compute route', () => {
    const computeCaps = capabilities(['reports.compute'], {
      report_configuration: {
        report_policy_available: false,
        report_policy_mode: 'INSTITUTION_GOVERNANCE',
        report_computation_available: true,
        report_computation_class_scoped_only: false,
        subject_profile_authoring_allowed: false,
        reporting_governance_routes_allowed: true,
        allowed_policy_scopes: [],
      },
    });
    expect(canAccess('/reports/compute', 'WORKSPACE_MANAGEMENT', computeCaps)).toBe(true);
    expect(canAccess('/reports/compute', 'WORKSPACE_MANAGEMENT', capabilities(['reports.manage_policy'], {
      report_configuration: computeCaps.report_configuration,
    }))).toBe(false);
    expect(canAccess('/reports/compute', 'WORKSPACE_MANAGEMENT', capabilities(['reports.compute'], {
      report_configuration: {
        ...computeCaps.report_configuration!,
        report_computation_class_scoped_only: true,
      },
    }))).toBe(false);
  });

  it('keeps scoped teaching attendance report checks scoped', () => {
    const reportCaps = capabilities(['reports.view']);
    const scoped = '/reports/attendance?student=74&term=3&cohort=9&cohortSubject=11';

    expect(canAccess(scoped, 'MY_TEACHING', reportCaps)).toBe(true);
    expect(canAccess('/reports/attendance', 'MY_TEACHING', reportCaps)).toBe(false);
    expect(getUnauthorizedRouteFallback('MY_TEACHING', '/reports/attendance')).toBe('/reports/instructor');
  });

  it('keeps management report fallbacks context-based', () => {
    const reportCaps = capabilities(['reports.view']);

    expect(canAccess('/reports/instructors/20', 'WORKSPACE_MANAGEMENT', reportCaps)).toBe(true);
    expect(getUnauthorizedRouteFallback('WORKSPACE_MANAGEMENT', '/reports/instructors/20')).toBe('/dashboard/admin');
  });

  it('does not hard-code revenue routes to legacy roles', () => {
    const matchedRule = getMatchedRule('/revenue');

    expect(matchedRule).toBeDefined();
    expect(matchedRule?.requiredAnyPermission).toContain('revenue.program.view');
    expect(canAccess('/revenue', 'WORKSPACE_MANAGEMENT', capabilities(['revenue.program.view']))).toBe(true);
    expect(canAccess('/revenue', 'WORKSPACE_MANAGEMENT', capabilities(['revenue.program.view']), 'PERSONAL')).toBe(false);
    expect(routeAllowedForRole('/revenue', 'ADMIN')).toBe(false);
  });

  it('allows assessment creation from create permission without manage permission', () => {
    expect(canAccess('/assessments/new', 'WORKSPACE_MANAGEMENT', capabilities(['assessments.create']))).toBe(true);
    expect(canAccess('/assessments/new', 'WORKSPACE_MANAGEMENT', capabilities())).toBe(false);
  });

  it('honors exact assessment edit manage or review permission', () => {
    expect(canAccess('/assessments/42/edit', 'WORKSPACE_MANAGEMENT', capabilities(['assessments.review']))).toBe(true);
    expect(canAccess('/assessments/42/edit', 'WORKSPACE_MANAGEMENT', capabilities(['assessments.create']))).toBe(false);
  });

  it('uses specific academic subject view permission', () => {
    expect(canAccess('/academic/subjects', 'WORKSPACE_MANAGEMENT', capabilities(['academic.subjects.view']))).toBe(true);
    expect(canAccess('/academic/subjects', 'WORKSPACE_MANAGEMENT', capabilities(['academic.cohorts.view']))).toBe(false);
  });

  it('fails closed with missing capabilities or permission keys', () => {
    expect(routeAllowedForContext('/reports', {
      operatingContext: 'WORKSPACE_MANAGEMENT',
      capabilities: null,
      orgType: 'INSTITUTION',
    })).toBe(false);
    expect(canAccess('/reports', 'WORKSPACE_MANAGEMENT', { authorization: { permission_keys: [] } } as WorkspaceCapabilities)).toBe(false);
  });

  it('allows an effective workspace report viewer to open a cohort report without broadening access', () => {
    expect(canAccess(
      '/reports/cohorts/42?term=7',
      'WORKSPACE_MANAGEMENT',
      capabilities(['reports.view']),
    )).toBe(true);
    expect(canAccess(
      '/reports/cohorts/42?term=7',
      'WORKSPACE_MANAGEMENT',
      capabilities(['academic.cohorts.view']),
    )).toBe(false);
  });
});
