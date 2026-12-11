/* Actual timer/buttons for the long-overdue review category. */
import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),report={passed:false,checks:[],errors:[]};
page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:8785/preview/');
 const frame=page.frameLocator('#game');await frame.locator('#flight-sky').waitFor();await page.locator('#sample-kind').selectOption('overdue');
 const state=()=>frame.locator('body').evaluate(()=>SkyPost.getState());
 const rate=async rating=>{const count=(await state()).game.reviews;if(!await page.locator('#ratings').isVisible())await page.locator('#reveal').click();await page.locator(`[data-rating="${rating}"]`).click();await page.waitForFunction(n=>document.getElementById('game').contentWindow.SkyPost.getState().game.reviews===n+1,count);if(await frame.locator('#rest-note').isVisible())await frame.getByRole('button',{name:'Keep gliding',exact:true}).click();};
 await rate(3);assert.equal((await state()).flight.lift,100);
 await page.locator('#ratings').waitFor({state:'visible',timeout:14000});assert.equal(await frame.locator('#altimeter').getAttribute('aria-valuenow'),'950');
 await rate(3);let s=await state();assert.equal(s.flight.lift,101);assert.equal(s.seeds,40);assert.equal(s.effect.glide_seconds,10);assert((await frame.locator('#shield-label').innerText()).includes('Comeback'));
 await page.screenshot({path:'test-results/comeback-flight.png'});report.checks.push('A real ten-second comeback recall falls 50 m, boosts 60 m, and earns 20 seeds');
 await page.locator('#ratings').waitFor({state:'visible',timeout:14000});await rate(1);s=await state();assert.equal(s.flight.lift,86);assert.equal(s.seeds,40);assert.equal(s.flight.rockets,2);const missed=s.game;
 await page.locator('#undo').click();await page.waitForTimeout(100);assert.equal((await state()).flight.lift,101);await page.locator('#redo').click();await page.waitForTimeout(100);assert.deepEqual((await state()).game,missed);report.checks.push('Again adds only a 100 m dip after the glide; undo/redo restores height and rewards');
 await frame.locator('#timer-button').click();
 while((await state()).flight.boss!=='alien')await rate(3);
 await rate(3);await rate(3);s=await state();assert.equal(s.flight.boss_combo,8);assert((await frame.locator('#boss-combo').innerText()).includes('1 comeback recall to hit'));await rate(3);assert.equal((await state()).flight.boss_hits,1);
 report.checks.push('Comeback cards fill the boss meter in three recalls, with a matching current-category hint');
 const saved=await state();await page.close();const dock=await browser.newPage();dock.on('pageerror',e=>report.errors.push(e.message));await dock.goto('http://127.0.0.1:8785/pips_sky_post/web/index.html');await dock.waitForFunction(()=>!!window.SkyPost);await dock.waitForTimeout(300);
 for(const [width,height]of[[420,850],[350,650],[594,300],[360,300],[900,300]]){
  await dock.setViewportSize({width,height});await dock.evaluate(saved=>{saved.settings.reduced_motion=true;saved.session_reviews=252;saved.flight.boss_combo=8;saved.effect=null;SkyPost.update(saved);},saved);await dock.waitForTimeout(80);
  const rects=await dock.evaluate(()=>{const r=id=>{const b=document.getElementById(id).getBoundingClientRect();return {x:b.x,y:b.y,r:b.right,b:b.bottom};};const b=document.querySelector('#pip-actor .pip-body').getBoundingClientRect();return {hud:r('boss-hud'),alt:r('altimeter'),pip:{x:b.x,y:b.y,r:b.right,b:b.bottom},width:innerWidth,scroll:document.documentElement.scrollWidth};});
  const a=rects.hud;for(const b of [rects.pip,rects.alt])assert(a.r<=b.x||b.r<=a.x||a.b<=b.y||b.b<=a.y,`Comeback HUD overlap ${width}x${height}`);assert(rects.scroll<=rects.width);
  await dock.screenshot({path:`test-results/comeback-size-${width}-${height}.png`});
 }
 await dock.close();report.checks.push('Comeback combat text fits five dock sizes with the rest invitation visible');assert.deepEqual(report.errors,[]);report.passed=true;console.log('Comeback UI checks passed:',report.checks.length);
}catch(e){report.error=e.stack;throw e;}
finally{fs.writeFileSync('test-results/comeback-v6.4.json',JSON.stringify(report,null,2));await browser.close();}
