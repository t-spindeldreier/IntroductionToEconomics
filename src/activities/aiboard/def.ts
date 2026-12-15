// AI ranking: the phones with the most AI points over all prompts that the AI marked
// (see src/stage/ai.ts). The stage shows the top five by nickname; every phone shows its
// own points and place, read from the results document "ai-board".
//
// Session file fields: title (optional).

import { S } from '../../strings';
import type { ActivityDef } from '../../core/types';

export const aiboardDef: ActivityDef = {
  type: 'aiboard',
  validate(a, v) {
    v.only(a, ['type', 'id', 'title']);
    v.text(a, 'title', { max: 120 });
  },
  itemCount: () => 0,
  phases: () => ['show'],
  defaultPhases: () => ['show'],
  phaseLabel: () => S.phase.aiBoard,
  stepLabel: () => S.step.aiboard,
  enter: () => ({ view: { type: 'aiboard', res: 'ai-board' } }),
};
