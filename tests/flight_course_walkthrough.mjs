import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const report={passed:false,checks:[],errors:[],layouts:[]};
const page=await browser.newPage({viewport:{width:1440,height:1000},colorScheme:'dark'});page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:8785/preview/');const frame=page.frameLocator('#game');await frame.locator('#flight-sky').waitFor();await page.locator('#sample-kind').selectOption('review');
 const state=()=>frame.locator('body').evaluate(()=>SkyPost.getState());
 const rate=async rating=>{const n=(await state()).game.reviews;if(!await page.locator('#ratings').isVisible())await page.locator('#reveal').click();await page.locator(`[data-rating="${rating}"]`).click();await page.waitForFunction(n=>document.getElementById('game').contentWindow.SkyPost.getState().game.reviews===n+1,n);};
 await rate(3);assert.equal((await state()).flight.phase,'flying');await page.waitForFunction(()=>document.getElementById('game').contentDocument.querySelectorAll('[data-course-id]').length===3);
 const fixed=await frame.locator('body').evaluate(()=>SkyRules.targets(SkyPost.getState().flight));
 await page.waitForFunction(()=>{const s=document.getElementById('game').contentWindow.SkyPost.getState();return s.glide_seconds>=3.8&&s.glide_seconds<4.4;});
 await page.locator('#reveal').click();const locked=(await state()).glide_seconds;await frame.locator('#timer-button').click();await page.waitForTimeout(1200);assert.equal((await state()).glide_seconds,locked);
 assert.deepEqual(await frame.locator('body').evaluate(()=>SkyRules.targets(SkyPost.getState().flight)),fixed);
 await rate(3);const caught=await state();assert(caught.effect.turn_aligned&&!caught.effect.assisted);assert(caught.effect.chain_hits>=2, JSON.stringify({locked, effect:caught.effect}));assert(caught.effect.distance_earned>100);assert(await frame.locator('#pip-actor').evaluate(e=>e.classList.contains('maneuver-turn')));
 await page.waitForTimeout(250);await page.screenshot({path:'test-results/course-flight-wide.png'});report.checks.push('Real reveal timing locks the turn, answer-screen delay cannot alter it, fixed world pickups chain, and Pip banks through the committed arc');
 await page.waitForTimeout(2200);const slowBefore=await frame.locator('#pip-actor').getAttribute('transform');await frame.locator('#timer-button').click();await page.waitForTimeout(350);await frame.locator('#pause-button').click();const stopped=await frame.locator('#course-pickups').getAttribute('transform');await page.waitForTimeout(300);assert.equal(await frame.locator('#course-pickups').getAttribute('transform'),stopped);await frame.locator('#pause-button').click();await frame.locator('#timer-button').click();report.checks.push('Pause holds course geometry; untimed flight remains available');
 await frame.locator('#restart-button').click();await rate(3);
 assert.equal(await frame.locator('#life-count').innerText(),'1');
 for(let miss=0;miss<20&&(await state()).flight.phase==='flying';miss++)await rate(1);
 assert.equal(await frame.locator('#life-count').innerText(),'0');
 assert.equal((await state()).flight.phase,'landed');await frame.locator('#scene[data-landing-stage=touchdown]').waitFor({timeout:15000});assert(!(await frame.locator('#celebration').isVisible()));assert(await frame.locator('#pip-actor').isVisible());assert(await frame.locator('#landing-prompt').isVisible());assert.equal(await frame.locator('#final-score').innerText(),'');assert(!(await frame.locator('#feedback').innerText()).includes('You flew'));assert(await frame.locator('#scene').getAttribute('data-landing-stage'));assert(await frame.locator('#pip-actor').evaluate(e=>e.classList.contains('world-touchdown')));
 assert(await frame.locator('#pip-actor .victory-sign').isVisible());
 assert.equal(await frame.locator('#pip-actor .victory-distance').textContent(),(await state()).flight.distance.toLocaleString()+' m');
 assert.equal(await frame.locator('#landing-fireworks .landing-firework').count(),3);
 await page.waitForFunction(()=>{
  const doc=document.getElementById('game').contentDocument;
  const sign=doc.querySelector('#pip-actor .victory-sign');
  const bursts=[...doc.querySelectorAll('.landing-firework')];
  return Number(doc.defaultView.getComputedStyle(sign).opacity)>.9&&bursts.filter(burst=>Number(doc.defaultView.getComputedStyle(burst).opacity)>.55).length>=2;
 });
 await page.screenshot({path:'test-results/course-landing-wide.png'});
 await frame.locator('#scene-wrap').screenshot({path:'test-results/landing-celebration.png'});
 await rate(1);assert.equal((await state()).flight.phase,'landed');
 assert.equal(await frame.locator('#scene').getAttribute('data-landing-stage'),'touchdown','Again keeps the landing celebration in place');
 assert(await frame.locator('#pip-actor .victory-sign').isVisible());
 await rate(3);assert.equal((await state()).flight.phase,'finished');assert(await frame.locator('#final-score').innerText());await rate(1);assert.equal((await state()).flight.phase,'finished');await rate(3);assert.equal((await state()).flight.phase,'ready');assert(await frame.locator('#launch-pad').evaluate(e=>e.childElementCount>0));await page.waitForTimeout(150);await page.screenshot({path:'test-results/course-launchpad-wide.png'});await rate(3);assert.equal((await state()).flight.phase,'flying');assert((await state()).effect.first_launch);report.checks.push('Single-life final impact/get-up/dance, persistent hidden score, wrong-answer holds, then distinct recalled-card score, pad and launch stages');
 const rapidStart=performance.now();const before=(await state()).game.reviews;for(let i=0;i<8;i++)await rate(3);assert.equal((await state()).game.reviews,before+8);report.rapid_ratings_ms=Math.round(performance.now()-rapidStart);assert(report.rapid_ratings_ms<15000);report.checks.push('Eight rapid native-style rating actions count once each and never wait for flight animation');
 const saved=await state();const dock=await browser.newPage({viewport:{width:420,height:850},colorScheme:'dark'});dock.on('pageerror',e=>report.errors.push(e.message));await dock.goto('http://127.0.0.1:8785/pips_sky_post/web/index.html');await dock.waitForFunction(()=>!!window.SkyPost);await dock.waitForTimeout(200);
 const update=change=>dock.evaluate(({saved,change})=>{const s=structuredClone(saved);s.effect=null;s.active=true;s.paused=false;s.blocked='';s.view='flight';s.side='question';s.glide_seconds=4.5;s.turn_timed=true;s.theme='dark';s.settings={...s.settings,timer:true,reduced_motion:true};Object.assign(s,change);SkyPost.update(s);},{saved,change});
 for(const [width,height] of [[420,850],[350,650],[594,300],[360,300],[900,300]]){
  await dock.setViewportSize({width,height});await update({});await dock.waitForTimeout(80);const layout=await dock.evaluate(()=>{const a=document.getElementById('maneuver-cue').getBoundingClientRect(),scene=document.getElementById('scene-wrap').getBoundingClientRect();return {width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,scene:{top:scene.top,bottom:scene.bottom},cue:{top:a.top,bottom:a.bottom,left:a.left,right:a.right},alt:(()=>{const r=document.getElementById('altimeter').getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right};})()};});
  assert(layout.scroll<=width);assert(layout.cue.left>=0&&layout.cue.right<=width);assert(layout.cue.top>=layout.scene.top-1&&layout.cue.bottom<=layout.scene.bottom+1);assert(layout.cue.bottom<=layout.alt.top||layout.alt.bottom<=layout.cue.top||layout.cue.right<=layout.alt.left||layout.alt.right<=layout.cue.left,'Timing cue overlaps altimeter');report.layouts.push(layout);await dock.screenshot({path:`test-results/course-${width}-${height}.png`});
 }
 report.checks.push('Timing cue and course fit five sidebar sizes, including compact windows');
 await dock.setViewportSize({width:420,height:850});const landed=await dock.evaluate(saved=>{const s=structuredClone(saved);s.flight={...s.flight,phase:'landed',lift:0,rockets:0,end_reason:'rockets'};s.game[s.mode]=s.flight;s.effect={serial:100000,mode:s.mode,kind:'finish',finished:true};s.settings.reduced_motion=true;s.theme='dark';SkyPost.update(s);return s;},saved);await dock.waitForTimeout(2500);assert(await dock.locator('#landing-prompt').isVisible());
 assert(await dock.locator('#pip-actor .victory-sign').isVisible());
 assert.equal(await dock.locator('.landing-firework').first().evaluate(n=>getComputedStyle(n).animationName),'none');
 await dock.setViewportSize({width:360,height:300});await dock.waitForTimeout(120);
 const contained=await dock.locator('#pip-actor .victory-sign').evaluate(sign=>{
  const a=sign.getBoundingClientRect(),b=document.getElementById('scene').getBoundingClientRect();
  return a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom;
 });
 assert(contained,'Distance sign fits a compact dock');await dock.setViewportSize({width:420,height:850});
 assert.equal(await dock.locator('#final-score').innerText(),'');await dock.screenshot({path:'test-results/course-landing-reduced.png'});report.checks.push('Reduced motion keeps the same explicit landing-to-score gate');
 await dock.reload();await dock.locator('#flight-sky').waitFor();await dock.evaluate(s=>{s.effect=null;SkyPost.update(s);},landed);assert(await dock.locator('#landing-prompt').isVisible());assert(!(await dock.locator('#celebration').isVisible()));assert(await dock.locator('#pip-actor').isVisible());assert.equal(await dock.locator('#scene').getAttribute('data-landing-stage'),'resting');assert.equal(await dock.locator('#final-score').innerText(),'');report.checks.push('Reloading a saved landing keeps Pip on the ground and the score hidden without replaying impact');
 await dock.close();assert.deepEqual(report.errors,[]);report.passed=true;console.log('Flight-course walkthrough passed:',report.checks.length);
}catch(error){report.error=error.stack;await page.screenshot({path:'test-results/course-failure.png'}).catch(()=>{});throw error;}finally{fs.writeFileSync('test-results/course-walkthrough-v082.json',JSON.stringify(report,null,2));await browser.close();}
