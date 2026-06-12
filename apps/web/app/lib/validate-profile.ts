import type {
  PayloadSchema,
  TestProfile,
  NodeValidationError,
} from './payload-schema';

/**
 * Validate a test profile against an extracted payload schema.
 *
 * - `requiredOnly: true` → only emit errors for required variables (used by Send)
 * - `requiredOnly: false` → also emit warnings for optional missing values (used by Preview/Copy)
 */
export function validateProfile(
  schema: PayloadSchema,
  profile: TestProfile | null,
  options: { requiredOnly?: boolean } = {}
): NodeValidationError[] {
  const errors: NodeValidationError[] = [];
  const { requiredOnly = false } = options;
  const values = profile?.payloadValues || {};

  // 1. Check variables
  for (const varRef of schema.variables) {
    if (requiredOnly && !varRef.required) continue;

    const value = values[varRef.name];
    const hasValue =
      value !== undefined &&
      value !== null &&
      value !== '' &&
      !(typeof value === 'string' && value.trim() === '');

    if (!hasValue && !varRef.fallback) {
      errors.push({
        severity: varRef.required ? 'error' : 'warning',
        message: varRef.required
          ? `Required variable "${varRef.name}" has no value and no fallback`
          : `Variable "${varRef.name}" has no test value (will render as placeholder)`,
        key: varRef.name,
        nodeType: varRef.nodeType,
        nodeIndex: varRef.nodeIndex,
      });
    }
  }

  // 2. Check repeat arrays
  for (const repeatRef of schema.repeats) {
    const value = values[repeatRef.eachKey];
    if (value === undefined || value === null) {
      errors.push({
        severity: 'warning',
        message: `Repeat "${repeatRef.eachKey}" has no array (will render 0 items)`,
        key: repeatRef.eachKey,
        nodeType: 'repeat',
        nodeIndex: repeatRef.nodeIndex,
      });
    } else if (!Array.isArray(value)) {
      errors.push({
        severity: 'error',
        message: `Repeat "${repeatRef.eachKey}" must be an array, got ${typeof value}`,
        key: repeatRef.eachKey,
        nodeType: 'repeat',
        nodeIndex: repeatRef.nodeIndex,
      });
    }
  }

  // 3. Check showIf conditionals
  for (const showIfRef of schema.showIfKeys) {
    const value = values[showIfRef.key];
    if (value === undefined || value === null) {
      errors.push({
        severity: 'warning',
        message: `Conditional "${showIfRef.key}" on ${showIfRef.nodeType} has no value (section will be hidden)`,
        key: showIfRef.key,
        nodeType: showIfRef.nodeType,
        nodeIndex: showIfRef.nodeIndex,
      });
    }
  }

  return errors;
}
