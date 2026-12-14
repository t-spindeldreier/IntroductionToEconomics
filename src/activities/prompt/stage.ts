import { S } from '../../strings';
import { h, points, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerCount, stageCountdown, type StageViewFn } from '../../stage/env';
import { formSample } from '../form/def';
import { normWord } from '../words/def';

/** Which answers each prompt shows, after the tutor's clicks: kept while the stage page is open. */
const picked = new Map<string, { shown: number[]; next: number }>();

const figure = (src: string | undefined) =>
  src && src.startsWith('data:image/') ? h('img', { class: 'figure', src, alt: '' }) : null;

const heading = (title: string | undefined) => (title ? h('p', { class: 'kicker prompt-title' }, rich(title)) : null);

/** Prompt on the stage: how to work on it, the text, a countdown, a figure; then the hidden text(s). */
export const promptStage: StageViewFn = (env) => {
  const a = env.activity;
  const phase = env.frame.phase;

  // Typed answers: a few drawn at random. Click one to swap it for the next one.
  if (phase === 'picks') {
    // Drawn at random, the same text only once (case, spaces and full stops do not count).
    const seen = new Set<string>();
    const all = formSample(env.ctl.responses(a.id), 1, null, `${a.id}:${env.room.code}`).map((x) => x[0])
      .filter((t) => { const k = normWord(t); if (seen.has(k)) return false; seen.add(k); return true; });
    const k = `${env.room.code}:${a.id}`;
    const state = picked.get(k) ?? { shown: [], next: 0 };
    while (state.shown.length < a.answers && state.next < all.length) state.shown.push(state.next++);
    picked.set(k, state);
    const count = h('p', { class: 'kicker' }, S.promptPicks(state.shown.length, all.length));
    return h('div', { class: 'view' },
      heading(a.title),
      h('p', { class: 'prompt-before' }, rich(a.text)),
      count,
      state.shown.length === 0 ? h('p', { class: 'muted' }, S.formNone) : null,
      h('div', { class: 'picks' }, state.shown.map((_x, i) => {
        const card = h('button', { class: 'pick', type: 'button', title: S.promptSwap, onclick: () => {
          if (state.next >= all.length) return; // no other answer left
          state.shown[i] = state.next++;
          card.textContent = all[state.shown[i]];
        } }, all[state.shown[i]]);
        return card;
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
