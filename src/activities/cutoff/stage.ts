// The cutoff game on the projector. The plot is the one place on the stage that the
// tutor can move by hand: drag in it, or press ↑ and ↓, to widen or narrow the window
// around the cutoff in which the two sides are compared.
//
// The stage is redrawn from scratch every second and with every new answer, so the
// width of the window is kept here, outside the picture, and a drag listens on the
// whole window instead of on the plot it started in.

import { S } from '../../strings';
import { h, points, rich, svg } from '../../ui/dom';
import { answerCount, type StageEnv, type StageViewFn } from '../../stage/env';
import { ARM_COLOURS } from '../../stage/plots';
import { modePill } from '../../ui/pill';
import { CUTOFF, HIGHEST, LOWEST, MAX_WINDOW, NEAR, REAL_ABOVE, REAL_BELOW, REAL_JUMP, STEP, compareSides, studentsOf, type Side, type Student } from './def';

const INK = '#16181d';
const W = 1600, H = 440, LEFT = 190, RIGHT = 40, TOP = 80, BOTTOM = 370;
const JUMP = '#b3261e';
const signed = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x)}`;
const COLUMNS = (HIGHEST - LOWEST) / STEP;
const columnOf = (score: number) => Math.min(COLUMNS - 1, Math.floor((score - LOWEST) / STEP));
const xOf = (score: number) => LEFT + ((score - LOWEST) / (HIGHEST - LOWEST)) * (W - LEFT - RIGHT);

/** Half-width of the comparison window per activity, in test points. */
const windows = new Map<string, number>();
const clamp = (w: number) => Math.min(MAX_WINDOW, Math.max(STEP, Math.round(w / STEP) * STEP));
let current: { id: string; students: Student[]; takeaway?: string; ask?: string } | null = null;
let dragging = false;

function plot(students: Student[], window: number): SVGElement {
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'rd-plot', role: 'img', 'aria-label': S.rdPlotLabel });
  const yOf = (share: number) => BOTTOM - (share / 100) * (BOTTOM - TOP);
  const all = window >= MAX_WINDOW;
  // The window: only students inside it are compared.
  root.append(svg('rect', { x: xOf(CUTOFF - window), y: TOP - 22, width: xOf(CUTOFF + window) - xOf(CUTOFF - window), height: BOTTOM - TOP + 44,
    fill: '#fff6d6', stroke: '#c9a227', 'stroke-width': 3, rx: 12 }));
  for (const edge of [CUTOFF - window, CUTOFF + window]) {
    root.append(svg('rect', { x: xOf(edge) - 9, y: (TOP + BOTTOM) / 2 - 40, width: 18, height: 80, rx: 9, fill: '#c9a227' }));
  }
  for (const share of [0, 50, 100]) {
    root.append(
      svg('line', { x1: LEFT - 20, x2: W - RIGHT + 10, y1: yOf(share), y2: yOf(share), stroke: INK, 'stroke-width': share === 0 ? 3 : 1, opacity: share === 0 ? 1 : 0.25 }),
      svg('text', { x: LEFT - 34, y: yOf(share) + 10, 'text-anchor': 'end', 'font-size': 28, fill: INK }, `${share}%`));
  }
  root.append(svg('text', { x: 12, y: TOP - 34, 'font-size': 28, 'font-weight': 700, fill: INK }, S.shareWhoEnrol));
  for (let score = LOWEST; score <= HIGHEST; score += 15) {
    root.append(svg('text', { x: xOf(score), y: H - 12, 'text-anchor': 'middle', 'font-size': 28, fill: INK }, String(score)));
  }
  root.append(svg('line', { x1: xOf(CUTOFF), x2: xOf(CUTOFF), y1: TOP - 30, y2: BOTTOM + 22, stroke: INK, 'stroke-width': 4, 'stroke-dasharray': '14 10' }));

  // One dot per band of five points: the share of its students who enrol.
  for (let col = 0; col < COLUMNS; col++) {
    const group = students.filter((s) => columnOf(s.score) === col);
    if (!group.length) continue;
    const low = LOWEST + col * STEP, right = low >= CUTOFF;
    const enrolled = group.filter((s) => s.enrols).length;
    const inside = all || (right ? low + STEP <= CUTOFF + window : low >= CUTOFF - window);
    const dot = svg('circle', { cx: xOf(low + STEP / 2), cy: yOf((100 * enrolled) / group.length), r: Math.min(22, 9 + 3 * Math.sqrt(group.length)),
      fill: ARM_COLOURS[right ? 1 : 0], stroke: '#fff', 'stroke-width': 3, opacity: inside ? 1 : 0.2 });
    dot.append(svg('title', {}, `${low}–${low + STEP - 1}: ${S.enrolledOf(enrolled, group.length)}`));
    root.append(dot);
  }

  // The average on each side inside the window, and the jump between the two at the cutoff.
  const c = compareSides(students, window);
  const line = (side: Side, from: number, to: number, i: number) => {
    if (side.share !== null) root.append(svg('line', { x1: xOf(from), x2: xOf(to), y1: yOf(side.share), y2: yOf(side.share),
      stroke: ARM_COLOURS[i], 'stroke-width': 8, 'stroke-linecap': 'round', opacity: 0.85 }));
  };
  line(c.below, CUTOFF - window, CUTOFF, 0);
  line(c.above, CUTOFF, CUTOFF + window, 1);
  if (c.below.share !== null && c.above.share !== null && c.jump !== null) {
    root.append(
      svg('line', { x1: xOf(CUTOFF), x2: xOf(CUTOFF), y1: yOf(c.below.share), y2: yOf(c.above.share), stroke: JUMP, 'stroke-width': 10 }),
      svg('text', { x: xOf(CUTOFF) - 18, y: Math.min(yOf(c.below.share), yOf(c.above.share)) - 22, 'text-anchor': 'end', 'font-size': 34, 'font-weight': 800,
        fill: JUMP, stroke: '#fff6d6', 'stroke-width': 8, 'paint-order': 'stroke' }, `${S.theJump}: ${signed(c.jump)}`));
  }
  root.append(
    svg('text', { x: xOf(CUTOFF) - 16, y: TOP - 34, 'text-anchor': 'end', 'font-size': 28, 'font-weight': 700, fill: ARM_COLOURS[0] }, S.noLoanSide),
    svg('text', { x: xOf(CUTOFF) + 16, y: TOP - 34, 'font-size': 28, 'font-weight': 700, fill: ARM_COLOURS[1] }, S.loanFrom(CUTOFF)));
  return root;
}

function body(students: Student[], window: number, takeaway: string | undefined, ask: string | undefined): HTMLElement[] {
  const c = compareSides(students, window);
  const all = window >= MAX_WINDOW;
  const card = (i: number, title: string, side: Side) =>
    h('div', { class: 'median-card' },
      h('p', { class: 'version-label' }, h('span', { class: 'swatch', style: `background:${ARM_COLOURS[i]}` }), title),
      h('p', { class: 'median-value' }, side.share === null ? '–' : `${side.share}%`),
      h('p', { class: 'muted' }, `${S.enrolledOf(side.enrolled, side.n)}`));
  return [
    h('div', { class: 'rd-top' },
      h('div', { class: 'medians' },
        card(0, all ? S.allBelowCutoff : S.belowWithin(window), c.below),
        card(1, all ? S.allAboveCutoff : S.aboveWithin(window), c.above),
        h('div', { class: 'median-card rd-jump' },
          h('p', { class: 'version-label' }, S.theJump),
          h('p', { class: 'median-value' }, c.jump === null ? '–' : signed(c.jump)),
          h('p', { class: 'muted' }, S.jumpUnit)))),
    h('div', { class: 'rd-plot-box' }, plot(students, window)),
    h('p', { class: 'plot-note muted' }, S.rdHint(window)),
    ...(takeaway && !all ? [h('div', { class: 'answer-card compact' }, points(takeaway, 'answer-text'))] : []),
    ...(ask && all ? [h('p', { class: 'rd-ask' }, rich(ask))] : []),
  ];
}

function redrawBox(): void {
  const box = document.querySelector('.rd-box');
  if (!box || !current) return;
  box.replaceChildren(...body(current.students, windows.get(current.id) ?? MAX_WINDOW, current.takeaway, current.ask));
}

function setWindow(w: number): void {
  if (!current) return;
  const next = clamp(w);
  if (next === (windows.get(current.id) ?? MAX_WINDOW)) return;
  windows.set(current.id, next);
  redrawBox();
}

function dragTo(e: PointerEvent): void {
  const el = document.querySelector('.rd-plot') as SVGSVGElement | null;
  const matrix = el?.getScreenCTM();
  if (!el || !matrix) return;
  // From the screen to the plot's own coordinates, whatever size the plot is drawn at.
  const x = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()).x;
  const score = LOWEST + ((x - LEFT) / (W - LEFT - RIGHT)) * (HIGHEST - LOWEST);
  setWindow(Math.abs(score - CUTOFF));
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => {
    if (!(e.target instanceof Element) || !e.target.closest('.rd-plot')) return;
    dragging = true;
    e.preventDefault();
    dragTo(e);
  });
  window.addEventListener('pointermove', (e) => { if (dragging) dragTo(e); });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('keydown', (e) => {
    if (!current || !document.querySelector('.rd-box') || e.target instanceof HTMLInputElement) return;
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    setWindow((windows.get(current.id) ?? MAX_WINDOW) + (e.key === 'ArrowUp' ? STEP : -STEP));
  });
}

export const cutoffStage: StageViewFn = (env: StageEnv) => {
  const a = env.activity;
  const phase = env.frame.phase;

  if (phase === 'open' || phase === 'closed') {
    current = null;
    return h('div', { class: 'view centered' }, phase === 'open' ? modePill('phone') : null,
      h('div', { class: 'collecting' },
        points(a.intro, 'stage-question small'),
        h('h1', { class: 'stage-question' }, S.doYouEnrol),
        answerCount(env.ctl.responses(a.id).length)));
  }

  const students = studentsOf(a, env.ctl);
  if (phase === 'real') {
    current = null;
    const c = compareSides(students, NEAR);
    const pair = (title: string, below: string, above: string, jump: string, sub: string) =>
      h('div', { class: 'rd-real' },
        h('p', { class: 'version-label' }, title),
        h('div', { class: 'medians' },
          h('div', { class: 'median-card' },
            h('p', { class: 'muted' }, h('span', { class: 'swatch', style: `background:${ARM_COLOURS[0]}` }), S.justBelowCutoff),
            h('p', { class: 'median-value' }, below)),
          h('div', { class: 'median-card' },
            h('p', { class: 'muted' }, h('span', { class: 'swatch', style: `background:${ARM_COLOURS[1]}` }), S.justAboveCutoff),
            h('p', { class: 'median-value' }, above)),
          h('div', { class: 'median-card rd-jump' },
            h('p', { class: 'muted' }, S.theJump),
            h('p', { class: 'median-value' }, jump))),
        h('p', { class: 'muted' }, sub));
    const share = (s: Side) => (s.share === null ? '–' : `${s.share}%`);
    return h('div', { class: 'view' },
      h('h1', { class: 'headline' }, S.rdRealHeadline),
      h('div', { class: 'rd-real-row' },
        pair(S.inThisRoom, share(c.below), share(c.above), c.jump === null ? '–' : signed(c.jump), S.withinPoints(c.below.n + c.above.n, NEAR)),
        pair(S.inChile, `${REAL_BELOW}%`, `${REAL_ABOVE}%`, `+${REAL_JUMP}`, S.solisSource)),
      a.realTakeaway ? h('div', { class: 'answer-card compact' }, points(a.realTakeaway, 'answer-text')) : null);
  }

  current = { id: a.id, students, takeaway: a.takeaway, ask: a.ask };
  return h('div', { class: 'view' },
    h('h1', { class: 'headline' }, rich(S.rdHeadline)),
    h('div', { class: 'rd-box' }, body(students, windows.get(a.id) ?? MAX_WINDOW, a.takeaway, a.ask)));
};
