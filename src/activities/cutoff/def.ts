// Cutoff: a regression discontinuity made in class, after Solis (2017), "Credit Access
// and College Enrollment". In Chile, students from the four poorest income quintiles
// could get a state loan for university fees if they scored at least 475 points on the
// national admission test (PSU; mean 500, standard deviation 110).
//
// Every phone gets a test score between 445 and 505, is told whether that is enough for
// the loan, and decides whether to enrol. The projector then shows every student as a
// dot at their score, and the tutor narrows or widens the window around the cutoff in
// which the two sides are compared (drag in the plot, or the keys ↑ and ↓).
//
// The scores are dealt by a hash of the phone's id, as the versions of a guess are, so
// nobody chooses a side of the cutoff. The real numbers of the last phase are from the
// paper: 18% of students just below the cutoff enrolled immediately, 36% just above.
//
// Session file fields:
//   intro          the story on the projector while the phones decide
//   ask            a question under the plot while it still shows all students
//   takeaway       under the plot
//   realTakeaway   under the numbers of the real study
//
// Phases: open, closed, plot, real.

import { S } from '../../strings';
import type { Activity, ActivityDef, LiveData } from '../../core/types';
import { armOf } from '../../core/identity';

export const CUTOFF = 475, LOWEST = 445, HIGHEST = 505;
export const MAX_WINDOW = CUTOFF - LOWEST, STEP = 5;
/** The window for the class's own numbers next to the real study: narrow, but not down to a handful of students. */
export const NEAR = 15;
/** Solis (2017), p. 581: immediate enrolment just below and just above the cutoff, in percent. */
export const REAL_BELOW = 18, REAL_ABOVE = 36, REAL_JUMP = 17.5;

export const scoreOf = (pid: string, activityId: string) => LOWEST + armOf(pid, activityId, HIGHEST - LOWEST + 1);
export const hasLoan = (score: number) => score >= CUTOFF;

export interface Student { score: number; enrols: boolean }

export function studentsOf(a: Activity, live: Pick<LiveData, 'responses'>): Student[] {
  return live.responses(a.id).filter((r) => r.v === 0 || r.v === 1)
    .map((r) => ({ score: scoreOf(r.pid, a.id), enrols: r.v === 0 }));
}

export interface Side { n: number; enrolled: number; share: number | null }

/** Both sides of the cutoff, for the students at most `window` points away from it. */
export function compareSides(students: Student[], window: number): { below: Side; above: Side; jump: number | null } {
  const side = (keep: (s: Student) => boolean): Side => {
    const group = students.filter(keep);
    const enrolled = group.filter((s) => s.enrols).length;
    return { n: group.length, enrolled, share: group.length ? Math.round((100 * enrolled) / group.length) : null };
  };
  const below = side((s) => s.score < CUTOFF && s.score >= CUTOFF - window);
  // With the widest window the top score belongs to the right side as well.
  const above = side((s) => s.score >= CUTOFF && (s.score < CUTOFF + window || window >= MAX_WINDOW));
  return { below, above, jump: below.share === null || above.share === null ? null : above.share - below.share };
}

export const cutoffDef: ActivityDef = {
  type: 'cutoff',

  validate(a, v) {
    v.only(a, ['type', 'id', 'intro', 'ask', 'takeaway', 'realTakeaway']);
    v.text(a, 'ask', { max: 300 });
    v.text(a, 'intro', { required: true, max: 400 });
    v.text(a, 'takeaway', { max: 500 });
    v.text(a, 'realTakeaway', { max: 500 });
  },

  itemCount: () => 0,
  phases: () => ['open', 'closed', 'plot', 'real'],
  defaultPhases() {
    return this.phases({} as Activity);
  },
  phaseLabel: (_a, phase) => ({ open: S.phase.open, closed: S.phase.closed,
    plot: S.phase.revealStep(1, 2), real: S.phase.revealStep(2, 2) }[phase] ?? phase),
  stepLabel: () => S.step.cutoff,

  enter({ activity: a, frame }) {
    const view = { type: 'cutoff', key: a.id, phase: frame.phase };
    if (frame.phase !== 'open') return { view };
    return { view, open: { key: a.id, type: 'choice', durationMs: null, n: 2 } };
  },
};
