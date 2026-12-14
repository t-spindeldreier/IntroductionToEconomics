// Split: students (usually one phone per pair) divide 100% between three parts, for
// example how much of an income gap is due to capital, skills and productivity. The
// stage then shows every answer as a dot on three strips (0 to 100%), with the class
// median, and next to it what research finds for each part.
//
// Session file fields:
//   title      heading on stage and phones
//   text       the task
//   mode       how students work on it (pair, group, ...), as for prompts
//   parts      exactly 3 entries { label, hint, research }: hint is a short explanation
//              under the label; research (optional) is what studies find, shown at the reveal
//   takeaway   text under the result (optional)
//   compare    id of an earlier split with the same three parts: the result then shows
//              the medians of that earlier round as well (optional)
//
// Phases: open, results.
//
// An answer is one whole number: first part * 101 + second part (the third is the
// rest of 100). It travels as an ordinary choice answer below 101 * 101, so the
// security rules need no change.

import { S } from '../../strings';
import type { ActivityDef, LiveData } from '../../core/types';
import { median } from '../../core/stats';
import { shorten } from '../guess/def';

export const SPLIT_N = 101 * 101;
export const SPLIT_STEP = 5;

export const encodeSplit = (a: number, b: number) => a * 101 + b;

/** The three shares of an answer, or null if it is not a valid split. */
export function decodeSplit(v: unknown): [number, number, number] | null {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= SPLIT_N) return null;
  const a = Math.floor(v / 101), b = v % 101;
  if (a + b > 100) return null;
  return [a, b, 100 - a - b];
}

export interface SplitSummary {
  n: number;
  /** Per part: every answer, and the class median. */
  values: [number[], number[], number[]];
  medians: [number | null, number | null, number | null];
}

export function summariseSplit(key: string, live: Pick<LiveData, 'responses'>): SplitSummary {
  const values: [number[], number[], number[]] = [[], [], []];
  for (const r of live.responses(key)) {
    const s = decodeSplit(r.v);
    if (s) s.forEach((x, i) => values[i].push(x));
  }
  return { n: values[0].length, values, medians: [median(values[0]), median(values[1]), median(values[2])] };
}

export const splitDef: ActivityDef = {
  type: 'split',

  validate(a, v) {
    v.only(a, ['type', 'id', 'title', 'text', 'mode', 'parts', 'takeaway', 'compare']);
    v.text(a, 'title', { max: 120 });
    v.text(a, 'text', { required: true, max: 400 });
    v.text(a, 'takeaway', { max: 600 });
    if (a.mode !== undefined && !(a.mode in S.mode)) v.at('mode').err(`must be one of: ${Object.keys(S.mode).join(', ')}`);
    if (!Array.isArray(a.parts) || a.parts.length !== 3) {
      v.at('parts').err('must be a list of exactly 3 parts');
      a.parts = [];
    }
    a.parts.forEach((p: any, i: number) => {
      const pv = v.at(`parts[${i + 1}]`);
      if (typeof p !== 'object' || p === null) return pv.err('must have a label');
      pv.only(p, ['label', 'hint', 'research']);
      pv.text(p, 'label', { required: true, max: 40 });
      pv.text(p, 'hint', { max: 100 });
      pv.text(p, 'research', { max: 60 });
    });
    a.compare ??= null;
  },

  link(a, activities, v) {
    if (a.compare === null) return;
    const other = activities[a.compare];
    if (!other || other.type !== 'split') v.at('compare').err(`"${a.compare}" is not a split activity`);
  },

  itemCount: () => 0,
  phases: () => ['open', 'results'],
  defaultPhases() {
    return ['open', 'results'];
  },
  phaseLabel: (_a, phase) => (phase === 'open' ? S.phase.open : S.phase.reveal),
  stepLabel: (a) => `${S.step.split}: ${shorten(a.title ?? a.text, 44)}`,

  enter({ activity: a, frame }) {
    const view = { type: 'split', key: a.id, phase: frame.phase, title: a.title ?? null, text: a.text, mode: a.mode ?? null,
      parts: a.parts.map((p: any) => ({ label: p.label, hint: p.hint ?? '' })) };
    if (frame.phase !== 'open') return { view };
    return { view, open: { key: a.id, type: 'choice', durationMs: null, n: SPLIT_N } };
  },
};

export const splitLabel = (v: number): string | null => {
  const s = decodeSplit(v);
  return s ? s.join('/') : null;
};
