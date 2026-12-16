// Pitch and vote: every pair types one idea, a few ideas go into the final, the class
// votes for the best one on the phones, and the winner is highlighted and gets points.
//
// Session file fields:
//   text        the task
//   title       optional heading
//   mode        how students work on it (default pair)
//   hint        grey example text in the phone's text box
//   maxLength   characters per idea (default 120, at most 200)
//   finalists   how many ideas go into the vote, drawn at random (2 to 5, default 4); the
//               tutor can click an idea on the stage to swap it before the vote starts
//   simulated   example ideas for simulated students in a rehearsal (never sent to phones)
//
// Phases: show (type), final (the finalists on the stage), vote, result.
// Two response keys: "<id>" for the ideas, "<id>-vote" for the votes. Points for the ranking
// (aiboard): WINNER_POINTS for the winner, FINALIST_POINTS for the other finalists.
// A vote for the own idea does not count (the phone does not offer it either).

import { S } from '../../strings';
import type { ActivityDef, Resp } from '../../core/types';
import { shorten } from '../guess/def';

export const WINNER_POINTS = 10;
export const FINALIST_POINTS = 5;

export interface Finalist { pid: string; text: string }
export interface Scored extends Finalist { votes: number; won: boolean }

/** The finalists per activity, set by the stage view (kept while the stage page is open). */
export const finals = new Map<string, Finalist[]>();

export const voteKey = (id: string) => `${id}-vote`;

/** Votes per finalist. Votes for the own idea do not count; a tie has several winners. */
export function tally(list: Finalist[], votes: Resp[]): Scored[] {
  const n = list.map((f, i) => votes.filter((r) => r.v === i && r.pid !== f.pid).length);
  const most = Math.max(0, ...n);
  return list.map((f, i) => ({ pid: f.pid, text: f.text, votes: n[i], won: most > 0 && n[i] === most }));
}

/** Points for the ranking. */
export function pitchPoints(scored: Scored[]): Record<string, number> {
  return Object.fromEntries(scored.map((f) => [f.pid, f.won ? WINNER_POINTS : FINALIST_POINTS]));
}

export const pitchDef: ActivityDef = {
  type: 'pitch',

  validate(a, v) {
    v.only(a, ['type', 'id', 'text', 'title', 'mode', 'hint', 'maxLength', 'finalists', 'simulated']);
    v.text(a, 'text', { required: true, max: 400 });
    v.text(a, 'title', { max: 120 });
    v.text(a, 'hint', { max: 120 });
    a.mode ??= 'pair';
    if (!(a.mode in S.mode)) v.at('mode').err(`must be one of: ${Object.keys(S.mode).join(', ')}`);
    v.number(a, 'maxLength', { min: 20, max: 200 });
    a.maxLength ??= 120;
    v.number(a, 'finalists', { min: 2, max: 5 });
    if (a.finalists !== undefined && !Number.isInteger(a.finalists)) v.at('finalists').err('must be a whole number');
    a.finalists ??= 4;
    if (a.simulated !== undefined && (!Array.isArray(a.simulated) || a.simulated.length > 30
      || a.simulated.some((x: unknown) => typeof x !== 'string' || x.length > 200))) {
      v.at('simulated').err('must be a list of at most 30 short texts');
      a.simulated = undefined;
    }
  },

  itemCount: () => 0,
  phases: () => ['show', 'final', 'vote', 'result'],
  defaultPhases: () => ['show', 'final', 'vote', 'result'],
  phaseLabel: (_a, phase) => ({ show: S.phase.open, final: S.phase.pitchFinal, vote: S.phase.pitchVote, result: S.phase.pitchResult }[phase] ?? phase),
  stepLabel: (a) => `${S.step.pitch}: ${shorten(a.title ?? a.text, 44)}`,

  enter({ activity: a, frame, live }) {
    const base = { type: 'pitch', key: a.id, phase: frame.phase, title: a.title ?? null, mode: a.mode, text: a.text };
    const list = finals.get(a.id) ?? [];
    if (frame.phase === 'show') {
      return { view: { ...base, typed: true, max: a.maxLength, hint: a.hint ?? null, note: S.pitchNote(a.finalists) },
        open: { key: a.id, type: 'form', durationMs: null, n: 1 } };
    }
    if (frame.phase === 'vote') {
      return { view: { ...base, final: list },
        ...(list.length ? { open: { key: voteKey(a.id), type: 'choice' as const, durationMs: null, n: list.length } } : {}) };
    }
    if (frame.phase === 'result') {
      const scored = tally(list, live.responses(voteKey(a.id)));
      // The points are stored, so that the ranking survives a reload of the stage.
      return { view: { ...base, final: scored }, results: { id: `pitch-${a.id}`, data: { f: pitchPoints(scored) }, board: false } };
    }
    return { view: base };
  },
};
