import { Input } from '@/app/components/ui/Input';

type DateField = 'start_date' | 'end_date';

export function AcademicDateFields({ values, onChange, error }: {
  values: Partial<Record<DateField, string>>;
  onChange: (field: DateField, value: string) => void;
  error: (field: DateField) => string | undefined;
}) {
  return <div className="grid grid-cols-2 gap-4">
    <Input label="Start Date" type="date" value={values.start_date ?? ''} max={values.end_date || undefined}
      onChange={event => onChange('start_date', event.target.value)} error={error('start_date')} required />
    <Input label="End Date" type="date" value={values.end_date ?? ''} min={values.start_date || undefined}
      onChange={event => onChange('end_date', event.target.value)} error={error('end_date')} required />
  </div>;
}
