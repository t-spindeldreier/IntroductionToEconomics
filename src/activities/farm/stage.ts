// The land market game on the projector: the story; round 1 (every farm 1 hectare,
// whatever the skill); round 2 while the market is open; and the result: farm size by
// skill before and after, and the class's total harvest against the best possible one.

import { S } from '../../strings';
import { h, points, svg } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import type { StageViewFn } from '../../stage/env';
import { ARM_COLOURS } from '../../stage/plots';
import { MAX_HA, settleFarms } from './def';

const INK = '#16181d';
const GRID = '#d9dbe0';
const BEFORE = '#9aa1ad';

/** Average farm size by skill: grey bars for family land (always 1 ha), blue bars after the market. */
function farmChart(bySkill: { skill: number; n: number; ha: number | null }[], after: boolean): SVGElement {
  const W = 1600, H = 720, left = 120, right = 30, top = 30, bottom = 120;
  const plotW = W - left - right, plotH = H - top - bottom;
  const y = (ha: number) => top + plotH - (ha / MAX_HA) * plotH;
  const groupW = plotW / bySkill.length;
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'farm-chart', role: 'img', 'aria-label': S.farmChartLabel });
  for (let ha = 0; ha <= MAX_HA; ha++) {
    root.append(
      svg('line', { x1: left, x2: W - right, y1: y(ha), y2: y(ha), stroke: GRID, 'stroke-width': 2 }),
      svg('text', { x: left - 20, y: y(ha) + 14, 'text-anchor': 'end', 'font-size': 40, fill: INK }, `${ha} ha`));
  }
  bySkill.forEach((g, i) => {
    const gx = left + i * groupW;
    const bw = after ? groupW * 0.36 : groupW * 0.5;
    const bar = (x: number, ha: number, fill: string, label: string) => {
      const rect = svg('rect', { x, y: y(ha), width: bw, height: Math.max(0, y(0) - y(ha)), fill, rx: 6 });
      rect.append(svg('title', {}, label));
      root.append(rect);
    };
    if (g.n > 0) {
      bar(after ? gx + groupW * 0.12 : gx + groupW * 0.25, 1, BEFORE, `${g.skill} t/ha: ${S.farmFamily}, 1 ha`);
      if (after && g.ha !== null) bar(gx + groupW * 0.52, g.ha, ARM_COLOURS[0], `${g.skill} t/ha: ${S.farmMarket}, ${g.ha.toFixed(1)} ha`);
    }
    root.append(svg('text', { x: gx + groupW / 2, y: H - bottom + 50, 'text-anchor': 'middle', 'font-size': 40, fill: INK }, String(g.skill)));
  });
  root.append(svg('text', { x: left + plotW / 2, y: H - 14, 'text-anchor': 'middle', 'font-size': 38, fill: INK }, S.farmSkillAxis));
  return root;
}

function total(label: string, value: string, sub: string | null, colour: string | null): HTMLElement {
  return h('div', { class: 'median-card' },
    h('p', { class: 'version-label' }, colour ? h('span', { class: 'swatch', style: `background:${colour}` }) : null, label),
    h('p', { class: 'median-value' }, value),
    sub ? h('p', { class: 'muted' }, sub) : null);
}

export const farmStage: StageViewFn = (env) => {
  const a = env.activity;
  const phase = env.frame.phase;

  if (phase === 'brief') {
    return h('div', { class: 'view centered' },
      h('div', { class: 'pill-row' }, modePill('phone')),
      h('h1', { class: 'headline' }, S.farmTitle),
      points(a.intro, 'stage-question small'));
  }

  if (phase === 'open') {
    return h('div', { class: 'view centered' },
      h('div', { class: 'pill-row' }, modePill('group'), modePill('phone')),
      h('h1', { class: 'headline' }, S.farmRound2),
      points(a.market, 'stage-question small'),
      h('p', { class: 'count' }, h('span', { class: 'count-number' }, env.ctl.responses(a.id).length), ' ', S.farmDealsSoFar));
  }

  const s = settleFarms(a.id, env.ctl.live);
  const pct = s.before ? Math.round((100 * (s.after - s.before)) / s.before) : 0;
  const after = phase === 'after';
  return h('div', { class: 'view farm-view' },
    h('div', { class: 'pill-row' }, modePill('phone')),
    h('h1', { class: 'headline' }, after ? S.farmRound2Result : S.farmRound1),
    h('p', { class: 'kicker' }, after ? S.farmChartSubAfter : S.farmChartSub),
    h('div', { class: 'medians farm-totals' },
      total(S.farmFamily, `${s.before} t`, S.farmers(s.n), BEFORE),
      after ? total(S.farmMarket, `${s.after} t`, `${pct >= 0 ? '+' : '−'}${Math.abs(pct)}% · ${S.farmDeals(s.deals)}`, ARM_COLOURS[0]) : null,
      total(S.farmBest, `${s.best} t`, S.farmBestSub(MAX_HA), null)),
    h('div', { class: 'schools-body' },
      h('div', { class: 'schools-plot' }, farmChart(s.bySkill, after),
        h('p', { class: 'plot-note muted' }, after ? S.farmLegendAfter : S.farmLegend)),
      h('div', { class: 'schools-side' },
        after && s.traders ? h('p', { class: 'farm-gain' }, S.farmGainers(s.better, s.traders, s.worse)) : null,
        (after ? a.takeaway : a.family) ? h('div', { class: 'answer-card compact' }, points(after ? a.takeaway : a.family, 'answer-text')) : null)));
};
