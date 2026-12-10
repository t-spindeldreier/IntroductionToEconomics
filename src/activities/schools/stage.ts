// The school game on the projector: the story and the 12 schools, then what the
// class's own comparisons say, who got the pills, and what a coin would have found.

import { S } from '../../strings';
import { h, points, rich } from '../../ui/dom';
import { answerCount, type StageViewFn } from '../../stage/env';
import { ARM_COLOURS, dotPlot } from '../../stage/plots';
import { modePill } from '../../ui/pill';
import { EFFECT, PILLS, SCHOOLS, summariseSchools, yearTakeawayOf } from './def';

const signed = (x: number | null) => (x === null ? '–' : `${x > 0.049 ? '+' : x < -0.049 ? '−' : ''}${Math.abs(x).toFixed(1)}`);
const AXIS = { min: -10, max: 20, scale: 'linear', step: 5 };

/** The 12 schools with last year's attendance; with `picked`, how many phones gave each one pills. */
function schoolList(picked: number[] | null, n: number): HTMLElement {
  const order = SCHOOLS.map((s, i) => ({ s, i })).sort((x, y) => (picked ? x.s[1] - y.s[1] : x.i - y.i));
  return h('div', { class: `school-list ${picked ? 'with-picks' : ''}` }, order.map(({ s: [name, before], i }) => {
    const share = picked && n ? picked[i] / n : 0;
    return h('div', { class: 'school-row' },
      h('span', { class: 'school-name' }, `${S.schoolWord} ${name}`),
      h('span', { class: 'school-before' }, `${before}%`),
      picked
        ? h('span', { class: 'school-track' }, h('span', { class: 'school-fill', style: `width:${share * 100}%` }),
          h('span', { class: 'school-share' }, n ? `${Math.round(share * 100)}%` : '–'))
        : h('span', { class: 'school-track plain' }, h('span', { class: 'school-fill', style: `width:${before}%` })));
  }));
}

export const schoolsStage: StageViewFn = (env) => {
  const a = env.activity;
  const phase = env.frame.phase;

  if (phase === 'brief' || phase === 'open' || phase === 'closed') {
    return h('div', { class: 'view map-view' },
      h('div', { class: 'school-panel' },
        h('p', { class: 'kicker' }, S.attendanceLastYear),
        schoolList(null, 0)),
      h('div', { class: 'map-side' },
        phase === 'open' ? modePill('phone') : null,
        phase === 'brief' ? points(a.intro, 'stage-question small') : h('h1', { class: 'stage-question' }, rich(a.question)),
        phase === 'brief' ? null : h('p', { class: 'hint' }, S.pillsFor(PILLS, SCHOOLS.length)),
        phase === 'brief' ? null : answerCount(env.ctl.responses(a.id).length)));
  }

  const s = summariseSchools(a, env.ctl);

  if (phase === 'picks') {
    return h('div', { class: 'view' },
      h('h1', { class: 'headline' }, S.whoGotPills),
      h('p', { class: 'kicker' }, S.whoGotPillsSub),
      schoolList(s.picked, s.n),
      a.picksTakeaway ? h('div', { class: 'answer-card compact' }, points(a.picksTakeaway, 'answer-text')) : null);
  }

  const coin = phase === 'coin';
  const rows = [{ label: S.youChose, values: s.hand, median: s.handMedian }];
  if (coin) rows.push({ label: S.coinChose, values: s.coin, median: s.coinMedian });
  const card = (i: number, title: string, value: number | null) =>
    h('div', { class: 'median-card' },
      h('p', { class: 'version-label' }, h('span', { class: 'swatch', style: `background:${ARM_COLOURS[i]}` }), title),
      h('p', { class: 'median-value' }, signed(value)),
      h('p', { class: 'muted' }, `${S.medianDifference} · ${S.managersNgo(s.n)}`));
  const text = coin ? a.takeaway : yearTakeawayOf(a, s.low);
  // The plot takes most of the slide; the medians and the takeaway sit in a column next to it.
  return h('div', { class: 'view schools-view' },
    h('div', { class: 'pill-row' }, modePill('phone')),
    h('h1', { class: 'headline' }, coin ? S.sameSchoolsCoin : S.oneYearLater),
    h('p', { class: 'kicker' }, coin ? S.schoolsCompared : S.oneYearLaterSub),
    h('div', { class: 'schools-body' },
      h('div', { class: 'schools-plot' },
        dotPlot(rows, AXIS, coin ? { value: EFFECT, label: S.truePillEffect(signed(EFFECT)) } : null,
          { rowH: coin ? 300 : 520, r: 22, font: 54 }),
        h('p', { class: 'plot-note muted' }, '▏ = ', S.median)),
      h('div', { class: 'schools-side' },
        h('div', { class: 'medians' }, card(0, S.youChose, s.handMedian), coin ? card(1, S.coinChose, s.coinMedian) : null),
        text ? h('div', { class: 'answer-card compact' }, points(text, 'answer-text')) : null)));
};
