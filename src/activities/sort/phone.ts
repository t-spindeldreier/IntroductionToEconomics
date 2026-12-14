// Sort on the phone: every card with one button per group; send once every card has a group.

import { S } from '../../strings';
import { h, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerStatus, waiting, type PhoneViewFn } from '../../phone/env';
import { decodeSort, encodeSort } from './def';

export const sortPhone: PhoneViewFn = (view, env) => {
  const key = view.key!;
  const groups = (view.groups ?? []) as string[];
  const cards = (view.cards ?? []) as string[];
  const answer = env.client.answers[key];
  const title = view.title ? h('p', { class: 'answer-label' }, rich(String(view.title))) : null;

  if (answer) {
    const picks = decodeSort(answer.v, groups.length, cards.length);
    return h('div', { class: 'card' }, title,
      view.phase === 'open' ? answerStatus(answer) : null,
      picks ? h('ul', { class: 'sort-own' }, cards.map((c, i) => h('li', null, h('strong', null, groups[picks[i]]), ' · ', c))) : null,
      h('p', { class: 'muted' }, S.lookAtScreen));
  }
  if (view.phase !== 'open' || !env.room.open || env.room.open.key !== key) return waiting();

  const draft = (env.draft[key] ??= { picks: cards.map(() => -1) }) as { picks: number[] };
  const send = h('button', { class: 'btn primary', type: 'button' }, S.sortSend) as HTMLButtonElement;
  const status = h('p', { class: 'muted', role: 'status' });
  const buttons: HTMLButtonElement[][] = [];
  const rows = cards.map((c, i) => {
    buttons[i] = groups.map((g, k) => h('button', { class: 'sort-btn', type: 'button', 'aria-pressed': 'false',
      onclick: () => { draft.picks[i] = k; update(); } }, g) as HTMLButtonElement);
    return h('div', { class: 'sort-card' }, h('p', { class: 'sort-text' }, c), h('div', { class: 'sort-btns' }, buttons[i]));
  });
  const update = () => {
    buttons.forEach((row, i) => row.forEach((b, k) => {
      b.classList.toggle('on', draft.picks[i] === k);
      b.setAttribute('aria-pressed', String(draft.picks[i] === k));
    }));
    const left = draft.picks.filter((p) => p < 0).length;
    status.textContent = left ? S.sortLeft(left) : S.sortDone;
    send.disabled = left !== 0;
  };
  send.addEventListener('click', () => {
    if (draft.picks.some((p) => p < 0)) return;
    send.disabled = true;
    void env.client.submit(key, encodeSort(draft.picks, groups.length));
  });
  update();
  return h('div', { class: 'card' }, title,
    modePill(view.mode as string | null),
    h('p', { class: 'question' }, rich(String(view.text))),
    ...rows, status, send);
};
