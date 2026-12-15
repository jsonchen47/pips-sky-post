/* End-to-end sample-card playthrough; no personal Anki collection is accessed. */
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const output=path.resolve('test-results'),report={passed:false,checks:[],visual:{},errors:[]};
let page,game,restChecked=false;
const state=()=>game.locator('body').evaluate(()=>SkyPost.getState());
async function open(){
 page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto('http://127.0.0.1:8785/preview/');game=page.frameLocator('#game');await game.locator('#flight-sky').waitFor();
}
async function snapshot(name){await page.screenshot({path:path.join(output,name+'.png')});}
async function mix(kind){await page.locator('#sample-kind').selectOption(kind);await page.waitForFunction(k=>document.getElementById('game').contentWindow.SkyPost.getState().card_kind===k,kind);}
async function rate(rating=3){
 const before=(await state()).game.reviews,index=await page.locator('#review-count').textContent();
 if(!await page.locator('#ratings').isVisible())await page.locator('#reveal').click();
 await page.locator(`[data-rating="${rating}"]`).click();
 await page.waitForFunction(n=>document.getElementById('game').contentWindow.SkyPost.getState().game.reviews===n+1,before);
 await page.waitForFunction(old=>document.getElementById('review-count').textContent!==old,index);
 if(await game.locator('#rest-note').isVisible()){
  if(!restChecked){
   await game.getByRole('button',{name:'Rest here',exact:true}).click();assert((await state()).paused);
   await game.locator('#pause-button').click();restChecked=true;
  }else await game.getByRole('button',{name:'Keep gliding',exact:true}).click();
 }
}
const geometry=()=>game.locator('body').evaluate(()=>{
 const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,cx:r.x+r.width/2,cy:r.y+r.height/2};};
 return {pip:rect(document.querySelector('#pip-actor .pip-body')),sky:rect(document.querySelector('#flight-sky')),camera:document.querySelector('#near-layer').transform.baseVal.consolidate().matrix.f};
});
async function visible(){
 const s=await state();
 if(s.flight.phase==='flying'){
  const {pip,sky}=await geometry();
  assert(pip.w>9&&pip.h>9,'Pip is too small');
  assert(pip.x>=sky.x-2&&pip.x+pip.w<=sky.x+sky.w+2,'Pip clipped horizontally');
  assert(pip.y>=sky.y-2&&pip.y+pip.h<=sky.y+sky.h+2,'Pip clipped vertically');
 }else{
  assert(await game.locator('#celebration').isVisible());
  const fit=await game.locator('#final-score').evaluate(n=>{const r=n.getBoundingClientRect(),p=document.getElementById('celebration').getBoundingClientRect();return r.left>=p.left&&r.right<=p.right&&r.bottom<=p.bottom;});
  assert(fit,'Score text clipped');
 }
 const hud=await game.locator('#destination-name').evaluate(n=>{const a=n.getBoundingClientRect(),b=document.querySelector('.flight-numbers').getBoundingClientRect();return a.bottom<=b.top+1;});
 assert(hud,'Destination overlaps the distance or rockets');
 const controls=await game.locator('#more-button').evaluate(n=>{const r=n.getBoundingClientRect();return r.bottom<=innerHeight&&r.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth;});
 assert(controls,'Flight controls clipped by the actual frame');
}
try{
 await open();await mix('review');
 await page.waitForTimeout(150);const start=await geometry();await snapshot('camera-start');await game.locator('#scene-wrap').screenshot({path:path.join(output,'flight-closeup-start.png')});
 await page.locator('#ratings').waitFor({state:'visible',timeout:13000});await page.waitForTimeout(900);
 const fallen=await geometry();const lengths=(fallen.pip.cy-start.pip.cy)/start.pip.h;
 report.visual.fall_body_lengths=lengths;assert(lengths>2);
 assert.equal((await state()).game.reviews,0);assert.equal((await state()).flight.rockets,3);
 await visible();await snapshot('camera-deep-drop');await game.locator('#scene-wrap').screenshot({path:path.join(output,'flight-closeup-drop.png')});
 report.checks.push('Regular timer descends multiple body lengths; reveal never grades or spends rockets');
 await rate(1);await page.waitForTimeout(180);
 const afterMiss=await geometry();assert(afterMiss.pip.cy>=fallen.pip.cy-6,'Again looked like an upward boost');assert.equal((await state()).flight.lift,60);
 report.checks.push('A regular miss commits the downward step without a timer-reset boost');
 const progress=(await state()).descent_progress;await game.locator('#more-button').click();await page.waitForTimeout(80);assert((await state()).descent_progress>=progress);
 const beforeRecall=await geometry();await page.waitForFunction(()=>document.activeElement.classList.contains('reviewer'));await page.keyboard.press('Space');await page.locator('#ratings').waitFor({state:'visible',timeout:1000});await page.keyboard.press('3');
 await page.waitForFunction(()=>document.getElementById('game').contentWindow.SkyPost.getState().game.reviews===2);await page.waitForTimeout(650);
 assert.equal((await state()).flight.lift,(await state()).effect.lift_at_rating+5);const raised=await geometry();assert(raised.pip.cy<beforeRecall.pip.cy-10,'Recall needs a clear upward boost');
 report.checks.push('More Time preserves descent progress, and study shortcuts produce the smaller upward recall boost');
 await game.locator('#pause-button').click();const paused=await geometry();await page.waitForTimeout(350);const held=await geometry();assert(Math.abs(held.pip.cy-paused.pip.cy)<.5);assert.equal(held.camera,paused.camera);await game.locator('#pause-button').click();
 await game.locator('#timer-button').click();await mix('learning');const beforeRed=(await state()).flight.lift;await rate(1);assert.equal((await state()).flight.lift,beforeRed-5);
 await mix('new');const beforeNew=(await state()).flight.lift;for(let i=0;i<8;i++)await rate(1);assert.equal((await state()).flight.lift,beforeNew);assert.equal((await state()).flight.rockets,3);
 report.checks.push('Pause freezes the camera; red misses cost 5 and new misses are free');
 await game.locator('[data-value="settings"]').click();await game.locator('#setting-motion').selectOption('reduced');await game.locator('[data-value="flight"]').first().click();await page.waitForTimeout(100);const still=await geometry();await page.waitForTimeout(300);assert.equal((await geometry()).pip.cy,still.pip.cy);
 report.checks.push('Reduced motion uses a still flight view');
 await page.close();

 await open();await game.locator('#timer-button').click();
 for(let i=0;i<10;i++)await rate();
 let s=await state();assert(s.flight.bubble);assert.equal(s.seeds,150);assert.equal(s.flight.distance,450);
 await game.locator('#finish-button').click();assert(await game.locator('#celebration').isVisible());assert.equal((await state()).best_distance,450);
 const animation=await game.locator('#celebration-pip .pip-body').evaluate(n=>getComputedStyle(n).animationName);assert.equal(animation,'pip-dance');await snapshot('journey-manual-finish');
 await page.locator('#undo').click();await page.waitForTimeout(70);assert.equal((await state()).flight.phase,'flying');assert.equal((await state()).best_distance,0);
 await page.locator('#redo').click();await page.waitForTimeout(70);assert.equal((await state()).flight.phase,'finished');assert.equal((await state()).best_distance,450);
 report.checks.push('Voluntary finish dances and banks the score; Undo/Redo restores the finish and personal best');
 await mix('review');
 for(let i=1;i<=16;i++){
  await rate(1);s=await state();
  if(i%4===0&&i<16){assert.equal(s.flight.rockets,3-i/4);assert.equal(s.flight.lift,100);assert.equal(s.flight.phase,'flying');}
  await visible();
 }
 s=await state();assert.equal(s.flight.phase,'finished');assert.equal(s.flight.distance,320);assert.equal(s.flight.rockets,0);assert.equal(s.best_distance,450);
 await snapshot('journey-distance-score');
 assert(await page.locator('#reveal').isVisible());await page.waitForTimeout(300);assert.equal((await state()).flight.phase,'finished');
 await rate(3);s=await state();assert.equal(s.flight.reviews,1);assert.equal(s.flight.distance,30);assert.equal(s.flight.rockets,3);
 report.checks.push('Exactly three rescues precede the final unrescued landing; only the next rating starts a new run');
 const savedDistance=s.flight;
 await game.locator('#mode-journey').click();await mix('new');
 for(let i=0;i<40;i++)await rate(1);
 s=await state();assert.equal(s.flight.phase,'level_clear');assert.equal(s.flight.rockets,3);assert.equal(s.completed_stops,1);
 assert.deepEqual(s.game.distance,savedDistance);
 await game.locator('[data-value="route"]').click();await page.waitForTimeout(80);assert.equal(await game.locator('#letter-title').innerText(),'A light in the window');await snapshot('journey-delivery-1');await game.locator('[data-value="flight"]').first().click();
 report.checks.push('Forty graded new-card misses still deliver the first letter; Distance progress stays separate');
 await mix('review');
 for(let i=0;i<12;i++)await rate(1);
 s=await state();assert.equal(s.flight.level,1);assert.equal(s.flight.phase,'defeat');assert.equal(s.completed_stops,1);
 const seeds=s.seeds;await snapshot('journey-retry');await mix('new');await rate();s=await state();assert.equal(s.flight.level,1);assert.equal(s.flight.reviews,1);assert.equal(s.flight.rockets,2);assert.equal(s.seeds,seeds+20);
 for(let i=1;i<50;i++)await rate();
 for(let stage=2;stage<=4;stage++){
  if(stage>2){const count=stage===3?60:70;for(let i=0;i<count;i++)await rate();}
  s=await state();assert.equal(s.completed_stops,stage);assert.equal(s.flight.phase,stage===4?'journey_clear':'level_clear');
  await game.locator('[data-value="route"]').click();await page.waitForTimeout(60);
  const title=['','','The wind remembers','A way through the blue','You brought us a little closer'][stage];assert.equal(await game.locator('#letter-title').innerText(),title);
  await snapshot('journey-delivery-'+stage);await game.locator('[data-value="flight"]').first().click();
 }
 assert.equal((await state()).game.journeys_completed,1);await snapshot('journey-complete');
 report.checks.push('A defeat retries only the current level; all four increasingly difficult deliveries and final letter complete');
 assert(restChecked);report.checks.push('The 25-card rest invitation pauses and resumes safely');
 await game.locator('[data-value="wardrobe"]').click();for(const key of ['acorn','satchel','night']){await game.locator(`[data-value="${key}"]`).click();assert.match(await game.locator(`[data-value="${key}"]`).innerText(),/Wearing/);}
 await snapshot('journey-wardrobe');await game.locator('[data-value="flight"]').first().click();
 assert.deepEqual((await state()).equipped,['acorn','satchel','night']);
 report.checks.push('Seeds and all three cosmetic unlocks are shared across modes');
 for(const [width,height]of[[720,900],[594,798],[520,820],[360,820],[1440,760]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(100);await visible();await snapshot('journey-size-'+width);
 }
 report.checks.push('Celebrations, rocket counts and controls fit five desktop and compact window sizes');
 await rate(1);s=await state();assert.equal(s.flight.level,0);assert.equal(s.flight.reviews,1);assert.equal(s.flight.rockets,3);assert.equal(s.completed_stops,4);
 await game.locator('#mode-distance').click();assert.deepEqual((await state()).flight,savedDistance);
 report.checks.push('The next rating starts a new tour; returning to Distance resumes its original resources');
 assert.deepEqual(report.errors,[]);report.passed=true;
 console.log('Full UI/UX walkthrough passed:',report.checks.length,'checks;',lengths.toFixed(1),'body lengths of regular-card fall');
}catch(error){report.error=error.stack;if(page)await snapshot('ux-failure');throw error;}
finally{fs.writeFileSync(path.join(output,'ux-walkthrough.json'),JSON.stringify(report,null,2));await browser.close();}
