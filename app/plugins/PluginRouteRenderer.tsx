'use client';

import {
  MyTimetablePage,
  TimetableLandingPage,
  WorkspaceTimetablePage,
} from '@/app/plugins/timetable/components/TimetableComponents';
import { CBCAssessmentReportCohortPage } from '@/app/plugins/cbc/pages/CBCAssessmentReportCohortPage';
import { CBCAssessmentReportLearnerPage } from '@/app/plugins/cbc/pages/CBCAssessmentReportLearnerPage';
import CoordinatorSection from '@/app/plugins/teaching_practice/CoordinatorSection';

type PluginRouteKey =
  | 'cbc.assessmentReport.cohort'
  | 'cbc.assessmentReport.learner'
  | 'timetable.landing'
  | 'timetable.my'
  | 'timetable.my.print'
  | 'timetable.workspace'
  | 'timetable.workspace.print'
  | 'teachingPractice.periods'
  | 'teachingPractice.students'
  | 'teachingPractice.lecturers'
  | 'teachingPractice.regions'
  | 'teachingPractice.supervision'
  | 'teachingPractice.settings';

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
    case 'teachingPractice.periods': return <CoordinatorSection section="periods" />;
    case 'teachingPractice.students': return <CoordinatorSection section="students" />;
    case 'teachingPractice.lecturers': return <CoordinatorSection section="lecturers" />;
    case 'teachingPractice.regions': return <CoordinatorSection section="regions" />;
    case 'teachingPractice.supervision': return <CoordinatorSection section="supervision" />;
    case 'teachingPractice.settings': return <CoordinatorSection section="settings" />;
    default:
      return null;
  }
}
