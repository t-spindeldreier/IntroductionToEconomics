// Map on the projector: the Länder (coloured by value), labels, places and arrows.

import { h, points, rich, svg } from '../../ui/dom';
import { fitText } from '../../stage/fit';
import type { StageViewFn } from '../../stage/env';
import { LANDER, LAT0_REF, LAT1, LON0, MAP_H, MAP_W, SCALE } from './germany';

const project = (lon: number, lat: number): [number, number] =>
  [(lon - LON0) * Math.cos((LAT0_REF * Math.PI) / 180) * SCALE, (LAT1 - lat) * SCALE];

/** Light to dark blue. */
function shade(t: number): string {
  const lo = [222, 235, 247], hi = [8, 69, 148];
  return `rgb(${lo.map((x, i) => Math.round(x + (hi[i] - x) * t)).join(',')})`;
}

export const mapStage: StageViewFn = (env) => {
  const a = env.activity;
  const shown = env.frame.phase === 'show' ? 0 : Number(env.frame.phase.slice(5));
  const values: Record<string, number> | null = a.values;
  const nums = values ? Object.values(values) : [];
  const lo = Math.min(...nums), hi = Math.max(...nums);
  const root = svg('svg', { viewBox: `-10 -10 ${MAP_W + 20} ${MAP_H + 20}`, class: 'land-map-svg', role: 'img', 'aria-label': a.title });
  root.append(svg('defs', {}, svg('marker', { id: 'map-arrow', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' },
    svg('path', { d: 'M0,0L10,5L0,10Z', fill: '#d55e00' }))));
  for (const [code, land] of Object.entries(LANDER)) {
    const v = values?.[code];
    const fill = v === undefined ? (values ? '#eceef2' : '#dfe6ee') : shade(hi > lo ? (v - lo) / (hi - lo) : 0.5);
    const path = svg('path', { d: land.d, fill, stroke: '#fff', 'stroke-width': 3, 'stroke-linejoin': 'round' });
    path.append(svg('title', {}, code));
    root.append(path);
  }
  if (values) {
    for (const [code, land] of Object.entries(LANDER)) {
      const v = values[code];
      if (v === undefined || code === 'BE' || code === 'HB' || code === 'HH') continue; // city states: too small, labelled outside
      const dark = hi > lo && (v - lo) / (hi - lo) > 0.5;
      root.append(svg('text', { x: land.c[0], y: land.c[1], 'text-anchor': 'middle', 'font-size': 46, 'font-weight': 700, fill: dark ? '#fff' : '#16181d' },
        `${a.prefix ?? ''}${v}${a.suffix ?? ''}`));
    }
    // City states: a label with a thin line, beside the Land.
    const side: Record<string, [number, number]> = { HH: [95, -75], HB: [-170, -60], BE: [95, 75] };
    for (const [code, [dx, dy]] of Object.entries(side)) {
      const v = values[code];
      if (v === undefined) continue;
      const [x, y] = LANDER[code].c;
      root.append(svg('line', { x1: x, y1: y, x2: x + dx * 0.8, y2: y + dy * 0.8, stroke: '#16181d', 'stroke-width': 2 }),
        svg('text', { x: x + dx, y: y + dy + 10, 'text-anchor': 'middle', 'font-size': 40, 'font-weight': 700, fill: '#16181d', stroke: '#fff', 'stroke-width': 7, 'paint-order': 'stroke' },
          `${code} ${a.prefix ?? ''}${v}${a.suffix ?? ''}`));
    }
  }
  const at = new Map<string, [number, number]>(a.places.map((p: { name: string; lon: number; lat: number }) => [p.name, project(p.lon, p.lat)]));
  const left = new Set(a.places.filter((p: { left?: boolean }) => p.left).map((p: { name: string }) => p.name));
  a.arrows.slice(0, shown).forEach((r: { from: string; to: string }) => {
    const [x1, y1] = at.get(r.from)!, [x2, y2] = at.get(r.to)!;
    const mx = (x1 + x2) / 2 + (y2 - y1) * 0.15, my = (y1 + y2) / 2 - (x2 - x1) * 0.15;
    root.append(svg('path', { d: `M${x1},${y1} Q${mx},${my} ${x2},${y2}`, fill: 'none', stroke: '#d55e00', 'stroke-width': 7, 'marker-end': 'url(#map-arrow)' }));
  });
  for (const [name, [x, y]] of at) {
    root.append(svg('circle', { cx: x, cy: y, r: 10, fill: '#16181d', stroke: '#fff', 'stroke-width': 3 }),
      svg('text', { x: left.has(name) ? x - 16 : x + 16, y: y + 10, 'text-anchor': left.has(name) ? 'end' : 'start', 'font-size': 44, 'font-weight': 700, fill: '#16181d', stroke: '#fff', 'stroke-width': 8, 'paint-order': 'stroke' }, name));
  }
  const last = shown === a.arrows.length;
  // The text beside the map is as large as the height of the slide allows.
  const side = h('div', { class: 'side-text' },
    a.arrows.length ? h('ol', { class: 'land-map-arrows' }, a.arrows.slice(0, shown).map((r: { label: string }) => h('li', null, rich(r.label)))) : null,
    last && a.takeaway ? h('div', { class: 'answer-card compact' }, points(a.takeaway, 'answer-text')) : null,
    a.source ? h('p', { class: 'muted figure-source' }, a.source) : null);
  fitText(side, side, 2.3, 1.4);
  return h('div', { class: 'view land-map-view' },
    h('h1', { class: 'headline' }, rich(a.title)),
    h('div', { class: 'land-map-row' },
      h('div', { class: 'land-map-box' }, root),
      side));
};
