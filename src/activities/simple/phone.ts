import { S } from '../../strings';
import { h } from '../../ui/dom';
import { waiting, type PhoneViewFn } from '../../phone/env';
import { ownStanding } from '../choice/phone';

export const lobbyPhone: PhoneViewFn = () =>
  waiting(h('p', { class: 'badge' }, S.youAreIn), h('p', { class: 'muted' }, S.waitingHint));

/** A new part of the session begins. */
export const sectionPhone: PhoneViewFn = (view) =>
  h('div', { class: 'section-card' },
    h('p', { class: 'answer-label' }, S.part(Number(view.number), Number(view.of))),
    h('h1', null, String(view.title)),
    h('p', { class: 'muted' }, S.lookAtScreen));

export const picturePhone: PhoneViewFn = () => waiting();

export const podiumPhone: PhoneViewFn = (_view, env) =>
  waiting(env.client.board ? h('p', { class: 'muted' }, S.finalRank) : null, ownStanding(env, false));

export const endPhone: PhoneViewFn = (view, env) => {
  const standing = [env.client.board ? h('p', { class: 'muted' }, S.finalRank) : null, ownStanding(env, false)];
  const key = view.key;
  const answer = key ? env.client.answers[key] : undefined;
  // One last question: how did you like it? Tapping a number sends it at once.
  if (key && view.rating && !answer && env.room.open) {
    const n = Number(env.room.open.n ?? 5);
    const buttons = Array.from({ length: n }, (_, i) => h('button', {
      class: 'btn option rating',
      onclick: () => {
        for (const b of buttons) (b as HTMLButtonElement).disabled = true;
        void env.client.submit(key, i);
      },
    }, String(i + 1)));
    return h('div', { class: 'card center' },
      h('h1', null, String(view.text)),
      h('p', { class: 'question' }, String(view.rating)),
      h('div', { class: 'rating-row' }, buttons),
      h('p', { class: 'rating-ends muted' }, h('span', null, `1 = ${S.rateWorst}`), h('span', null, `${n} = ${S.rateBest}`)),
      ...standing);
  }
  return h('div', { class: 'card center' },
    h('h1', null, String(view.text)),
    answer ? h('p', { class: 'muted' }, S.yourRating(answer.v + 1)) : null,
    ...standing);
};
