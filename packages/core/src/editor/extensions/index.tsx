import type { BlockPolicy } from '@maily-to/shared';
import { VariableExtension } from '@/extensions';
import { AnyExtension } from '@tiptap/core';
import { HTMLCodeBlockExtension } from '../nodes/html/html';
import { InlineImageExtension } from '../nodes/inline-image/inline-image';
import { getVariableSuggestions } from '../nodes/variable/variable-suggestions';
import { MailyContextType } from '../provider';
import { MailyKit } from './maily-kit';
import { PlaceholderExtension } from './placeholder';
import { SlashCommandExtension } from './slash-command/slash-command';
import { getSlashCommandSuggestions } from './slash-command/slash-command-view';
import { SelectionExtension } from './selection/selection';
import { BlockPolicyExtension } from '../plugins/block-policy/block-policy-plugin';

type ExtensionsProps = Partial<MailyContextType> & {
  extensions?: AnyExtension[];
  blockPolicy?: BlockPolicy;
};

export function extensions(props: ExtensionsProps) {
  const { blocks, blockPolicy, extensions = [] } = props;

  const defaultExtensions = [
    MailyKit,
    SlashCommandExtension.configure({
      suggestion: getSlashCommandSuggestions(blocks, blockPolicy),
    }),
    VariableExtension.configure({
      suggestion: getVariableSuggestions(),
    }),
    HTMLCodeBlockExtension,
    InlineImageExtension,
    PlaceholderExtension,
    SelectionExtension,
    BlockPolicyExtension.configure({
      blockPolicy,
    }),
  ].filter((ext) => {
    return !extensions.some((e) => e.name === ext.name);
  });

  return [...defaultExtensions, ...extensions];
}
