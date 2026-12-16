// Lines on the projector: an SVG line chart, the lines so far, each labelled at its end.

import { h, points, rich, svg } from '../../ui/dom';
import { fitText } from '../../stage/fit';
import type { StageViewFn } from '../../stage/env';
import { ARM_COLOURS } from '../../stage/plots';

const COLOURS = [ARM_COLOURS[0], ARM_COLOURS[1], '#009e73', '#cc79a7'];
const INK = '#16181d', GRID = '#d9dbe0';

/** The text stands beside the chart, so that the chart keeps the full height. */
export const linesStage: StageViewFn = (env) => {
  const a = env.activity;
  const n = Number(env.frame.phase.slice(4));
  const text = n === a.series.length && a.takeaway ? h('div', { class: 'answer-card compact' }, points(a.takeaway, 'answer-text')) : null;
  const all: number[] = a.series.flatMap((s: { values: (number | null)[] }) => s.values.filter((x): x is number => x !== null));
  const yMin = a.yMin ?? 0;
  const yMax = a.yMax ?? Math.ceil(Math.max(...all, a.guide?.value ?? 0) / 10) * 10;
  const suffix = a.suffix ?? '';
  const W = text ? 1120 : 1600, H = 800, F = 38, left = 110, inset = 110, right = 140, top = 60, bottom = 70;
  const x = (i: number) => left + inset + (i / (a.labels.length - 1)) * (W - left - inset - right);
  const y = (v: number) => top + (1 - (v - yMin) / (yMax - yMin)) * (H - top - bottom);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lines-svg', role: 'img', 'aria-label': a.title });
  const step = (yMax - yMin) / 5;
  for (let k = 0; k <= 5; k++) {
    const v = yMin + k * step;
    root.append(svg('line', { x1: left, x2: W - right, y1: y(v), y2: y(v), stroke: GRID, 'stroke-width': 2 }),
      svg('text', { x: left - 14, y: y(v) + 13, 'text-anchor': 'end', 'font-size': F, fill: INK }, `${Math.round(v)}${suffix}`));
  }
  // Every label if they fit, otherwise every other one (counted from the end).
  const every = (x(1) - x(0)) < Math.max(...a.labels.map((l: string) => l.length)) * F * 0.62 ? 2 : 1;
  a.labels.forEach((l: string, i: number) => {
    if ((a.labels.length - 1 - i) % every === 0) root.append(svg('text', { x: x(i), y: H - bottom + 52, 'text-anchor': 'middle', 'font-size': F, fill: INK }, l));
  });
  if (a.guide) {
    root.append(svg('line', { x1: left, x2: W - right, y1: y(a.guide.value), y2: y(a.guide.value), stroke: INK, 'stroke-width': 3, 'stroke-dasharray': '12 10' }),
      svg('text', { x: W - right, y: y(a.guide.value) - 14, 'text-anchor': 'end', 'font-size': F, 'font-weight': 700, fill: INK }, a.guide.label));
  }
  a.series.slice(0, n).forEach((s: { label: string; values: (number | null)[] }, k: number) => {
    const colour = COLOURS[k];
    const pts = s.values.map((v, i) => (v === null ? null : [x(i), y(v), v] as const)).filter((p) => p !== null);
    root.append(svg('polyline', { points: pts.map((p) => `${p![0]},${p![1]}`).join(' '), fill: 'none', stroke: colour, 'stroke-width': 8, 'stroke-linejoin': 'round' }));
    for (const p of pts) root.append(svg('circle', { cx: p![0], cy: p![1], r: 10, fill: colour }));
    const first = pts[0]!, end = pts[pts.length - 1]!;
    const above = first[2] >= Math.max(...a.series.slice(0, n).map((o: { values: (number | null)[] }) => o.values[0] ?? -Infinity));
    root.append(svg('text', { x: first[0] - 18, y: first[1] + (above ? -2 : 34), 'text-anchor': 'end', 'font-size': F, 'font-weight': 800, fill: colour }, `${first[2]}${suffix}`),
      svg('text', { x: end[0] + 18, y: end[1] + 13, 'font-size': F, 'font-weight': 800, fill: colour }, `${end[2]}${suffix}`));
    // Legend in the lower right corner of the plot.
    const ly = y(yMin) - 34 - (a.series.length - 1 - k) * 58;
    root.append(svg('line', { x1: W - right - 430, x2: W - right - 370, y1: ly - 12, y2: ly - 12, stroke: colour, 'stroke-width': 10 }),
      svg('text', { x: W - right - 355, y: ly, 'font-size': F, 'font-weight': 800, fill: colour, stroke: '#f5f3ee', 'stroke-width': 8, 'paint-order': 'stroke' }, s.label));
  });
  const plot = h('div', { class: 'lines-box' }, root);
  const side = text ? h('div', { class: 'side-text' }, text) : null;
  if (side) fitText(side, side, 2.3, 1.4);
  return h('div', { class: 'view lines-view' },
    h('h1', { class: 'headline' }, rich(a.title)),
    side ? h('div', { class: 'side-row' }, plot, side) : plot,
    a.source ? h('p', { class: 'muted figure-source' }, a.source) : null);
};
