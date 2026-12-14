// Rank on the projector: the task while phones answer; then the class's order (by
// average place); then, one key press each, the true order(s) next to it. Every item
// keeps its colour in all columns, so you can see how far it moved.

import { S } from '../../strings';
import { h, points, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerCount, type StageViewFn } from '../../stage/env';
import { summariseRank } from './def';

const COLOURS = ['#0072b2', '#d55e00', '#009e73', '#cc79a7', '#e69f00', '#56b4e9'];

function column(title: string, sub: string | null, order: number[], items: string[], values: (string | null)[] | null): HTMLElement {
  return h('div', { class: 'rank-column' },
    h('p', { class: 'rank-column-title' }, title),
    sub ? h('p', { class: 'muted rank-column-sub' }, sub) : null,
    h('ol', { class: 'rank-chips' }, order.map((item, place) =>
      h('li', { class: 'rank-chip', style: `--c:${COLOURS[item % COLOURS.length]}` },
        h('span', { class: 'rank-chip-place' }, place + 1),
        h('span', { class: 'rank-chip-text' }, items[item]),
        values && values[place] ? h('span', { class: 'rank-chip-value' }, values[place]) : null))));
}

export const rankStage: StageViewFn = (env) => {
  const a = env.activity;
  const phase = env.frame.phase;
  const title = a.title ? h('p', { class: 'kicker prompt-title' }, rich(a.title)) : null;

  if (phase === 'open') {
    return h('div', { class: 'view centered' },
      title,
      h('div', { class: 'pill-row' }, modePill(a.mode), modePill('phone')),
      h('h1', { class: 'stage-question' }, rich(a.text)),
      h('p', { class: 'rank-items' }, a.items.join(' · ')),
      answerCount(env.ctl.responses(a.id).length));
  }

  const shownOrders = phase === 'class' ? 0 : Number(phase.slice(5));
  const first = a.orders[0];
  const s = summariseRank(a.id, a.items.length, env.ctl, first?.order ?? null);
  const avg = s.classOrder.map((i) => (s.avg[i] === null ? null : `Ø ${s.avg[i]!.toFixed(1)}`));
  const columns = [column(S.rankClassTitle, S.rankClassSub(s.n), s.classOrder, a.items, avg)];
  a.orders.slice(0, shownOrders).forEach((o: any) => columns.push(column(o.label, null, o.order, a.items, o.values)));
  const last = shownOrders === a.orders.length;
  // With a title, the title is the heading and the task a line under it: room for the orders.
  return h('div', { class: 'view rank-view' },
    h('h1', { class: 'headline' }, rich(a.title ?? a.text)),
    a.title ? h('p', { class: 'kicker' }, rich(a.text)) : null,
    h('div', { class: 'rank-columns' }, columns),
    shownOrders >= 1 && s.n ? h('p', { class: 'muted rank-exact' }, S.rankExact(s.exact, s.n, first.label)) : null,
    last && a.takeaway ? h('div', { class: 'answer-card compact' }, points(a.takeaway, 'answer-text')) : null);
};
