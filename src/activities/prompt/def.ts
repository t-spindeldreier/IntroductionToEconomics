// Prompt: a text on stage and phones, with an optional countdown and an optional
// hidden second text that the tutor reveals (a model answer, the real study).
//
// Session file fields:
//   text         the prompt
//   timer        seconds; leave out for no countdown
//   autostart    start the countdown as soon as the prompt appears (default true)
//   reveal       hidden text, shown in a second phase
//   revealTitle  heading of the hidden text (default "Answer")
//   label        optional short name for the host's step list
//   mode         how students work on it, shown as a label on stage and phones:
//                pair, group, discuss, paper or think
//   title        optional heading above the prompt
//   reveals      instead of reveal: a list of { title, text }, one more per key press
//                (phases reveal1, reveal2, ...); earlier ones stay on the screen.
//                With reveals, text may be left out: the slide then starts with the first card
//   phoneShows   id of a schools activity: phones also show their own result of it,
//                and the stage says "Look at your phone"
//   answers      phones type an answer (1 to 8): while the prompt is shown, every phone
//                has a text box; the phase "picks" then shows this many answers, drawn at
//                random (click one on the stage to swap it for another), before the reveals
//   hint         grey example text in the phone's text box (with answers)
//   maxLength    characters per typed answer (with answers; default 200, at most 500)
//   rubric       with answers: the tutor's guidelines for a good answer. The stage page
//                lets an AI (KI:connect, through the AI helper on the tutor's computer) mark
//                each answer 0-10 with a short feedback that the phone shows; it adds the
//                phase "best" (the AI's top answers) after "picks". Never sent to phones.
//   simulated    with answers: example answers for simulated students in a rehearsal,
//                each "text" or { text, score } (the mark they get, 0-10, instead of
//                asking the AI); never sent to phones
//   image        file name of a figure shown with the prompt (projector only)
//   revealImage  file name of a figure shown with the hidden text (projector only)
//
// Figures: select the image files together with the session file when loading it.
// They are stored inside the session (hosts only) and never sent to phones.

import { S } from '../../strings';
import type { ActivityDef, EnterContext, FramePatch } from '../../core/types';
import { shorten } from '../guess/def';

export const promptDef: ActivityDef = {
  type: 'prompt',

  validate(a, v) {
    v.only(a, ['type', 'id', 'text', 'timer', 'autostart', 'reveal', 'label', 'mode', 'revealTitle', 'image', 'revealImage',
      'title', 'reveals', 'phoneShows', 'answers', 'hint', 'maxLength', 'rubric', 'simulated']);
    if (a.simulated !== undefined) {
      const ok = Array.isArray(a.simulated) && a.simulated.length <= 30 && a.simulated.every((x: any) =>
        (typeof x === 'string' && x.length <= 300) ||
        (typeof x === 'object' && x !== null && typeof x.text === 'string' && x.text.length <= 300 && Number.isInteger(x.score) && x.score >= 0 && x.score <= 10));
      if (!ok) {
        v.at('simulated').err('must be a list of at most 30 texts or { text, score } (score 0-10)');
        a.simulated = undefined;
      } else {
        a.simulated = a.simulated.map((x: any) => (typeof x === 'string' ? { text: x, score: null } : { text: x.text, score: x.score }));
      }
    }
    v.text(a, 'rubric', { max: 1500 });
    if (a.rubric && !a.answers) v.at('rubric').err('needs "answers" (the AI marks typed answers)');
    v.number(a, 'answers', { min: 1, max: 8 });
    if (a.answers !== undefined && !Number.isInteger(a.answers)) v.at('answers').err('must be a whole number');
    v.text(a, 'hint', { max: 120 });
    v.number(a, 'maxLength', { min: 20, max: 500 });
    a.maxLength ??= 200;
    if (a.answers !== undefined && !a.text) v.at('text').err('is needed when phones type answers');
    v.text(a, 'title', { max: 120 });
    v.text(a, 'phoneShows', { max: 30 });
    if (a.reveals !== undefined) {
      if (a.reveal) v.at('reveals').err('cannot be combined with "reveal"');
      if (!Array.isArray(a.reveals) || a.reveals.length < 1 || a.reveals.length > 6) {
        v.at('reveals').err('must be a list of 1 to 6 entries');
        a.reveals = [];
      }
      a.reveals.forEach((r: any, i: number) => {
        const rv = v.at(`reveals[${i + 1}]`);
        if (typeof r !== 'object' || r === null) return rv.err('must have a title and a text');
        rv.only(r, ['title', 'text']);
        rv.text(r, 'title', { required: true, max: 60 });
        rv.text(r, 'text', { required: true, max: 600 });
      });
    }
    if (a.mode !== undefined && !(a.mode in S.mode)) v.at('mode').err(`must be one of: ${Object.keys(S.mode).join(', ')}`);
    v.text(a, 'revealTitle', { max: 60 });
    v.text(a, 'text', { required: !a.reveals, max: 700 });
    v.text(a, 'reveal', { max: 900 });
    v.text(a, 'label', { max: 60 });
    v.text(a, 'image', { max: 120 });
    v.text(a, 'revealImage', { max: 120 });
    if (a.revealImage && !a.reveal) v.at('revealImage').err('needs a "reveal" text as well');
    v.number(a, 'timer', { min: 5, max: 3600 });
    v.bool(a, 'autostart');
    a.autostart ??= true;
  },

  link(a, activities, v) {
    if (a.phoneShows && activities[a.phoneShows]?.type !== 'schools') {
      v.at('phoneShows').err(`"${a.phoneShows}" must be a schools activity`);
    }
  },

  itemCount: () => 0,
  phases: (a) => [...(a.text ? ['show'] : []), ...(a.answers ? ['picks'] : []), ...(a.rubric ? ['best'] : []), ...(a.reveals ? a.reveals.map((_: unknown, i: number) => `reveal${i + 1}`) : a.reveal ? ['reveal'] : [])],
  defaultPhases(a) {
    return this.phases(a);
  },
  phaseLabel: (a, phase) => {
    if (phase === 'show') return a.answers ? S.phase.open : S.phase.show;
    if (phase === 'picks') return S.phase.picks;
    if (phase === 'best') return S.phase.aiBest;
    if (phase === 'reveal' || !a.reveals) return S.phase.reveal;
    return S.phase.revealStep(Number(phase.slice(6)), a.reveals.length);
  },
  stepLabel: (a) => `${S.step.prompt}: ${a.label ?? shorten(a.text ?? a.title ?? a.reveals?.[0]?.title ?? '', 44)}`,

  // The view for phones carries the texts only, never the figures.
  enter({ activity: a, frame }: EnterContext): FramePatch {
    const base = { type: 'prompt', key: a.id, title: a.title ?? null, mode: a.mode ?? null,
      ...(a.answers ? { typed: true, max: a.maxLength, hint: a.hint ?? null } : {}),
      ...(a.rubric ? { res: `ai-${a.id}` } : {}),
      ...(a.phoneShows ? { shows: a.phoneShows } : {}) };
    if (frame.phase === 'picks' || frame.phase === 'best') return { view: { ...base, phase: frame.phase, text: a.text } };
    if (a.reveals && frame.phase !== 'show') {
      const n = Number(frame.phase.slice(6));
      return { view: { ...base, phase: frame.phase, text: a.text ?? null, reveals: a.reveals.slice(0, n) } };
    }
    if (frame.phase === 'reveal') {
      return { view: { ...base, phase: 'reveal', text: a.text, reveal: a.reveal, revealTitle: a.revealTitle ?? null } };
    }
    return {
      view: { ...base, phase: 'show', text: a.text },
      timer: a.timer ? { durationMs: a.timer * 1000, autostart: a.autostart } : undefined,
      ...(a.answers ? { open: { key: a.id, type: 'form' as const, durationMs: null, n: 1 } } : {}),
    };
  },
};
