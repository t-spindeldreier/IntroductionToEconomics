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
      'title', 'reveals', 'phoneShows']);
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
  phases: (a) => [...(a.text ? ['show'] : []), ...(a.reveals ? a.reveals.map((_: unknown, i: number) => `reveal${i + 1}`) : a.reveal ? ['reveal'] : [])],
  defaultPhases(a) {
    return this.phases(a);
  },
  phaseLabel: (a, phase) => {
    if (phase === 'show') return S.phase.show;
    if (phase === 'reveal' || !a.reveals) return S.phase.reveal;
    return S.phase.revealStep(Number(phase.slice(6)), a.reveals.length);
  },
  stepLabel: (a) => `${S.step.prompt}: ${a.label ?? shorten(a.text ?? a.title ?? a.reveals?.[0]?.title ?? '', 44)}`,

  // The view for phones carries the texts only, never the figures.
  enter({ activity: a, frame }: EnterContext): FramePatch {
    const base = { type: 'prompt', key: a.id, title: a.title ?? null, mode: a.mode ?? null,
      ...(a.phoneShows ? { shows: a.phoneShows } : {}) };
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
    };
  },
};
