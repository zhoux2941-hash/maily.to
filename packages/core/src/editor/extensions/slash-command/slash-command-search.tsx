import { BlockGroupItem, BlockItem } from '@/blocks';
import { Editor } from '@tiptap/core';
import { countBlockTypes, type PolicyDocNode } from '@maily-to/shared';
import { getBlockPolicy } from '../block-policy/block-policy';

type SlashCommandFilterOptions = {
  readonly groups: BlockGroupItem[];
  query: string;
  editor: Editor;
};

export function filterSlashCommands(options: SlashCommandFilterOptions) {
  const { groups, query, editor } = options;
  const newGroups = [...groups];
  let searchQuery = query?.toLowerCase();

  const subCommandMatch = searchQuery.match(/^([^.]+)\./);

  // so if we are inside a subcommand we need to
  // filter the commands based on the remaining search
  if (subCommandMatch) {
    const [match, subCommandId] = subCommandMatch;
    const subCommandGroup = findSubCommandGroup(groups, subCommandId);

    if (subCommandGroup) {
      // headers.something -> headers. -> something (remainingSearch)
      const remainingSearch = searchQuery.slice(match.length);
      const filteredCommands = subCommandGroup.commands.filter(
        (item) =>
          !isHiddenByPolicy(item, editor) &&
          (!remainingSearch || isCommandMatch(item, remainingSearch))
      );

      return filteredCommands.length
        ? [
            {
              ...subCommandGroup,
              commands: filteredCommands,
            },
          ]
        : [];
    }
  }

  const filteredGroups = newGroups
    .map((group) => {
      return {
        ...group,
        commands: group.commands.flatMap((item) =>
          processCommand({ item, search: searchQuery, editor })
        ),
      };
    })
    .filter((group) => group.commands.length > 0);

  return filteredGroups;
}

type SubCommandGroup = BlockItem & {
  id: string;
  commands: BlockItem[];
};

function findSubCommandGroup(
  groups: BlockGroupItem[],
  subCommandId: string
): SubCommandGroup | undefined {
  return groups
    .flatMap((group) => group.commands)
    .find(
      (item) =>
        'commands' in item &&
        item.id?.toLowerCase() === subCommandId.toLowerCase()
    ) as SubCommandGroup | undefined;
}

function containsText(text: string | undefined, search: string): boolean {
  if (!text) {
    return false;
  }

  return text.toLowerCase().includes(search.toLowerCase());
}

function isCommandMatch(item: BlockItem, search: string): boolean {
  return (
    containsText(item.title, search) ||
    containsText(item.description, search) ||
    (item.searchTerms?.some((term) => containsText(term, search)) ?? false)
  );
}

function isSubCommand(item: BlockItem): item is SubCommandGroup {
  return 'commands' in item && Array.isArray(item.commands) && !!item.id;
}

/**
 * True when the template's block policy forbids inserting this item: it inserts
 * a disabled block, or a once-only block that already exists in the document.
 * Items without a `blockType` annotation are never hidden here — the
 * filterTransaction gate still backstops every insertion path.
 */
function isHiddenByPolicy(item: BlockItem, editor: Editor): boolean {
  const { blockType } = item;
  if (!blockType) {
    return false;
  }

  const policy = getBlockPolicy(editor);
  const disabled = policy.disabled ?? [];
  const once = policy.once ?? [];
  if (disabled.length === 0 && once.length === 0) {
    return false;
  }

  const types = Array.isArray(blockType) ? blockType : [blockType];
  if (types.some((type) => disabled.includes(type))) {
    return true;
  }

  if (once.length > 0) {
    const counts = countBlockTypes(editor.getJSON() as PolicyDocNode);
    if (
      types.some((type) => once.includes(type) && (counts[type] ?? 0) >= 1)
    ) {
      return true;
    }
  }

  return false;
}

type ProcessCommandOptions = {
  item: BlockItem;
  search: string;
  editor: Editor;
};

function processCommand(options: ProcessCommandOptions): BlockItem[] {
  const { item, search, editor } = options;

  const show = item?.render?.(editor);
  if (show === null) {
    return [];
  }

  if (isHiddenByPolicy(item, editor)) {
    return [];
  }

  const isSearching = search.length > 0;
  if (isSubCommand(item)) {
    // if we are not searching, we want to return a navigable command
    // that will navigate to the group so that we can navigate into it
    // using the arrow keys / enter key
    // @ts-expect-error
    const navigableCommand: BlockItem = {
      ...item,
      command: (options) => {
        const { editor, range } = options;
        editor.chain().focus().insertContentAt(range, `/${item.id}.`).run();
      },
    };

    // first check if the item matches the search
    const matched = isCommandMatch(navigableCommand, search);
    if (matched) {
      return [navigableCommand];
    }

    // so the main command does not match the search
    // we need to check if any of the commands match the search
    // if they do, we return the commands instead of the main command
    const hasMatchingCommands =
      navigableCommand?.commands?.some((command) =>
        isCommandMatch(command, search)
      ) ?? false;

    if (!hasMatchingCommands) {
      return [];
    }

    return (navigableCommand?.commands ?? []).filter(
      (command) => !isHiddenByPolicy(command, editor)
    );
  }

  return !isSearching || isCommandMatch(item, search) ? [item] : [];
}
