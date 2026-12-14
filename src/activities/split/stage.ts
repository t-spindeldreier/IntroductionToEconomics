// Split on the projector: the task while phones answer; then one strip per part
// (0 to 100%) with a dot per answer, the class median, and what research finds.

import { S } from '../../strings';
import { h, points, rich, svg } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerCount, type StageViewFn } from '../../stage/env';
import { ARM_COLOURS } from '../../stage/plots';
import { summariseSplit } from './def';

const INK = '#16181d';
const GRID = '#d9dbe0';
const pct = (x: number | null) => (x === null ? '–' : `${Math.round(x)}%`);

/** One strip from 0 to 100%: a dot per answer (stacked), the median, and an earlier median as a ring. */
function strip(values: number[], med: number | null, before: number | null, colour: string, axis: boolean): SVGElement {
  const W = 1000, left = 20, right = 20, r = 13, rowH = 120, axisH = axis ? 46 : 0, H = rowH + axisH;
  const x = (v: number) => left + (Math.max(0, Math.min(100, v)) / 100) * (W - left - right);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'split-strip', role: 'img',
    'aria-label': `median ${pct(med)}` });
  for (let v = 0; v <= 100; v += 20) {
    root.append(svg('line', { x1: x(v), x2: x(v), y1: 6, y2: rowH - 6, stroke: GRID, 'stroke-width': 2 }));
    if (axis) root.append(svg('text', { x: x(v), y: H - 8, 'text-anchor': 'middle', 'font-size': 30, fill: INK }, `${v}%`));
  }
  const cy = rowH / 2;
  const stacks = new Map<number, number>();
  for (const v of [...values].sort((a, b) => a - b)) {
    const k = stacks.get(v) ?? 0;
    stacks.set(v, k + 1);
    const offset = Math.ceil(k / 2) * (r * 1.6) * (k % 2 ? -1 : 1);
    const dot = svg('circle', { cx: x(v), cy: cy + Math.max(-cy + r + 2, Math.min(cy - r - 2, offset)), r,
      fill: colour, stroke: '#fff', 'stroke-width': 2, 'fill-opacity': 0.85 });
    dot.append(svg('title', {}, `${v}%`));
    root.append(dot);
  }
  if (before !== null) {
    root.append(svg('circle', { cx: x(before), cy, r: 26, fill: 'none', stroke: INK, 'stroke-width': 5, 'stroke-dasharray': '8 6' }));
  }
  if (med !== null) {
    root.append(svg('line', { x1: x(med), x2: x(med), y1: 8, y2: rowH - 8, stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'round' }));
  }
  return root;
}

export const splitStage: StageViewFn = (env) => {
  const a = env.activity;
  const title = a.title ? h('p', { class: 'kicker prompt-title' }, rich(a.title)) : null;

  if (env.frame.phase === 'open') {
    return h('div', { class: 'view centered' },
      title,
      h('div', { class: 'pill-row' }, modePill(a.mode), modePill('phone')),
      h('h1', { class: 'stage-question small' }, rich(a.text)),
      h('div', { class: 'split-parts' }, a.parts.map((p: any, i: number) =>
        h('div', { class: 'split-part' },
          h('span', { class: 'swatch', style: `background:${ARM_COLOURS[i]}` }),
          h('strong', null, p.label), p.hint ? h('span', { class: 'muted' }, p.hint) : null))),
      answerCount(env.ctl.responses(a.id).length));
  }

  const s = summariseSplit(a.id, env.ctl);
  const before = a.compare ? summariseSplit(a.compare, env.ctl) : null;
  const research = a.parts.some((p: any) => p.research);
  return h('div', { class: 'view split-view' },
    title,
    h('h1', { class: 'headline' }, a.title ? S.splitResult : rich(a.text)),
    h('p', { class: 'kicker' }, S.splitResultSub(s.n), before ? ` ${S.splitBefore}` : ''),
    h('div', { class: `split-grid ${research ? 'with-research' : ''}` },
      h('span', null), h('span', { class: 'split-head' }, S.splitAnswers), h('span', { class: 'split-head' }, S.splitMedian),
      research ? h('span', { class: 'split-head' }, S.splitResearch) : null,
      ...a.parts.flatMap((p: any, i: number) => [
        h('div', { class: 'split-name' },
          h('span', { class: 'swatch', style: `background:${ARM_COLOURS[i]}` }), h('strong', null, p.label)),
        strip(s.values[i], s.medians[i], before ? before.medians[i] : null, ARM_COLOURS[i], i === 2),
        h('div', { class: 'split-median' }, pct(s.medians[i]),
          before ? h('span', { class: 'muted' }, `${S.splitEarlier} ${pct(before.medians[i])}`) : null),
        research ? h('div', { class: 'split-research' }, p.research ?? '–') : null,
      ])),
    a.takeaway ? h('div', { class: 'answer-card compact' }, points(a.takeaway, 'answer-text')) : null);
};
