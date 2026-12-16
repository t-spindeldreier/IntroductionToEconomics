import { S } from '../../strings';
import { h, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerStatus, type PhoneViewFn } from '../../phone/env';
import { typedPart } from '../prompt/phone';
import type { Finalist, Scored } from './def';

const letter = (i: number) => String.fromCharCode(65 + i);

/** Pitch and vote on the phone: type an idea, then vote for one of the finalists. */
export const pitchPhone: PhoneViewFn = (view, env) => {
  const head = [
    view.title ? h('p', { class: 'answer-label' }, rich(String(view.title))) : null,
  ];
  if (view.phase === 'vote' || view.phase === 'result') {
    const list = (view.final ?? []) as Finalist[];
    const mine = list.findIndex((f) => f.pid === env.me.pid);
    const key = `${view.key}-vote`;
    const answer = env.client.answers[key];
    if (view.phase === 'result') {
      const own = mine >= 0 ? (list[mine] as Scored) : null;
      const voted = answer ? (list[answer.v] as Scored | undefined) : undefined;
      return h('div', { class: 'card' }, ...head,
        own ? h('p', { class: `result ${own.won ? 'right' : 'none'}` }, own.won ? S.pitchYouWon : S.pitchYouFinal) : null,
        !own && voted ? h('p', { class: 'question' }, voted.won ? S.pitchVotedWinner : S.pitchVotedOther) : null,
        h('p', { class: 'muted' }, S.lookAtScreen));
    }
    const inFinal = mine >= 0 ? h('p', { class: 'result right' }, S.pitchInFinal) : null;
    if (answer) {
      return h('div', { class: 'card' }, ...head, inFinal, answerStatus(answer),
        h('p', { class: 'muted' }, `${S.yourAnswer}: ${letter(answer.v)}. ${list[answer.v]?.text ?? ''}`));
    }
    if (env.room.open?.key !== key) return h('div', { class: 'card' }, ...head, h('p', { class: 'muted' }, S.lookAtScreen));
    const buttons = list.map((f, i) => h('button', { class: 'btn option', disabled: i === mine,
      onclick: () => {
        for (const b of buttons) (b as HTMLButtonElement).disabled = true;
        void env.client.submit(key, i);
      } }, `${letter(i)}. ${f.text}${i === mine ? ` (${S.pitchOwn})` : ''}`));
    return h('div', { class: 'card' }, ...head, inFinal, h('p', { class: 'question' }, S.pitchVote), h('div', { class: 'options' }, buttons));
  }
  return h('div', { class: 'card' }, ...head,
    modePill(view.mode as string | null),
    h('p', { class: view.phase === 'show' ? 'question' : 'muted' }, rich(String(view.text))),
    typedPart({ ...view, typed: true }, env),
    view.phase === 'final' ? h('p', { class: 'muted' }, S.lookAtScreen) : null);
};
