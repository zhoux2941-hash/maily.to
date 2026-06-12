import { cn } from '~/lib/classname';
import type { Dataset } from '~/types/dataset';

/**
 * Small dataset picker shared by the toolbar, the preview dialog and the send
 * dialog. The first option is an explicit "No data" entry that maps to a `null`
 * selection (render with an empty payload), so a data-less render is always a
 * deliberate choice rather than an accident.
 */

const EMPTY_VALUE = '';

type DatasetSelectProps = {
  datasets: Dataset[];
  value: string | null;
  onChange: (id: string | null) => void;
  id?: string;
  className?: string;
  'aria-label'?: string;
};

export function DatasetSelect(props: DatasetSelectProps) {
  const { datasets, value, onChange, id, className, ...rest } = props;

  return (
    <select
      id={id}
      className={cn(
        'h-8 max-w-[200px] rounded-md border border-gray-200 bg-white px-2 py-1 text-sm text-black focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-600 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      value={value ?? EMPTY_VALUE}
      onChange={(event) => {
        const next = event.target.value;
        onChange(next === EMPTY_VALUE ? null : next);
      }}
      {...rest}
    >
      <option value={EMPTY_VALUE}>No data (empty payload)</option>
      {datasets.map((dataset) => (
        <option key={dataset.id} value={dataset.id}>
          {dataset.name || 'Untitled dataset'}
        </option>
      ))}
    </select>
  );
}
