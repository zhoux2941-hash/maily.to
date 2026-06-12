import { cn } from '@/editor/utils/classname';
import { isTextSelected } from '@/editor/utils/is-text-selected';
import { BubbleMenu, findChildren } from '@tiptap/react';
import {
  InfoIcon,
  SettingsIcon,
  InfinityIcon,
} from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { sticky } from 'tippy.js';
import { getRenderContainer } from '../../utils/get-render-container';
import { ShowPopover } from '../show-popover';
import { EditorBubbleMenuProps } from '../text-menu/text-bubble-menu';
import { Divider } from '../ui/divider';
import { InputAutocomplete } from '../ui/input-autocomplete';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';
import { Select } from '../ui/select';
import { useRepeatState } from './use-repeat-state';
import { getClosestNodeByName } from '@/editor/utils/columns';
import { processVariables } from '@/editor/utils/variable';
import { useVariableOptions } from '@/editor/utils/node-options';
import { AUTOCOMPLETE_PASSWORD_MANAGERS_OFF } from '@/editor/utils/constants';

const ITEM_ALIAS_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export function RepeatBubbleMenu(props: EditorBubbleMenuProps) {
  const { appendTo, editor } = props;
  if (!editor) {
    return null;
  }

  const state = useRepeatState(editor);

  const getReferenceClientRect = useCallback(() => {
    const renderContainer = getRenderContainer(editor!, 'repeat');
    const rect =
      renderContainer?.getBoundingClientRect() ||
      new DOMRect(-1000, -1000, 0, 0);

    return rect;
  }, [editor]);

  const bubbleMenuProps: EditorBubbleMenuProps = {
    ...props,
    ...(appendTo ? { appendTo: appendTo.current } : {}),
    shouldShow: ({ editor }) => {
      const activeForNode = getClosestNodeByName(editor, 'repeat');
      const sectionNodeChildren = activeForNode
        ? findChildren(activeForNode?.node, (node) => {
            return node.type.name === 'section';
          })?.[0]
        : null;
      const hasActiveSectionNodeChildren =
        sectionNodeChildren && editor.isActive('section');

      if (
        isTextSelected(editor) ||
        hasActiveSectionNodeChildren ||
        !editor.isEditable
      ) {
        return false;
      }

      return editor.isActive('repeat');
    },
    tippyOptions: {
      offset: [0, 8],
      popperOptions: {
        modifiers: [{ name: 'flip', enabled: false }],
      },
      getReferenceClientRect,
      appendTo: () => appendTo?.current,
      plugins: [sticky],
      sticky: 'popper',
      maxWidth: 'auto',
    },
    pluginKey: 'repeatBubbleMenu',
  };

  const opts = useVariableOptions(editor);
  const variables = opts?.variables;
  const renderVariable = opts?.renderVariable;
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUpdatingKey, setIsUpdatingKey] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const eachKey = state?.each || '';
  const autoCompleteOptions = useMemo(() => {
    return processVariables(variables, {
      query: eachKey || '',
      editor,
      from: 'repeat-variable',
    }).map((variable) => variable.name);
  }, [variables, eachKey, editor]);

  const isValidEachKey = eachKey;

  const itemAlias = state?.itemAlias || '';
  const isValidAlias = !itemAlias || ITEM_ALIAS_REGEX.test(itemAlias);
  const fallbackMode = state?.fallbackMode || 'nothing';
  const maxCount = state?.maxCount ?? null;

  return (
    <BubbleMenu
      {...bubbleMenuProps}
      className="mly:flex mly:flex-col mly:rounded-lg mly:border mly:border-gray-200 mly:bg-white mly:p-0.5 mly:shadow-md"
    >
      <TooltipProvider>
        {/* Row 1: Each key + Show If + Settings toggle */}
        <div className="mly:flex mly:items-center mly:gap-1.5 mly:px-1.5 mly:text-sm mly:leading-none">
          <div className="mly:flex mly:items-center mly:gap-1.5">
            Repeat
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon
                  className={cn('mly:size-3 mly:stroke-[2.5] mly:text-gray-500')}
                />
              </TooltipTrigger>
              <TooltipContent
                sideOffset={14}
                className="mly:max-w-[260px]"
                align="start"
              >
                Ensure the selected variable is iterable, such as an array of
                objects.
              </TooltipContent>
            </Tooltip>
          </div>
          {!isUpdatingKey && (
            <button
              onClick={() => {
                setIsUpdatingKey(true);
                setTimeout(() => {
                  inputRef.current?.focus();
                }, 0);
              }}
            >
              {renderVariable({
                variable: {
                  name: state?.each,
                  valid: isValidEachKey,
                },
                fallback: '',
                from: 'bubble-variable',
                editor,
              })}
            </button>
          )}
          {isUpdatingKey && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setIsUpdatingKey(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsUpdatingKey(false);
                }
              }}
            >
              <InputAutocomplete
                editor={editor}
                placeholder="ie. payload.items"
                value={state?.each || ''}
                onValueChange={(value) => {
                  editor.commands.updateRepeat({
                    each: value,
                  });
                }}
                onOutsideClick={() => {
                  setIsUpdatingKey(false);
                }}
                onSelectOption={(value) => {
                  editor.commands.updateRepeat({
                    each: value,
                  });
                  setIsUpdatingKey(false);
                }}
                autoCompleteOptions={autoCompleteOptions}
                ref={inputRef}
              />
            </form>
          )}

          <Divider />
          <ShowPopover
            showIfKey={state.currentShowIfKey}
            onShowIfKeyValueChange={(value) => {
              editor.commands.updateRepeat({
                showIfKey: value,
              });
            }}
            editor={editor}
          />
          <Divider />
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setShowSettings((v) => !v)}
                className={cn(
                  'mly:flex mly:items-center mly:rounded-md mly:p-1 mly:transition-colors mly:hover:bg-soft-gray',
                  showSettings && 'mly:bg-soft-gray'
                )}
              >
                <SettingsIcon className="mly:size-3.5 mly:stroke-[2.5] mly:text-gray-600" />
              </button>
            </TooltipTrigger>
            <TooltipContent sideOffset={8}>Data mapping settings</TooltipContent>
          </Tooltip>
        </div>

        {/* Row 2: Settings panel (collapsible) */}
        {showSettings && (
          <div className="mly:flex mly:flex-col mly:gap-2 mly:border-t mly:border-gray-100 mly:p-2">
            {/* Item alias */}
            <div className="mly:flex mly:items-center mly:gap-2">
              <label className="mly:w-20 mly:shrink-0 mly:text-xs mly:text-gray-500">
                Item alias
              </label>
              <input
                {...AUTOCOMPLETE_PASSWORD_MANAGERS_OFF}
                type="text"
                placeholder="e.g. item"
                value={itemAlias}
                onChange={(e) => {
                  const value = e.target.value;
                  editor.commands.updateRepeat({ itemAlias: value });
                }}
                className={cn(
                  'mly:h-7 mly:w-28 mly:rounded-md mly:border mly:border-gray-200 mly:px-2 mly:text-xs mly:outline-hidden mly:focus-visible:ring-2 mly:focus-visible:ring-gray-400',
                  !isValidAlias && 'mly:border-red-400 mly:text-red-600'
                )}
              />
              {itemAlias && !isValidAlias && (
                <span className="mly:text-xs mly:text-red-500">
                  Must be a valid identifier
                </span>
              )}
              <Tooltip>
                <TooltipTrigger>
                  <InfoIcon className="mly:size-3 mly:stroke-[2.5] mly:text-gray-400" />
                </TooltipTrigger>
                <TooltipContent sideOffset={8} className="mly:max-w-[220px]">
                  Use this alias to reference item properties as{' '}
                  <code className="mly:rounded mly:bg-gray-100 mly:px-1 mly:text-[10px]">
                    alias.field
                  </code>{' '}
                  in variables.
                </TooltipContent>
              </Tooltip>
            </div>

            {/* Max count */}
            <div className="mly:flex mly:items-center mly:gap-2">
              <label className="mly:w-20 mly:shrink-0 mly:text-xs mly:text-gray-500">
                Max count
              </label>
              <div className="mly:flex mly:items-center mly:gap-1">
                <input
                  {...AUTOCOMPLETE_PASSWORD_MANAGERS_OFF}
                  type="number"
                  min={1}
                  placeholder="∞"
                  value={maxCount ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const value =
                      raw === '' ? null : Math.max(1, parseInt(raw, 10) || 1);
                    editor.commands.updateRepeat({ maxCount: value });
                  }}
                  className="hide-number-controls mly:h-7 mly:w-16 mly:rounded-md mly:border mly:border-gray-200 mly:px-2 mly:text-center mly:text-xs mly:tabular-nums mly:outline-hidden mly:focus-visible:ring-2 mly:focus-visible:ring-gray-400"
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => {
                        editor.commands.updateRepeat({ maxCount: null });
                      }}
                      className={cn(
                        'mly:flex mly:items-center mly:rounded-md mly:p-1 mly:transition-colors mly:hover:bg-soft-gray',
                        maxCount === null && 'mly:bg-soft-gray'
                      )}
                    >
                      <InfinityIcon className="mly:size-3.5 mly:stroke-[2.5] mly:text-gray-500" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent sideOffset={8}>Unlimited</TooltipContent>
                </Tooltip>
              </div>
            </div>

            {/* Fallback mode */}
            <div className="mly:flex mly:items-center mly:gap-2">
              <label className="mly:w-20 mly:shrink-0 mly:text-xs mly:text-gray-500">
                On empty
              </label>
              <Select
                label="Fallback mode"
                value={fallbackMode}
                onValueChange={(value) => {
                  editor.commands.updateRepeat({
                    fallbackMode: value as 'nothing' | 'placeholder',
                  });

                  // Auto-insert emptyFallback child when switching to placeholder
                  if (value === 'placeholder') {
                    const repeatNodePos = editor.state.selection.$from.before(
                      editor.state.selection.$from.depth
                    );
                    const repeatNode = editor.state.doc.nodeAt(repeatNodePos);
                    if (repeatNode) {
                      const hasEmptyFallback =
                        repeatNode.content?.content?.some(
                          (child: any) => child.type.name === 'emptyFallback'
                        ) ?? false;
                      if (!hasEmptyFallback) {
                        const endPos = repeatNodePos + repeatNode.nodeSize - 1;
                        editor.commands.insertContentAt(endPos, {
                          type: 'emptyFallback',
                          content: [
                            {
                              type: 'paragraph',
                              content: [{ type: 'text', text: 'No items to display.' }],
                            },
                          ],
                        });
                      }
                    }
                  }
                }}
                options={[
                  { value: 'nothing', label: 'Render nothing' },
                  { value: 'placeholder', label: 'Show placeholder' },
                ]}
              />
            </div>
          </div>
        )}
      </TooltipProvider>
    </BubbleMenu>
  );
}
