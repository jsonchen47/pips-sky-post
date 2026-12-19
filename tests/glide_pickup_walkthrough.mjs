import {createRequire} from 'node:module';import fs from 'node:fs';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await browser.newPage({viewport:{width:420,height:850},colorScheme:'dark'}),report={passed:false,checks:[],errors:[]};page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:8785/preview/');const frame=page.frameLocator('#game');await frame.locator('#flight-sky').waitFor();const saved=await frame.locator('body').evaluate(()=>SkyPost.getState());
 await page.goto('http://127.0.0.1:8785/pips_sky_post/web/index.html');await page.waitForFunction(()=>!!window.SkyPost);await page.waitForTimeout(150);
 await page.evaluate(saved=>{window.seed=saved;window.token=900;window.installPickup=kind=>{const s=structuredClone(seed),g=SkyRules.initial();Object.assign(g.distance,{phase:'flying',lift:100,peak_lift:100,distance:1000,run_id:++token,pickup_kind:kind,pickup_distance:1010,pickup_height:960});Object.assign(s,{game:g,flight:g.distance,effect:null,active:true,theme:'dark',view:'flight',side:'question',card_kind:'review',glide_seconds:0,descent_progress:0,paused:false,blocked:'',turn_timed:true,card_token:token});s.settings={...s.settings,timer:true,sound:true,music:false,reduced_motion:false};window.live=s;SkyPost.update(s);};window.tick=t=>{live.glide_seconds=t;SkyPost.update(live);};},saved);
 for(const kind of ['lantern','fan','shield']){
  await page.evaluate(kind=>installPickup(kind),kind);await page.locator('#audio-button').click();await page.locator('#audio-button').click();
  await page.evaluate(()=>tick(4.2));await page.waitForTimeout(250);assert(!(await page.locator('[data-course-id="0"]').getAttribute('class')).includes('course-caught'));
  const beforeCatch=Number(await page.locator('#pip-actor').getAttribute('data-world-distance'));
  await page.evaluate(()=>tick(4.5));await page.waitForTimeout(250);assert((await page.locator('[data-course-id="0"]').getAttribute('class')).includes('course-caught'));assert((await page.locator('#feedback').innerText()).includes('Glide catch'));
  const afterCatch=Number(await page.locator('#pip-actor').getAttribute('data-world-distance'));
  assert(afterCatch-beforeCatch>15,'A glide catch surges forward before any rating');
  assert(afterCatch>1010,'Pip flies past the collected pickup');
  assert(await page.locator('.flight-marker').count()>2,'Nearby sky markers provide more than one depth reference');
  const played=await page.evaluate(()=>SkyAudio.status().played);await page.evaluate(()=>{tick(4.6);tick(4.7);tick(4.9);tick(5);});await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>SkyAudio.status().played),played,'Timer ticks cannot replay a catch sound');
  const projection=await page.evaluate(()=>SkyRules.project(live.flight,'review',5));assert.equal(projection.glide.events.length,1);assert.equal(await page.evaluate(()=>live.flight.distance),1000,'A timer must not edit saved distance');
  if(kind==='lantern'){assert(await page.locator('#buff-status').isVisible());assert((await page.locator('#pip-actor').getAttribute('class')).includes('is-warm'));}
  if(kind==='fan')assert.equal(projection.lift,99.5);
  if(kind==='shield'){assert((await page.locator('#shield-label').innerText()).includes('Full shield'));assert.equal(projection.miss_penalty,0);}
  await page.screenshot({path:`test-results/glide-${kind}.png`});
  const result=await page.evaluate(()=>{const [game,effect]=SkyRules.review(live.game,1,'review','distance',5,true);live.game=game;live.flight=game.distance;live.glide_seconds=0;live.card_token++;live.effect={...effect,serial:token+10000};SkyPost.update(live);return {game,effect};});
  assert.equal(result.effect.glide_events.length,1);assert.equal(result.effect.distance_earned,kind==='fan'?46:38);assert.equal(result.game.seeds,0);if(kind==='shield')assert(result.effect.shield_used);report.checks.push(`${kind}: live glide contact, immediate effect, one sound and one committed reward even on Again`);
 }
 await page.evaluate(()=>{installPickup('fan');live.paused=true;live.blocked='Flight paused';SkyPost.update(live);});const held=await page.locator('#pip-actor').getAttribute('transform');await page.waitForTimeout(300);assert.equal(await page.locator('#pip-actor').getAttribute('transform'),held);assert.equal(await page.evaluate(()=>SkyRules.project(live.flight,'review',live.glide_seconds).glide.events.length),0);report.checks.push('Paused questions do not acquire contacts from elapsed wall-clock time');
 assert.deepEqual(report.errors,[]);report.passed=true;console.log('Glide pickup walkthrough passed:',report.checks.length);
}catch(e){report.error=e.stack;await page.screenshot({path:'test-results/glide-failure.png'}).catch(()=>{});throw e;}finally{fs.writeFileSync('test-results/glide-v082.json',JSON.stringify(report,null,2));await browser.close();}
