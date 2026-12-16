// Registry of phone views, one per activity type. Part of the small phone bundle.

import type { PhoneViewFn } from '../phone/env';
import { guessPhone } from './guess/phone';
import { choicePhone } from './choice/phone';
import { promptPhone } from './prompt/phone';
import { tablePhone } from './table/phone';
import { lotteryPhone } from './lottery/phone';
import { restaurantPhone } from './restaurant/phone';
import { schoolsPhone } from './schools/phone';
import { cutoffPhone } from './cutoff/phone';
import { formPhone } from './form/phone';
import { splitPhone } from './split/phone';
import { farmPhone } from './farm/phone';
import { rankPhone } from './rank/phone';
import { wordsPhone } from './words/phone';
import { sortPhone } from './sort/phone';
import { factoryPhone } from './factory/phone';
import { aiboardPhone } from './aiboard/phone';
import { equationPhone } from './equation/phone';
import { mapPhone } from './map/phone';
import { linesPhone } from './lines/phone';
import { pitchPhone } from './pitch/phone';
import { endPhone, lobbyPhone, picturePhone, podiumPhone, sectionPhone } from './simple/phone';

export const phoneViews: Record<string, PhoneViewFn> = {
  lobby: lobbyPhone,
  guess: guessPhone,
  choice: choicePhone,
  prompt: promptPhone,
  table: tablePhone,
  picture: picturePhone,
  lottery: lotteryPhone,
  restaurant: restaurantPhone,
  schools: schoolsPhone,
  cutoff: cutoffPhone,
  form: formPhone,
  split: splitPhone,
  farm: farmPhone,
  rank: rankPhone,
  words: wordsPhone,
  sort: sortPhone,
  factory: factoryPhone,
  aiboard: aiboardPhone,
  equation: equationPhone,
  production: equationPhone, // nothing on the phones either
  map: mapPhone,
  lines: linesPhone,
  pitch: pitchPhone,
  podium: podiumPhone,
  section: sectionPhone,
  end: endPhone,
};
