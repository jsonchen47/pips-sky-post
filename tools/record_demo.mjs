// Capture the real preview with sample cards. No personal collection or seeded score.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out=process.env.PIP_DEMO_DIR||'/tmp/pip-growth-demo';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const context=await browser.newContext({viewport:{width:1280,height:900},colorScheme:'dark',recordVideo:{dir:out,size:{width:1280,height:900}}});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:8785/preview/');const game=page.frameLocator('#game');await game.locator('#flight-sky').waitFor();
 await game.locator('#timer-button').click();await page.locator('#sample-kind').selectOption('new');
 // Explain the sample recording in the existing preview-only titlebar.
 await page.locator('.titlebar>span').evaluate(e=>e.textContent='Pip’s Sky Post: Anki Study Game | Sample cards, untimed mode');
 let n=0;const start=Date.now();
 for(let i=0;i<70;i++){
   if(i%10===4)await page.locator('#reveal').click();
   if(i%10===7){await page.locator('[data-rating="3"]').click();n++;}
   await page.screenshot({path:path.join(out,`frame-${String(i).padStart(3,'0')}.png`)});
   const next=start+(i+1)*200;await page.waitForTimeout(Math.max(0,next-Date.now()));
 }
 const s=await game.locator('body').evaluate(()=>SkyPost.getState());
 if(errors.length)throw new Error(errors.join('\n'));
 if(s.game.reviews!==n||s.flight.phase!=='flying'||s.flight.distance<=0)throw new Error('Demo did not advance through normal card buttons');
 fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify({reviews:n,distance:s.flight.distance,phase:s.flight.phase,errors,frames:70,width:1280,height:900,sample_cards:true,untimed:true},null,2));
 const video=page.video();await page.close();await video.saveAs(path.resolve('docs/promo/gameplay.webm'));
 console.log('Captured',n,'real sample-card ratings to',s.flight.distance,'m');
}finally{await context.close();await browser.close();}
