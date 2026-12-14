// Rank on the phone: tap the items in order (first place first). A tapped item shows
// its place; tapping it again takes it out. The items start in a different order on
// every phone, so the starting order does not steer the answers.

import { S } from '../../strings';
import { h, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { armOf } from '../../core/identity';
import { answerStatus, waiting, type PhoneViewFn } from '../../phone/env';
import { decodeOrder, encodeOrder } from './def';

export const rankPhone: PhoneViewFn = (view, env) => {
  const key = view.key!;
  const items = (view.items ?? []) as string[];
  const answer = env.client.answers[key];
  const title = view.title ? h('p', { class: 'answer-label' }, rich(String(view.title))) : null;

  if (answer) {
    const order = decodeOrder(answer.v, items.length);
    return h('div', { class: 'card' }, title,
      view.phase === 'open' ? answerStatus(answer) : null,
      order ? h('ol', { class: 'rank-own' }, order.map((i) => h('li', null, items[i]))) : null,
      h('p', { class: 'muted' }, S.lookAtScreen));
  }
  if (view.phase !== 'open' || !env.room.open || env.room.open.key !== key) return waiting();

  const draft = (env.draft[key] ??= { order: [] as number[] }) as { order: number[] };
  const shown = items.map((_x, i) => i).sort((a, b) => armOf(env.me.pid, `${key}:${a}`, 1 << 30) - armOf(env.me.pid, `${key}:${b}`, 1 << 30));
  const send = h('button', { class: 'btn primary', type: 'button' }, S.rankSend) as HTMLButtonElement;
  const reset = h('button', { class: 'btn', type: 'button' }, S.rankReset) as HTMLButtonElement;
  const status = h('p', { class: 'muted', role: 'status' });
  const tiles = shown.map((i) => h('button', { class: 'rank-tile', type: 'button',
    onclick: () => {
      const at = draft.order.indexOf(i);
      if (at >= 0) draft.order.splice(at, 1);
      else draft.order.push(i);
      update();
    } }, h('span', { class: 'rank-place' }), h('span', { class: 'rank-text' }, items[i])));
  const update = () => {
    shown.forEach((i, k) => {
      const at = draft.order.indexOf(i);
      tiles[k].classList.toggle('on', at >= 0);
      tiles[k].querySelector('.rank-place')!.textContent = at >= 0 ? String(at + 1) : '';
    });
    const left = items.length - draft.order.length;
    status.textContent = left ? S.rankNext(draft.order.length + 1, view.top as string | null) : S.rankDone;
    send.disabled = left !== 0;
    reset.disabled = draft.order.length === 0;
  };
  reset.addEventListener('click', () => { draft.order = []; update(); });
  send.addEventListener('click', () => {
    if (draft.order.length !== items.length) return;
    send.disabled = true;
    void env.client.submit(key, encodeOrder(draft.order));
  });
  update();
  return h('div', { class: 'card' }, title,
    modePill(view.mode as string | null),
    h('p', { class: 'question' }, rich(String(view.text))),
    status,
    h('div', { class: 'rank-list' }, tiles),
    h('div', { class: 'two-buttons rank-buttons' }, reset, send));
};
