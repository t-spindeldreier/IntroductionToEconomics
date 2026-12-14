// The land market game on the phone: your farm (code, skill, land), in round 2 the
// form to rent out your hectare, and at the end what you farm and earn now.

import { S } from '../../strings';
import { h } from '../../ui/dom';
import { answerStatus, waiting, type PhoneViewFn } from '../../phone/env';
import { DEAL, MAX_HA, MAX_RENT, codeOf, codeText, decodeDeal, encodeDeal, parseCode, skillOf } from './def';

const t = (x: number) => `${x} t`;

/** The farmer's card: farm code, skill, land and harvest. */
function farmCard(code: string, skill: number, ha: number, harvest: number | null): HTMLElement {
  return h('div', { class: 'farm-card' },
    h('p', { class: 'answer-label' }, S.farmYourFarm),
    h('p', { class: 'farm-code' }, code),
    h('div', { class: 'store-facts' },
      h('div', null, h('strong', null, t(skill)), h('span', null, S.farmSkill)),
      h('div', null, h('strong', null, `${ha} ha`), h('span', null, S.farmLand)),
      harvest === null ? null : h('div', null, h('strong', null, t(harvest)), h('span', null, S.farmHarvest))));
}

export const farmPhone: PhoneViewFn = (view, env) => {
  const key = view.key!;
  const pid = env.me.pid;
  const skill = skillOf(pid, key);
  const code = codeText(codeOf(pid, key));
  const answer = env.client.answers[key];

  if (view.phase === 'brief') {
    return h('div', { class: 'card' }, farmCard(code, skill, 1, null), h('p', { class: 'muted' }, S.farmSkillNote), h('p', { class: 'muted' }, S.lookAtScreen));
  }
  if (view.phase === 'family') {
    return h('div', { class: 'card' }, farmCard(code, skill, 1, skill), h('p', { class: 'muted' }, S.farmFamilyNote), h('p', { class: 'muted' }, S.lookAtScreen));
  }

  if (view.phase === 'open') {
    if (answer) {
      const d = decodeDeal(answer.v);
      return h('div', { class: 'card' }, farmCard(code, skill, 1, null),
        answerStatus(answer),
        d ? h('p', { class: 'question' }, S.farmDealSent(codeText(d.code), d.rent)) : null,
        h('p', { class: 'muted' }, S.farmAfterDeal));
    }
    if (!env.room.open || env.room.open.key !== key) return waiting();
    const draft = (env.draft[key] ??= { code: '', rent: '' }) as { code: string; rent: string };
    const error = h('p', { class: 'error', role: 'alert' });
    const codeBox = h('input', { class: 'code-input farm-input', type: 'text', maxLength: 4, autocomplete: 'off',
      autocapitalize: 'characters', spellcheck: 'false', 'aria-label': S.farmTenantCode, placeholder: 'ABCD' }) as HTMLInputElement;
    codeBox.value = draft.code;
    codeBox.addEventListener('input', () => { draft.code = codeBox.value; error.textContent = ''; });
    const rentBox = h('input', { class: 'guess-input farm-input', type: 'number', inputmode: 'numeric', min: 0, max: MAX_RENT,
      step: 1, 'aria-label': S.farmRent }) as HTMLInputElement;
    rentBox.value = draft.rent;
    rentBox.addEventListener('input', () => { draft.rent = rentBox.value; error.textContent = ''; });
    const send = h('button', { class: 'btn primary', type: 'submit' }, S.farmRentOut) as HTMLButtonElement;
    const submit = (e: Event) => {
      e.preventDefault();
      const c = parseCode(draft.code);
      const rent = Number(draft.rent);
      if (c === null) { error.textContent = S.farmBadCode; return; }
      if (c === codeOf(pid, key)) { error.textContent = S.farmOwnCode; return; }
      if (draft.rent.trim() === '' || !Number.isInteger(rent) || rent < 0 || rent > MAX_RENT) { error.textContent = S.farmBadRent(MAX_RENT); return; }
      send.disabled = true;
      void env.client.submit(key, encodeDeal(c, rent));
    };
    return h('div', { class: 'card' },
      farmCard(code, skill, 1, null),
      h('p', { class: 'question' }, S.farmMarketQuestion),
      h('p', { class: 'muted' }, S.farmMarketHelp(MAX_HA)),
      h('form', { class: 'farm-form', onsubmit: submit, novalidate: true },
        h('label', { class: 'form-field' }, h('span', { class: 'form-label' }, S.farmTenantCode), codeBox),
        h('label', { class: 'form-field' }, h('span', { class: 'form-label' }, S.farmRent), rentBox),
        error, send),
      h('p', { class: 'muted small' }, S.farmOnlyLandlord));
  }

  // after: what this farmer farms and earns now, from the results the stage published
  const res = env.client.extra[String(view.res)]?.f?.[pid] as number[] | undefined;
  if (!res) return waiting();
  const [ha, harvest, rent, income, deal] = res;
  const note = deal === DEAL.unknown ? S.farmDealUnknown : deal === DEAL.self ? S.farmDealSelf : deal === DEAL.full ? S.farmDealFull : null;
  return h('div', { class: 'card' },
    farmCard(code, skill, ha, harvest),
    rent !== 0 ? h('p', { class: 'muted' }, rent > 0 ? S.farmRentGot(rent) : S.farmRentPaid(-rent)) : null,
    h('div', { class: 'news-box' },
      h('p', { class: 'answer-label' }, S.farmIncome),
      h('div', { class: 'store-facts light' },
        h('div', null, h('strong', null, t(skill)), h('span', null, S.farmBefore)),
        h('div', null, h('strong', null, t(income)), h('span', null, S.farmNow))),
      h('p', { class: 'news-headline' }, income > skill ? S.farmBetter : income < skill ? S.farmWorse : S.farmSame)),
    note ? h('p', { class: 'error' }, note) : null,
    h('p', { class: 'muted' }, S.lookAtScreen));
};
