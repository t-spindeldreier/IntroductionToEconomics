// Words on the projector: the question and how many have answered; then the word wall
// (click a word to hide it); then answer cards, one per key press.

import { S } from '../../strings';
import { h, points, rich } from '../../ui/dom';
import { modePill } from '../../ui/pill';
import { answerCount, type StageViewFn } from '../../stage/env';
import { wordWall } from './def';

/** Words the tutor hid, per activity: kept while the stage page is open. */
const hidden = new Set<string>();
/** Words already on the wall: only new ones pop in. */
const shownBefore = new Set<string>();

export const wordsStage: StageViewFn = (env) => {
  const a = env.activity;
  const phase = env.frame.phase;
  const title = a.title ? h('p', { class: 'kicker prompt-title' }, rich(a.title)) : null;

  if (phase === 'open' && !a.live) {
    return h('div', { class: 'view centered' },
      title,
      h('div', { class: 'pill-row' }, modePill(a.mode), modePill('phone')),
      h('h1', { class: 'stage-question' }, rich(a.text)),
      answerCount(env.ctl.responses(a.id).length));
  }

  if (phase === 'wall' || phase === 'open') {
    const n = env.ctl.responses(a.id).length;
    const wall = wordWall(env.ctl.responses(a.id)).filter((w) => !hidden.has(`${a.id}:${w.norm}`)).slice(0, 60);
    const top = Math.max(1, ...wall.map((w) => w.n));
    // Live: the question stays large while the wall grows under it.
    return h('div', { class: 'view words-view' },
      title,
      phase === 'open' ? h('div', { class: 'pill-row' }, modePill(a.mode), modePill('phone'), h('span', { class: 'words-count' }, S.answers(n))) : null,
      h('p', { class: phase === 'open' ? 'words-question' : 'prompt-before' }, rich(a.text)),
      h('div', { class: 'word-wall' }, wall.map((w) => {
        const size = 1.7 + 3.3 * Math.sqrt((w.n - 1) / Math.max(1, top - 1));
        const fresh = !shownBefore.has(`${a.id}:${w.norm}`);
        shownBefore.add(`${a.id}:${w.norm}`);
        const el = h('button', { class: `word ${fresh ? 'fresh' : ''}`, type: 'button', style: `font-size:${size.toFixed(2)}vw`, title: S.wordsHide,
          onclick: () => { hidden.add(`${a.id}:${w.norm}`); el.remove(); } },
          w.text, w.n > 1 ? h('span', { class: 'word-n' }, `×${w.n}`) : null);
        return el;
      })),
      wall.length === 0 && phase !== 'open' ? h('p', { class: 'muted' }, S.formNone) : null);
  }

  const shown = a.reveals.slice(0, Number(phase.slice(6)));
  return h('div', { class: 'view' },
    title,
    h('p', { class: 'prompt-before' }, rich(a.text)),
    h('div', { class: 'reveal-stack' }, shown.map((r: { title: string; text: string }) =>
      h('div', { class: 'answer-card compact' },
        h('p', { class: 'answer-label' }, rich(r.title)),
        points(r.text, 'answer-text')))));
};
