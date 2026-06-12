import { z } from 'zod';

// ─── Extracted Schema Types ───

export type VariableUsage =
  | 'text'
  | 'url'
  | 'src'
  | 'text-variable'
  | 'external-link';

export interface VariableRef {
  name: string;
  fallback: string | null;
  required: boolean;
  nodeType: string;
  nodeIndex: number;
  usage: VariableUsage;
}

export interface RepeatRef {
  eachKey: string;
  nodeIndex: number;
}

export interface ShowIfRef {
  key: string;
  nodeType: string;
  nodeIndex: number;
}

export interface PayloadSchema {
  variables: VariableRef[];
  repeats: RepeatRef[];
  showIfKeys: ShowIfRef[];
  uniqueVariableNames: string[];
  uniqueRepeatKeys: string[];
  uniqueShowIfKeys: string[];
}

// ─── Profile Types ───

export interface ProfilePayloadValues {
  [key: string]:
    | string
    | boolean
    | number
    | ProfilePayloadValues[]
    | Record<string, unknown>;
}

export interface TestProfile {
  id: string;
  name: string;
  payloadValues: ProfilePayloadValues;
  isActive: boolean;
}

// ─── Validation Types ───

export type ValidationSeverity = 'error' | 'warning';

export interface NodeValidationError {
  severity: ValidationSeverity;
  message: string;
  key: string;
  nodeType: string;
  nodeIndex: number;
}

// ─── Zod Schemas ───

export const profilePayloadValuesSchema: z.ZodType<ProfilePayloadValues> =
  z.record(
    z.string(),
    z.union([
      z.string(),
      z.boolean(),
      z.number(),
      z.array(z.any()),
      z.record(z.any()),
    ])
  );

export const testProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  payloadValues: profilePayloadValuesSchema,
  isActive: z.boolean(),
});

export const testProfileArraySchema = z.array(testProfileSchema);

// ─── Helpers ───

export function createEmptyProfile(name = 'Default'): TestProfile {
  return {
    id: crypto.randomUUID(),
    name,
    payloadValues: {},
    isActive: true,
  };
}
