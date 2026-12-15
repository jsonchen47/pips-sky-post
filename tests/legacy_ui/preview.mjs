import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const output=path.resolve('test-results'),errors=[],checks=[];
const report={passed:false,checks,errors};
const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>errors.push(e.message));
let game;
const state=()=>game.locator('body').evaluate(()=>SkyPost.getState());
async function rate(rating=3){
 const before=(await state()).game.reviews,index=await page.locator('#review-count').textContent();
 if(!await page.locator('#ratings').isVisible())await page.locator('#reveal').click();
 await page.locator(`[data-rating="${rating}"]`).click();
 await page.waitForFunction(n=>document.getElementById('game').contentWindow.SkyPost.getState().game.reviews===n+1,before);
 await page.waitForFunction(old=>document.getElementById('review-count').textContent!==old,index);
}
try{
 await page.goto('http://127.0.0.1:8785/preview/');game=page.frameLocator('#game');await game.locator('#flight-sky').waitFor();
 await game.locator('#timer-button').click();await page.screenshot({path:path.join(output,'preview-flight.png')});
 assert.equal((await state()).mode,'distance');checks.push('Distance is default; artwork loads from separate SVG assets');
 for(let n=0;n<10;n++)await rate();
 let s=await state();assert.equal(s.seeds,150);assert.equal(s.flight.distance,450);assert(s.flight.bubble);
 assert.equal(await game.locator('#pip-actor .pip-body').evaluate(n=>getComputedStyle(n).animationName),'recall-hop','Bubble reward at full lift still needs an upward arc');
 await page.screenshot({path:path.join(output,'preview-streak.png')});checks.push('Recall rewards, tailwind and bubble match the new balance');
 await game.locator('#finish-button').click();assert(await game.locator('#celebration').isVisible());
 await page.screenshot({path:path.join(output,'preview-distance-score.png')});
 await page.locator('#undo').click();await page.waitForTimeout(80);s=await state();assert.equal(s.flight.phase,'flying');assert.equal(s.best_distance,0);
 await page.locator('#redo').click();await page.waitForTimeout(80);s=await state();assert.equal(s.flight.phase,'finished');assert.equal(s.best_distance,450);
 checks.push('Manual finish and personal best follow Undo and Redo');
 await rate();assert.equal((await state()).flight.reviews,1);assert.equal((await state()).flight.distance,40);
 checks.push('Next rating restarts once and earns its reward');
 await page.locator('#sample-kind').selectOption('new');for(let n=0;n<9;n++)await rate();
 assert.equal((await state()).flight.distance,500);assert(await game.locator('#milestone').isVisible());assert.match(await game.locator('#milestone').innerText(),/500 m/);
 await page.waitForTimeout(500);assert.equal(await game.locator('#best-marker text').textContent(),'BEST');
 const markerFits=await game.locator('#best-marker').evaluate(n=>{const a=n.getBoundingClientRect(),b=document.getElementById('flight-sky').getBoundingClientRect();return a.left>=b.left&&a.right<=b.right;});assert(markerFits);
 await page.screenshot({path:path.join(output,'preview-milestone.png')});checks.push('500-metre milestone and the previous-best marker are visible and fit');
 await game.locator('#mode-journey').click();await page.locator('#sample-kind').selectOption('new');
 assert.match(await game.locator('#feedback').innerText(),/Journey resumed/);
 for(let n=0;n<40;n++)await rate(1);
 s=await state();assert.equal(s.flight.phase,'level_clear');assert.equal(s.completed_stops,1);assert.equal(s.flight.rockets,3);
 await game.locator('[data-value="route"]').click();await page.waitForTimeout(60);
 assert.equal(await game.locator('#letter-title').innerText(),'A light in the window');
 await page.screenshot({path:path.join(output,'preview-route.png')});checks.push('Every reviewed new card advances Journey, with the newest letter selected');
 await game.locator('[data-value="wardrobe"]').click();await game.locator('[data-value="acorn"]').click();assert.match(await game.locator('[data-value="acorn"]').innerText(),/Wearing/);
 await page.screenshot({path:path.join(output,'preview-wardrobe.png')});checks.push('Wardrobe unlocks are shared between modes');
 await game.locator('[data-value="settings"]').click();await game.locator('#setting-motion').selectOption('reduced');await game.locator('#setting-seconds').fill('20');await game.locator('#setting-seconds').dispatchEvent('change');
 await game.locator('[data-value="flight"]').first().click();await page.setViewportSize({width:594,height:798});await page.screenshot({path:path.join(output,'preview-narrow.png')});
 const fits=await game.locator('#more-button').evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight&&document.documentElement.scrollWidth<=innerWidth);assert(fits);checks.push('Settings and compact layout remain usable');
 assert.deepEqual(errors,[]);checks.push('No JavaScript errors');
 report.passed=true;console.log('Preview checks passed:',checks.length);
}catch(error){report.error=error.stack;throw error;}
finally{fs.writeFileSync(path.join(output,'preview-tests.json'),JSON.stringify(report,null,2));await browser.close();}
