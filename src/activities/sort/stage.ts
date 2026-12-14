// Sort on the projector: the task and the groups while phones answer; then for every
// card a bar with how the class sorted it; then the right group (ticked) and why.

import { S } from '../../strings';
import { h, points, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerCount, type StageViewFn } from '../../stage/env';
import { ARM_COLOURS } from '../../stage/plots';
import { summariseSort } from './def';

const COLOURS = [ARM_COLOURS[0], ARM_COLOURS[1], '#009e73', '#cc79a7'];

export const sortStage: StageViewFn = (env) => {
  const a = env.activity;
  const phase = env.frame.phase;
  const title = a.title ? h('p', { class: 'kicker prompt-title' }, rich(a.title)) : null;
  const legend = h('div', { class: 'sort-legend' }, a.groups.map((g: string, k: number) =>
    h('span', null, h('span', { class: 'swatch', style: `background:${COLOURS[k]}` }), g)));

  if (phase === 'open') {
    return h('div', { class: 'view centered' },
      title,
      h('div', { class: 'pill-row' }, modePill(a.mode), modePill('phone')),
      h('h1', { class: 'stage-question small' }, rich(a.text)),
      legend,
      answerCount(env.ctl.responses(a.id).length));
  }

  const answers = phase === 'answers';
  const s = summariseSort(a.id, a.groups.length, a.cards.length, env.ctl);
  return h('div', { class: 'view sort-view' },
    title,
    h('p', { class: 'prompt-before' }, rich(a.text), ' ', h('span', { class: 'muted' }, S.sortClassSub(s.n))),
    legend,
    h('div', { class: 'sort-rows' }, a.cards.map((c: any, i: number) => {
      const total = s.counts[i].reduce((x, y) => x + y, 0);
      return h('div', { class: 'sort-row' },
        h('div', { class: 'sort-card-text' }, h('span', null, c.text),
          answers && c.why ? h('span', { class: 'sort-why' }, c.why) : null),
        h('div', { class: 'sort-bar' }, a.groups.map((_g: string, k: number) => {
          const share = total ? s.counts[i][k] / total : 0;
          const right = answers && c.group === k;
          return share > 0 || right
            ? h('div', { class: `sort-seg ${right ? 'right' : ''} ${answers && !right ? 'faded' : ''}`,
              style: `flex:${Math.max(share, right ? 0.08 : 0)};background:${COLOURS[k]}`, title: `${a.groups[k]}: ${Math.round(share * 100)}%` },
              share >= 0.1 ? `${Math.round(share * 100)}%` : '', right ? h('span', { class: 'sort-tick' }, ' ✓') : null)
            : null;
        })));
    })),
    answers && a.takeaway ? h('div', { class: 'answer-card compact' }, points(a.takeaway, 'answer-text')) : null);
};
