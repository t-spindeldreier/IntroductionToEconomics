// Factory race: the students ARE the workers. Every phone belongs to the West or the
// East factory for the whole game (fixed by its id) and builds cars on the phone: a car
// is a fixed series of parts, tapped in order. Each round the factories can differ in
//   machine  (capital)  a robot fits three parts in one tap: 4 taps a car instead of 6
//   tidy     (TFP)      the parts stay in order and the next one lights up; without it,
//                        the buttons are shuffled after every tap and nothing lights up
// Skills are the same people in both factories, and a training round makes sure
// everybody has practised. After the rounds the class does development accounting on
// its own gap: how much did machines close, how much did organisation close?
//
// Session file fields:
//   intro      the story, on the projector in the phase brief (optional)
//   cars       cars per round per worker (3 to 12, default 6)
//   westName, eastName   names of the factories (default "West", "East")
//   rounds     1 to 5 entries { label, text, west, east }: west and east list what that
//              factory has in the round: machine, tidy (or nothing: [])
//   takeaway   text under the accounting (optional)
//
// Every round is an item of the activity (its own response key, like quiz items).
// Phases: brief (story, best only for round 1), open (build), result (that round's
// output per worker), accounting (all rounds, and what closed the gap; best only for
// the last round). Steps choose them, e.g. { activity: race, items: [1], phases: [brief, open, result] }.
//
// An answer is the time a worker needed for all cars, in tenths of a second, counted
// from the first tap: an ordinary choice answer below TIME_N, so the security rules
// need no change. The clock is on the phone; nothing counts down.

import { S } from '../../strings';
import type { Activity, ActivityDef, LiveData } from '../../core/types';
import { armOf } from '../../core/identity';

export const TIME_N = 6001; // up to 10 minutes, in tenths of a second
export const SETUP = ['machine', 'tidy'] as const;

/** The parts of a car, in the order they are fitted. The machine fits ROBOT in one tap. */
export const PARTS = ['Frame', 'Engine', 'Wheels', 'Doors', 'Windows', 'Paint'];
export const ROBOT = [2, 3, 4];

/** 0 = West, 1 = East: fixed per phone for the whole game. */
export const regionOf = (pid: string, id: string) => armOf(pid, `${id}:region`, 2);

/** The buttons a worker has: part indices, or -1 for the robot. */
export const stepsOf = (machine: boolean): number[] => (machine ? [0, 1, -1, 5] : [0, 1, 2, 3, 4, 5]);

export interface Setup { machine: boolean; tidy: boolean }
export const setupOf = (a: Activity, round: number, region: number): Setup => {
  const list: string[] = a.rounds[round]?.[region === 0 ? 'west' : 'east'] ?? [];
  return { machine: list.includes('machine'), tidy: list.includes('tidy') };
};

/** Cars per worker and minute from an answer, or null. */
export const rateOf = (v: unknown, cars: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v > 0 && v < TIME_N ? (cars * 600) / v : null;

export interface RoundStats {
  /** Per region (West, East): workers, finished, average cars per worker and minute. */
  regions: { workers: number; done: number; rate: number | null }[];
  /** East as a share of West, or null. */
  share: number | null;
}

export function roundStats(a: Activity, round: number, live: Pick<LiveData, 'responses' | 'participants'>): RoundStats {
  const regions = [0, 1].map(() => ({ workers: 0, done: 0, sum: 0 }));
  for (const p of live.participants.values()) regions[regionOf(p.pid, a.id)].workers++;
  for (const r of live.responses(`${a.id}-${round + 1}`)) {
    const rate = rateOf(r.v, a.cars);
    if (rate === null) continue;
    const g = regions[regionOf(r.pid, a.id)];
    g.done++;
    g.sum += rate;
  }
  const out = regions.map((g) => ({ workers: Math.max(g.workers, g.done), done: g.done, rate: g.done ? g.sum / g.done : null }));
  const share = out[0].rate && out[1].rate !== null ? out[1].rate / out[0].rate : null;
  return { regions: out, share };
}

/** What changed for the East between two rounds, as a group label. */
export function changeOf(a: Activity, from: number, to: number): 'capital' | 'tfp' | 'both' | null {
  const x = setupOf(a, from, 1), y = setupOf(a, to, 1);
  const wx = setupOf(a, from, 0), wy = setupOf(a, to, 0);
  if (wx.machine !== wy.machine || wx.tidy !== wy.tidy) return null; // the West changed too: not comparable
  const m = x.machine !== y.machine, t = x.tidy !== y.tidy;
  return m && t ? 'both' : m ? 'capital' : t ? 'tfp' : null;
}

/**
 * The class's development accounting. The baseline is the first round in which the two
 * factories differ; every later round's change in the gap (East as a share of West) is
 * put down to what changed for the East.
 */
export function accounting(a: Activity, upTo: number, live: Pick<LiveData, 'responses' | 'participants'>) {
  const rounds: RoundStats[] = a.rounds.slice(0, upTo + 1).map((_r: unknown, i: number) => roundStats(a, i, live));
  const differs = (i: number) => {
    const w = setupOf(a, i, 0), e = setupOf(a, i, 1);
    return w.machine !== e.machine || w.tidy !== e.tidy;
  };
  const base = rounds.findIndex((_r: RoundStats, i: number) => differs(i) && rounds[i].share !== null);
  const parts: { label: 'capital' | 'tfp' | 'both'; closed: number }[] = [];
  let gap: number | null = null;
  if (base >= 0) {
    gap = 1 - rounds[base].share!;
    let prev = base;
    for (let i = base + 1; i < rounds.length; i++) {
      const c = changeOf(a, prev, i);
      if (!c || rounds[i].share === null) continue;
      parts.push({ label: c, closed: (rounds[i].share! - rounds[prev].share!) / gap });
      prev = i;
    }
  }
  // Training: both factories the same, so any difference is skills (the people).
  const same = rounds.findIndex((r: RoundStats, i: number) => !differs(i) && r.share !== null);
  return { rounds, base, gap, parts, skills: same >= 0 ? rounds[same].share : null };
}

export const factoryDef: ActivityDef = {
  type: 'factory',

  validate(a, v) {
    v.only(a, ['type', 'id', 'intro', 'cars', 'westName', 'eastName', 'rounds', 'takeaway']);
    v.text(a, 'intro', { max: 600 });
    v.text(a, 'takeaway', { max: 700 });
    v.text(a, 'westName', { max: 30 });
    v.text(a, 'eastName', { max: 30 });
    a.westName ??= 'West';
    a.eastName ??= 'East';
    v.number(a, 'cars', { min: 3, max: 12 });
    if (a.cars !== undefined && !Number.isInteger(a.cars)) v.at('cars').err('must be a whole number');
    a.cars ??= 6;
    if (!Array.isArray(a.rounds) || a.rounds.length < 1 || a.rounds.length > 5) {
      v.at('rounds').err('must be a list of 1 to 5 rounds');
      a.rounds = [];
    }
    a.rounds.forEach((r: any, i: number) => {
      const rv = v.at(`rounds[${i + 1}]`);
      if (typeof r !== 'object' || r === null) return rv.err('must have a label, west and east');
      rv.only(r, ['label', 'text', 'west', 'east']);
      rv.text(r, 'label', { required: true, max: 40 });
      rv.text(r, 'text', { max: 300 });
      for (const side of ['west', 'east']) {
        r[side] ??= [];
        if (!Array.isArray(r[side]) || r[side].some((x: unknown) => !SETUP.includes(x as any))) {
          rv.at(side).err(`must be a list of: ${SETUP.join(', ')} (or [] for nothing)`);
          r[side] = [];
        }
      }
      r.text ??= null;
    });
  },

  itemCount: (a) => a.rounds.length,
  phases: () => ['brief', 'open', 'result', 'accounting'],
  defaultPhases: () => ['open', 'result'],
  phaseLabel: (_a, phase) => ({ brief: S.phase.show, open: S.phase.factoryBuild, result: S.phase.factoryResult, accounting: S.phase.factoryAccounting }[phase] ?? phase),
  stepLabel: (a, item) => `${S.step.factory}: ${a.rounds[item ?? 0]?.label ?? ''}`,

  enter({ activity: a, frame }) {
    const round = frame.item ?? 0;
    const r = a.rounds[round];
    const view = { type: 'factory', key: frame.key, phase: frame.phase, id: a.id, cars: a.cars, label: r.label,
      names: [a.westName, a.eastName], setups: [setupOf(a, round, 0), setupOf(a, round, 1)] };
    if (frame.phase !== 'open') return { view };
    return { view, open: { key: frame.key, type: 'choice', durationMs: null, n: TIME_N } };
  },
};
