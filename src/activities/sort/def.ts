// Sort: students put 3 to 8 cards into 2 to 4 groups, for example policies into
// "capital", "skills" and "productivity (TFP)". The stage then shows for every card how
// the class sorted it, and on the next key press the right group with a short reason.
//
// Session file fields:
//   title      heading on stage and phones
//   text       the task
//   mode       how students work on it (pair, group, ...), as for prompts
//   groups     2 to 4 short labels
//   cards      3 to 8 entries { text, group, why }: group is the right label; why is
//              a short reason shown with the answers (optional)
//   takeaway   text under the answers (optional)
//
// Phases: open, class, answers.
//
// An answer is one whole number: the group of card i is digit i in base (number of
// groups). It is sent as an ordinary choice answer below groups^cards (at most 4^8),
// so the security rules need no change.

import { S } from '../../strings';
import type { ActivityDef, LiveData } from '../../core/types';
import { shorten } from '../guess/def';

export const encodeSort = (picks: number[], k: number) => picks.reduce((v, g, i) => v + g * k ** i, 0);
export function decodeSort(v: unknown, k: number, m: number): number[] | null {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= k ** m) return null;
  return Array.from({ length: m }, (_x, i) => Math.floor(v / k ** i) % k);
}

export function summariseSort(key: string, k: number, m: number, live: Pick<LiveData, 'responses'>) {
  const counts = Array.from({ length: m }, () => Array(k).fill(0) as number[]);
  let n = 0;
  for (const r of live.responses(key)) {
    const picks = decodeSort(r.v, k, m);
    if (!picks) continue;
    n++;
    picks.forEach((g, i) => { counts[i][g]++; });
  }
  return { n, counts };
}

export const sortDef: ActivityDef = {
  type: 'sort',

  validate(a, v) {
    v.only(a, ['type', 'id', 'title', 'text', 'mode', 'groups', 'cards', 'takeaway']);
    v.text(a, 'title', { max: 120 });
    v.text(a, 'text', { required: true, max: 300 });
    v.text(a, 'takeaway', { max: 600 });
    if (a.mode !== undefined && !(a.mode in S.mode)) v.at('mode').err(`must be one of: ${Object.keys(S.mode).join(', ')}`);
    if (!Array.isArray(a.groups) || a.groups.length < 2 || a.groups.length > 4 || !a.groups.every((x: unknown) => typeof x === 'string' && x.trim() && x.length <= 24)) {
      v.at('groups').err('must be a list of 2 to 4 short labels (at most 24 characters)');
      a.groups = [];
    }
    if (!Array.isArray(a.cards) || a.cards.length < 3 || a.cards.length > 8) {
      v.at('cards').err('must be a list of 3 to 8 cards');
      a.cards = [];
    }
    a.cards = a.cards.map((c: any, i: number) => {
      const cv = v.at(`cards[${i + 1}]`);
      if (typeof c !== 'object' || c === null) { cv.err('must have a text and a group'); return { text: '', group: 0, why: null }; }
      cv.only(c, ['text', 'group', 'why']);
      cv.text(c, 'text', { required: true, max: 110 });
      cv.text(c, 'why', { max: 160 });
      const g = a.groups.indexOf(c.group);
      if (g < 0) cv.at('group').err(`must be one of the groups: ${a.groups.join(', ')}`);
      return { text: c.text, group: g, why: c.why ?? null };
    });
  },

  itemCount: () => 0,
  phases: () => ['open', 'class', 'answers'],
  defaultPhases() {
    return ['open', 'class', 'answers'];
  },
  phaseLabel: (_a, phase) => (phase === 'open' ? S.phase.open : phase === 'class' ? S.phase.sortClass : S.phase.reveal),
  stepLabel: (a) => `${S.step.sort}: ${shorten(a.title ?? a.text, 44)}`,

  enter({ activity: a, frame }) {
    const view = { type: 'sort', key: a.id, phase: frame.phase, title: a.title ?? null, text: a.text, mode: a.mode ?? null,
      groups: a.groups, cards: a.cards.map((c: any) => c.text) };
    if (frame.phase !== 'open') return { view };
    return { view, open: { key: a.id, type: 'choice', durationMs: null, n: a.groups.length ** a.cards.length } };
  },
};

export const sortLabel = (v: number, groups: string[], m: number): string | null => {
  const p = decodeSort(v, groups.length, m);
  return p ? p.map((g) => groups[g]).join(' | ') : null;
};
