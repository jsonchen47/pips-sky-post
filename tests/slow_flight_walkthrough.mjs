/* Exercise the native web payload, with slow frames and the OS requesting reduced motion. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_PATH || '/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || '/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page = await browser.newPage({viewport:{width:385,height:740}, colorScheme:'dark', reducedMotion:'reduce'});
const report = {passed:false, errors:[]};
page.on('pageerror', error => report.errors.push(error.message));

try {
  await page.goto('http://127.0.0.1:8785/preview/');
  const demo = page.frameLocator('#game').locator('#flight-sky');
  await demo.waitFor();
  const seed = await demo.evaluate(() => SkyPost.getState());
  assert.equal(seed.settings.seconds, 15);
  assert.equal(seed.timer_total, 15);
  await page.addInitScript(() => {
    window.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()), 65);
    window.cancelAnimationFrame = clearTimeout;
  });
  await page.goto('http://127.0.0.1:8785/pips_sky_post/web/index.html');
  await page.waitForFunction(() => !!window.SkyPost);
  await page.evaluate(seed => {
    window.skyTest = seed;
    const game = SkyRules.initial();
    Object.assign(game.distance, {
      phase:'flying', run_id:4, distance:870, lift:11.5,
      pickup_kind:'lantern', pickup_distance:918, pickup_height:150
    });
    Object.assign(skyTest, {
      game, flight:game.distance, mode:'distance', view:'flight', active:true, side:'question',
      blocked:'', effect:null, card_kind:'review', glide_seconds:0, turn_timed:true
    });
    window.pycmd = message => {
      const {action, value} = JSON.parse(message.slice(4));
      if (action === 'view') skyTest.view = value;
      if (action === 'settings') Object.assign(skyTest.settings, value);
      SkyPost.update(skyTest);
    };
    SkyPost.update(skyTest);
  }, seed);
  const actor = page.locator('#pip-actor');
  await actor.waitFor();
  const initial = await actor.getAttribute('transform');
  await page.evaluate(() => {
    // A previous profile with Follow system selected still gets full animation.
    skyTest.settings.full_motion = false;
    skyTest.glide_seconds = 2;
    SkyPost.update(skyTest);
  });
  await page.waitForFunction(initial => document.getElementById('pip-actor').getAttribute('transform') !== initial, initial);
  assert.equal(await page.locator('#motion-shortcut').isVisible(), false);
  await page.getByRole('button', {name:'Settings', exact:true}).click();
  assert.equal(await page.locator('#setting-motion').inputValue(), 'full');
  assert.deepEqual(await page.locator('#setting-motion option').allTextContents(), ['Full animation', 'Reduced motion']);
  await page.locator('#setting-motion').selectOption('reduced');
  await page.locator('[data-value="flight"]').first().click();
  await page.getByRole('button', {name:'Reduced motion', exact:true}).waitFor();
  const still = await actor.getAttribute('transform');
  await page.evaluate(() => {
    skyTest.glide_seconds = 4;
    SkyPost.update(skyTest);
  });
  await page.waitForTimeout(220);
  assert.equal(await actor.getAttribute('transform'), still, 'Explicit reduced motion keeps Pip still');
  const anchorError = () => page.locator('#aim-path path').evaluate(path => {
    const start = path.getPointAtLength(0).matrixTransform(path.getCTM());
    const body = document.querySelector('#pip-actor .pip-body');
    const pip = new DOMPoint(119, 61).matrixTransform(body.getCTM());
    return Math.hypot(start.x - pip.x, start.y - pip.y);
  });
  assert(await anchorError() < .1, 'Reduced motion guide starts on the drawn Pip');
  await page.evaluate(() => {
    skyTest.side = 'answer';
    SkyPost.update(skyTest);
  });
  assert.equal(await page.locator('#aim-path path').count(), 0, 'Reveal clears the guide even while the camera is still');
  await page.evaluate(() => {
    skyTest.side = 'question';
    SkyPost.update(skyTest);
  });
  await page.getByRole('button', {name:'Reduced motion', exact:true}).click();
  assert.equal(await page.locator('#setting-motion').inputValue(), 'reduced');
  assert.match(await page.locator('#motion-status').innerText(), /Reduced motion is active for Pip/);
  await page.locator('#setting-motion').selectOption('full');
  assert.match(await page.locator('#motion-status').innerText(), /Flight animations are active/);
  await page.screenshot({path:'test-results/flight-motion-settings.png'});
  await page.locator('[data-value="flight"]').first().click();
  await page.waitForFunction(still => document.getElementById('pip-actor').getAttribute('transform') !== still, still);
  assert.equal(await page.locator('#motion-shortcut').isVisible(), false);
  await page.waitForFunction(() => {
    const path=document.querySelector('#aim-path path');
    if(!path)return false;
    const start=path.getPointAtLength(0).matrixTransform(path.getCTM());
    const body=document.querySelector('#pip-actor .pip-body');
    const pip=new DOMPoint(119,61).matrixTransform(body.getCTM());
    return Math.hypot(start.x-pip.x,start.y-pip.y)<.1;
  });

  // Record the same kind of low-altitude pickup chain as the reported clip.
  const result = await page.evaluate(async () => {
    const actor = document.getElementById('pip-actor');
    const layer = document.getElementById('world-pickups');
    const [game, effect] = SkyRules.review(skyTest.game, 3, 'review', 'distance', 4, true);
    const read = () => {
      const actual = new DOMMatrix(getComputedStyle(layer).transform);
      const intended = layer.transform.baseVal.getItem(0).matrix;
      return {
        distance:+actor.dataset.worldDistance, height:+actor.dataset.worldHeight,
        sceneryError:Math.abs(actual.e-intended.e)+Math.abs(actual.f-intended.f)
      };
    };
    const first = read();
    Object.assign(skyTest, {game, flight:game.distance, effect:{...effect, serial:100},
      side:'answer', blocked:'Getting the card ready', glide_seconds:0});
    SkyPost.update(skyTest);
    const samples = [first, read()];
    for (let i=0; i<25; i++) {
      await new Promise(requestAnimationFrame);
      samples.push(read());
      if (i===1) {
        Object.assign(skyTest, {side:'question', blocked:'', card_token:2});
        SkyPost.update(skyTest);
      }
    }
    return {first, samples, reward:effect.distance_earned, hits:effect.chain_hits, destination:game.distance.distance};
  });
  assert(result.hits >= 1, 'Fixture must catch a pickup');
  assert.equal(result.samples[1].distance, result.first.distance, 'A rating must not change Pip’s position until a frame is painted');
  assert(result.samples[2].height >= result.first.height - 1, 'A late glide paint must not replay a dip before the recall');
  assert(result.samples[3].distance > result.first.distance + 3, JSON.stringify({reason:'The boost must move during the Anki handoff',result}));
  assert(result.samples.every(sample => sample.sceneryError < .02), 'CSS must never replace the world transform');
  const step = (a,b) => Math.hypot(a.distance-b.distance, a.height-b.height);
  report.max_step_metres = Math.max(...result.samples.slice(1).map((sample, i) => step(sample, result.samples[i])));
  assert(report.max_step_metres <= 850/40+.01);
  assert(result.samples.at(-1).distance >= result.destination-.1, 'The animation reaches the saved destination');
  report.pickups = result.hits;
  report.forward_metres = result.reward;
  report.frame_delay_ms = 65;

  // The parachute changes the body transform independently of the camera.
  await page.evaluate(() => {
    skyTest.card_kind = 'learning';
    skyTest.glide_seconds = 4;
    SkyPost.update(skyTest);
  });
  await page.locator('#aim-path path').waitFor();
  assert(await anchorError() < .1, 'The guide attaches to the parachuting body');
  await page.setViewportSize({width:340,height:465});
  await page.waitForFunction(() => {
    const scene = document.getElementById('scene').getBoundingClientRect();
    const box = document.getElementById('flight-sky').viewBox.baseVal;
    return Math.abs(box.height / box.width - scene.height / scene.width) < .001;
  });
  assert(await anchorError() < .1, 'The compact sidebar keeps the guide attached');
  assert.equal(await page.locator('#height-ruler [stroke-dasharray]').count(), 0);
  report.parachute_and_compact_guide = true;

  // A short recall can end while Pip is still hopping within the sprite.
  await page.evaluate(() => {
    const game = SkyRules.initial();
    Object.assign(game.distance, {phase:'flying', run_id:9, distance:1200, lift:120});
    Object.assign(skyTest, {game, flight:game.distance, side:'question', effect:null, card_token:6,
      card_kind:'review', glide_seconds:0, blocked:''});
    SkyPost.update(skyTest);
    const [next, effect] = SkyRules.review(game, 3, 'review', 'distance', 8, true);
    Object.assign(skyTest, {game:next, flight:next.distance, effect:{...effect, serial:102}, card_token:7});
    SkyPost.update(skyTest);
    const [hop] = document.querySelector('#pip-actor .pip-body').getAnimations();
    hop.pause();
    hop.currentTime = 245;
  });
  await page.locator('#aim-path path').waitFor();
  assert(await anchorError() < .1, 'The guide attaches to the actual body during a recall hop');
  report.recall_hop_guide = true;

  // Recreate the reported dragon miss with reduced motion selected in Pip.
  await page.evaluate(() => {
    const game = SkyRules.initial();
    Object.assign(game.distance, {
      phase:'flying', run_id:5, distance:8335, lift:103.4, boss:'dragon', boss_combo:4,
      pickup_kind:'lantern', pickup_distance:8383, pickup_height:1082
    });
    skyTest.settings.reduced_motion = true;
    Object.assign(skyTest, {game, flight:game.distance, side:'question', effect:null, card_token:3,
      card_kind:'overdue', glide_seconds:6, blocked:''});
    SkyPost.update(skyTest);
  });
  await page.getByRole('button', {name:'Reduced motion', exact:true}).waitFor();
  await page.evaluate(async () => {
    // Let the controls and scene resize for the newly visible motion shortcut.
    await new Promise(requestAnimationFrame);
    const [next, effect] = SkyRules.review(skyTest.game, 1, 'overdue', 'distance', 6, true);
    Object.assign(skyTest, {game:next, flight:next.distance, effect:{...effect, serial:101},
      glide_seconds:0, card_token:4});
    SkyPost.update(skyTest);
  });
  const flame = page.locator('[data-combat-art="dragon-fire"]');
  await flame.waitFor();
  const flamePose = await flame.getAttribute('transform');
  await page.waitForTimeout(240);
  assert.equal(await flame.getAttribute('transform'), flamePose, 'Reduced motion holds combat feedback still');
  assert.equal(await page.locator('#aim-path path').count(), 0, 'The next forecast must not cut across the impact');
  await flame.waitFor({state:'detached'});
  assert(await anchorError() < .1, 'The next forecast returns at the drawn Pip');
  report.reduced_motion_dragon = true;
  report.full_motion_with_system_reduce = true;
  assert.deepEqual(report.errors, []);
  report.passed = true;
  console.log(JSON.stringify(report));
} finally {
  fs.writeFileSync('test-results/slow-flight-v088.json', JSON.stringify(report, null, 2));
  await browser.close();
}
