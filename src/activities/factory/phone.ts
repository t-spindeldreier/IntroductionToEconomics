// Factory race on the phone: which factory you work in, and while a round is open the
// assembly line: tap the parts of every car in order. Tidy line: the buttons stay in
// order and the next part lights up. Messy line: the buttons are shuffled after every
// tap. With the machine, a robot button fits three parts at once. When all cars are
// built, the phone sends the time since the first tap.

import { S } from '../../strings';
import { h } from '../../ui/dom';
import { answerStatus, waiting, type PhoneViewFn } from '../../phone/env';
import { PARTS, ROBOT, TIME_N, rateOf, regionOf, stepsOf, type Setup } from './def';

interface Line { start: number | null; car: number; step: number; order: number[]; sent: boolean }

const shuffle = (xs: number[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const partText = (p: number) => (p < 0 ? S.factoryRobot(ROBOT.map((i) => PARTS[i]).join(', ')) : PARTS[p]);
const seconds = (v: number) => (v / 10).toFixed(1);

function badge(name: string, region: number, setup: Setup | null): HTMLElement {
  return h('div', { class: `factory-badge r${region}` },
    h('p', { class: 'factory-where' }, S.factoryYouWork),
    h('p', { class: 'factory-name' }, name),
    setup ? h('p', { class: 'factory-setup' },
      h('span', null, setup.machine ? S.factoryMachine : S.factoryNoMachine), ' · ',
      h('span', null, setup.tidy ? S.factoryTidy : S.factoryMessy)) : null);
}

export const factoryPhone: PhoneViewFn = (view, env) => {
  const key = view.key!;
  const region = regionOf(env.me.pid, String(view.id));
  const names = view.names as string[];
  const setup = (view.setups as Setup[])[region];
  const cars = Number(view.cars);
  const answer = env.client.answers[key];

  if (view.phase === 'brief') {
    return h('div', { class: 'card' }, badge(names[region], region, null), h('p', { class: 'muted' }, S.lookAtScreen));
  }
  if (view.phase === 'accounting') return waiting();

  if (answer) {
    const rate = rateOf(answer.v, cars);
    return h('div', { class: 'card' }, badge(names[region], region, setup),
      view.phase === 'open' ? answerStatus(answer) : null,
      h('p', { class: 'factory-done' }, S.factoryDone(cars, seconds(answer.v))),
      rate !== null ? h('p', { class: 'question' }, S.factoryRate(rate)) : null,
      h('p', { class: 'muted' }, S.lookAtScreen));
  }
  if (view.phase !== 'open' || !env.room.open || env.room.open.key !== key) {
    return waiting(view.phase === 'result' ? h('p', { class: 'muted' }, S.factoryMissed) : null);
  }

  const steps = stepsOf(setup.machine);
  const line = (env.draft[key] ??= { start: null, car: 0, step: 0, order: setup.tidy ? steps : shuffle(steps), sent: false }) as Line;
  const area = h('div', { class: 'factory-line' });

  const draw = () => {
    const progress = h('div', { class: 'factory-progress' }, steps.map((p, i) =>
      h('span', { class: `factory-slot ${i < line.step ? 'on' : ''}` }, p < 0 ? '🤖' : PARTS[p][0])));
    const buttons = line.order.map((p) => {
      const next = steps[line.step] === p;
      const b = h('button', { class: `factory-btn ${p < 0 ? 'robot' : ''} ${setup.tidy && next ? 'next' : ''}`, type: 'button' }, partText(p)) as HTMLButtonElement;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(p, b); });
      return b;
    });
    area.replaceChildren(
      h('p', { class: 'factory-car' }, S.factoryCar(Math.min(line.car + 1, cars), cars)),
      progress,
      h('div', { class: 'factory-btns' }, buttons),
      h('p', { class: 'muted small' }, line.start === null ? S.factoryClock : setup.tidy ? S.factoryTidyHint : S.factoryMessyHint));
  };

  const tap = (p: number, b: HTMLButtonElement) => {
    if (line.sent) return;
    if (steps[line.step] !== p) {
      b.classList.remove('wrong');
      void b.offsetWidth; // restart the shake
      b.classList.add('wrong');
      return;
    }
    line.start ??= performance.now();
    line.step++;
    if (line.step === steps.length) { line.car++; line.step = 0; }
    if (line.car >= cars) {
      line.sent = true;
      const v = Math.max(1, Math.min(TIME_N - 1, Math.round((performance.now() - line.start) / 100)));
      void env.client.submit(key, v);
      return;
    }
    if (!setup.tidy) line.order = shuffle(steps);
    draw();
  };

  draw();
  return h('div', { class: 'card factory-card' }, badge(names[region], region, setup),
    h('p', { class: 'answer-label' }, String(view.label)), area);
};
