// Form on the stage: the task while phones fill it in; then one answer per key press.

import { S } from '../../strings';
import { h, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerCount, type StageViewFn } from '../../stage/env';
import { formSample } from './def';
import type { Activity, Resp } from '../../core/types';

const shownOf = (a: Activity, responses: Resp[], room: string) => formSample(responses, a.fields.length, a.show, `${a.id}:${room}`);

export const formStage: StageViewFn = (env) => {
  const a = env.activity;
  const title = a.title ? h('p', { class: 'kicker prompt-title' }, rich(a.title)) : null;
  if (env.frame.phase === 'open') {
    return h('div', { class: 'view centered' },
      title,
      h('div', { class: 'pill-row' }, modePill(a.mode), modePill('phone')),
      h('h1', { class: 'stage-question small' }, rich(a.text)),
      h('ul', { class: 'form-fields' }, a.fields.map((f: { label: string }) => h('li', null, f.label))),
      answerCount(env.ctl.responses(a.id).length));
  }
  const answers = shownOf(a, env.ctl.responses(a.id), env.room.code);
  if (answers.length === 0) return h('div', { class: 'view centered' }, title, h('h1', { class: 'stage-question' }, S.formNone));
  const i = Math.min(env.sub, answers.length - 1);
  // Long answers get a smaller font, so that one answer always fits on the slide.
  const length = answers[i].join('').length;
  return h('div', { class: 'view' },
    title,
    h('p', { class: 'kicker' }, S.formOf(i + 1, answers.length)),
    h('dl', { class: `form-answer ${length > 1500 ? 'very-long' : length > 700 ? 'long' : ''}` }, a.fields.flatMap((f: { label: string }, k: number) =>
      [h('dt', null, f.label), h('dd', null, answers[i][k])])));
};

/** How many answers the "browse" phase steps through (the stage app needs it for the arrow keys). */
export function formCount(env: Parameters<StageViewFn>[0]): number {
  return shownOf(env.activity, env.ctl.responses(env.activity.id), env.room.code).length;
}
