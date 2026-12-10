// Form on the phone: one text field per entry, sent together. Drafts survive re-renders.

import { S } from '../../strings';
import { h, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerStatus, waiting, type PhoneViewFn } from '../../phone/env';

export const formPhone: PhoneViewFn = (view, env) => {
  const key = view.key!;
  const fields = (view.fields ?? []) as { label: string; hint: string }[];
  const answer = env.client.answers[key];
  if (view.phase !== 'open') return waiting();
  if (answer) {
    return h('div', { class: 'card center' }, answerStatus(answer), h('p', { class: 'muted' }, S.lookAtScreen));
  }
  if (!env.room.open || env.room.open.key !== key) return waiting();

  const draft = (env.draft[key] ??= { texts: fields.map(() => '') }) as { texts: string[] };
  const error = h('p', { class: 'error', role: 'alert' });
  const send = h('button', { class: 'btn primary', type: 'submit' }, S.formSend) as HTMLButtonElement;
  const boxes = fields.map((f, i) => {
    const box = h('textarea', { class: 'form-input', rows: 2, maxLength: Number(view.max) || 300,
      placeholder: f.hint, 'aria-label': f.label }) as HTMLTextAreaElement;
    box.value = draft.texts[i] ?? '';
    box.addEventListener('input', () => { draft.texts[i] = box.value; error.textContent = ''; });
    return h('label', { class: 'form-field' }, h('span', { class: 'form-label' }, f.label), box);
  });
  const submit = (e: Event) => {
    e.preventDefault();
    const texts = draft.texts.map((t) => t.trim());
    if (texts.some((t) => t === '')) {
      error.textContent = S.formFillAll;
      return;
    }
    send.disabled = true;
    void env.client.submit(key, 0, undefined, JSON.stringify(texts));
  };
  return h('form', { class: 'card', onsubmit: submit, novalidate: true },
    view.title ? h('p', { class: 'answer-label' }, rich(String(view.title))) : null,
    modePill(view.mode as string | null),
    h('p', { class: 'question' }, rich(String(view.text))),
    ...boxes,
    h('p', { class: 'muted small' }, S.formShown),
    error, send);
};
