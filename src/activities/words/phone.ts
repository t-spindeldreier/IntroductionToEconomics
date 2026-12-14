// Words on the phone: one short text field and a send button.

import { S } from '../../strings';
import { h, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerStatus, waiting, type PhoneViewFn } from '../../phone/env';
import { formTexts } from '../form/def';

export const wordsPhone: PhoneViewFn = (view, env) => {
  const key = view.key!;
  const answer = env.client.answers[key];
  const title = view.title ? h('p', { class: 'answer-label' }, rich(String(view.title))) : null;
  if (answer) {
    const t = formTexts(answer, 1)?.[0];
    return h('div', { class: 'card' }, title,
      view.phase === 'open' ? answerStatus(answer) : null,
      t ? h('p', { class: 'question' }, `“${t}”`) : null,
      h('p', { class: 'muted' }, S.lookAtScreen));
  }
  if (view.phase !== 'open' || !env.room.open || env.room.open.key !== key) return waiting();

  const draft = (env.draft[key] ??= { text: '' }) as { text: string };
  const error = h('p', { class: 'error', role: 'alert' });
  const box = h('input', { class: 'form-input words-input', type: 'text', maxLength: Number(view.max) || 40,
    autocomplete: 'off', enterkeyhint: 'send', 'aria-label': String(view.text), placeholder: S.wordsHint }) as HTMLInputElement;
  box.value = draft.text;
  box.addEventListener('input', () => { draft.text = box.value; error.textContent = ''; });
  const send = h('button', { class: 'btn primary', type: 'submit' }, S.wordsSend) as HTMLButtonElement;
  const submit = (e: Event) => {
    e.preventDefault();
    const t = draft.text.trim();
    if (!t) { error.textContent = S.wordsEmpty; return; }
    send.disabled = true;
    void env.client.submit(key, 0, undefined, JSON.stringify([t]));
  };
  return h('form', { class: 'card', onsubmit: submit, novalidate: true }, title,
    modePill(view.mode as string | null),
    h('p', { class: 'question' }, rich(String(view.text))),
    box, h('p', { class: 'muted small' }, S.wordsShown), error, send);
};
