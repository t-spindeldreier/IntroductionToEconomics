import { S } from '../../strings';
import type { Resp } from '../../core/types';
import { h, points, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerCount, stageCountdown, type StageViewFn } from '../../stage/env';
import { formTexts } from '../form/def';
import { armOf } from '../../core/identity';
import { nickname } from '../../core/nicknames';
import { marker } from '../../stage/ai';
import { normWord } from '../words/def';

/** Which answers each prompt shows, after the tutor's clicks: kept while the stage page is open. */
const picked = new Map<string, { shown: number[]; next: number }>();

const figure = (src: string | undefined) =>
  src && src.startsWith('data:image/') ? h('img', { class: 'figure', src, alt: '' }) : null;

const heading = (title: string | undefined) => (title ? h('p', { class: 'kicker prompt-title' }, rich(title)) : null);

/** Every answer once (case, spaces and full stops do not count), in a random order that
 *  stays the same while the room lasts. */
export function distinctAnswers(responses: Resp[], salt: string): { pid: string; text: string }[] {
  const seen = new Set<string>();
  return responses
    .map((r) => ({ pid: r.pid, text: formTexts(r, 1)?.[0]?.trim() ?? '', k: armOf(r.pid, salt, 1 << 30) }))
    .filter((x) => x.text !== '')
    .sort((x, y) => x.k - y.k || (x.pid < y.pid ? -1 : 1))
    .filter((x) => { const k = normWord(x.text); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Prompt on the stage: how to work on it, the text, a countdown, a figure; then the hidden text(s). */
export const promptStage: StageViewFn = (env) => {
  const a = env.activity;
  const phase = env.frame.phase;

  // Typed answers: a few drawn at random. Click one to swap it for the next one.
  if (phase === 'picks' || phase === 'best') {
    const all = distinctAnswers(env.ctl.responses(a.id), `${a.id}:${env.room.code}`);
    const marks = marker?.marksOf(a.id);
    const badge = (pid: string) => {
      const m = a.rubric ? marks?.get(pid) : undefined;
      return m ? h('span', { class: 'pick-score' }, `${m[0]}/10`) : null;
    };
    const card = (x: { pid: string; text: string }, extra: HTMLElement | null = null) =>
      [h('span', { class: 'pick-text' }, x.text), badge(x.pid), extra];

    if (phase === 'best') {
      const best = all.filter((x) => marks?.has(x.pid)).sort((x, y) => marks!.get(y.pid)![0] - marks!.get(x.pid)![0]).slice(0, 3);
      return h('div', { class: 'view' },
        heading(a.title),
        h('p', { class: 'prompt-before' }, rich(a.text)),
        h('p', { class: 'kicker' }, S.aiBestTitle(marks?.size ?? 0)),
        best.length === 0 ? h('p', { class: 'muted' }, S.aiNone) : null,
        h('div', { class: 'picks' }, best.map((x) => {
          const p = env.ctl.participants.get(x.pid);
          return h('div', { class: 'pick best' }, ...card(x,
            h('span', { class: 'pick-who' }, p ? nickname(p.adj, p.eco) : '', ' · ', h('em', null, marks!.get(x.pid)![1]))));
        })));
    }

    const k = `${env.room.code}:${a.id}`;
    const state = picked.get(k) ?? { shown: [], next: 0 };
    while (state.shown.length < a.answers && state.next < all.length) state.shown.push(state.next++);
    picked.set(k, state);
    return h('div', { class: 'view' },
      heading(a.title),
      h('p', { class: 'prompt-before' }, rich(a.text)),
      h('p', { class: 'kicker' }, S.promptPicks(state.shown.length, all.length)),
      state.shown.length === 0 ? h('p', { class: 'muted' }, S.formNone) : null,
      h('div', { class: 'picks' }, state.shown.map((_x, i) => {
        const el = h('button', { class: 'pick', type: 'button', title: S.promptSwap, onclick: () => {
          if (state.next >= all.length) return; // no other answer left
          state.shown[i] = state.next++;
          el.replaceChildren(...card(all[state.shown[i]]).filter((c): c is HTMLElement => c !== null));
        } }, ...card(all[state.shown[i]]));
        return el;
      })));
  }

  // Several reveals: the question stays on top, one more answer card per key press.
  if (a.reveals && phase !== 'show') {
    const shown = a.reveals.slice(0, Number(phase.slice(6)));
    return h('div', { class: 'view' },
      heading(a.title),
      a.text ? h('p', { class: 'prompt-before' }, rich(a.text)) : null,
      h('div', { class: 'reveal-stack' }, shown.map((r: { title: string; text: string }) =>
        h('div', { class: 'answer-card compact' },
          h('p', { class: 'answer-label' }, rich(r.title)),
          points(r.text, 'answer-text')))));
  }

  if (phase === 'reveal') {
    const image = figure(env.session.images[a.revealImage]);
    return h('div', { class: `view ${image ? 'with-figure' : 'centered'}` },
      heading(a.title),
      h('p', { class: 'prompt-before muted' }, rich(a.text)),
      h('div', { class: 'figure-row' },
        h('div', { class: 'answer-card' },
          h('p', { class: 'answer-label' }, a.revealTitle ?? S.modelAnswer),
          points(a.reveal, 'answer-text')),
        image));
  }
  const image = figure(env.session.images[a.image]);
  return h('div', { class: `view ${image ? 'with-figure' : 'centered'}` },
    env.room.timer ? stageCountdown(env) : null,
    heading(a.title),
    h('div', { class: 'pill-row' }, modePill(a.mode), a.phoneShows || a.answers ? modePill('phone') : null),
    h('h1', { class: `stage-question ${image ? 'small' : ''}` }, rich(a.text)),
    image,
    a.answers ? answerCount(env.ctl.responses(a.id).length) : null);
};
