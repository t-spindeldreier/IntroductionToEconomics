import { S } from '../../strings';
import { h, rich } from '../../ui/dom';
import type { StageViewFn } from '../../stage/env';
import { nickname } from '../../core/nicknames';
import { marker } from '../../stage/ai';

/** AI ranking on the stage: a podium for the top three, then places 4 and 5. */
export const aiboardStage: StageViewFn = (env) => {
  const board = marker?.board() ?? [];
  const name = (pid: string) => {
    const p = env.ctl.participants.get(pid);
    return p ? nickname(p.adj, p.eco) : '…';
  };
  const title = h('h1', { class: 'headline' }, rich(env.activity.title ?? S.aiBoardTitle));
  if (board.length === 0) return h('div', { class: 'view centered' }, title, h('p', { class: 'muted' }, S.aiNone));
  const place = (rank: number) => {
    const b = board[rank - 1];
    if (!b) return h('div', { class: 'place empty' });
    return h('div', { class: `place place-${rank}` },
      h('p', { class: 'place-name' }, name(b.pid)),
      h('p', { class: 'place-points' }, S.aiPoints(b.total)),
      h('div', { class: 'place-block' }, rank));
  };
  return h('div', { class: 'view' }, title,
    h('div', { class: 'podium' }, place(2), place(1), place(3)),
    board.length > 3 ? h('p', { class: 'ai-runners' }, board.slice(3, 5).map((b, i) => `${i + 4}. ${name(b.pid)} (${b.total})`).join('   ·   ')) : null);
};
