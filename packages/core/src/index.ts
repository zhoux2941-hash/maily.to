import './styles/index.css';

export * from './editor/index';
export * from './editor/extensions/block-policy/block-policy';
export * from './editor/extensions/block-policy/use-block-policy-issues';
export {
  validateBlockPolicy,
  countBlockTypes,
  isBlockDisabled,
  isBlockOnce,
} from '@maily-to/shared';
export type {
  BlockPolicy,
  PolicyIssue,
  PolicyIssueCode,
  PolicyDocNode,
} from '@maily-to/shared';
