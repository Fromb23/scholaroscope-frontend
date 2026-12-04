'use client';

import {
  MyTimetablePage,
  TimetableLandingPage,
  WorkspaceTimetablePage,
} from '@/app/plugins/timetable/components/TimetableComponents';
import { CBCAssessmentReportCohortPage } from '@/app/plugins/cbc/pages/CBCAssessmentReportCohortPage';
import { CBCAssessmentReportLearnerPage } from '@/app/plugins/cbc/pages/CBCAssessmentReportLearnerPage';

type PluginRouteKey =
  | 'cbc.assessmentReport.cohort'
  | 'cbc.assessmentReport.learner'
  | 'timetable.landing'
  | 'timetable.my'
  | 'timetable.my.print'
  | 'timetable.workspace'
  | 'timetable.workspace.print';

export function PluginRouteRenderer({ routeKey }: { routeKey: PluginRouteKey }) {
  switch (routeKey) {
    case 'cbc.assessmentReport.cohort':
      return <CBCAssessmentReportCohortPage />;
    case 'cbc.assessmentReport.learner':
      return <CBCAssessmentReportLearnerPage />;
    case 'timetable.landing':
      return <TimetableLandingPage />;
    case 'timetable.my':
      return <MyTimetablePage />;
    case 'timetable.my.print':
      return <MyTimetablePage printable />;
    case 'timetable.workspace':
      return <WorkspaceTimetablePage />;
    case 'timetable.workspace.print':
      return <WorkspaceTimetablePage printable />;
    default:
      return null;
  }
}
