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
const W = 1600, H = 440, LEFT = 190, RIGHT = 40, MID = 200;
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
  // The window: only students inside it are compared.
  root.append(svg('rect', { x: xOf(CUTOFF - window), y: 8, width: xOf(CUTOFF + window) - xOf(CUTOFF - window), height: H - 66,
    fill: '#fff6d6', stroke: '#c9a227', 'stroke-width': 3, rx: 12 }));
  for (const edge of [CUTOFF - window, CUTOFF + window]) {
    root.append(svg('rect', { x: xOf(edge) - 9, y: MID - 40, width: 18, height: 80, rx: 9, fill: '#c9a227' }));
  }
  root.append(svg('line', { x1: LEFT - 20, x2: W - RIGHT + 10, y1: MID, y2: MID, stroke: INK, 'stroke-width': 3 }));
  for (let score = LOWEST; score <= HIGHEST; score += 15) {
    root.append(svg('text', { x: xOf(score), y: H - 14, 'text-anchor': 'middle', 'font-size': 30, fill: INK }, String(score)));
  }
  root.append(
    svg('text', { x: LEFT - 30, y: MID - 70, 'text-anchor': 'end', 'font-size': 30, 'font-weight': 700, fill: INK }, S.enrolShort),
    svg('text', { x: LEFT - 30, y: MID + 90, 'text-anchor': 'end', 'font-size': 30, 'font-weight': 700, fill: INK }, S.doNotEnrolShort));

  // One dot per student, in columns of five points: enrolling above the line, not enrolling below.
  const columns = new Map<number, { up: number; down: number }>();
  const tallest = Math.max(1, ...[...students.reduce((m, s) => {
    const k = `${columnOf(s.score)}${s.enrols}`;
    return m.set(k, (m.get(k) ?? 0) + 1);
  }, new Map<string, number>()).values()]);
  const gap = Math.min(34, (MID - 40) / tallest), r = Math.min(14, gap / 2 - 1);
  for (const s of [...students].sort((p, q) => p.score - q.score)) {
    const col = columnOf(s.score);
    const stack = columns.get(col) ?? { up: 0, down: 0 };
    columns.set(col, stack);
    const k = s.enrols ? stack.up++ : stack.down++;
    const inside = Math.abs(s.score + 0.5 - CUTOFF) <= window || window >= MAX_WINDOW;
    const colour = ARM_COLOURS[s.score >= CUTOFF ? 1 : 0];
    const dot = svg('circle', { cx: xOf(LOWEST + col * STEP + STEP / 2), cy: MID + (s.enrols ? -1 : 1) * (gap * (k + 0.5) + 8), r,
      fill: s.enrols ? colour : '#fff', stroke: colour, 'stroke-width': 4, opacity: inside ? 1 : 0.18 });
    dot.append(svg('title', {}, `${s.score}: ${s.enrols ? S.enrolShort : S.doNotEnrolShort}`));
    root.append(dot);
  }
  root.append(
    svg('line', { x1: xOf(CUTOFF), x2: xOf(CUTOFF), y1: 0, y2: H - 54, stroke: INK, 'stroke-width': 5, 'stroke-dasharray': '14 10' }),
    svg('text', { x: xOf(CUTOFF) + 16, y: 42, 'font-size': 30, 'font-weight': 700, fill: INK }, S.loanFrom(CUTOFF)));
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
          h('p', { class: 'median-value' }, c.jump === null ? '–' : `${c.jump > 0 ? '+' : c.jump < 0 ? '−' : ''}${Math.abs(c.jump)}`),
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
        pair(S.inThisRoom, share(c.below), share(c.above), c.jump === null ? '–' : `${c.jump > 0 ? '+' : c.jump < 0 ? '−' : ''}${Math.abs(c.jump)}`, S.withinPoints(c.below.n + c.above.n, NEAR)),
        pair(S.inChile, `${REAL_BELOW}%`, `${REAL_ABOVE}%`, `+${REAL_JUMP}`, S.solisSource)),
      a.realTakeaway ? h('div', { class: 'answer-card compact' }, points(a.realTakeaway, 'answer-text')) : null);
  }

  current = { id: a.id, students, takeaway: a.takeaway, ask: a.ask };
  return h('div', { class: 'view' },
    h('h1', { class: 'headline' }, rich(S.rdHeadline)),
    h('div', { class: 'rd-box' }, body(students, windows.get(a.id) ?? MAX_WINDOW, a.takeaway, a.ask)));
};
