// Split on the phone: three rows with − and + (steps of 5%), a counter of what is
// left, and a send button that works once the three parts add up to 100%.

import { S } from '../../strings';
import { h, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerStatus, waiting, type PhoneViewFn } from '../../phone/env';
import { SPLIT_STEP, decodeSplit, encodeSplit } from './def';

export const splitPhone: PhoneViewFn = (view, env) => {
  const key = view.key!;
  const parts = (view.parts ?? []) as { label: string; hint: string }[];
  const answer = env.client.answers[key];
  const title = view.title ? h('p', { class: 'answer-label' }, rich(String(view.title))) : null;

  if (answer) {
    const s = decodeSplit(answer.v);
    return h('div', { class: 'card' }, title,
      view.phase === 'open' ? answerStatus(answer) : null,
      s ? h('div', { class: 'split-own' }, parts.map((p, i) =>
        h('div', null, h('strong', null, `${s[i]}%`), h('span', null, p.label)))) : null,
      h('p', { class: 'muted' }, S.lookAtScreen));
  }
  if (view.phase !== 'open' || !env.room.open || env.room.open.key !== key) return waiting();

  const draft = (env.draft[key] ??= { shares: [0, 0, 0] }) as { shares: number[] };
  const left = () => 100 - draft.shares.reduce((x, y) => x + y, 0);
  const counter = h('p', { class: 'split-left', role: 'status' });
  const send = h('button', { class: 'btn primary', type: 'button' }, S.splitSend) as HTMLButtonElement;
  const values: HTMLElement[] = [];
  const minus: HTMLButtonElement[] = [];
  const plus: HTMLButtonElement[] = [];
  const update = () => {
    draft.shares.forEach((x, i) => {
      values[i].textContent = `${x}%`;
      minus[i].disabled = x <= 0;
      plus[i].disabled = left() <= 0;
    });
    counter.textContent = left() === 0 ? S.splitDone : S.splitLeft(left());
    counter.classList.toggle('done', left() === 0);
    send.disabled = left() !== 0;
  };
  const step = (i: number, d: number) => {
    const next = draft.shares[i] + d;
    if (next < 0 || (d > 0 && left() < d)) return;
    draft.shares[i] = next;
    update();
  };
  const rows = parts.map((p, i) => {
    values[i] = h('strong', { class: 'split-value' }, '0%');
    minus[i] = h('button', { class: 'btn split-btn', type: 'button', 'aria-label': `${p.label} −${SPLIT_STEP}%`,
      onclick: () => step(i, -SPLIT_STEP) }, '−') as HTMLButtonElement;
    plus[i] = h('button', { class: 'btn split-btn', type: 'button', 'aria-label': `${p.label} +${SPLIT_STEP}%`,
      onclick: () => step(i, SPLIT_STEP) }, '+') as HTMLButtonElement;
    return h('div', { class: 'split-row' },
      h('div', { class: 'split-text' }, h('span', { class: 'split-label' }, p.label), p.hint ? h('span', { class: 'muted small' }, p.hint) : null),
      minus[i], values[i], plus[i]);
  });
  send.addEventListener('click', () => {
    if (left() !== 0) return;
    send.disabled = true;
    void env.client.submit(key, encodeSplit(draft.shares[0], draft.shares[1]));
  });
  update();
  return h('div', { class: 'card' }, title,
    modePill(view.mode as string | null),
    h('p', { class: 'question' }, rich(String(view.text))),
    ...rows, counter, send);
};
