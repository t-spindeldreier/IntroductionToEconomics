import { S } from '../../strings';
import { h } from '../../ui/dom';
import type { PhoneViewFn } from '../../phone/env';

/** AI ranking on the phone: own points and place. */
export const aiboardPhone: PhoneViewFn = (view, env) => {
  const mine = env.client.extra[String(view.res)]?.f?.[env.me.pid] as [number, number, number] | undefined;
  return h('div', { class: 'card' },
    h('p', { class: 'answer-label' }, S.phase.aiBoard),
    mine ? h('p', { class: 'question' }, S.aiBoardYou(mine[0], mine[1], mine[2])) : h('p', { class: 'muted' }, S.aiBoardNone),
    h('p', { class: 'muted' }, S.lookAtScreen));
};
