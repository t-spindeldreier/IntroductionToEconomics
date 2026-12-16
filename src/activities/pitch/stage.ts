import { S } from '../../strings';
import { h, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerCount, type StageViewFn } from '../../stage/env';
import { nickname } from '../../core/nicknames';
import { marker } from '../../stage/ai';
import { distinctAnswers } from '../prompt/stage';
import { finals, pitchPoints, voteKey, type Finalist, type Scored } from './def';

const letter = (i: number) => String.fromCharCode(65 + i);
/** Per activity: the room the finalists were drawn in, and everyone who was shown so far. */
const drawn = new Map<string, { code: string; used: Set<string> }>();

/** Pitch and vote on the stage. */
export const pitchStage: StageViewFn = (env) => {
  const a = env.activity;
  const phase = env.frame.phase;
  const title = a.title ? h('p', { class: 'kicker prompt-title' }, rich(a.title)) : null;

  if (phase === 'show') {
    return h('div', { class: 'view centered' }, title,
      h('div', { class: 'pill-row' }, modePill(a.mode), modePill('phone')),
      h('h1', { class: 'stage-question' }, rich(a.text)),
      answerCount(env.ctl.responses(a.id).length));
  }
  const head = [title, h('p', { class: 'prompt-before' }, rich(a.text))];

  // The finalists: drawn at random, click one to swap it.
  if (phase === 'final') {
    const all = distinctAnswers(env.ctl.responses(a.id), `${a.id}:${env.room.code}`);
    let d = drawn.get(a.id);
    if (!d || d.code !== env.room.code) {
      // After a reload of the stage the draw starts again (the same random order).
      d = { code: env.room.code, used: new Set() };
      drawn.set(a.id, d);
      finals.set(a.id, []);
    }
    const list = finals.get(a.id)!;
    const next = (): Finalist | null => {
      const x = all.find((y) => !d!.used.has(y.pid));
      if (!x) return null;
      d!.used.add(x.pid);
      return { pid: x.pid, text: x.text };
    };
    while (list.length < a.finalists) {
      const x = next();
      if (!x) break;
      list.push(x);
    }
    return h('div', { class: 'view' }, ...head,
      h('p', { class: 'kicker' }, S.pitchFinalists(list.length, all.length)),
      list.length === 0 ? h('p', { class: 'muted' }, S.formNone) : null,
      h('div', { class: 'picks' }, list.map((f, i) => {
        const text = h('span', { class: 'pick-text' }, f.text);
        return h('button', { class: 'pick', type: 'button', title: S.promptSwap, onclick: () => {
          const x = next();
          if (!x) return;
          list[i] = x;
          text.textContent = x.text;
        } }, h('span', { class: 'pitch-letter' }, letter(i)), text);
      })));
  }

  // Vote and result: what the phones have, so that a reload of the stage changes nothing.
  const list = (env.room.view.key === a.id && Array.isArray(env.room.view.final) ? env.room.view.final : []) as Scored[];
  if (list.length) finals.set(a.id, list.map(({ pid, text }) => ({ pid, text })));

  if (phase === 'vote') {
    return h('div', { class: 'view' }, ...head,
      h('div', { class: 'pill-row' }, modePill('phone'), h('span', { class: 'words-count' }, S.pitchVotes(env.ctl.responses(voteKey(a.id)).length))),
      h('div', { class: 'picks' }, list.map((f, i) =>
        h('div', { class: 'pick still' }, h('span', { class: 'pitch-letter' }, letter(i)), h('span', { class: 'pick-text' }, f.text)))));
  }

  marker?.setBonus(a.id, pitchPoints(list));
  const most = Math.max(1, ...list.map((f) => f.votes));
  return h('div', { class: 'view' }, ...head,
    h('p', { class: 'kicker' }, S.pitchResult),
    h('div', { class: 'picks' }, list.map((f, i) => {
      const p = env.ctl.participants.get(f.pid);
      return h('div', { class: `pick still pitch-result ${f.won ? 'won' : ''}` },
        h('div', { class: 'pitch-bar', style: `width:${(100 * f.votes) / most}%` }),
        h('span', { class: 'pitch-letter' }, f.won ? '👑' : letter(i)),
        h('span', { class: 'pick-text' }, f.text),
        h('span', { class: 'pick-score' }, S.pitchVotes(f.votes)),
        f.won && p ? h('span', { class: 'pick-who' }, nickname(p.adj, p.eco)) : null);
    })));
};
