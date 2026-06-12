import { useState } from 'react';
import { DatabaseIcon, PlusIcon, Trash2Icon, ChevronDownIcon, ChevronRightIcon } from 'lucide-react';
import { cn } from '~/lib/classname';
import type { SceneDataset } from '~/lib/locale-boundary';

type SceneDatasetsEditorProps = {
  sceneDatasets: Record<string, SceneDataset>;
  onChange: (datasets: Record<string, SceneDataset>) => void;
};

export function SceneDatasetsEditor(props: SceneDatasetsEditorProps) {
  const { sceneDatasets, onChange } = props;
  const [expanded, setExpanded] = useState(false);
  const [newSceneName, setNewSceneName] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);

  const entries = Object.entries(sceneDatasets);

  const handleAddScene = () => {
    const name = newSceneName.trim();
    if (!name || sceneDatasets[name]) return;

    onChange({
      ...sceneDatasets,
      [name]: { label: name, payload: {} },
    });
    setNewSceneName('');
    setEditingKey(name);
  };

  const handleRemoveScene = (key: string) => {
    const updated = { ...sceneDatasets };
    delete updated[key];
    onChange(updated);
    if (editingKey === key) setEditingKey(null);
  };

  const handleUpdateScene = (
    key: string,
    field: 'label' | 'payload',
    value: string | Record<string, unknown>
  ) => {
    onChange({
      ...sceneDatasets,
      [key]: { ...sceneDatasets[key], [field]: value },
    });
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-white">
      <button
        className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <DatabaseIcon className="size-3.5 text-gray-500" />
          <span>Scene Datasets</span>
          <span className="text-gray-400">({entries.length})</span>
        </div>
        {expanded ? (
          <ChevronDownIcon className="size-3.5 text-gray-400" />
        ) : (
          <ChevronRightIcon className="size-3.5 text-gray-400" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-gray-200 p-3">
          {entries.length === 0 && (
            <p className="mb-2 text-xs text-gray-500">
              No scene datasets. Add one to provide preview data in this locale.
            </p>
          )}

          {entries.map(([key, scene]) => (
            <div
              key={key}
              className={cn(
                'mb-2 rounded-md border',
                editingKey === key ? 'border-black' : 'border-gray-200'
              )}
            >
              <div className="flex items-center justify-between border-b border-gray-100 px-2 py-1.5">
                <button
                  className="flex items-center gap-1.5 text-xs font-medium"
                  onClick={() =>
                    setEditingKey(editingKey === key ? null : key)
                  }
                >
                  {editingKey === key ? (
                    <ChevronDownIcon className="size-3" />
                  ) : (
                    <ChevronRightIcon className="size-3" />
                  )}
                  {scene.label || key}
                </button>
                <button
                  className="text-gray-400 hover:text-red-500"
                  onClick={() => handleRemoveScene(key)}
                >
                  <Trash2Icon className="size-3" />
                </button>
              </div>

              {editingKey === key && (
                <div className="space-y-2 p-2">
                  <div>
                    <label className="mb-0.5 block text-[10px] text-gray-500">
                      Label
                    </label>
                    <input
                      className="w-full rounded border border-gray-200 px-2 py-1 text-xs"
                      value={scene.label}
                      onChange={(e) =>
                        handleUpdateScene(key, 'label', e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px] text-gray-500">
                      Payload (JSON)
                    </label>
                    <textarea
                      className="w-full rounded border border-gray-200 px-2 py-1 font-mono text-[10px]"
                      rows={4}
                      value={JSON.stringify(scene.payload, null, 2)}
                      onChange={(e) => {
                        try {
                          handleUpdateScene(
                            key,
                            'payload',
                            JSON.parse(e.target.value)
                          );
                        } catch {
                          // ignore invalid JSON during editing
                        }
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          ))}

          <div className="flex gap-1">
            <input
              className="flex-1 rounded-md border border-gray-200 px-2 py-1 text-xs"
              placeholder="Scene name"
              value={newSceneName}
              onChange={(e) => setNewSceneName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddScene();
              }}
            />
            <button
              className="flex items-center gap-1 rounded-md bg-black px-2 py-1 text-xs text-white disabled:opacity-50"
              disabled={!newSceneName.trim() || !!sceneDatasets[newSceneName.trim()]}
              onClick={handleAddScene}
            >
              <PlusIcon className="size-3" />
              Add
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
