import { useState } from 'react';
import { TypeIcon, ChevronDownIcon, ChevronRightIcon } from 'lucide-react';
import type { PlainTextStrategy } from '~/lib/locale-boundary';

type PlainTextStrategyEditorProps = {
  strategy: PlainTextStrategy | null;
  onChange: (strategy: PlainTextStrategy | null) => void;
};

export function PlainTextStrategyEditor(props: PlainTextStrategyEditorProps) {
  const { strategy, onChange } = props;
  const [expanded, setExpanded] = useState(false);

  const s: PlainTextStrategy = strategy || {};

  const update = (patch: Partial<PlainTextStrategy>) => {
    onChange({ ...s, ...patch });
  };

  const hasCustom =
    s.lineBreak ||
    s.separator ||
    s.cjkFormatting ||
    s.listBullet ||
    s.maxWidth;

  return (
    <div className="rounded-lg border border-gray-200 bg-white">
      <button
        className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <TypeIcon className="size-3.5 text-gray-500" />
          <span>Plain Text Strategy</span>
          {hasCustom && (
            <span className="rounded bg-blue-100 px-1 py-0.5 text-[10px] text-blue-700">
              custom
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronDownIcon className="size-3.5 text-gray-400" />
        ) : (
          <ChevronRightIcon className="size-3.5 text-gray-400" />
        )}
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-gray-200 p-3">
          <p className="text-[10px] text-gray-500">
            Configure how plain text output is formatted for this locale.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-0.5 block text-[10px] text-gray-500">
                Line Break
              </label>
              <input
                className="w-full rounded border border-gray-200 px-2 py-1 font-mono text-xs"
                placeholder="\\n"
                value={s.lineBreak || ''}
                onChange={(e) =>
                  update({ lineBreak: e.target.value || undefined })
                }
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[10px] text-gray-500">
                Separator
              </label>
              <input
                className="w-full rounded border border-gray-200 px-2 py-1 font-mono text-xs"
                placeholder="---"
                value={s.separator || ''}
                onChange={(e) =>
                  update({ separator: e.target.value || undefined })
                }
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[10px] text-gray-500">
                List Bullet
              </label>
              <input
                className="w-full rounded border border-gray-200 px-2 py-1 font-mono text-xs"
                placeholder="-"
                value={s.listBullet || ''}
                onChange={(e) =>
                  update({ listBullet: e.target.value || undefined })
                }
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[10px] text-gray-500">
                Max Width (0 = no wrap)
              </label>
              <input
                className="w-full rounded border border-gray-200 px-2 py-1 text-xs"
                type="number"
                min={0}
                placeholder="0"
                value={s.maxWidth ?? ''}
                onChange={(e) =>
                  update({
                    maxWidth: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={s.cjkFormatting || false}
              onChange={(e) =>
                update({ cjkFormatting: e.target.checked || undefined })
              }
            />
            <span>CJK Formatting (remove spaces between CJK characters)</span>
          </label>

          {hasCustom && (
            <button
              className="text-xs text-gray-500 underline hover:text-black"
              onClick={() => onChange(null)}
            >
              Reset to defaults
            </button>
          )}
        </div>
      )}
    </div>
  );
}
