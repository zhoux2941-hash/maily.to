import { z } from 'zod';

/**
 * A single named set of test data for a template. `variables` holds top-level
 * variable values; `payload` holds top-level `repeat` arrays and `show if`
 * booleans (plus any nested per-item objects). The split mirrors how the
 * renderer resolves values: `setVariableValues` vs `setPayloadValues`.
 */
export const templateTestProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  variables: z.record(z.string()),
  payload: z.record(z.any()),
});

/**
 * The full value persisted in `mails.test_profiles`. `activeId` is the profile
 * the editor currently has selected (consumed by preview / copy / send).
 */
export const testProfilesSchema = z.object({
  profiles: z.array(templateTestProfileSchema),
  activeId: z.string().optional(),
});

export type TemplateTestProfile = z.infer<typeof templateTestProfileSchema>;
export type TestProfilesData = z.infer<typeof testProfilesSchema>;

/**
 * Coerce an unknown stored value (e.g. `null` for templates created before this
 * column existed, or a malformed blob) into a valid, empty-by-default shape.
 */
export function normalizeTestProfiles(raw: unknown): TestProfilesData {
  const parsed = testProfilesSchema.safeParse(raw);
  if (parsed.success) {
    return parsed.data;
  }

  return { profiles: [], activeId: undefined };
}

/** Look up the active profile, falling back to the first one if any exist. */
export function getActiveProfile(
  data: TestProfilesData
): TemplateTestProfile | undefined {
  if (data.activeId) {
    const match = data.profiles.find((profile) => profile.id === data.activeId);
    if (match) {
      return match;
    }
  }

  return data.profiles[0];
}
