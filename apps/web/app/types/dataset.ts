/**
 * A scenario dataset: one named set of sample `payload` values for a template.
 *
 * The `payload` is a single flat object that drives the renderer end-to-end —
 * it is handed to `render(content, { payload })`, which resolves `{{variables}}`
 * and link/url variables, evaluates `showIf` flags and expands `repeat` arrays.
 * Switching the selected dataset re-renders everything from this object rather
 * than swapping pre-baked HTML.
 */
export interface Dataset {
  id: string;
  name: string;
  payload: Record<string, any>;
}
