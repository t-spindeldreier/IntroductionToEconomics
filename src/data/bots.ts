// Rehearsal mode: how a simulated student answers (brief, section 4.6).
// Guesses are pulled towards the anchor, about 60% of quiz answers are correct,
// response times vary.

import type { Activity, Frame, OpenWindow } from '../core/types';
import { armOf } from '../core/identity';
import { storeAt } from '../activities/restaurant/def';
import { PILLS, SCHOOLS } from '../activities/schools/def';
import { hasLoan, scoreOf, CUTOFF } from '../activities/cutoff/def';
import { encodeSplit } from '../activities/split/def';
import { encodeOrder } from '../activities/rank/def';
import { encodeSort } from '../activities/sort/def';
import { regionOf, setupOf, stepsOf } from '../activities/factory/def';
import { codeOf, encodeDeal, skillOf } from '../activities/farm/def';

export interface FakeAnswer {
  delayMs: number;
  v: number;
  p1?: number;
  t?: string;
}

/** Standard normal draw (Box-Muller). */
function normal(rand: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
}

export function fakeAnswer(a: Activity, frame: Frame, open: OpenWindow, pid: string, rand: () => number = Math.random,
  /** All students in the room (the land market game needs someone to rent to). */
  others: string[] = []): FakeAnswer | null {
  // Timed: between 2 seconds and 90% of the time, more often early. Untimed: within 12 seconds.
  const delayMs = open.durationMs !== null
    ? Math.min(2000 + rand() * rand() * open.durationMs, open.durationMs * 0.9)
    : 800 + rand() * 11000;

  // The bar game: a simulated student guesses consistently in both rounds, and
  // lowers the second guess after seeing the message.
  if (a.type === 'guess' && (a.paired || a.bar !== undefined)) {
    const seed = a.bar !== undefined ? a.before : a.id;
    const u = (k: number) => (armOf(pid, `bot-${seed}-${k}`, 10007) + 0.5) / 10007;
    const z = (u(1) + u(2) + u(3) - 1.5) * 2; // roughly standard normal, fixed per student
    const tidy = (x: number) => {
      let v = Math.min(a.max, Math.max(a.exclusiveMin ? a.min + 0.5 : a.min, x));
      v = v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
      return a.exclusiveMin && v <= a.min ? a.min + 1 : v;
    };
    const firstGuess = tidy(Math.sqrt(a.axis.min * a.axis.max) * Math.exp(0.7 * z));
    if (a.bar === undefined) return { delayMs, v: firstGuess };
    const pulled = typeof a.barValue === 'number' && firstGuess > a.barValue ? 0.65 : 1;
    return { delayMs, v: tidy(firstGuess * pulled * Math.exp(0.12 * normal(rand))) };
  }

  if (a.type === 'guess') {
    const anchor = Number(a.arms[armOf(pid, a.id, a.arms.length)].anchor);
    // Without a true value, aim at the middle of the plot's axis.
    let truth = a.truth?.value ?? (a.axis.scale === 'linear' ? (a.axis.min + a.axis.max) / 2 : Math.sqrt(a.axis.min * a.axis.max));
    // A guess that is split by another question: make the groups differ, as self-chosen groups do.
    if (a.splitBy) {
      const n = a.splitOptions.length;
      truth *= 1.3 - (0.4 * armOf(pid, 'bot-' + a.splitBy, n)) / Math.max(1, n - 1);
    }
    // Somewhere between the truth and the anchor on a log scale, plus noise.
    const centre = Number.isFinite(anchor) && anchor > 0
      ? Math.exp(0.5 * Math.log(anchor) + 0.5 * Math.log(Math.max(truth, 1e-6)))
      : truth;
    // A hint pulls the simulated students who see it close to the truth.
    const hinted = a.hintOption !== undefined && armOf(pid, 'bot-' + a.splitBy, a.splitOptions.length) === a.hintOption;
    // Without the hint they guess as in the first round: around the middle of the axis.
    const unhinted = a.before ? (centre / truth) * Math.sqrt(a.axis.min * a.axis.max) : centre;
    let v = Math.exp(Math.log(Math.max(hinted ? (a.truth?.value ?? centre) : unhinted, 1e-6)) + (hinted ? 0.15 : a.splitBy ? 0.3 : 0.7) * normal(rand));
    v = Math.min(a.max, Math.max(a.exclusiveMin ? a.min + 0.5 : a.min, v));
    v = v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
    if (a.exclusiveMin && v <= a.min) v = a.min + 1;
    return { delayMs, v, ...(a.part1 ? { p1: v > anchor ? 0 : 1 } : {}) };
  }

  // restaurant game: simulated managers in New Jersey cut about a tenth of their staff
  if (a.type === 'restaurant') {
    const code = (a.assignment as Record<string, number> | undefined)?.[pid];
    if (code === undefined) return { delayMs, v: 20 };
    const { state, store } = storeAt(code);
    return { delayMs, v: Math.max(1, Math.round(store[2] * (state === 0 ? 0.9 : 1) * Math.exp(0.06 * normal(rand)))) };
  }

  // school game: most simulated NGOs give the pills to the schools with the lowest attendance
  if (a.type === 'schools') {
    const neediest = SCHOOLS.map(([, before], i) => [before + 9 * normal(rand), i]).sort((x, y) => x[0] - y[0]);
    return { delayMs, v: neediest.slice(0, PILLS).reduce((mask, [, i]) => mask | (1 << i), 0) };
  }

  // cutoff game: a better score makes enrolling a little more likely, the loan a lot more
  if (a.type === 'cutoff') {
    const score = scoreOf(pid, a.id);
    const p = 0.25 + 0.004 * (score - CUTOFF) + (hasLoan(score) ? 0.45 : 0);
    return { delayMs, v: rand() < p ? 0 : 1 };
  }

  // prompt with typed answers
  if (a.type === 'prompt' && open.type === 'form') {
    if (Array.isArray(a.simulated) && a.simulated.length) {
      return { delayMs, v: 0, t: JSON.stringify([a.simulated[Math.floor(rand() * a.simulated.length)].text]) };
    }
    const pool = ['Because the jobs and firms are there', 'Hard to measure what people really know', 'Rents are too high', 'Family and friends live here',
      'TFP is only what is left over', 'To know which policy helps', 'Quality of schooling differs', 'Not sure, maybe culture?'];
    return { delayMs, v: 0, t: JSON.stringify([pool[Math.floor(rand() * pool.length)]]) };
  }

  // pitch and vote: an example idea, then a vote
  if (a.type === 'pitch') {
    if (open.type === 'choice') return { delayMs: delayMs * 0.7, v: Math.floor(rand() * rand() * (open.n ?? 1)) };
    const pool: string[] = a.simulated?.length ? a.simulated : ['Simulated idea 1', 'Simulated idea 2', 'Simulated idea 3', 'Simulated idea 4'];
    return { delayMs, v: 0, t: JSON.stringify([pool[Math.floor(rand() * pool.length)]]) };
  }

  // factory race: a worker taps about 0.45 s per part on a tidy line, 1.15 s on a messy
  // one, faster or slower by person; the answer arrives when the last car is built
  if (a.type === 'factory') {
    const setup = setupOf(a, frame.item ?? 0, regionOf(pid, a.id));
    const speed = Math.exp(0.25 * ((armOf(pid, 'bot-factory', 1000) + 0.5) / 1000 - 0.5) * 3.4 + 0.08 * normal(rand));
    const seconds = a.cars * stepsOf(setup.machine).length * (setup.tidy ? 0.45 : 1.15) * speed;
    return { delayMs: 1500 + seconds * 1000, v: Math.max(1, Math.round(seconds * 10)) };
  }

  // rank: the first true order, with two neighbours swapped now and then
  if (a.type === 'rank') {
    const order = [...(a.orders[0]?.order ?? a.items.map((_x: string, i: number) => i))];
    for (let k = 0; k < 2; k++) {
      if (rand() < 0.6) { const i = Math.floor(rand() * (order.length - 1)); [order[i], order[i + 1]] = [order[i + 1], order[i]]; }
    }
    return { delayMs, v: encodeOrder(order) };
  }

  // words: a few typical answers
  if (a.type === 'words') {
    if (Array.isArray(a.simulated) && a.simulated.length) {
      return { delayMs, v: 0, t: JSON.stringify([a.simulated[Math.floor(rand() * rand() * a.simulated.length)]]) };
    }
    const pool = ['commuters', 'Volkswagen', 'VW headquarters', 'cars', 'high wages', 'industry', 'big factory', 'few inhabitants'];
    return { delayMs, v: 0, t: JSON.stringify([pool[Math.floor(rand() * rand() * pool.length)]]) };
  }

  // sort: right about 65% of the time
  if (a.type === 'sort') {
    const k = a.groups.length;
    return { delayMs, v: encodeSort(a.cards.map((c: { group: number }) => (rand() < 0.65 ? c.group : Math.floor(rand() * k))), k) };
  }

  // split: around 30/25/45, in steps of 5
  if (a.type === 'split') {
    const k = 5 * Math.max(0, Math.min(12, Math.round(6 + 2.5 * normal(rand))));
    const hc = 5 * Math.max(0, Math.min((100 - k) / 5, Math.round(5 + 2.5 * normal(rand))));
    return { delayMs, v: encodeSplit(k, hc) };
  }

  // land market: most weak farmers rent their hectare to a random strong one, for a rent in between
  if (a.type === 'farm') {
    const mine = skillOf(pid, a.id);
    const strong = others.filter((o) => o !== pid && skillOf(o, a.id) >= mine + 3);
    if (strong.length === 0 || rand() < 0.2) return null;
    const tenant = strong[Math.floor(rand() * strong.length)];
    const rent = Math.round((mine + skillOf(tenant, a.id)) / 2);
    return { delayMs: delayMs * 1.5, v: encodeDeal(codeOf(tenant, a.id), Math.min(10, rent)) };
  }

  // a form: a short plan, the same for every simulated pair but numbered
  if (a.type === 'form') {
    const n = armOf(pid, 'bot-' + a.id, 90) + 10;
    return { delayMs, v: 0, t: JSON.stringify(a.fields.map((f: { label: string }) => `${f.label}: simulated answer ${n}`)) };
  }

  // birthday lottery: 195 of 366 birthdays were called up
  if (a.type === 'lottery') return { delayMs, v: rand() < 195 / 366 ? 0 : 1 };

  // the rating on the thank-you screen: mostly 4 and 5
  if (a.type === 'end') return { delayMs, v: Math.min((open.n ?? 5) - 1, 1 + Math.floor(Math.sqrt(rand()) * 4)) };

  // choice
  const n = open.n ?? 2;
  const correct: number | null = a.items[frame.item ?? 0].correct;
  // A question without a correct answer is an opinion: the same simulated student always gives the same one.
  let v = armOf(pid, 'bot-' + a.id, n);
  if (correct !== null) {
    if (rand() < 0.6) v = correct;
    else if (n > 1) v = (correct + 1 + Math.floor(rand() * (n - 1))) % n;
  }
  return { delayMs, v };
}
