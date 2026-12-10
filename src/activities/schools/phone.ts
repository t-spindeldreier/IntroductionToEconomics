// The school game on the phone: tap the 6 schools that get the pills, then see what
// a comparison of "your" schools with the rest says one year later.

import { S } from '../../strings';
import { h } from '../../ui/dom';
import { answerStatus, waiting, type PhoneEnv, type PhoneViewFn } from '../../phone/env';
import { PILLS, SCHOOLS, coinPick, compare, has, validPick } from './def';

const pct = (x: number) => `${x.toFixed(1)}%`;
const signed = (x: number) => `${x > 0.049 ? '+' : x < -0.049 ? '−' : ''}${Math.abs(x).toFixed(1)}`;
const names = (mask: number) => SCHOOLS.filter((_s, i) => has(mask, i)).map(([name]) => name).join(', ');

/** "With pills 66.6% · without 70.0% · difference −3.4" */
const result = (label: string, mask: number) => {
  const c = compare(mask);
  return h('div', { class: 'news-box' },
    h('p', { class: 'answer-label' }, label),
    h('p', { class: 'muted' }, `${S.schoolsWord} ${names(mask)}`),
    h('div', { class: 'store-facts light' },
      h('div', null, h('strong', null, pct(c.treated)), h('span', null, S.withPills)),
      h('div', null, h('strong', null, pct(c.others)), h('span', null, S.withoutPills))),
    h('p', { class: 'news-headline' }, `${S.difference}: ${signed(c.diff)}`));
};

export const schoolsPhone: PhoneViewFn = (view, env) => {
  const key = view.key!;
  const answer = env.client.answers[key];
  if (view.phase === 'brief') return waiting();

  if (view.phase === 'open' && !answer && env.room.open) {
    const draft = (env.draft[key] ??= { mask: 0 }) as { mask: number };
    const chosen = () => SCHOOLS.filter((_s, i) => has(draft.mask, i)).length;
    const counter = h('p', { class: 'muted', role: 'status' });
    const send = h('button', { class: 'btn primary', type: 'button' }, S.givePills) as HTMLButtonElement;
    const tiles = SCHOOLS.map(([name, before], i) => h('button', {
      class: 'school-tile', type: 'button', 'aria-pressed': 'false',
      onclick: () => {
        if (!has(draft.mask, i) && chosen() >= PILLS) return; // the pills are gone
        draft.mask ^= 1 << i;
        update();
      },
    }, h('strong', null, `${S.schoolWord} ${name}`), h('span', null, `${before}%`),
      h('span', { class: 'school-bar' }, h('span', { style: `width:${before}%` }))));
    const update = () => {
      tiles.forEach((t, i) => {
        t.classList.toggle('on', has(draft.mask, i));
        t.setAttribute('aria-pressed', String(has(draft.mask, i)));
      });
      counter.textContent = S.pillsChosen(chosen(), PILLS);
      send.disabled = chosen() !== PILLS;
    };
    send.addEventListener('click', () => {
      if (!validPick(draft.mask)) return;
      send.disabled = true;
      void env.client.submit(key, draft.mask);
    });
    update();
    return h('div', { class: 'card' },
      h('p', { class: 'question' }, String(view.q)),
      h('p', { class: 'muted' }, S.attendanceLastYear),
      h('div', { class: 'school-grid' }, tiles),
      counter, send);
  }

  if (!answer || !validPick(answer.v)) {
    return waiting(view.phase === 'open' ? null : h('p', { class: 'muted' }, S.noDecision));
  }
  if (view.phase === 'open' || view.phase === 'closed') {
    return h('div', { class: 'card center' }, answerStatus(answer),
      h('p', { class: 'muted' }, `${S.pillsWentTo} ${names(answer.v)}`),
      h('p', { class: 'muted' }, S.lookAtScreen));
  }
  return h('div', { class: 'card' },
    h('p', { class: 'question' }, S.oneYearLater),
    ...ownResults(key, env, view.phase === 'coin'),
    h('p', { class: 'muted' }, S.lookAtScreen));
};

/** This phone's own comparison (and the coin's), for the school game and for prompts that refer to it. */
export function ownResults(key: string, env: PhoneEnv, coin = false): HTMLElement[] {
  const answer = env.client.answers[key];
  if (!answer || !validPick(answer.v)) return [h('p', { class: 'muted' }, S.noDecision)];
  return [result(S.youChose, answer.v), ...(coin ? [result(S.coinChose, coinPick(env.me.pid, key))] : [])];
}
