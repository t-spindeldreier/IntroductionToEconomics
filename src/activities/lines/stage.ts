// Lines on the projector: an SVG line chart, the lines so far, each labelled at its end.

import { h, points, rich, svg } from '../../ui/dom';
import type { StageViewFn } from '../../stage/env';
import { ARM_COLOURS } from '../../stage/plots';

const COLOURS = [ARM_COLOURS[0], ARM_COLOURS[1], '#009e73', '#cc79a7'];
const INK = '#16181d', GRID = '#d9dbe0';

export const linesStage: StageViewFn = (env) => {
  const a = env.activity;
  const n = Number(env.frame.phase.slice(4));
  const all: number[] = a.series.flatMap((s: { values: (number | null)[] }) => s.values.filter((x): x is number => x !== null));
  const yMin = a.yMin ?? 0;
  const yMax = a.yMax ?? Math.ceil(Math.max(...all, a.guide?.value ?? 0) / 10) * 10;
  const W = 1600, H = 760, left = 110, right = 330, top = 30, bottom = 70;
  const x = (i: number) => left + (i / (a.labels.length - 1)) * (W - left - right);
  const y = (v: number) => top + (1 - (v - yMin) / (yMax - yMin)) * (H - top - bottom);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lines-svg', role: 'img', 'aria-label': a.title });
  const step = (yMax - yMin) / 5;
  for (let k = 0; k <= 5; k++) {
    const v = yMin + k * step;
    root.append(svg('line', { x1: left, x2: W - right, y1: y(v), y2: y(v), stroke: GRID, 'stroke-width': 2 }),
      svg('text', { x: left - 16, y: y(v) + 12, 'text-anchor': 'end', 'font-size': 32, fill: INK }, `${Math.round(v)}${a.suffix ?? ''}`));
  }
  a.labels.forEach((l: string, i: number) =>
    root.append(svg('text', { x: x(i), y: H - bottom + 48, 'text-anchor': 'middle', 'font-size': 32, fill: INK }, l)));
  if (a.guide) {
    root.append(svg('line', { x1: left, x2: W - right, y1: y(a.guide.value), y2: y(a.guide.value), stroke: INK, 'stroke-width': 3, 'stroke-dasharray': '12 10' }),
      svg('text', { x: W - right + 16, y: y(a.guide.value) + 12, 'font-size': 32, 'font-weight': 700, fill: INK }, a.guide.label));
  }
  a.series.slice(0, n).forEach((s: { label: string; values: (number | null)[] }, k: number) => {
    const colour = COLOURS[k];
    const pts = s.values.map((v, i) => (v === null ? null : [x(i), y(v), v] as const)).filter((p) => p !== null);
    root.append(svg('polyline', { points: pts.map((p) => `${p![0]},${p![1]}`).join(' '), fill: 'none', stroke: colour, 'stroke-width': 7, 'stroke-linejoin': 'round' }));
    for (const p of pts) root.append(svg('circle', { cx: p![0], cy: p![1], r: 9, fill: colour }));
    const first = pts[0]!, end = pts[pts.length - 1]!;
    root.append(svg('text', { x: first[0], y: first[1] - 22, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 800, fill: colour }, `${first[2]}${a.suffix ?? ''}`),
      svg('text', { x: end[0] + 18, y: end[1] + 12, 'font-size': 32, 'font-weight': 800, fill: colour }, `${end[2]}${a.suffix ?? ''} ${s.label}`));
  });
  return h('div', { class: 'view lines-view' },
    h('h1', { class: 'headline' }, rich(a.title)),
    h('div', { class: 'lines-box' }, root),
    n === a.series.length && a.takeaway ? h('div', { class: 'answer-card compact' }, points(a.takeaway, 'answer-text')) : null,
    a.source ? h('p', { class: 'muted lines-source' }, a.source) : null);
};
