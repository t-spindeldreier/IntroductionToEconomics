// Factory race on the projector: the story and who works where; each round while
// phones build (what each factory has, how many workers are done); the round's output
// per worker; and at the end the class's own development accounting.

import { S } from '../../strings';
import { h, points, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import type { StageViewFn } from '../../stage/env';
import { accounting, regionOf, roundStats, setupOf, type Setup } from './def';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const rate = (x: number | null) => (x === null ? '–' : x.toFixed(1));

function setupText(s: Setup): HTMLElement {
  return h('p', { class: 'factory-stage-setup' },
    h('span', { class: s.machine ? 'yes' : 'no' }, s.machine ? S.factoryMachine : S.factoryNoMachine),
    h('span', { class: s.tidy ? 'yes' : 'no' }, s.tidy ? S.factoryTidy : S.factoryMessy));
}

export const factoryStage: StageViewFn = (env) => {
  const a = env.activity;
  const round = env.frame.item ?? 0;
  const r = a.rounds[round];
  const names: string[] = [a.westName, a.eastName];
  const phase = env.frame.phase;

  if (phase === 'brief') {
    const counts = [0, 0];
    for (const p of env.ctl.participants.values()) counts[regionOf(p.pid, a.id)]++;
    return h('div', { class: 'view factory-view' },
      h('div', { class: 'pill-row' }, modePill('phone')),
      h('h1', { class: 'headline' }, S.factoryTitle),
      a.intro ? points(a.intro, 'factory-intro') : null,
      h('div', { class: 'factory-teams' }, names.map((n, i) =>
        h('div', { class: `factory-team r${i}` }, h('p', { class: 'factory-team-name' }, n), h('p', { class: 'factory-team-n' }, S.factoryWorkers(counts[i]))))));
  }

  if (phase === 'accounting') {
    const acc = accounting(a, round, env.ctl);
    const rows = acc.rounds.map((s, i) => h('tr', null,
      h('th', null, a.rounds[i].label),
      h('td', null, setupText(setupOf(a, i, 1))),
      h('td', { class: 'num' }, rate(s.regions[0].rate)),
      h('td', { class: 'num' }, rate(s.regions[1].rate)),
      h('td', { class: 'num strong' }, s.share === null ? '–' : pct(s.share))));
    const closed = acc.parts.reduce((x, p) => x + p.closed, 0);
    const labelOf = (l: string) => (l === 'capital' ? S.factoryCapital : l === 'tfp' ? S.factoryTfp : S.factoryBoth);
    return h('div', { class: 'view factory-view' },
      h('h1', { class: 'headline' }, S.factoryAccountingTitle),
      h('table', { class: 'factory-table' },
        h('thead', null, h('tr', null, h('th', null, ''), h('th', null, S.factoryEastHas(names[1])),
          h('th', { class: 'num' }, S.factoryPerMin(names[0])), h('th', { class: 'num' }, S.factoryPerMin(names[1])), h('th', { class: 'num' }, S.factoryShare(names[1], names[0])))),
        h('tbody', null, rows)),
      acc.gap !== null && acc.gap > 0 ? h('div', { class: 'factory-gap' },
        h('p', { class: 'factory-gap-title' }, S.factoryGapTitle(pct(acc.gap))),
        h('div', { class: 'factory-gap-bar' },
          acc.parts.map((p) => h('div', { class: `factory-gap-seg ${p.label}`, style: `flex:${Math.max(0.001, p.closed)}` }, `${labelOf(p.label)}: ${pct(p.closed)}`)),
          closed < 1 ? h('div', { class: 'factory-gap-seg rest', style: `flex:${1 - closed}` }, `${S.factoryLeft}: ${pct(1 - closed)}`) : null)) : null,
      acc.skills !== null ? h('p', { class: 'factory-skills' }, S.factorySkills(pct(acc.skills))) : null,
      a.takeaway ? h('div', { class: 'answer-card compact' }, points(a.takeaway, 'answer-text')) : null);
  }

  const s = roundStats(a, round, env.ctl);
  const setups = [setupOf(a, round, 0), setupOf(a, round, 1)];

  if (phase === 'open') {
    return h('div', { class: 'view factory-view' },
      h('div', { class: 'pill-row' }, modePill('phone')),
      h('p', { class: 'kicker' }, S.factoryRound(round + 1, a.rounds.length)),
      h('h1', { class: 'headline' }, rich(r.label)),
      r.text ? h('p', { class: 'factory-text' }, rich(r.text)) : null,
      h('div', { class: 'factory-teams' }, names.map((n, i) => {
        const g = s.regions[i];
        return h('div', { class: `factory-team r${i}` },
          h('p', { class: 'factory-team-name' }, n),
          setupText(setups[i]),
          h('div', { class: 'factory-meter' }, h('div', { style: `width:${g.workers ? (100 * g.done) / g.workers : 0}%` })),
          h('p', { class: 'factory-team-n' }, S.factoryDoneCount(g.done, g.workers)));
      })));
  }

  // result: output per worker in this round
  const top = Math.max(...s.regions.map((g) => g.rate ?? 0), 0.001);
  const earlier: { label: string; share: number | null }[] = a.rounds.slice(0, round).map((_x: unknown, i: number) => ({ label: a.rounds[i].label, share: roundStats(a, i, env.ctl).share }));
  return h('div', { class: 'view factory-view' },
    h('p', { class: 'kicker' }, S.factoryRound(round + 1, a.rounds.length)),
    h('h1', { class: 'headline' }, rich(r.label), ': ', S.factoryOutput),
    h('div', { class: 'factory-bars' }, names.map((n, i) => {
      const g = s.regions[i];
      return h('div', { class: `factory-bar-row r${i}` },
        h('div', { class: 'factory-bar-name' }, n, setupText(setups[i])),
        h('div', { class: 'factory-bar-track' }, h('div', { class: 'factory-bar', style: `width:${((g.rate ?? 0) / top) * 100}%` })),
        h('div', { class: 'factory-bar-value' }, rate(g.rate), h('span', null, S.factoryUnit)));
    })),
    h('p', { class: 'factory-share' }, s.share === null ? S.factoryNoShare : S.factoryShareLine(names[1], names[0], pct(s.share))),
    earlier.length ? h('p', { class: 'muted factory-earlier' }, S.factoryEarlier, ' ',
      earlier.map((e) => `${e.label}: ${e.share === null ? '–' : pct(e.share)}`).join(' · ')) : null);
};
