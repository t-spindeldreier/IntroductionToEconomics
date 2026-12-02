// The cutoff game on the phone: your test score, whether it is enough for the loan,
// and one decision: do you enrol?

import { S } from '../../strings';
import { h } from '../../ui/dom';
import { answerStatus, waiting, type PhoneViewFn } from '../../phone/env';
import { CUTOFF, hasLoan, scoreOf } from './def';

export const cutoffPhone: PhoneViewFn = (view, env) => {
  const key = view.key!;
  const score = scoreOf(env.me.pid, key);
  const loan = hasLoan(score);
  const answer = env.client.answers[key];

  const badge = h('div', { class: `store-card state-${loan ? 1 : 0}` },
    h('p', { class: 'store-role' }, S.yourTestScore),
    h('h1', { class: 'store-name' }, String(score)),
    h('p', { class: 'store-place' }, S.loanNeeds(CUTOFF)),
    h('div', { class: 'store-facts' },
      h('div', null, h('strong', null, loan ? S.loanYes : S.loanNo), h('span', null, loan ? S.loanYesSub : S.loanNoSub))));

  if (view.phase === 'open' && !answer && env.room.open) {
    const buttons = [S.enrol, S.doNotEnrol].map((label, i) => h('button', {
      class: 'btn',
      onclick: () => {
        for (const b of buttons) (b as HTMLButtonElement).disabled = true;
        void env.client.submit(key, i);
      },
    }, label));
    return h('div', { class: 'card' }, badge,
      h('p', { class: 'muted' }, S.cutoffStory),
      h('p', { class: 'question' }, S.doYouEnrol),
      h('div', { class: 'two-buttons' }, buttons));
  }

  if (!answer) return waiting(view.phase === 'open' ? null : h('p', { class: 'muted' }, S.noDecision));
  return h('div', { class: 'card center' },
    view.phase === 'open' ? answerStatus(answer) : null,
    badge,
    h('p', { class: 'question' }, answer.v === 0 ? S.youEnrol : S.youDoNotEnrol),
    h('p', { class: 'muted' }, S.lookAtScreen));
};
