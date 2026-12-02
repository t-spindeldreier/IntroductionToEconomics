// Schools: the game about why field experiments randomize, after Miguel and Kremer
// (2004), "Worms". Every phone runs an NGO with deworming pills for 6 of 12 schools
// and picks the schools by hand. A year later the app compares "their" schools with
// the rest, as a naive evaluation would. Then the same comparison is made for a coin
// that picked 6 schools for each phone.
//
// The 12 schools are the same for everyone and are a simulation, not the study's data:
// attendance levels are made up around the study's average (about 70%), and the pills
// add EFFECT points in every school that gets them, the paper's total effect on
// treatment schools (7.5 percentage points, Table IX). So the right answer is known,
// and every difference between an estimate and EFFECT comes from who chose the schools.
//
// Session file fields:
//   intro               the story on the projector before the choice
//   question            shown while the phones choose
//   yearTakeaway        under the class's estimates, if they are clearly below the true effect
//   yearTakeawayOther   the same, if they are not (default: yearTakeaway)
//   picksTakeaway       under "who got the pills?"
//   takeaway            under the comparison of hand and coin
//
// Phases: brief, open, closed, year, picks, coin.
//
// An answer is one whole number: bit i is set if school i got pills. It travels as an
// ordinary choice answer (a number below 4096), so the security rules need no change.

import { S } from '../../strings';
import type { Activity, ActivityDef, LiveData } from '../../core/types';
import { armOf } from '../../core/identity';
import { median } from '../../core/stats';

/** Percentage points of attendance that the pills add in a school. */
export const EFFECT = 7.5;
export const PILLS = 6;

/** name, attendance last year (%), attendance this year without pills (%). */
export const SCHOOLS: [string, number, number][] = [
  ['A', 62, 63], ['B', 79, 78], ['C', 68, 70], ['D', 74, 73], ['E', 58, 60], ['F', 82, 81],
  ['G', 71, 70], ['H', 64, 66], ['I', 77, 78], ['J', 60, 59], ['K', 69, 71], ['L', 75, 74],
];
export const ALL = (1 << SCHOOLS.length) - 1;

export const has = (mask: number, i: number) => (mask & (1 << i)) !== 0;
export const count = (mask: number) => SCHOOLS.reduce((n, _s, i) => n + (has(mask, i) ? 1 : 0), 0);
export const validPick = (mask: unknown): mask is number =>
  typeof mask === 'number' && Number.isInteger(mask) && mask >= 0 && mask <= ALL && count(mask) === PILLS;

const r1 = (x: number) => Math.round(x * 10) / 10;

/** What a naive evaluation sees one year later: the schools with pills against the rest. */
export function compare(mask: number): { treated: number; others: number; diff: number } {
  let t = 0, o = 0;
  SCHOOLS.forEach(([, , now], i) => { if (has(mask, i)) t += now + EFFECT; else o += now; });
  // Rounded as shown, so that the subtraction on the screen can be checked by hand.
  const treated = r1(t / PILLS), others = r1(o / (SCHOOLS.length - PILLS));
  return { treated, others, diff: r1(treated - others) };
}

/** The 6 schools a coin picks for this phone: fixed by its id, so stage and phone agree. */
export function coinPick(pid: string, activityId: string): number {
  const order = SCHOOLS.map((_s, i) => [armOf(pid, `${activityId}:coin:${i}`, 1 << 30), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return order.slice(0, PILLS).reduce((mask, [, i]) => mask | (1 << i), 0);
}

export function summariseSchools(a: Activity, live: Pick<LiveData, 'responses'>) {
  const hand: number[] = [], coin: number[] = [];
  const picked = SCHOOLS.map(() => 0);
  for (const r of live.responses(a.id)) {
    if (!validPick(r.v)) continue;
    hand.push(compare(r.v).diff);
    coin.push(compare(coinPick(r.pid, a.id)).diff);
    SCHOOLS.forEach((_s, i) => { if (has(r.v, i)) picked[i]++; });
  }
  const handMedian = median(hand), coinMedian = median(coin);
  return { n: hand.length, hand, coin, picked, handMedian, coinMedian,
    /** Did the class's own comparisons clearly understate what the pills do? */
    low: handMedian !== null && handMedian <= EFFECT - 2 };
}

export const yearTakeawayOf = (a: Activity, low: boolean): string | undefined =>
  (low ? a.yearTakeaway : a.yearTakeawayOther ?? a.yearTakeaway);

export const schoolsDef: ActivityDef = {
  type: 'schools',

  validate(a, v) {
    v.only(a, ['type', 'id', 'intro', 'question', 'yearTakeaway', 'yearTakeawayOther', 'picksTakeaway', 'takeaway']);
    v.text(a, 'intro', { required: true, max: 500 });
    v.text(a, 'question', { required: true, max: 200 });
    for (const f of ['yearTakeaway', 'yearTakeawayOther', 'picksTakeaway', 'takeaway']) v.text(a, f, { max: 500 });
  },

  itemCount: () => 0,
  phases: () => ['brief', 'open', 'closed', 'year', 'picks', 'coin'],
  defaultPhases() {
    return this.phases({} as Activity);
  },
  phaseLabel: (_a, phase) => ({ brief: S.phase.show, open: S.phase.open, closed: S.phase.closed,
    year: S.phase.revealStep(1, 3), picks: S.phase.revealStep(2, 3), coin: S.phase.revealStep(3, 3) }[phase] ?? phase),
  stepLabel: () => S.step.schools,

  enter({ activity: a, frame }) {
    const view = { type: 'schools', key: a.id, phase: frame.phase, q: a.question };
    if (frame.phase !== 'open') return { view };
    return { view, open: { key: a.id, type: 'choice', durationMs: null, n: ALL + 1 } };
  },
};
