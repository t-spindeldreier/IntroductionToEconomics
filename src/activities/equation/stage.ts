import { h, rich } from '../../ui/dom';
import type { StageViewFn } from '../../stage/env';

/** Equation on the stage: the lines so far, the newest one highlighted. */
export const equationStage: StageViewFn = (env) => {
  const a = env.activity;
  const n = Number(env.frame.phase.slice(4));
  return h('div', { class: 'view equation-view' },
    h('h1', { class: 'headline' }, rich(a.title)),
    h('div', { class: 'equation-lines' }, a.lines.slice(0, n).map((l: { formula: string; text: string | null }, i: number) =>
      h('div', { class: `equation-line ${i === n - 1 && n > 1 ? 'newest' : ''}` },
        h('p', { class: 'equation-formula' }, rich(l.formula)),
        l.text ? h('p', { class: 'equation-text' }, rich(l.text)) : null))),
    a.note ? h('p', { class: 'muted equation-note' }, rich(a.note)) : null);
};
