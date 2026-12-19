/* Play committed review outcomes through the production flight view. */
import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_PATH || '/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || '/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',
});
const page = await browser.newPage({viewport: {width: 420, height: 850}, colorScheme: 'dark'});
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const report = {};

try {
  await page.goto('http://127.0.0.1:8785/preview/');
  const frame = page.frameLocator('#game');
  await frame.locator('#flight-sky').waitFor();
  const saved = await frame.locator('body').evaluate(() => SkyPost.getState());
  await page.goto('http://127.0.0.1:8785/pips_sky_post/web/index.html');
  await page.waitForFunction(() => !!window.SkyPost);
  await page.evaluate(seed => {
    let serial = 801;
    window.setupEncounter = (boss, hits, charge, cardKind = 'review', reduced = false, equipped = [], previousWins = 0) => {
      const game = SkyRules.initial();
      Object.assign(game.distance, {
        phase: 'flying', lift: boss === 'alien' ? 340 : 140, peak_lift: boss === 'alien' ? 340 : 140,
        distance: boss === 'alien' ? 1900 : 8300, run_id: serial++, boss, boss_hits: hits, boss_combo: charge,
      });
      game[boss + '_wins'] = previousWins;
      Object.assign(game.distance, {pickup_kind: 'lantern', pickup_distance: game.distance.distance + 48,
        pickup_height: game.distance.lift * 10 + 42});
      window.testState = {
        ...seed, game, flight: game.distance, theme: 'dark', active: true, overview: false,
        card_kind: cardKind, side: 'question', paused: false, blocked: '', audio_hold: false,
        card_audio: false, view: 'flight', effect: null, glide_seconds: 0, turn_timed: true, equipped,
        unlocked: previousWins ? [boss === 'dragon' ? 'dragon' : 'star'] : [],
        settings: {...seed.settings, reduced_motion: reduced},
      };
      SkyPost.update(testState);
    };
    window.gradeEncounter = (rating, elapsed = 0) => {
      const [game, effect] = SkyRules.review(testState.game, rating, testState.card_kind, 'distance', elapsed, true);
      if (effect.wardrobe_unlock) testState.unlocked = [...testState.unlocked, effect.wardrobe_unlock];
      Object.assign(testState, {game, flight: game.distance, effect: {...effect, serial: serial++}});
      SkyPost.update(testState);
      return {flight: game.distance, effect};
    };
  }, saved);
  const scene = page.locator('#scene-wrap');
  const height = () => page.locator('#pip-actor').evaluate(el => Number(el.dataset.worldHeight));

  for (const boss of ['dragon', 'alien']) {
    const attack = boss === 'dragon' ? 'dragon-fire' : 'alien-beam';
    await page.evaluate(boss => setupEncounter(boss, 0, 0), boss);
    await page.locator(`#boss-actor[data-boss="${boss}"] .boss-form`).waitFor();
    await scene.screenshot({path: `test-results/boss-${boss}-idle.png`});
    const before = await height();
    const miss = await page.evaluate(() => gradeEncounter(1));
    assert(miss.flight.lift * 10 < before && miss.effect.boss_event === 'strike');
    await page.locator(`[data-combat-art="${attack}"]`).waitFor();
    const braced = await height();
    assert(Math.abs(braced - before) < 1, 'Pip should brace before impact');
    await page.waitForFunction(start => +document.getElementById('pip-actor').dataset.worldHeight < start - 5, before);
    await scene.screenshot({path: `test-results/boss-${boss}-strike.png`});

    await page.evaluate(boss => setupEncounter(boss, 0, 0), boss);
    const glance = await page.evaluate(() => gradeEncounter(3));
    assert.equal(glance.flight.boss_hits, 0);
    await page.locator('#combat-effect[data-combat-result="glance"] [data-combat-art="boomerang"]').waitFor();

    await page.evaluate(boss => setupEncounter(boss, 1, 9), boss);
    const beforeBoost = await page.locator('#pip-actor').evaluate(el => Number(el.dataset.worldDistance));
    const hit = await page.evaluate(() => gradeEncounter(3, 4.5));
    assert.equal(hit.flight.boss_hits, 2);
    assert.equal(hit.effect.chain_hits, 3, 'The boss fight still permits a three-pickup chain');
    assert(hit.flight.distance - beforeBoost >= 125, 'A boss hit earns the full move and pickup distance');
    await page.waitForFunction(before => +document.getElementById('pip-actor').dataset.worldDistance > before + 8, beforeBoost);
    await page.locator('#combat-effect[data-combat-result="hit"] [data-combat-art="boomerang"]').waitFor();
    await page.locator('#combat-effect [data-combat-art="impact"]').waitFor();
    await scene.screenshot({path: `test-results/boss-${boss}-hit.png`});

    await page.evaluate(boss => setupEncounter(boss, 2, 9), boss);
    const win = await page.evaluate(() => gradeEncounter(3));
    assert.equal(win.flight.boss, '');
    await page.locator(`#boss-actor[data-boss="${boss}"] .boss-form`).waitFor();
    await page.locator('[data-combat-art="victory-burst"]').waitFor();
    const gift = page.locator('#boss-gift');
    await gift.waitFor();
    const first = await gift.boundingBox();
    await page.screenshot({path: `test-results/boss-${boss}-victory.png`});
    await page.waitForFunction(y => document.getElementById('boss-gift').getBoundingClientRect().top < y - 30, first.y);
    await gift.waitFor({state: 'hidden'});
    await page.locator('#boss-actor').waitFor({state: 'hidden'});

    // Repeat victory still bursts, while a previously collected item stays in Wardrobe.
    const outfit = boss === 'dragon' ? 'dragon' : 'star';
    const weapon = boss === 'dragon' ? 'pip-fire' : 'pip-laser';
    await page.evaluate(({boss, outfit}) => setupEncounter(boss, 2, 9, 'review', false, [outfit], 1), {boss, outfit});
    const repeat = await page.evaluate(() => gradeEncounter(3));
    assert.equal(repeat.effect.wardrobe_unlock, undefined);
    await page.locator(`[data-combat-art="${weapon}"]`).waitFor();
    await page.locator('[data-combat-art="victory-burst"]').waitFor();
    assert(!await gift.isVisible());
    await page.locator('#boss-actor').waitFor({state: 'hidden'});
    assert(!await gift.isVisible());
    report[boss] = ['strike before altitude loss', 'boomerang on recall', 'movement and pickup chain during hit',
      'victory explosion and first gift flies to Wardrobe', 'outfit weapon and no repeat gift'];
  }

  await page.evaluate(() => setupEncounter('dragon', 0, 0, 'new'));
  const shield = await page.evaluate(() => gradeEncounter(1));
  assert.equal(shield.flight.lift, 140);
  await page.locator('[data-combat-art="guard"]').waitFor();
  report.shield = true;

  await page.setViewportSize({width: 360, height: 300});
  await page.waitForFunction(() => {
    const sky = document.getElementById('flight-sky'), bounds = sky.getBoundingClientRect();
    return Math.abs(sky.viewBox.baseVal.height - 640 * bounds.height / bounds.width) < 1;
  });
  await page.evaluate(() => setupEncounter('alien', 0, 9, 'review', true));
  const body = page.locator('#boss-actor .boss-form');
  await body.waitFor();
  assert(await body.evaluate(el => {
    const a = el.getBoundingClientRect(), b = document.getElementById('scene').getBoundingClientRect();
    const hud = document.getElementById('altimeter').getBoundingClientRect();
    const clear = a.bottom <= hud.top || a.top >= hud.bottom || a.right <= hud.left || a.left >= hud.right;
    return clear && a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
  }), 'Boss should fit the compact scene');
  await page.evaluate(() => gradeEncounter(3));
  const still = page.locator('[data-combat-art="boomerang"]');
  const transform = await still.getAttribute('transform');
  await page.waitForTimeout(250);
  assert.equal(await still.getAttribute('transform'), transform);
  await scene.screenshot({path: 'test-results/boss-alien-compact.png'});
  report.compactReducedMotion = true;
  assert.deepEqual(errors, []);
  report.passed = true;
  console.log(JSON.stringify(report));
} finally {
  fs.writeFileSync('test-results/boss-combat-v083.json', JSON.stringify({...report, errors}, null, 2));
  await browser.close();
}
