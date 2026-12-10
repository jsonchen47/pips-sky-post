import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),report={passed:false,checks:[],errors:[]};page.on('pageerror',e=>report.errors.push(e.message));
let game;
const state=()=>game.locator('body').evaluate(()=>SkyPost.getState());
const height=async()=>Number(await game.locator('#altimeter').getAttribute('aria-valuenow'));
async function rate(rating){const n=(await state()).game.reviews;await page.locator('#reveal').click();await page.locator(`[data-rating="${rating}"]`).click();await page.waitForFunction(n=>document.getElementById('game').contentWindow.SkyPost.getState().game.reviews===n+1,n);}
async function fit(){
 const r=await game.locator('#altimeter').evaluate(n=>{const a=n.getBoundingClientRect(),b=document.getElementById('scene-wrap').getBoundingClientRect(),s=document.getElementById('shield-label'),c=s.getBoundingClientRect();return {fit:a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom,overlap:!s.hidden&&a.left<c.right&&a.right>c.left&&a.top<c.bottom&&a.bottom>c.top};});
 assert(r.fit,'Ground-clearance display clipped');assert(!r.overlap,'Ground clearance overlaps shield text');
}
try{
 await page.goto('http://127.0.0.1:8785/preview/');game=page.frameLocator('#game');await game.locator('#flight-sky').waitFor();await game.locator('#timer-button').click();await page.locator('#sample-kind').selectOption('review');
 await game.locator('[data-value="settings"]').click();await game.locator('#setting-seconds').fill('3');await game.locator('#setting-seconds').dispatchEvent('change');await game.locator('[data-value="flight"]').first().click();
 assert.equal(await height(),1000);assert.equal((await state()).flight.rockets,3);
 for(const target of [700,400,100]){await rate(1);assert.equal(await height(),target);}
 assert(await game.locator('#altimeter').evaluate(n=>n.classList.contains('low-altitude')));
 await page.waitForTimeout(500);await page.screenshot({path:'test-results/altitude-low.png'});report.checks.push('Regular misses show 1,000 → 700 → 400 → 100 m and a low-ground warning');
 await rate(1);assert.equal(await height(),1000);assert.equal((await state()).flight.rockets,2);
 await page.locator('#undo').click();await page.waitForTimeout(100);assert.equal(await height(),100);assert.equal((await state()).flight.rockets,3);
 await page.locator('#redo').click();await page.waitForTimeout(100);assert.equal(await height(),1000);assert.equal((await state()).flight.rockets,2);
 report.checks.push('Fourth uncovered miss spends one of three rockets; altitude and rescue undo/redo together');
 await page.locator('#sample-kind').selectOption('new');await rate(1);assert.equal(await height(),1000);await fit();
 for(const [width,h] of [[720,900],[594,798],[520,820],[360,820],[1440,1000]]){await page.setViewportSize({width,height:h});await page.waitForTimeout(100);await fit();await page.screenshot({path:`test-results/altitude-size-${width}.png`});}
 report.checks.push('New misses stay shielded; height display fits five sizes without shield overlap');
 await page.locator('#sample-kind').selectOption('review');await game.locator('[data-value="settings"]').click();await game.locator('#setting-seconds').fill('3');await game.locator('#setting-seconds').dispatchEvent('change');await game.locator('[data-value="flight"]').first().click();await game.locator('#timer-button').click();await page.waitForTimeout(700);
 const before=await height();assert(before<1000&&before>700);await game.locator('#more-button').click();assert(await height()<=before);await game.locator('#pause-button').click();const held=await height();await page.waitForTimeout(350);assert.equal(await height(),held);
 report.checks.push('Timer lowers provisional clearance, More Time never lifts it, and Pause freezes it');
 assert.deepEqual(report.errors,[]);report.passed=true;console.log('Ground-clearance checks passed:',report.checks.length);
}catch(error){report.error=error.stack;await page.screenshot({path:'test-results/altitude-failure.png'});throw error;}
finally{fs.writeFileSync('test-results/altitude-tests.json',JSON.stringify(report,null,2));await browser.close();}
