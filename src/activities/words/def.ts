// Words: every phone types a short answer (a few words); the stage shows them all as a
// word wall, the same answers grouped and drawn larger the more phones typed them.
// The tutor can click a word on the stage to hide it (for that screen only). Then,
// one key press each, answer cards as in a prompt.
//
// Session file fields:
//   title      heading on stage and phones
//   text       the question
//   mode       how students work on it (pair, group, ...), as for prompts
//   maxLength  characters per answer (default 40, at most 80)
//   reveals    0 to 4 entries { title, text }: answer cards after the wall
//   live       true: the wall grows on the projector while phones answer (no extra
//              "wall" phase); good for an opening discussion
//   simulated  example answers for simulated students in a rehearsal (never sent to phones)
//
// Phases: open, wall (not with live), reveal1 ... revealN.
//
// An answer is stored like a form with one field: v = 0 and t = a JSON list with one
// text (the security rules for forms apply).

import { S } from '../../strings';
import type { ActivityDef, Resp } from '../../core/types';
import { shorten } from '../guess/def';
import { formTexts } from '../form/def';

/** Answers that only differ in case, spaces or a full stop count as the same. */
export const normWord = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^[\s"'„“.,!?;:-]+|[\s"'„“.,!?;:-]+$/g, '');

/** The word wall: one entry per different answer, most frequent first. */
export function wordWall(responses: Resp[]): { text: string; norm: string; n: number }[] {
  const groups = new Map<string, Map<string, number>>();
  for (const r of responses) {
    const t = formTexts(r, 1)?.[0]?.trim();
    if (!t) continue;
    const k = normWord(t);
    if (!k) continue;
    const forms = groups.get(k) ?? new Map<string, number>();
    forms.set(t, (forms.get(t) ?? 0) + 1);
    groups.set(k, forms);
  }
  return [...groups].map(([norm, forms]) => {
    const n = [...forms.values()].reduce((x, y) => x + y, 0);
    const text = [...forms].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0][0];
    return { text, norm, n };
  }).sort((x, y) => y.n - x.n || (x.norm < y.norm ? -1 : 1));
}

export const wordsDef: ActivityDef = {
  type: 'words',

  validate(a, v) {
    v.only(a, ['type', 'id', 'title', 'text', 'mode', 'maxLength', 'reveals', 'live', 'simulated']);
    v.bool(a, 'live');
    a.live ??= false;
    if (a.simulated !== undefined && (!Array.isArray(a.simulated) || a.simulated.length > 30 || a.simulated.some((x: unknown) => typeof x !== 'string' || x.length > 80))) {
      v.at('simulated').err('must be a list of at most 30 short texts');
      a.simulated = undefined;
    }
    v.text(a, 'title', { max: 120 });
    v.text(a, 'text', { required: true, max: 400 });
    if (a.mode !== undefined && !(a.mode in S.mode)) v.at('mode').err(`must be one of: ${Object.keys(S.mode).join(', ')}`);
    v.number(a, 'maxLength', { min: 10, max: 80 });
    a.maxLength ??= 40;
    if (a.reveals !== undefined && (!Array.isArray(a.reveals) || a.reveals.length > 4)) {
      v.at('reveals').err('must be a list of at most 4 answers');
      a.reveals = [];
    }
    a.reveals ??= [];
    a.reveals.forEach((r: any, i: number) => {
      const rv = v.at(`reveals[${i + 1}]`);
      if (typeof r !== 'object' || r === null) return rv.err('must have a title and a text');
      rv.only(r, ['title', 'text']);
      rv.text(r, 'title', { required: true, max: 80 });
      rv.text(r, 'text', { required: true, max: 700 });
    });
  },

  itemCount: () => 0,
  phases: (a) => ['open', ...(a.live ? [] : ['wall']), ...a.reveals.map((_r: unknown, i: number) => `reveal${i + 1}`)],
  defaultPhases(a) {
    return this.phases(a);
  },
  phaseLabel: (a, phase) => (phase === 'open' ? S.phase.open : phase === 'wall' ? S.phase.wall
    : S.phase.revealStep(Number(phase.slice(6)), a.reveals.length)),
  stepLabel: (a) => `${S.step.words}: ${shorten(a.title ?? a.text, 44)}`,

  enter({ activity: a, frame }) {
    const view = { type: 'words', key: a.id, phase: frame.phase, title: a.title ?? null, text: a.text, mode: a.mode ?? null, max: a.maxLength };
    if (frame.phase !== 'open') return { view };
    return { view, open: { key: a.id, type: 'form', durationMs: null, n: 1 } };
  },
};
