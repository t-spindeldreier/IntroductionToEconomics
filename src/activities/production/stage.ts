import { h, rich } from '../../ui/dom';
import type { StageViewFn } from '../../stage/env';

interface Box { symbol: string; label: string; text?: string }

/** Production function on the stage. Parts not shown yet keep their place, so nothing moves. */
export const productionStage: StageViewFn = (env) => {
  const a = env.activity;
  const step = ['inputs', 'factor', 'output'].indexOf(env.frame.phase);
  const hidden = (from: number) => (step < from ? 'prod-hidden' : '');
  const box = (b: Box, cls: string) => h('div', { class: `prod-box ${cls}` },
    h('span', { class: 'prod-symbol' }, rich(b.symbol)),
    h('div', { class: 'prod-words' }, h('strong', null, b.label), b.text ? h('span', null, rich(b.text)) : null));
  return h('div', { class: 'view production-view' },
    h('h1', { class: 'headline' }, a.title),
    h('div', { class: 'prod-row' },
      h('div', { class: 'prod-inputs' }, (a.inputs as Box[]).map((b) => box(b, 'input'))),
      h('span', { class: `prod-arrow ${hidden(1)}` }, '➜'),
      box(a.factor, `factor ${hidden(1)}`),
      h('span', { class: `prod-arrow ${hidden(2)}` }, '➜'),
      box(a.output, `output ${hidden(2)}`)),
    h('div', { class: `prod-formula ${hidden(2)}` }, h('p', { class: 'prod-eq' }, rich(a.formula)), a.words ? h('p', { class: 'prod-eq-words' }, rich(a.words)) : null),
    a.note ? h('p', { class: `muted prod-note ${hidden(2)}` }, rich(a.note)) : null);
};
