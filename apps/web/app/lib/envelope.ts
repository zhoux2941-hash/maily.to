import type { JSONContent } from '@tiptap/core';
import type { MailyEnvelope, MailyEnvelopeMeta, SceneDataset } from '@maily-to/shared';

const META_KEY = '__maily_meta';

/**
 * Parse a content string into a MailyEnvelope.
 * If __maily_meta is absent, adds empty meta.
 */
export function parseEnvelope(content: string): MailyEnvelope {
  let parsed: any;
  try {
    parsed = JSON.parse(content);
  } catch {
    parsed = { type: 'doc', content: [] };
  }

  if (!parsed || typeof parsed !== 'object') {
    parsed = { type: 'doc', content: [] };
  }

  if (!parsed[META_KEY]) {
    parsed[META_KEY] = { datasets: [], activeDatasetId: null };
  }

  // Ensure datasets array exists
  if (!Array.isArray(parsed[META_KEY].datasets)) {
    parsed[META_KEY].datasets = [];
  }

  return parsed as MailyEnvelope;
}

/**
 * Build a MailyEnvelope from a doc and meta.
 */
export function buildEnvelope(
  doc: JSONContent,
  meta: MailyEnvelopeMeta
): MailyEnvelope {
  const envelope = { ...doc } as MailyEnvelope;
  envelope[META_KEY] = meta;
  return envelope;
}

/**
 * Strip __maily_meta from an envelope, returning a clean JSONContent for Tiptap.
 */
export function stripMeta(envelope: MailyEnvelope): JSONContent {
  const { __maily_meta, ...doc } = envelope;
  return doc as JSONContent;
}

/**
 * Extract meta from an envelope.
 */
export function getMeta(envelope: MailyEnvelope): MailyEnvelopeMeta {
  return envelope[META_KEY] || { datasets: [], activeDatasetId: null };
}

/**
 * Generate a unique dataset ID.
 */
export function generateDatasetId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = 'ds_';
  for (let i = 0; i < 10; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Create an empty dataset with defaults.
 */
export function createEmptyDataset(name: string): SceneDataset {
  const now = new Date().toISOString();
  return {
    id: generateDatasetId(),
    name,
    variableValues: {},
    payloadValues: {},
    linkValues: {},
    createdAt: now,
    updatedAt: now,
  };
}
