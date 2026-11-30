import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const componentSource = fs.readFileSync(
  path.join(process.cwd(), 'app/core/components/cohorts/CohortComponents.tsx'),
  'utf8',
);
const cbcExtensionSource = fs.readFileSync(
  path.join(
    process.cwd(),
    'app/plugins/cbc/registry/cohortRolloverConfigurationExtension.tsx',
  ),
  'utf8',
);

describe('cohort rollover continuity surface', () => {
  it('previews incompatible targets and requires explicit confirmation before creation', () => {
    expect(componentSource).toContain('cohortAPI.previewRollover');
    expect(componentSource).toContain('The source cohort pathway will be inherited');
    expect(componentSource).toContain('? Number(curriculumConfiguration.pathwayId)');
    expect(componentSource).toContain(': undefined');
    expect(componentSource).toContain('Confirm subjects that cannot continue');
    expect(componentSource).toContain('confirm_subjects: reviewed.incompatible_subjects.length > 0');
    expect(componentSource).toContain('!confirmedSubjects');
  });

  it('makes assignment inheritance explicit and refreshes dashboard aggregates', () => {
    expect(componentSource).toContain('Carry subjects and eligible teachers');
    expect(componentSource).toContain('Creating an academic year alone');
    expect(componentSource).toContain('queryKey: dashboardKeys.all');
  });

  it('keeps CBC pathway selection inside the plugin extension boundary', () => {
    expect(cbcExtensionSource).toContain("key: 'cbc-senior-rollover'");
    expect(cbcExtensionSource).toContain('CbcPathwayConfigurationFields');
    expect(cbcExtensionSource).toContain('isCbcSeniorLevel');
  });
});
