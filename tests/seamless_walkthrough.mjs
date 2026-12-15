/* Exercise the displayed world, independently of the authoritative review tests. */
import {createRequire} from 'node:module';import fs from 'node:fs';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await browser.newPage({viewport:{width:420,height:850},colorScheme:'dark'}),report={passed:false,checks:[],errors:[]};page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:8785/preview/');const frame=page.frameLocator('#game');await frame.locator('#flight-sky').waitFor();const saved=await frame.locator('body').evaluate(()=>SkyPost.getState());
 await page.goto('http://127.0.0.1:8785/pips_sky_post/web/index.html');await page.waitForFunction(()=>!!window.SkyPost);await page.waitForTimeout(150);
 await page.evaluate(saved=>{
  const s=structuredClone(saved),game=SkyRules.initial();Object.assign(game.distance,{phase:'flying',lift:100,peak_lift:100,distance:1200,run_id:80,pickup_kind:'lantern',pickup_distance:1270,pickup_height:1024});
  Object.assign(s,{game,flight:game.distance,effect:null,theme:'dark',active:true,view:'flight',side:'question',paused:false,blocked:'',glide_seconds:0,turn_timed:true});s.settings={...s.settings,reduced_motion:false,timer:true};window.testState=s;SkyPost.update(s);
  window.motionSamples=[];window.sampleMotion=true;
  const sample=()=>{if(!sampleMotion)return;const a=document.getElementById('pip-actor'),layer=document.getElementById('course-pickups');motionSamples.push({time:performance.now(),distance:+a.dataset.worldDistance,height:+a.dataset.worldHeight,camera:layer.getAttribute('transform'),stage:document.getElementById('scene').dataset.landingStage});requestAnimationFrame(sample);};requestAnimationFrame(sample);
 },saved);
 const oldWorld=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#passing-far [data-passer]')].map(e=>[e.dataset.passer,e.getAttribute('transform')])));
 const course=await page.locator('[data-course-id="0"]').getAttribute('transform');
 await page.evaluate(()=>{const s=structuredClone(testState);Object.assign(s.flight,{phase:'landed',lift:0,rockets:0,distance:1220,end_reason:'rockets'});s.game.distance=s.flight;s.blocked='Enjoy the celebration';s.effect={serial:501,mode:'distance',kind:'finish',finished:true,distance_earned:20,flight_path:[{distance:1200,height:1000},{distance:1220,height:0}]};testState=s;SkyPost.update(s);});
 assert(!(await page.locator('#celebration').isVisible()));assert(await page.locator('#pip-actor').isVisible());
 await page.waitForTimeout(400);const during=await page.locator('#pip-actor').evaluate(e=>+e.dataset.worldHeight);assert(during>0&&during<1000);assert.equal(await page.locator('[data-course-id="0"]').getAttribute('transform'),course,'A retained pickup cannot relocate during a fall');
 await page.screenshot({path:'test-results/seamless-fall.png'});
 await page.evaluate(()=>{testState.paused=true;testState.blocked='Flight paused';SkyPost.update(testState);});
 const paused=await page.locator('#pip-actor').getAttribute('transform');await page.waitForTimeout(250);assert.equal(await page.locator('#pip-actor').getAttribute('transform'),paused);
 await page.evaluate(()=>{testState.paused=false;testState.blocked='Enjoy the celebration';SkyPost.update(testState);});
 await page.waitForFunction(()=>document.getElementById('scene').dataset.landingStage==='touchdown');await page.waitForTimeout(1350);
 const afterWorld=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#passing-far [data-passer]')].map(e=>[e.dataset.passer,e.getAttribute('transform')])));
 let shared=0;for(const [id,t]of Object.entries(oldWorld))if(afterWorld[id]){shared++;assert.equal(afterWorld[id],t,'Scenery must keep its world position during a camera fall');}assert(shared>1);
 await page.screenshot({path:'test-results/seamless-landing.png'});assert.equal(await page.locator('#final-score').innerText(),'');
 const samples=await page.evaluate(()=>{sampleMotion=false;return motionSamples;});let maxStep=0;for(let i=1;i<samples.length;i++)maxStep=Math.max(maxStep,Math.hypot(samples[i].distance-samples[i-1].distance,samples[i].height-samples[i-1].height));assert(maxStep<=21.01);assert.equal(samples.at(-1).height,0);report.max_fall_step_metres=maxStep;report.fall_frames=samples.length;report.shared_scenery=shared;
 report.checks.push('A 1,000 m fall remains in the world, advances continuously, pauses, resumes, touches down and dances with the score hidden');report.checks.push('Previously visible pickups and passing scenery retain their exact world coordinates as the camera falls');
 // A native review result can arrive while the next card is still loading.
 const boost=await page.evaluate(async()=>{
  const s=structuredClone(testState);
  s.flight={...SkyRules.fresh(),phase:'flying',lift:100,peak_lift:100,distance:2000,run_id:82};
  s.game.distance=s.flight;s.effect=null;s.blocked='';SkyPost.update(s);
  const actor=document.getElementById('pip-actor'),layer=document.getElementById('world-pickups');
  const start=+actor.dataset.worldDistance,cameraBefore=layer.transform.baseVal.getItem(0).matrix.e;
  const cells=new Map([...layer.children].map(n=>[n.dataset.markerCell,n.getAttribute('transform')]));
  const [game,effect]=SkyRules.review(s.game,3,'review','distance',4.5,true);
  s.game=game;s.flight=game.distance;s.effect={...effect,serial:502};
  s.side='answer';s.blocked='Getting the card ready';SkyPost.update(s);
  // Give requestAnimationFrame the same three-frame window as the reviewer handoff.
  for(let frame=0;frame<3;frame++)await new Promise(requestAnimationFrame);
  const dx=+actor.dataset.worldDistance-start,scroll=cameraBefore-layer.transform.baseVal.getItem(0).matrix.e;
  const retained=[...layer.children].filter(n=>cells.has(n.dataset.markerCell));
  return {dx,scroll,fixed:retained.every(n=>n.getAttribute('transform')===cells.get(n.dataset.markerCell)),shared:retained.length};
 });
 assert(boost.dx>3&&boost.scroll>3,JSON.stringify(boost));
 assert(boost.fixed&&boost.shared>3,JSON.stringify(boost));
 report.boost_first_three_frames=boost;
 report.checks.push('A committed recall moves Pip and the fixed scenery within three frames while the next card is still loading');
 // Resume airborne from a distinct saved context, then submit several reviews in one frame.
 await page.evaluate(()=>{const s=structuredClone(testState);s.flight={...SkyRules.fresh(),phase:'flying',lift:100,peak_lift:100,distance:3000,run_id:81};s.game.distance=s.flight;s.effect=null;s.blocked='';s.side='question';testState=s;SkyPost.update(s);window.rapidJumps=[];
  for(let i=0;i<12;i++){const before=+document.getElementById('pip-actor').dataset.worldDistance;const [game,effect]=SkyRules.review(s.game,3,'review','distance',4.5,true);s.game=game;s.flight=game.distance;s.effect={...effect,serial:600+i};SkyPost.update(s);rapidJumps.push(Math.abs(+document.getElementById('pip-actor').dataset.worldDistance-before));}
 });assert((await page.evaluate(()=>rapidJumps)).every(v=>v===0));await page.waitForTimeout(2300);report.checks.push('Twelve immediate ratings never teleport the actor between submitted paths');
 // Resize in mid-flight must preserve the world origin rather than snapping to the destination.
 const beforeResize=await page.locator('#pip-actor').evaluate(e=>+e.dataset.worldDistance);await page.setViewportSize({width:350,height:650});await page.waitForTimeout(30);const afterResize=await page.locator('#pip-actor').evaluate(e=>+e.dataset.worldDistance);assert(Math.abs(afterResize-beforeResize)<80);await page.screenshot({path:'test-results/seamless-compact.png'});report.checks.push('Resizing keeps the current world origin and eases the camera into the new viewport');
 assert.deepEqual(report.errors,[]);report.passed=true;console.log(JSON.stringify(report));
}catch(e){report.error=e.stack;await page.screenshot({path:'test-results/seamless-failure.png'}).catch(()=>{});throw e;}finally{fs.writeFileSync('test-results/seamless-v082.json',JSON.stringify(report,null,2));await browser.close();}
