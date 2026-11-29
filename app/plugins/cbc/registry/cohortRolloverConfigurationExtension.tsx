import { createElement } from 'react';
import { CbcPathwayConfigurationFields } from '@/app/core/components/cohorts/CbcPathwayConfigurationFields';
import { isCbcSeniorLevel } from '@/app/core/lib/cbcSeniorSchool';
import { registerCohortRolloverConfiguration } from '@/app/core/registry/cohortRolloverConfiguration';
import { cbcPathwayAPI } from '@/app/plugins/cbc/api/pathways';

registerCohortRolloverConfiguration({
  key: 'cbc-senior-rollover',
  supports: (context) => (
    context.curriculumType === 'CBE'
    && isCbcSeniorLevel(context.destinationLevel)
  ),
  render: (context) => createElement(CbcPathwayConfigurationFields, {
    catalog: cbcPathwayAPI,
    level: context.destinationLevel,
    value: context.value,
    disabled: context.disabled,
    onChange: context.onChange,
  }),
});
