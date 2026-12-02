// Browser check of the restaurant game, the birthday lottery, the hint game (before-and-after guess) and
// the bar game (regression discontinuity): two real phones, one in each group. Only the phone in the hinted group may show the hint, and the stage
// must compute the difference in differences from the two rounds.
//
//   node scripts/emu.mjs emulators:exec --only firestore,auth "node scripts/smoke-hint.mjs"

import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OUT = 'smoke-shots';
mkdirSync(OUT, { recursive: true });
const failures = [];
const check = (ok, message) => {
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${message}`);
  if (!ok) failures.push(message);
};

const file = path.join(os.tmpdir(), 'econ-live-hint.json');
writeFileSync(file, JSON.stringify({
  title: 'Hint game check',
  activities: {
    draft: { type: 'lottery', text: 'Which number did your birthday draw?' },
    burger: { type: 'restaurant', intro: 'You manage a restaurant.', news: 'NEWSLINE minimum wage up', question: 'How many employees?' },
    side: { type: 'choice', question: 'Where?', options: ['Front half', 'Back half'], items: [{ text: 'Where are you sitting?' }] },
    g1: { type: 'guess', stageText: 'How many?', part2: 'About ___ thousand.' },
    g2: { type: 'guess', stageText: 'Again: how many?', part2: 'About ___ thousand.', splitBy: 'side', before: 'g1',
      hint: 'SECRETHINT fewer than 500', hintFor: 'Front half', takeaway: 'Subtract.' },
    b1: { type: 'guess', stageText: 'How many millions?', part2: 'About ___ million.' },
    b2: { type: 'guess', stageText: 'Again: how many millions?', part2: 'About ___ million.', before: 'b1', bar: 'median',
      hint: 'BARMESSAGE upper half', takeaway: 'Jump.' },
  },
  steps: ['lobby', 'burger', 'draft', { activity: 'side', phases: ['open', 'closed'] }, { activity: 'g1', phases: ['open', 'closed'] }, 'g2',
    { activity: 'b1', phases: ['open', 'closed'] }, 'b2'],
}));

const server = await createServer({ server: { port: 5197, strictPort: true }, logLevel: 'error' });
await server.listen();
const BASE = 'http://localhost:5197/';
let browser;
for (const channel of ['msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel }); break; } catch { /* next */ }
}
if (!browser) throw new Error('Neither Edge nor Chrome could be started.');

try {
  const errors = [];
  const stage = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  stage.on('pageerror', (e) => errors.push(`stage: ${e.message}`));
  await stage.goto(BASE + '#/stage');
  await stage.click('#dev-sign-in');
  const makeHost = stage.getByText('Emulator only: put me on the host list');
  await Promise.race([makeHost.waitFor(), stage.getByText('Load the demo session').waitFor()]);
  if (await makeHost.isVisible()) await makeHost.click();
  await stage.getByText('Load the demo session').waitFor();
  await stage.setInputFiles('#session-file', [file]);
  await stage.getByText('Session uploaded.').waitFor();
  await stage.getByRole('button', { name: 'Create room' }).first().click();
  await stage.waitForSelector('.join-code');
  const code = (await stage.textContent('.join-code')).trim();

  const phones = [];
  for (let i = 0; i < 2; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`phone ${i}: ${e.message}`));
    await page.goto(`${BASE}?r=${code}`);
    await page.getByText('You are in.').waitFor();
    phones.push(page);
  }
  const [front, back] = phones;
  // One key press, then wait until the "next: ..." hint has changed.
  const next = async () => {
    const before = (await stage.textContent('.next-hint')).trim();
    await stage.keyboard.press('ArrowRight');
    await stage.waitForFunction((b) => document.querySelector('.next-hint')?.textContent?.trim() !== b, before, { timeout: 5000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 400));
  };
  const guess = async (page, value) => {
    await page.fill('.guess-input', value);
    await page.locator('button[type=submit]').tap();
    await page.getByText('Received').waitFor();
  };

  // ----- the restaurant game: each phone manages a real restaurant -----
  await next(); // burger: assign
  for (const page of phones) await page.waitForSelector('.store-card');
  check(!(await front.textContent('body')).includes('NEWSLINE'), 'no news before the news phase');
  await front.screenshot({ path: `${OUT}/restaurant-phone-assign.png` });
  await next(); // burger: news
  for (const page of phones) {
    await page.getByText('NEWSLINE').waitFor();
    const inNJ = (await page.locator('.store-card.state-0').count()) === 1;
    const text = await page.textContent('.news-box');
    check(inNJ ? /must pay|already pay/.test(text) : text.includes('Nothing changes for you'), `a manager in ${inNJ ? 'New Jersey' : 'Pennsylvania'} gets the right news`);
  }
  await front.screenshot({ path: `${OUT}/restaurant-phone-news.png` });
  await next(); // burger: open
  for (const [page, n] of [[front, '17'], [back, '20']]) {
    await page.waitForSelector('.guess-input');
    await page.fill('.guess-input', n);
    await page.locator('button[type=submit]').tap();
    await page.getByText('Received').waitFor();
  }
  await next(); // burger: closed
  await next(); // burger: class
  await stage.waitForSelector('.change-table');
  await next(); // burger: real
  await stage.getByText('What really happened').waitFor();
  check((await stage.textContent('.answer-main')).includes('+0.6 − (−2.1) = +2.7'), 'the stage shows the real difference in differences');
  await front.getByText('What your restaurant really did').waitFor();
  await front.screenshot({ path: `${OUT}/restaurant-phone-real.png` });
  await next(); // burger: did
  await next(); // burger: best
  await stage.getByText('Managers of the year').waitFor();
  check((await stage.locator('.top-list li').count()) === 2, 'both managers are ranked by how close their plan was');

  // ----- the birthday lottery: 14 September drew number 1, 1 January number 305 -----
  await next(); // draft: open
  for (const [page, day, month] of [[front, '14', '8'], [back, '1', '0']]) {
    await page.waitForSelector('select.pick');
    await page.selectOption('select[aria-label=Day]', day);
    await page.selectOption('select[aria-label=Month]', month);
    await page.locator('button[type=submit]').tap();
    await page.getByText('Received').waitFor();
  }
  check((await front.textContent('.big-value')).trim() === '1' && (await front.textContent('body')).includes('Called up'), 'a birthday on 14 September gets number 1 and is called up');
  check((await back.textContent('.big-value')).trim() === '305' && (await back.textContent('body')).includes('Not called'), 'a birthday on 1 January gets number 305 and is not called');
  await front.screenshot({ path: `${OUT}/lottery-phone.png` });
  await next(); // draft: reveal
  await stage.getByText('1 of 2 in this room would have been called up (50%).').waitFor();
  check(true, 'the stage counts 1 of 2 called up');

  await next(); // side: open
  await front.getByRole('button', { name: /Front half/ }).tap();
  await back.getByRole('button', { name: /Back half/ }).tap();
  await front.getByText('Received').waitFor();
  await back.getByText('Received').waitFor();
  await next(); // side: closed
  await next(); // g1: open
  await front.waitForSelector('.guess-input');
  await back.waitForSelector('.guess-input');
  check(!(await front.textContent('body')).includes('SECRETHINT'), 'no hint in the first round');
  await guess(front, '900');
  await guess(back, '1000');
  await next(); // g1: closed
  await next(); // g2: open
  await front.waitForSelector('.guess-input');
  await back.waitForSelector('.guess-input');
  check((await front.textContent('body')).includes('SECRETHINT'), 'the phone in the front half shows the hint');
  check(!(await back.textContent('body')).includes('SECRETHINT'), 'the phone in the back half shows no hint');
  check((await front.textContent('body')).includes('First guess: 900'), 'the phone shows its first guess');
  check(!(await stage.textContent('.stage')).includes('SECRETHINT'), 'the stage does not show the hint while collecting');
  await front.screenshot({ path: `${OUT}/hint-phone-front.png` });
  await back.screenshot({ path: `${OUT}/hint-phone-back.png` });
  await guess(front, '400');
  await guess(back, '950');
  await next(); // g2: closed
  await next(); // g2: change
  await stage.waitForSelector('.change-table');
  await next(); // g2: did
  await stage.waitForSelector('.answer-main');
  const did = (await stage.textContent('.answer-main')).trim();
  check(did === '−500 − (−50) = −450', `the stage computes the difference in differences (${did})`);
  await stage.screenshot({ path: `${OUT}/hint-stage-did.png` });
  await back.getByText('Your group got no hint').waitFor();
  await front.getByText('Your group got a hint').waitFor();
  check(!(await back.textContent('body')).includes('SECRETHINT'), 'after the reveal the back half still does not see the hint text on its phone');

  // ----- the bar game: the phone that guessed higher is above the class median -----
  await next(); // g2: results
  await next(); // b1: open
  await front.waitForSelector('.guess-input');
  await back.waitForSelector('.guess-input');
  await guess(front, '10');
  await guess(back, '30');
  await next(); // b1: closed
  await next(); // b2: open
  await front.waitForSelector('.guess-input');
  await back.waitForSelector('.guess-input');
  check((await back.textContent('body')).includes('BARMESSAGE'), 'the phone above the bar shows the message');
  check(!(await front.textContent('body')).includes('BARMESSAGE'), 'the phone below the bar shows no message');
  check(!(await stage.textContent('.stage')).includes('BARMESSAGE'), 'the stage does not show the message while collecting');
  await back.screenshot({ path: `${OUT}/bar-phone-above.png` });
  await guess(front, '12');
  await guess(back, '20');
  await next(); // b2: closed
  await next(); // b2: scatter
  await stage.waitForSelector('.scatter circle');
  check((await stage.locator('.scatter circle').count()) === 2, 'the scatter plot has one dot per phone');
  check((await stage.textContent('.scatter')).includes('the bar: 20'), 'the bar is the median of the first guesses (20)');
  await next(); // b2: band
  await stage.waitForSelector('.answer-main');
  const jump = (await stage.textContent('.answer-main')).trim();
  check(jump === '+8', `the stage shows the jump at the bar (${jump})`);
  await stage.screenshot({ path: `${OUT}/bar-stage-band.png` });
  await back.getByText('Your first guess was above the bar').waitFor();
  await front.getByText('Your first guess was below the bar').waitFor();
  check(errors.length === 0, `no page errors ${errors.join('; ')}`);
} catch (e) {
  failures.push(String(e));
  console.error(e);
} finally {
  await browser.close();
  await server.close();
  rmSync(file, { force: true });
}
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log('\nHint game check passed.');
