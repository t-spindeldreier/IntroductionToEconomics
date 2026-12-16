import { S } from '../../strings';
import { h, points } from '../../ui/dom';
import { barChartSvg } from '../../core/chart';
import { fitText } from '../../stage/fit';
import type { StageViewFn } from '../../stage/env';

/** The chart; in the phase "part" only the bars before "revealFrom". The text stands beside
 *  the chart (below it if there are many bars), so that the chart keeps the full height. */
export const chartStage: StageViewFn = (env) => {
  const a = env.activity;
  const part = env.frame.phase === 'part';
  const few = a.values.length <= 8;
  const text = !part && a.takeaway ? h('div', { class: 'answer-card compact' }, points(a.takeaway, 'answer-text')) : null;
  const source = a.source ? h('p', { class: `${few ? 'figure-source' : 'source'} muted` }, `${S.source}: ${a.source}`) : null;
  const plot = h('div', { class: 'chart-box' });
  const size = !few ? undefined : text ? { W: 1000, H: 760, font: 38 } : { W: 1600, H: 760, font: 42 };
  plot.innerHTML = barChartSvg(a as any, part ? a.labels.indexOf(a.revealFrom) : a.values.length, size);
  const headline = h('h1', { class: 'headline' }, part ? a.partTitle ?? a.title : a.title);
  if (!few || !text) return h('div', { class: 'view' }, headline, plot, text, source);
  const side = h('div', { class: 'side-text' }, text);
  fitText(side, side, 2.3, 1.4);
  return h('div', { class: 'view' }, headline, h('div', { class: 'side-row' }, plot, side), source);
};
