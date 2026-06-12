import { useState } from 'react';
import {
  ChevronDownIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from './ui/popover';
import type { TestProfile, PayloadSchema } from '~/lib/payload-schema';
import { createEmptyProfile } from '~/lib/payload-schema';
import { ProfileEditorDialog } from './profile-editor-dialog';

type ProfileManagerProps = {
  profiles: TestProfile[];
  activeProfile: TestProfile | null;
  schema: PayloadSchema;
  onProfilesChange: (profiles: TestProfile[]) => void;
};

export function ProfileManager(props: ProfileManagerProps) {
  const { profiles, activeProfile, schema, onProfilesChange } = props;

  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<TestProfile | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  function handleSelectProfile(id: string) {
    const updated = profiles.map((p) => ({
      ...p,
      isActive: p.id === id,
    }));
    onProfilesChange(updated);
    setIsPopoverOpen(false);
  }

  function handleAddProfile() {
    const newProfile = createEmptyProfile(
      `Profile ${profiles.length + 1}`
    );
    const updated = [
      ...profiles.map((p) => ({ ...p, isActive: false })),
      newProfile,
    ];
    onProfilesChange(updated);
    setEditingProfile(newProfile);
    setIsPopoverOpen(false);
  }

  function handleDeleteProfile(id: string) {
    if (profiles.length <= 1) return;
    const updated = profiles.filter((p) => p.id !== id);
    // If we deleted the active one, activate the first
    if (updated.every((p) => !p.isActive)) {
      updated[0] = { ...updated[0], isActive: true };
    }
    onProfilesChange(updated);
  }

  function handleStartRename(profile: TestProfile) {
    setRenamingId(profile.id);
    setRenameValue(profile.name);
  }

  function handleFinishRename() {
    if (!renamingId) return;
    const trimmed = renameValue.trim();
    if (trimmed) {
      const updated = profiles.map((p) =>
        p.id === renamingId ? { ...p, name: trimmed } : p
      );
      onProfilesChange(updated);
    }
    setRenamingId(null);
    setRenameValue('');
  }

  function handleEditProfile(profile: TestProfile) {
    setEditingProfile(profile);
    setIsPopoverOpen(false);
  }

  function handleEditorSave(updatedProfile: TestProfile) {
    const updated = profiles.map((p) =>
      p.id === updatedProfile.id ? updatedProfile : p
    );
    onProfilesChange(updated);
    setEditingProfile(null);
  }

  return (
    <>
      <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
        <PopoverTrigger
          className="flex min-h-[28px] cursor-pointer items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-sm text-gray-700 hover:bg-gray-50"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <span className="max-w-[100px] truncate">
            {activeProfile?.name || 'No Profile'}
          </span>
          <ChevronDownIcon className="size-3 shrink-0 text-gray-400" />
        </PopoverTrigger>

        <PopoverContent
          className="w-64 p-2"
          align="start"
          side="bottom"
        >
          <div className="space-y-0.5">
            {profiles.map((profile) => (
              <div
                key={profile.id}
                className="flex items-center gap-1 rounded px-1.5 py-1 hover:bg-gray-50"
              >
                {renamingId === profile.id ? (
                  <input
                    className="h-5 w-full rounded border border-gray-300 px-1 text-xs focus:outline-none focus:ring-1 focus:ring-gray-400"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleFinishRename();
                      if (e.key === 'Escape') {
                        setRenamingId(null);
                        setRenameValue('');
                      }
                    }}
                    onBlur={handleFinishRename}
                    autoFocus
                  />
                ) : (
                  <>
                    <button
                      className="flex flex-1 items-center gap-1.5 overflow-hidden text-left"
                      onClick={() => handleSelectProfile(profile.id)}
                    >
                      <span
                        className={`size-2 shrink-0 rounded-full border ${
                          profile.isActive
                            ? 'border-black bg-black'
                            : 'border-gray-300 bg-white'
                        }`}
                      />
                      <span className="truncate text-sm">
                        {profile.name}
                      </span>
                    </button>
                    <button
                      className="shrink-0 rounded p-0.5 text-gray-400 hover:text-gray-600"
                      onClick={() => handleEditProfile(profile)}
                      title="Edit profile values"
                    >
                      <PencilIcon className="size-3" />
                    </button>
                    <button
                      className="shrink-0 rounded p-0.5 text-gray-400 hover:text-red-500 disabled:opacity-30"
                      onClick={() => handleDeleteProfile(profile.id)}
                      disabled={profiles.length <= 1}
                      title="Delete profile"
                    >
                      <Trash2Icon className="size-3" />
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="mt-1.5 border-t border-gray-100 pt-1.5">
            <button
              className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-sm text-gray-600 hover:bg-gray-50"
              onClick={handleAddProfile}
            >
              <PlusIcon className="size-3.5" />
              New Profile
            </button>
          </div>
        </PopoverContent>
      </Popover>

      {editingProfile && (
        <ProfileEditorDialog
          profile={editingProfile}
          schema={schema}
          onSave={handleEditorSave}
          onClose={() => setEditingProfile(null)}
        />
      )}
    </>
  );
}
