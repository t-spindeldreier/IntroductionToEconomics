// Rank: students put 3 to 6 items in order on the phone (tap them one after the
// other), for example Länder by GDP per inhabitant. The stage then shows the class's
// order (by average position) and, one key press each, one or two true orders, for
// example the same Länder by Abitur rate and by test scores.
//
// Session file fields:
//   title      heading on stage and phones
//   text       the task, e.g. "Order from richest to poorest"
//   mode       how students work on it (pair, group, ...), as for prompts
//   items      3 to 6 short texts
//   top        what first place means, e.g. "richest" (optional)
//   orders     1 or 2 entries { label, order, values }: the true order (all items), a
//              label such as "GDP per inhabitant 2024", and optional values to show
//              next to each item, in the same order, e.g. ["€87.7k", ...]
//   takeaway   text under the last order (optional)
//
// Phases: open, class, order1 (, order2).
//
// An answer is one whole number: the index of the permutation (below 6! = 720), sent
// as an ordinary choice answer, so the security rules need no change. Position i of
// the decoded list is the item the student put in place i + 1.

import { S } from '../../strings';
import type { ActivityDef, LiveData } from '../../core/types';
import { shorten } from '../guess/def';

const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));

/** The permutation (list of item indices, first place first) as one number. */
export function encodeOrder(order: number[]): number {
  const left = order.map((_x, i) => i).sort((a, b) => a - b);
  let code = 0;
  order.forEach((item, i) => {
    const k = left.indexOf(item);
    code += k * fact(order.length - 1 - i);
    left.splice(k, 1);
  });
  return code;
}

export function decodeOrder(v: unknown, n: number): number[] | null {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= fact(n)) return null;
  const left = Array.from({ length: n }, (_x, i) => i);
  const out: number[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const f = fact(i);
    out.push(left.splice(Math.floor(v / f), 1)[0]);
    v %= f;
  }
  return out;
}

export function summariseRank(key: string, n: number, live: Pick<LiveData, 'responses'>, truth: number[] | null) {
  const sums = Array(n).fill(0);
  let count = 0, exact = 0;
  for (const r of live.responses(key)) {
    const order = decodeOrder(r.v, n);
    if (!order) continue;
    count++;
    order.forEach((item, place) => { sums[item] += place + 1; });
    if (truth && order.every((item, i) => item === truth[i])) exact++;
  }
  const avg = sums.map((s) => (count ? s / count : null));
  // The class's order: by average place, ties by the order in the session file.
  const classOrder = Array.from({ length: n }, (_x, i) => i).sort((a, b) => (avg[a] ?? 0) - (avg[b] ?? 0) || a - b);
  return { n: count, avg, classOrder, exact };
}

export const rankDef: ActivityDef = {
  type: 'rank',

  validate(a, v) {
    v.only(a, ['type', 'id', 'title', 'text', 'mode', 'items', 'top', 'orders', 'takeaway']);
    v.text(a, 'title', { max: 120 });
    v.text(a, 'text', { required: true, max: 300 });
    v.text(a, 'top', { max: 40 });
    v.text(a, 'takeaway', { max: 600 });
    if (a.mode !== undefined && !(a.mode in S.mode)) v.at('mode').err(`must be one of: ${Object.keys(S.mode).join(', ')}`);
    if (!Array.isArray(a.items) || a.items.length < 3 || a.items.length > 6 || !a.items.every((x: unknown) => typeof x === 'string' && x.trim() && x.length <= 40)) {
      v.at('items').err('must be a list of 3 to 6 short texts (at most 40 characters each)');
      a.items = [];
    } else if (new Set(a.items).size !== a.items.length) v.at('items').err('must all be different');
    if (!Array.isArray(a.orders) || a.orders.length < 1 || a.orders.length > 2) {
      v.at('orders').err('must be a list of 1 or 2 true orders');
      a.orders = [];
    }
    a.orders = a.orders.map((o: any, i: number) => {
      const ov = v.at(`orders[${i + 1}]`);
      if (typeof o !== 'object' || o === null) { ov.err('must have a label and an order'); return { label: '', order: [], values: null }; }
      ov.only(o, ['label', 'order', 'values']);
      ov.text(o, 'label', { required: true, max: 60 });
      const ok = Array.isArray(o.order) && o.order.length === a.items.length && o.order.every((x: unknown) => a.items.includes(x))
        && new Set(o.order).size === a.items.length;
      if (!ok) ov.at('order').err('must list every item exactly once');
      if (o.values !== undefined && (!Array.isArray(o.values) || o.values.length !== a.items.length || !o.values.every((x: unknown) => typeof x === 'string' && x.length <= 20))) {
        ov.at('values').err('must be one short text per item, in the same order');
      }
      return { label: o.label, order: ok ? o.order.map((x: string) => a.items.indexOf(x)) : [], values: o.values ?? null };
    });
  },

  itemCount: () => 0,
  phases: (a) => ['open', 'class', ...a.orders.map((_o: unknown, i: number) => `order${i + 1}`)],
  defaultPhases(a) {
    return this.phases(a);
  },
  phaseLabel: (a, phase) => (phase === 'open' ? S.phase.open : phase === 'class' ? S.phase.rankClass
    : S.phase.revealStep(Number(phase.slice(5)), a.orders.length)),
  stepLabel: (a) => `${S.step.rank}: ${shorten(a.title ?? a.text, 44)}`,

  enter({ activity: a, frame }) {
    const view = { type: 'rank', key: a.id, phase: frame.phase, title: a.title ?? null, text: a.text, mode: a.mode ?? null,
      items: a.items, top: a.top ?? null };
    if (frame.phase !== 'open') return { view };
    return { view, open: { key: a.id, type: 'choice', durationMs: null, n: fact(a.items.length) } };
  },
};

export const rankLabel = (v: number, items: string[]): string | null => {
  const o = decodeOrder(v, items.length);
  return o ? o.map((i) => items[i]).join(' > ') : null;
};
