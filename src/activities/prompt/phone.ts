import { S } from '../../strings';
import { h, points, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import type { PhoneViewFn } from '../../phone/env';
import { ownResults } from '../schools/phone';
import { answerStatus } from '../../phone/env';
import { formTexts } from '../form/def';

/** With typed answers: the text box while the prompt is open, afterwards the own answer. */
export function typedPart(view: Parameters<PhoneViewFn>[0], env: Parameters<PhoneViewFn>[1]): HTMLElement | null {
  if (!view.typed) return null;
  const key = view.key!;
  const answer = env.client.answers[key];
  if (answer) {
    const t = formTexts(answer, 1)?.[0];
    // AI feedback, if the stage marks this prompt: [score 0-10, text]
    const mark = view.res ? env.client.extra[String(view.res)]?.f?.[env.me.pid] as [number, string] | undefined : undefined;
    return h('div', { class: 'typed-own' }, view.phase === 'show' ? answerStatus(answer) : null,
      t ? h('p', { class: 'answer-label' }, S.promptYours) : null, t ? h('p', null, t) : null,
      view.res ? (mark
        ? h('div', { class: 'ai-feedback' },
          h('p', { class: 'ai-score' }, h('strong', null, String(mark[0])), ' / 10'),
          h('div', { class: 'ai-meter' }, h('div', { style: `width:${mark[0] * 10}%` })),
          h('p', null, mark[1]))
        : h('p', { class: 'muted small' }, S.aiComing)) : null);
  }
  if (view.phase !== 'show' || env.room.open?.key !== key) return null;
  const draft = (env.draft[key] ??= { text: '' }) as { text: string };
  const error = h('p', { class: 'error', role: 'alert' });
  const box = h('textarea', { class: 'form-input', rows: 3, maxLength: Number(view.max) || 200, 'aria-label': S.promptType,
    placeholder: view.hint ? String(view.hint) : S.promptType }) as HTMLTextAreaElement;
  box.value = draft.text;
  box.addEventListener('input', () => { draft.text = box.value; error.textContent = ''; });
  const send = h('button', { class: 'btn primary', type: 'submit' }, S.wordsSend) as HTMLButtonElement;
  const submit = (e: Event) => {
    e.preventDefault();
    const t = draft.text.trim();
    if (!t) { error.textContent = S.promptEmpty; return; }
    send.disabled = true;
    void env.client.submit(key, 0, undefined, JSON.stringify([t]));
  };
  return h('form', { class: 'typed-form', onsubmit: submit, novalidate: true }, box,
    h('p', { class: 'muted small' }, view.note ? String(view.note) : S.promptShown), error, send);
}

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
    typedPart(view, env),
    view.phase === 'picks' ? h('p', { class: 'muted' }, S.lookAtScreen) : null,
    ...reveals.map((r) => h('div', { class: 'reveal-text' },
      h('p', { class: 'answer-label' }, rich(String(r.title))),
      points(String(r.text)))));
};
