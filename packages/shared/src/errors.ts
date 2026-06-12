export type TemplateErrorSeverity = 'error' | 'warning' | 'info';

export enum TemplateErrorCode {
  // Validation (pre-render)
  V_UNKNOWN_NODE_TYPE = 'V_UNKNOWN_NODE_TYPE',
  V_MISSING_REQUIRED_ATTR = 'V_MISSING_REQUIRED_ATTR',
  V_INVALID_ATTR_VALUE = 'V_INVALID_ATTR_VALUE',
  V_REQUIRED_VARIABLE = 'V_REQUIRED_VARIABLE',
  V_INVALID_REPEAT_EACH = 'V_INVALID_REPEAT_EACH',
  V_EMPTY_CONTENT = 'V_EMPTY_CONTENT',
  V_MALFORMED_JSON = 'V_MALFORMED_JSON',

  // Render-time
  R_UNSUPPORTED_NODE = 'R_UNSUPPORTED_NODE',
  R_UNSUPPORTED_MARK = 'R_UNSUPPORTED_MARK',
  R_REPEAT_NOT_ARRAY = 'R_REPEAT_NOT_ARRAY',
  R_RENDER_EXCEPTION = 'R_RENDER_EXCEPTION',
}

export interface NodeLocation {
  /** Stable ID assigned to the node (preferred identifier) */
  nodeId?: string;
  /** Human-readable node type, e.g. "section", "repeat" */
  nodeType: string;
  /**
   * Array-index path from root doc.content to this node.
   * e.g. [0, 2, 1] = doc.content[0].content[2].content[1]
   * Fallback for legacy templates lacking nodeId.
   */
  path: number[];
}

export interface TemplateError {
  code: TemplateErrorCode;
  message: string;
  severity: TemplateErrorSeverity;
  location: NodeLocation;
  /** Original error message/stack for debugging */
  cause?: string;
}

export interface TemplateResult {
  html?: string;
  errors: TemplateError[];
}
