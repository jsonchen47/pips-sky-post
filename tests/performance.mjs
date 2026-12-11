/* Rendering checks in Chromium; these are diagnostics, not a hardware benchmark. */
import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),report={passed:false};
try{
 await page.goto('http://127.0.0.1:8785/preview/');const game=page.frameLocator('#game');await game.locator('#flight-sky').waitFor();
 await game.locator('#timer-button').click();if(process.env.AUDIO_ON)await game.locator('#audio-button').click();report.audio_enabled=!!process.env.AUDIO_ON;
 await game.locator('body').evaluate(()=>{
   window.skyMutations=0;window.skyLongTasks=[];
   new MutationObserver(m=>window.skyMutations+=m.length).observe(document.getElementById('scene'),{attributes:true,childList:true,subtree:true});
   new PerformanceObserver(list=>list.getEntries().forEach(e=>skyLongTasks.push(e.duration))).observe({type:'longtask',buffered:false});
 });
 const times=[];
 for(let n=0;n<20;n++){
   if(!await page.locator('#ratings').isVisible())await page.locator('#reveal').click();
   const start=performance.now();await page.locator('[data-rating="3"]').click();
   await page.waitForFunction(n=>document.getElementById('game').contentWindow.SkyPost.getState().game.reviews===n+1,n);
   times.push(performance.now()-start);
 }
 report.submitted_ratings=20;report.p95_submit_ms=Math.round(times.sort((a,b)=>a-b)[Math.ceil(times.length*.95)-1]);
 await page.waitForTimeout(2300);
 await game.locator('body').evaluate(()=>skyMutations=0);await page.waitForTimeout(500);
 report.idle_scene_mutations=await game.locator('body').evaluate(()=>skyMutations);
 assert(report.idle_scene_mutations>0,'Airborne scenery should keep drifting');
 await page.locator('#reveal').click();await page.waitForTimeout(1400);await game.locator('body').evaluate(()=>skyMutations=0);await page.waitForTimeout(350);report.answer_scene_mutations=await game.locator('body').evaluate(()=>skyMutations);assert.equal(report.answer_scene_mutations,0,'Answer-side scenery should rest');
 await page.locator('[data-rating="3"]').click();await game.locator('#pause-button').click();
 await page.waitForTimeout(120);await game.locator('body').evaluate(()=>skyMutations=0);await page.waitForTimeout(350);
 report.paused_scene_mutations=await game.locator('body').evaluate(()=>skyMutations);
 assert.equal(report.paused_scene_mutations,0,'Paused sky keeps redrawing');
 report.long_tasks_ms=await game.locator('body').evaluate(()=>skyLongTasks);
 report.passed=true;console.log(JSON.stringify(report));
}finally{fs.writeFileSync('test-results/performance.json',JSON.stringify(report,null,2));await browser.close();}
