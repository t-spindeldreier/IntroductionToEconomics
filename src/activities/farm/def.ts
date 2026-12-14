// Farm: the land market game about misallocation (low TFP), after Chen, Restuccia
// and Santaeulàlia-Llopis (2023) on farms in Malawi. Every phone is a farmer with one
// hectare and a farming skill: tonnes of maize per hectare, from 2 to 10.
//
//   Round 1, family land: land cannot be sold or rented, so everyone farms their own
//   hectare. Farm size has nothing to do with skill (the Malawi picture).
//   Round 2, land market: students walk around and rent out their hectare to a better
//   farmer, at a rent they agree on. A farmer can farm at most MAX_HA hectares. Farm
//   size now rises with skill (the Canada picture), and the harvest grows with the
//   same land and the same people.
//
// Each phone gets a farm code of four letters and a skill, both fixed by its id, so
// that stage and phone agree without asking anyone. Only the farmer who rents OUT
// enters a deal: the code of the tenant and the rent in tonnes (one deal per phone,
// as everyone has one hectare). The stage settles the deals in the order they arrived:
// a deal counts if the code belongs to exactly one other farmer who does not farm
// MAX_HA hectares yet. At the reveal it publishes every farmer's result, which the
// phones read once.
//
// Session file fields:
//   intro      the story on the projector before round 1
//   family     text under the result of round 1
//   market     the rules of round 2, on the projector while the market is open
//   takeaway   text under the result of round 2
//
// Phases: brief, family, open, after.
//
// A deal is one whole number: tenant code * 11 + rent (0 to 10 tonnes), sent as an
// ordinary choice answer below DEAL_N, so the security rules need no change.

import { S } from '../../strings';
import type { Activity, ActivityDef, LiveData, PhoneView } from '../../core/types';
import { armOf } from '../../core/identity';

export const MIN_SKILL = 2;
export const MAX_SKILL = 10;
export const MAX_HA = 3;
export const MAX_RENT = 10;
export const CODE_LETTERS = 'ACDEFHJKLMNPRTUVWXYZ'; // 20 letters, none that look like a digit or another letter
export const CODE_LEN = 4;
export const CODES = CODE_LETTERS.length ** CODE_LEN;
export const DEAL_N = CODES * (MAX_RENT + 1);

export const skillOf = (pid: string, id: string) => MIN_SKILL + armOf(pid, `${id}:skill`, MAX_SKILL - MIN_SKILL + 1);
export const codeOf = (pid: string, id: string) => armOf(pid, `${id}:code`, CODES);

export function codeText(code: number): string {
  let s = '';
  for (let i = 0; i < CODE_LEN; i++) {
    s = CODE_LETTERS[code % CODE_LETTERS.length] + s;
    code = Math.floor(code / CODE_LETTERS.length);
  }
  return s;
}

/** The code typed on a phone, or null. Case and spaces do not matter. */
export function parseCode(text: string): number | null {
  const t = text.toUpperCase().replace(/\s+/g, '');
  if (t.length !== CODE_LEN) return null;
  let code = 0;
  for (const ch of t) {
    const i = CODE_LETTERS.indexOf(ch);
    if (i < 0) return null;
    code = code * CODE_LETTERS.length + i;
  }
  return code;
}

export const encodeDeal = (code: number, rent: number) => code * (MAX_RENT + 1) + rent;
export function decodeDeal(v: unknown): { code: number; rent: number } | null {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= DEAL_N) return null;
  return { code: Math.floor(v / (MAX_RENT + 1)), rent: v % (MAX_RENT + 1) };
}

/** What happened to a deal a farmer entered. */
export const DEAL = { none: 0, ok: 1, unknown: 2, self: 3, full: 4 } as const;

export interface Farmer {
  pid: string;
  skill: number;
  ha: number;
  harvest: number;
  /** Rent received minus rent paid, in tonnes. */
  rent: number;
  income: number;
  deal: number;
  /** Took part in a deal that counted, as landlord or tenant. */
  traded: boolean;
}

/** The harvest if the land went to the best farmers, each farming at most MAX_HA hectares. */
export function bestHarvest(skills: number[]): number {
  let land = skills.length, total = 0;
  for (const s of [...skills].sort((a, b) => b - a)) {
    const ha = Math.min(MAX_HA, land);
    total += s * ha;
    land -= ha;
    if (land <= 0) break;
  }
  return total;
}

export function settleFarms(id: string, live: Pick<LiveData, 'responses' | 'participants'>) {
  const farmers = new Map<string, Farmer>();
  const byCode = new Map<number, string[]>();
  for (const p of live.participants.values()) {
    const skill = skillOf(p.pid, id);
    farmers.set(p.pid, { pid: p.pid, skill, ha: 1, harvest: skill, rent: 0, income: skill, deal: DEAL.none, traded: false });
    const c = codeOf(p.pid, id);
    byCode.set(c, [...(byCode.get(c) ?? []), p.pid]);
  }
  const rentedIn = new Map<string, number>();
  for (const r of [...live.responses(id)].sort((x, y) => x.at - y.at)) {
    const landlord = farmers.get(r.pid);
    const d = decodeDeal(r.v);
    if (!landlord || !d) continue;
    const owners = byCode.get(d.code) ?? [];
    if (owners.length !== 1) { landlord.deal = DEAL.unknown; continue; }
    const tenant = farmers.get(owners[0])!;
    if (tenant === landlord) { landlord.deal = DEAL.self; continue; }
    if (tenant.ha >= MAX_HA) { landlord.deal = DEAL.full; continue; }
    landlord.deal = DEAL.ok;
    landlord.ha -= 1;
    landlord.rent += d.rent;
    tenant.ha += 1;
    tenant.rent -= d.rent;
    landlord.traded = tenant.traded = true;
    rentedIn.set(tenant.pid, (rentedIn.get(tenant.pid) ?? 0) + 1);
  }
  for (const f of farmers.values()) {
    f.harvest = f.skill * f.ha;
    f.income = f.harvest + f.rent;
  }
  const all = [...farmers.values()];
  const skills = all.map((f) => f.skill);
  const traders = all.filter((f) => f.traded);
  // Average farm size by skill, before (always 1) and after the market.
  const bySkill = [];
  for (let s = MIN_SKILL; s <= MAX_SKILL; s++) {
    const group = all.filter((f) => f.skill === s);
    bySkill.push({ skill: s, n: group.length, ha: group.length ? group.reduce((x, f) => x + f.ha, 0) / group.length : null });
  }
  return {
    farmers,
    n: all.length,
    deals: all.filter((f) => f.deal === DEAL.ok).length,
    before: skills.reduce((x, y) => x + y, 0),
    after: all.reduce((x, f) => x + f.harvest, 0),
    best: bestHarvest(skills),
    traders: traders.length,
    better: traders.filter((f) => f.income > f.skill).length,
    worse: traders.filter((f) => f.income < f.skill).length,
    bySkill,
  };
}

/** The results document the phones read after the market: pid -> [hectares, harvest, rent, income, deal]. */
export const farmResultsId = (a: Activity) => `farm-${a.id}`;

/** A short fingerprint, so that the phones fetch the results again when they change. */
function fingerprint(s: string): number {
  let x = 0;
  for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0;
  return x >>> 0;
}

export const farmDef: ActivityDef = {
  type: 'farm',

  validate(a, v) {
    v.only(a, ['type', 'id', 'intro', 'family', 'market', 'takeaway']);
    v.text(a, 'intro', { required: true, max: 600 });
    v.text(a, 'market', { required: true, max: 600 });
    v.text(a, 'family', { max: 500 });
    v.text(a, 'takeaway', { max: 600 });
  },

  itemCount: () => 0,
  phases: () => ['brief', 'family', 'open', 'after'],
  defaultPhases() {
    return this.phases({} as Activity);
  },
  phaseLabel: (_a, phase) => ({ brief: S.phase.show, family: S.phase.farmRound1, open: S.phase.farmMarket, after: S.phase.reveal }[phase] ?? phase),
  stepLabel: () => S.step.farm,

  enter({ activity: a, frame, live }) {
    const view: PhoneView = { type: 'farm', key: a.id, phase: frame.phase };
    if (frame.phase === 'open') return { view, open: { key: a.id, type: 'choice', durationMs: null, n: DEAL_N } };
    if (frame.phase !== 'after') return { view };
    const s = settleFarms(a.id, live);
    const data: Record<string, number[]> = {};
    for (const f of s.farmers.values()) data[f.pid] = [f.ha, f.harvest, f.rent, f.income, f.deal];
    const id = farmResultsId(a);
    view.res = id;
    view.rv = fingerprint(JSON.stringify(data));
    return { view, results: { id, data: { f: data }, board: false } };
  },
};
