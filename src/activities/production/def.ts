// Production: a figure of a production function. Inputs on the left, total factor
// productivity in the middle, output on the right, and the formula underneath.
//
// Session file fields:
//   title     heading
//   inputs    2 or 3 entries { symbol, label, text }: text is optional
//   factor    { symbol, label, text }: what turns the inputs into output (TFP)
//   output    { symbol, label, text }
//   formula   shown with the output, for example "y = A · k^{α} · h^{1−α}"
//   words     the formula in words (optional)
//   note      small text at the bottom (optional)
//
// Phases: inputs, factor, output. Phones show nothing of it ("look at the screen").

import { S } from '../../strings';
import type { ActivityDef } from '../../core/types';

export const productionDef: ActivityDef = {
  type: 'production',
  validate(a, v) {
    v.only(a, ['type', 'id', 'title', 'inputs', 'factor', 'output', 'formula', 'words', 'note']);
    v.text(a, 'title', { required: true, max: 120 });
    v.text(a, 'formula', { required: true, max: 120 });
    v.text(a, 'words', { max: 200 });
    v.text(a, 'note', { max: 300 });
    const box = (x: any, path: string) => {
      const bv = v.at(path);
      if (typeof x !== 'object' || x === null) return bv.err('must have a symbol and a label');
      bv.only(x, ['symbol', 'label', 'text']);
      bv.text(x, 'symbol', { required: true, max: 10 });
      bv.text(x, 'label', { required: true, max: 60 });
      bv.text(x, 'text', { max: 140 });
    };
    if (!Array.isArray(a.inputs) || a.inputs.length < 2 || a.inputs.length > 3) {
      v.at('inputs').err('must be a list of 2 or 3 inputs');
      a.inputs = [];
    }
    a.inputs.forEach((x: unknown, i: number) => box(x, `inputs[${i + 1}]`));
    box(a.factor, 'factor');
    box(a.output, 'output');
  },
  itemCount: () => 0,
  phases: () => ['inputs', 'factor', 'output'],
  defaultPhases: () => ['inputs', 'factor', 'output'],
  phaseLabel: (_a, phase) => S.phase.revealStep(['inputs', 'factor', 'output'].indexOf(phase) + 1, 3),
  stepLabel: (a) => `${S.step.production}: ${a.title}`,
  enter: ({ frame }) => ({ view: { type: 'production', phase: frame.phase } }),
};
