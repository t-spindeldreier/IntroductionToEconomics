// Form: students (usually one phone per pair) fill in a few text fields, for example
// the plan of their own experiment. The stage then shows the answers one by one:
// in the phase "browse" every key press shows the next answer, and after the last
// one the session moves on. Answers appear on the projector without nicknames.
//
// Session file fields:
//   title      heading on stage and phones
//   text       the task
//   mode       how students work on it (pair, group, ...), as for prompts
//   fields     2 to 8 entries { label, hint }: one text field each; hint is the grey example text
//   maxLength  characters per field (default 300, at most 1000; all fields together at most 9000)
//   show       how many answers the stage shows, drawn at random (default: all)
//
// An answer is stored as an ordinary response with v = 0 and t = the fields as a
// JSON list of texts (the security rules limit its length).

import { S } from '../../strings';
import type { ActivityDef, EnterContext, FramePatch, Resp } from '../../core/types';
import { shorten } from '../guess/def';
import { armOf } from '../../core/identity';

export const FORM_MAX_TOTAL = 9000; // characters of the JSON text; the rules allow 10000

/** The texts of one answer, or null if the stored text is not a list of strings. */
export function formTexts(r: Pick<Resp, 't'>, n: number): string[] | null {
  if (typeof r.t !== 'string') return null;
  try {
    const x = JSON.parse(r.t);
    if (!Array.isArray(x) || x.length !== n || !x.every((s) => typeof s === 'string')) return null;
    return x;
  } catch {
    return null;
  }
}

/** The answers to show, oldest first, without empty or broken ones. */
export function formAnswers(responses: Resp[], n: number): string[][] {
  return [...responses].sort((a, b) => a.at - b.at)
    .map((r) => formTexts(r, n))
    .filter((x): x is string[] => x !== null && x.some((s) => s.trim() !== ''));
}

/**
 * At most `max` answers in a random order that stays the same while the room lasts
 * (a hash of the student's id, the activity and the room), so redrawing the stage or
 * going back and forth shows the same ones.
 */
export function formSample(responses: Resp[], n: number, max: number | null, seed: string): string[][] {
  const kept = responses.filter((r) => formAnswers([r], n).length === 1);
  const order = kept.map((r) => ({ r, k: armOf(r.pid, seed, 1 << 30) })).sort((x, y) => x.k - y.k || (x.r.pid < y.r.pid ? -1 : 1));
  return order.slice(0, max ?? order.length).map(({ r }) => formTexts(r, n)!);
}

export const formDef: ActivityDef = {
  type: 'form',

  validate(a, v) {
    v.only(a, ['type', 'id', 'title', 'text', 'mode', 'fields', 'maxLength', 'show']);
    v.number(a, 'show', { min: 1, max: 100 });
    a.show ??= null;
    v.text(a, 'title', { max: 120 });
    v.text(a, 'text', { required: true, max: 500 });
    if (a.mode !== undefined && !(a.mode in S.mode)) v.at('mode').err(`must be one of: ${Object.keys(S.mode).join(', ')}`);
    v.number(a, 'maxLength', { min: 20, max: 1000 });
    a.maxLength ??= 300;
    if (!Array.isArray(a.fields) || a.fields.length < 2 || a.fields.length > 8) {
      v.at('fields').err('must be a list of 2 to 8 fields');
      a.fields = [];
    }
    a.fields.forEach((f: any, i: number) => {
      const fv = v.at(`fields[${i + 1}]`);
      if (typeof f !== 'object' || f === null) return fv.err('must have a label');
      fv.only(f, ['label', 'hint']);
      fv.text(f, 'label', { required: true, max: 60 });
      fv.text(f, 'hint', { max: 120 });
    });
    if (a.fields.length * (a.maxLength + 10) > FORM_MAX_TOTAL) v.at('maxLength').err('is too long for this many fields');
  },

  itemCount: () => 0,
  phases: () => ['open', 'browse'],
  defaultPhases() {
    return ['open', 'browse'];
  },
  phaseLabel: (_a, phase) => (phase === 'open' ? S.phase.open : S.phase.browse),
  stepLabel: (a) => `${S.step.form}: ${shorten(a.title ?? a.text, 44)}`,

  enter({ activity: a, frame }: EnterContext): FramePatch {
    const view = { type: 'form', key: a.id, phase: frame.phase, title: a.title ?? null, text: a.text, mode: a.mode ?? null,
      fields: a.fields.map((f: any) => ({ label: f.label, hint: f.hint ?? '' })), max: a.maxLength };
    if (frame.phase !== 'open') return { view };
    return { view, open: { key: a.id, type: 'form', durationMs: null, n: a.fields.length } };
  },
};
