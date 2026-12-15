// Equation: one to six lines, each a formula with a short explanation, one more per key
// press (a derivation, or a formula and then what each symbol means). Formulas use
// k^{α} for superscripts and A_{East} for subscripts.
//
// Session file fields:
//   title   heading
//   lines   1 to 6 entries { formula, text }: text is optional
//   note    small text at the bottom (optional)
//
// Phases: line1 ... lineN. Phones show nothing of it ("look at the screen").

import { S } from '../../strings';
import type { ActivityDef } from '../../core/types';

export const equationDef: ActivityDef = {
  type: 'equation',
  validate(a, v) {
    v.only(a, ['type', 'id', 'title', 'lines', 'note']);
    v.text(a, 'title', { required: true, max: 120 });
    v.text(a, 'note', { max: 400 });
    if (!Array.isArray(a.lines) || a.lines.length < 1 || a.lines.length > 6) {
      v.at('lines').err('must be a list of 1 to 6 lines');
      a.lines = [];
    }
    a.lines.forEach((l: any, i: number) => {
      const lv = v.at(`lines[${i + 1}]`);
      if (typeof l !== 'object' || l === null) return lv.err('must have a formula');
      lv.only(l, ['formula', 'text']);
      lv.text(l, 'formula', { required: true, max: 160 });
      lv.text(l, 'text', { max: 300 });
      l.text ??= null;
    });
  },
  itemCount: () => 0,
  phases: (a) => a.lines.map((_l: unknown, i: number) => `line${i + 1}`),
  defaultPhases(a) {
    return this.phases(a);
  },
  phaseLabel: (a, phase) => S.phase.revealStep(Number(phase.slice(4)), a.lines.length),
  stepLabel: (a) => `${S.step.equation}: ${a.title}`,
  enter: ({ frame }) => ({ view: { type: 'equation', phase: frame.phase } }),
};
