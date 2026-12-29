import { lazy } from 'react';
import { registerPluginPageRoute } from '@/app/core/registry/pluginRoutes';

registerPluginPageRoute('timetable.landing', lazy(async () => ({ default: (await import('../components/TimetableComponents')).TimetableLandingPage })));
registerPluginPageRoute('timetable.my', lazy(async () => ({ default: (await import('../components/TimetableComponents')).MyTimetablePage })));
registerPluginPageRoute('timetable.my.print', lazy(async () => {
  const { MyTimetablePage } = await import('../components/TimetableComponents');
  return { default: () => <MyTimetablePage printable /> };
}));
registerPluginPageRoute('timetable.workspace', lazy(async () => ({ default: (await import('../components/TimetableComponents')).WorkspaceTimetablePage })));
registerPluginPageRoute('timetable.workspace.print', lazy(async () => {
  const { WorkspaceTimetablePage } = await import('../components/TimetableComponents');
  return { default: () => <WorkspaceTimetablePage printable /> };
}));
