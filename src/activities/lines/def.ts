// Lines: a line chart on the projector, one more line per key press (for example output
// per worker first, then capital per worker). Phones show nothing of it.
//
// Session file fields:
//   title     heading
//   labels    the x values as texts ("1991", "1995", ...), 2 to 30
//   series    1 to 4 entries { label, values }: one number (or null for a gap) per label
//   suffix    after the values ("%")
//   yMin, yMax  the y axis (default: 0 and the largest value, rounded up)
//   guide     optional { value, label }: a dashed horizontal line (for example 100 = West)
//   takeaway  shown with the last line
//   source    small print
//
// Phases: line1 ... lineN.

import { S } from '../../strings';
import type { ActivityDef } from '../../core/types';

export const linesDef: ActivityDef = {
  type: 'lines',
  validate(a, v) {
    v.only(a, ['type', 'id', 'title', 'labels', 'series', 'suffix', 'yMin', 'yMax', 'guide', 'takeaway', 'source']);
    v.text(a, 'title', { required: true, max: 140 });
    v.text(a, 'suffix', { max: 10 });
    v.text(a, 'takeaway', { max: 600 });
    v.text(a, 'source', { max: 300 });
    v.number(a, 'yMin', {});
    v.number(a, 'yMax', {});
    if (!Array.isArray(a.labels) || a.labels.length < 2 || a.labels.length > 30) {
      v.at('labels').err('must be a list of 2 to 30 texts');
      a.labels = ['', ''];
    }
    a.labels = a.labels.map(String);
    if (!Array.isArray(a.series) || a.series.length < 1 || a.series.length > 4) {
      v.at('series').err('must be a list of 1 to 4 lines');
      a.series = [];
    }
    a.series.forEach((s: any, i: number) => {
      const sv = v.at(`series[${i + 1}]`);
      if (typeof s !== 'object' || s === null) return sv.err('must have a label and values');
      sv.only(s, ['label', 'values']);
      sv.text(s, 'label', { required: true, max: 60 });
      if (!Array.isArray(s.values) || s.values.length !== a.labels.length || s.values.some((x: unknown) => x !== null && typeof x !== 'number')) {
        sv.at('values').err('must be one number (or null) per label');
        s.values = a.labels.map(() => null);
      }
    });
    if (a.guide !== undefined && (typeof a.guide?.value !== 'number' || typeof a.guide?.label !== 'string')) v.at('guide').err('must be { value, label }');
    a.guide ??= null;
  },
  itemCount: () => 0,
  phases: (a) => a.series.map((_s: unknown, i: number) => `line${i + 1}`),
  defaultPhases(a) {
    return this.phases(a);
  },
  phaseLabel: (a, phase) => S.phase.revealStep(Number(phase.slice(4)), a.series.length),
  stepLabel: (a) => `${S.step.lines}: ${a.title}`,
  enter: ({ frame }) => ({ view: { type: 'lines', phase: frame.phase } }),
};
