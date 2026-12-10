/* Real-time preview checks for the forgiving new-card balance. */
import {createRequire} from 'node:module';import fs from 'node:fs';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),report={passed:false,checks:[],errors:[]};
page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:8785/preview/');const frame=page.frameLocator('#game');await frame.locator('#flight-sky').waitFor();await page.locator('#sample-kind').selectOption('new');
 const state=()=>frame.locator('body').evaluate(()=>SkyPost.getState());
 const rate=async rating=>{const count=(await state()).game.reviews;if(!await page.locator('#ratings').isVisible())await page.locator('#reveal').click();await page.locator(`[data-rating="${rating}"]`).click();await page.waitForFunction(n=>document.getElementById('game').contentWindow.SkyPost.getState().game.reviews===n+1,count);};
 await rate(3);assert.equal((await state()).flight.lift,100);assert.equal((await state()).flight.rockets,2);
 await page.locator('#ratings').waitFor({state:'visible',timeout:14000});assert.equal(await frame.locator('#altimeter').getAttribute('aria-valuenow'),'995');await rate(1);
 let s=await state();assert.equal(s.flight.lift,99.5);assert.equal(s.flight.rockets,2);assert.equal(s.effect.glide_seconds,10);assert((await frame.locator('#shield-label').innerText()).includes('practice shield'));
 report.checks.push('A real ten-second new-card miss loses only 5 m, spends no rocket and keeps the practice shield');
 await page.locator('#ratings').waitFor({state:'visible',timeout:14000});await rate(3);s=await state();assert.equal(s.flight.lift,104);assert.equal(s.effect.rise,5);const recalled=s.game;
 report.checks.push('A new-card recall gives a fixed 50 m boost from the glided height');
 await page.locator('#undo').click();await page.waitForTimeout(100);assert.equal((await state()).flight.lift,99.5);await page.locator('#redo').click();await page.waitForTimeout(100);assert.deepEqual((await state()).game,recalled);
 report.checks.push('Undo/redo restores the new-card glide and rewards exactly');
 await page.screenshot({path:'test-results/practice-v6.1.png'});assert.deepEqual(report.errors,[]);report.passed=true;
}catch(error){report.error=error.stack;throw error;}finally{fs.writeFileSync('test-results/practice-v6.1.json',JSON.stringify(report,null,2));await browser.close();}
