// Types
export type {
  CheckPhase,
  Severity,
  QAViolation,
  ASTCheckContext,
  RenderCheckContext,
  QARule,
  QAResult,
} from './types';

// Walker
export { walkJSONContent, findNodes, hasNode } from './walker';
export type { WalkVisitor } from './walker';

// Engine
export { QARuleEngine } from './engine';

// Rules
export {
  requireFooter,
  requireUnsubscribe,
  imageAltText,
  noEmptyLinks,
  noUndeclaredVariables,
  getDefaultRules,
} from './rules';
