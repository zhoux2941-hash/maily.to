export type DiffLineType = 'add' | 'remove' | 'equal';

export interface DiffLine {
  type: DiffLineType;
  value: string;
}

/**
 * Line-based diff using the classic LCS dynamic-programming approach.
 *
 * Returns the lines of `b` reconstructed from `a`, where each line is tagged
 * as `equal` (unchanged), `remove` (only in `a`) or `add` (only in `b`).
 * Works for single-line strings too (e.g. subject / preview text).
 *
 * Inputs are expected to be small (a serialized template snapshot), so the
 * O(n*m) table is fine and avoids pulling in a diffing dependency.
 */
export function diffLines(a: string, b: string): DiffLine[] {
  const aLines = a.split('\n');
  const bLines = b.split('\n');
  const n = aLines.length;
  const m = bLines.length;

  // lcs[i][j] = length of the longest common subsequence of aLines[i..] and bLines[j..]
  const lcs: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0)
  );

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (aLines[i] === bLines[j]) {
        lcs[i][j] = lcs[i + 1][j + 1] + 1;
      } else {
        lcs[i][j] = Math.max(lcs[i + 1][j], lcs[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;

  while (i < n && j < m) {
    if (aLines[i] === bLines[j]) {
      result.push({ type: 'equal', value: aLines[i] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      result.push({ type: 'remove', value: aLines[i] });
      i++;
    } else {
      result.push({ type: 'add', value: bLines[j] });
      j++;
    }
  }

  while (i < n) {
    result.push({ type: 'remove', value: aLines[i] });
    i++;
  }
  while (j < m) {
    result.push({ type: 'add', value: bLines[j] });
    j++;
  }

  return result;
}

/** True when the two strings are identical (no add/remove lines in the diff). */
export function hasChanges(a: string, b: string): boolean {
  return a !== b;
}
