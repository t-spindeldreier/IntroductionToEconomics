import { S } from '../../strings';
import { h, points, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import type { PhoneViewFn } from '../../phone/env';
import { ownResults } from '../schools/phone';

/** Prompt on the phone: how to work on it, the text, the phone's own data if the prompt refers to it; later the hidden text(s). */
export const promptPhone: PhoneViewFn = (view, env) => {
  const revealed = view.phase !== 'show';
  const reveals = (view.reveals ?? (view.phase === 'reveal' ? [{ title: view.revealTitle ?? S.modelAnswer, text: view.reveal }] : [])) as
    { title: string; text: string }[];
  return h('div', { class: 'card' },
    view.title ? h('p', { class: 'answer-label' }, rich(String(view.title))) : null,
    modePill(view.mode as string | null),
    view.text ? h('p', { class: revealed ? 'muted' : 'question' }, rich(String(view.text))) : null,
    view.shows ? h('div', null, ...ownResults(String(view.shows), env)) : null,
    ...reveals.map((r) => h('div', { class: 'reveal-text' },
      h('p', { class: 'answer-label' }, rich(String(r.title))),
      points(String(r.text)))));
};
