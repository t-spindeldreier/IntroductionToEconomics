import { S } from '../../strings';
import { h, points, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { stageCountdown, type StageViewFn } from '../../stage/env';

const figure = (src: string | undefined) =>
  src && src.startsWith('data:image/') ? h('img', { class: 'figure', src, alt: '' }) : null;

const heading = (title: string | undefined) => (title ? h('p', { class: 'kicker prompt-title' }, rich(title)) : null);

/** Prompt on the stage: how to work on it, the text, a countdown, a figure; then the hidden text(s). */
export const promptStage: StageViewFn = (env) => {
  const a = env.activity;
  const phase = env.frame.phase;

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
    h('div', { class: 'pill-row' }, modePill(a.mode), a.phoneShows ? modePill('phone') : null),
    h('h1', { class: `stage-question ${image ? 'small' : ''}` }, rich(a.text)),
    image);
};
