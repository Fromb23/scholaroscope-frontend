import { lazy } from 'react';
import { registerPluginPageRoute } from '@/app/core/registry/pluginRoutes';

registerPluginPageRoute('cbc.assessmentReport.cohort', lazy(async () => ({
  default: (await import('../pages/CBCAssessmentReportCohortPage')).CBCAssessmentReportCohortPage,
})));
registerPluginPageRoute('cbc.assessmentReport.learner', lazy(async () => ({
  default: (await import('../pages/CBCAssessmentReportLearnerPage')).CBCAssessmentReportLearnerPage,
})));
