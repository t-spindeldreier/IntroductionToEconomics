// Registry of stage views, one per activity type. Loaded only on the stage.

import type { StageViewFn } from '../stage/env';
import { guessStage } from './guess/stage';
import { choiceStage } from './choice/stage';
import { promptStage } from './prompt/stage';
import { tableStage } from './table/stage';
import { chartStage } from './chart/stage';
import { lotteryStage } from './lottery/stage';
import { restaurantStage } from './restaurant/stage';
import { schoolsStage } from './schools/stage';
import { cutoffStage } from './cutoff/stage';
import { formStage } from './form/stage';
import { splitStage } from './split/stage';
import { farmStage } from './farm/stage';
import { rankStage } from './rank/stage';
import { wordsStage } from './words/stage';
import { sortStage } from './sort/stage';
import { factoryStage } from './factory/stage';
import { aiboardStage } from './aiboard/stage';
import { equationStage } from './equation/stage';
import { productionStage } from './production/stage';
import { mapStage } from './map/stage';
import { linesStage } from './lines/stage';
import { pitchStage } from './pitch/stage';
import { bulletsStage, endStage, introStage, lobbyStage, pictureStage, podiumStage, sectionStage } from './simple/stage';

export const stageViews: Record<string, StageViewFn> = {
  lobby: lobbyStage,
  guess: guessStage,
  choice: choiceStage,
  prompt: promptStage,
  table: tableStage,
  picture: pictureStage,
  intro: introStage,
  bullets: bulletsStage,
  chart: chartStage,
  lottery: lotteryStage,
  restaurant: restaurantStage,
  schools: schoolsStage,
  cutoff: cutoffStage,
  form: formStage,
  split: splitStage,
  farm: farmStage,
  rank: rankStage,
  words: wordsStage,
  sort: sortStage,
  factory: factoryStage,
  aiboard: aiboardStage,
  equation: equationStage,
  production: productionStage,
  map: mapStage,
  lines: linesStage,
  pitch: pitchStage,
  podium: podiumStage,
  section: sectionStage,
  end: endStage,
};
