import type { ConfigurationAction, PlacementSnapshot } from './placementApi';

export type PlacementRow = PlacementSnapshot['resources'][string][number];
export type Option = { value: string | number; label: string };
export interface Field {
  name: string;
  label: string;
  type?: 'date' | 'checkbox';
  optional?: boolean;
  options?: Option[];
  number?: boolean;
  checked?: boolean;
  maxLength?: number;
}

export interface PlacementCatalogue {
  subjects: { id: number; title: string; subject_code: string; level: string }[];
  pathways: { id: number; name: string; code: string }[];
  tracks: { id: number; name: string; code: string; pathway_id: number }[];
}

export const setupActions = {
  curriculum: 'Select CBC curriculum', year: 'Academic year', term: 'School term',
  calendar_event: 'Calendar event', complete_term_setup: 'Complete term setup',
  cohort: 'Class and stream', cohort_curriculum: 'CBC pathway and track',
  subject: 'Select a curriculum subject', class_subject: 'Register a class subject',
  learner: 'Register a learner', cohort_enrollment: 'Enroll a learner in a class',
  subject_enrollment: 'Enroll a learner in a subject', instructor_assignment: 'Assign yourself to a class subject',
  validate: 'Validate configuration',
} satisfies Record<ConfigurationAction, string>;

const levels = [{ value: 'grade10', label: 'Grade 10' }, { value: 'grade11', label: 'Grade 11' }];
const eventTypes = ['ENTRY_EXAM', 'MIDTERM_EXAM', 'MIDTERM_BREAK', 'MAIN_EXAM', 'EXIT_EXAM',
  'HOLIDAY', 'PUBLIC_HOLIDAY', 'SCHOOL_EVENT', 'OTHER'];
const dates: Field[] = [{ name: 'start_date', label: 'Start date', type: 'date' },
  { name: 'end_date', label: 'End date', type: 'date' }];

export function rowLabel(row: PlacementRow): string {
  const name = row.name ?? row.title ?? [row.first_name, row.last_name].filter(Boolean).join(' ');
  return [name || `Record ${row.id}`, row.admission_number].filter(Boolean).join(' · ');
}

export function setupFields(
  snapshot: PlacementSnapshot, action: ConfigurationAction, values: Record<string, string>,
  catalogue?: PlacementCatalogue,
): Field[] {
  const rows = (kind: string) => snapshot.resources[kind] ?? [];
  const select = (name: string, label: string, options: Option[], optional = false): Field =>
    ({ name, label, options, optional, number: true });
  const from = (name: string, label: string, kind: string, filter: (row: PlacementRow) => boolean = () => true) =>
    select(name, label, rows(kind).filter(filter).map(row => ({ value: Number(row.id), label: rowLabel(row) })));
  const curriculum = from('curriculum', 'Curriculum', 'curriculum');
  const cohort = from('cohort_id', 'Class', 'cohort');
  const learner = from('learner_id', 'Learner', 'learner');
  const classSubject = select('class_subject_id', 'Class subject', rows('class_subject').map(row => {
    const cls = rows('cohort').find(item => item.id === row.cohort_id);
    const subject = rows('subject').find(item => item.id === row.subject_id);
    return { value: Number(row.id), label: cls && subject ? `${rowLabel(cls)} · ${rowLabel(subject)}` : `Class subject ${row.id}` };
  }));
  const edit = (kind: string) => ({ ...from('id', 'Edit an existing record', kind), optional: true });
  switch (action) {
    case 'year': return [edit('year'), curriculum, { name: 'name', label: 'Year name' }, ...dates];
    case 'term': return [edit('term'), from('academic_year', 'Academic year', 'year'), { name: 'name', label: 'Term name' }, ...dates];
    case 'calendar_event': return [edit('calendar_event'), from('term', 'School term', 'term'),
      { name: 'title', label: 'Event title' },
      { name: 'event_type', label: 'Event type', optional: Boolean(values.id), options: eventTypes.map(value => ({ value, label: value.replaceAll('_', ' ').toLowerCase() })) },
      ...dates, { name: 'affects_learning', label: 'Affects learning time', type: 'checkbox', checked: true },
      { name: 'notes', label: 'Notes', optional: true }];
    case 'complete_term_setup': return [from('term_id', 'School term', 'term', row => !row.calendar_setup_completed_at)];
    case 'cohort': return [edit('cohort'), curriculum, from('academic_year', 'Academic year', 'year',
      row => String(row.curriculum_id) === values.curriculum), { name: 'level', label: 'Grade', options: levels },
    { name: 'stream', label: 'Stream', optional: true }];
    case 'cohort_curriculum': return [cohort,
      select('pathway_id', 'Pathway', (catalogue?.pathways ?? []).map(row => ({ value: row.id, label: row.name }))),
      select('track_id', 'Track', (catalogue?.tracks ?? []).filter(row => String(row.pathway_id) === values.pathway_id)
        .map(row => ({ value: row.id, label: row.name })), true)];
    case 'subject': return [{ ...curriculum, name: 'curriculum_id' }, { name: 'level', label: 'Grade', options: levels },
      select('catalog_subject_id', 'Subject', (catalogue?.subjects ?? []).filter(row => row.level === values.level)
        .map(row => ({ value: row.id, label: row.title })))];
    case 'class_subject': {
      const selected = rows('cohort').find(row => String(row.id) === values.cohort_id);
      return [cohort, from('subject_id', 'Subject', 'subject', row =>
        Boolean(selected && row.curriculum_id === selected.curriculum_id && row.level === selected.level)),
      { name: 'is_compulsory', label: 'Compulsory subject', type: 'checkbox', checked: true }];
    }
    case 'learner': return [
      edit('learner'),
      { name: 'admission_number', label: 'Admission number' }, { name: 'first_name', label: 'First name' },
      { name: 'middle_name', label: 'Middle name', optional: true }, { name: 'last_name', label: 'Last name' },
      { name: 'date_of_birth', label: 'Date of birth', type: 'date', optional: true },
      { name: 'gender', label: 'Gender', optional: true }];
    case 'cohort_enrollment': return [learner, cohort];
    case 'subject_enrollment': return [learner, classSubject];
    case 'instructor_assignment': return [classSubject];
    default: return [];
  }
}

export function setupPayload(fields: Field[], values: Record<string, string>): Record<string, unknown> {
  return Object.fromEntries(fields.flatMap<[string, string | number | boolean]>(({ name, type, checked, number, options }) => {
    const value = values[name]?.trim();
    if (type === 'checkbox') {
      if (name === 'affects_learning' && values.id && !value) return [];
      return [[name, value === undefined ? Boolean(checked) : value === 'true']];
    }
    if (name === 'stream' && values.id && value === '') return [[name, '']];
    if (!value || (options && !options.some(option => String(option.value) === value))) return [];
    return [[name, number ? Number(value) : value]];
  }));
}
