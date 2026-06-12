import { useState } from 'react';
import { PlusIcon, Trash2Icon, AlertCircleIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Button } from './ui/button';
import type { TestProfile, PayloadSchema } from '~/lib/payload-schema';

type ProfileEditorDialogProps = {
  profile: TestProfile;
  schema: PayloadSchema;
  onSave: (profile: TestProfile) => void;
  onClose: () => void;
};

export function ProfileEditorDialog(props: ProfileEditorDialogProps) {
  const { profile, schema, onSave, onClose } = props;

  const [name, setName] = useState(profile.name);
  const [values, setValues] = useState<Record<string, unknown>>(
    () => ({ ...profile.payloadValues })
  );
  const [repeatErrors, setRepeatErrors] = useState<Record<string, string>>({});

  // Collect variable refs grouped by unique name (take first occurrence for display)
  const variableMap = new Map<string, { fallback: string | null; required: boolean }>();
  for (const v of schema.variables) {
    if (!variableMap.has(v.name)) {
      variableMap.set(v.name, { fallback: v.fallback, required: v.required });
    }
  }

  function handleVariableChange(varName: string, value: string) {
    setValues((prev) => ({ ...prev, [varName]: value }));
  }

  function handleShowIfChange(key: string, value: boolean) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function handleRepeatJsonChange(eachKey: string, jsonText: string) {
    try {
      const parsed = JSON.parse(jsonText);
      if (!Array.isArray(parsed)) {
        setRepeatErrors((prev) => ({
          ...prev,
          [eachKey]: 'Value must be a JSON array',
        }));
        return;
      }
      setRepeatErrors((prev) => {
        const next = { ...prev };
        delete next[eachKey];
        return next;
      });
      setValues((prev) => ({ ...prev, [eachKey]: parsed }));
    } catch {
      setRepeatErrors((prev) => ({
        ...prev,
        [eachKey]: 'Invalid JSON',
      }));
    }
  }

  function handleSave() {
    const trimmedName = name.trim() || 'Untitled';
    onSave({
      ...profile,
      name: trimmedName,
      payloadValues: values,
    });
  }

  const hasVariables = variableMap.size > 0;
  const hasShowIfKeys = schema.uniqueShowIfKeys.length > 0;
  const hasRepeats = schema.uniqueRepeatKeys.length > 0;
  const hasNoFields = !hasVariables && !hasShowIfKeys && !hasRepeats;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Test Profile</DialogTitle>
          <DialogDescription>
            Fill in test values for variables, conditionals, and repeat arrays
            used in this template.
          </DialogDescription>
        </DialogHeader>

        {/* Profile name */}
        <div className="space-y-1.5">
          <Label htmlFor="profile-name">Profile Name</Label>
          <Input
            id="profile-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Default, Production, Empty"
          />
        </div>

        {hasNoFields && (
          <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
            <p>
              No variables, conditionals, or repeat blocks found in the
              template. Add some to your email to configure test values.
            </p>
          </div>
        )}

        {/* Variables Section */}
        {hasVariables && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-900">
              Variables
            </h3>
            <div className="space-y-2">
              {Array.from(variableMap.entries()).map(
                ([varName, { fallback, required }]) => (
                  <div key={varName} className="space-y-1">
                    <Label
                      htmlFor={`var-${varName}`}
                      className="flex items-center gap-1 font-normal"
                    >
                      <code className="rounded bg-gray-100 px-1 text-xs">
                        {varName}
                      </code>
                      {required && (
                        <span className="text-xs text-red-400">*</span>
                      )}
                    </Label>
                    <Input
                      id={`var-${varName}`}
                      value={(values[varName] as string) || ''}
                      onChange={(e) =>
                        handleVariableChange(varName, e.target.value)
                      }
                      placeholder={fallback || `Value for ${varName}`}
                    />
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {/* Conditionals (showIfKey) Section */}
        {hasShowIfKeys && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-900">
              Conditional Visibility
            </h3>
            <p className="text-xs text-gray-500">
              Toggle whether sections with these conditions should be visible.
            </p>
            <div className="space-y-2">
              {schema.uniqueShowIfKeys.map((key) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
                >
                  <div className="flex items-center gap-2">
                    <code className="rounded bg-gray-100 px-1 text-xs">
                      {key}
                    </code>
                  </div>
                  <input
                    type="checkbox"
                    checked={!!values[key]}
                    onChange={(e) =>
                      handleShowIfChange(key, e.target.checked)
                    }
                    className="size-4 rounded border-gray-300"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Repeat Arrays Section */}
        {hasRepeats && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-900">
              Repeat Arrays
            </h3>
            <p className="text-xs text-gray-500">
              Provide JSON arrays for repeat (each) blocks. Each item becomes
              one iteration.
            </p>
            <div className="space-y-3">
              {schema.uniqueRepeatKeys.map((eachKey) => {
                const currentValue = values[eachKey];
                const jsonText =
                  currentValue !== undefined
                    ? JSON.stringify(currentValue, null, 2)
                    : '';
                const error = repeatErrors[eachKey];

                return (
                  <div key={eachKey} className="space-y-1">
                    <Label className="font-normal">
                      <code className="rounded bg-gray-100 px-1 text-xs">
                        {eachKey}
                      </code>
                    </Label>
                    <textarea
                      className={`w-full rounded-md border px-3 py-2 font-mono text-xs ${
                        error
                          ? 'border-red-300 focus:ring-red-400'
                          : 'border-gray-200 focus:ring-gray-600'
                      } min-h-[80px] focus:outline-none focus:ring-1`}
                      value={jsonText}
                      onChange={(e) =>
                        handleRepeatJsonChange(eachKey, e.target.value)
                      }
                      placeholder={`[\n  { "name": "Item 1" },\n  { "name": "Item 2" }\n]`}
                    />
                    {error && (
                      <p className="text-xs text-red-500">{error}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave}>
            Save Profile
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
