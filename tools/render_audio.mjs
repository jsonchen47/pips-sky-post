/* Render our existing original score once, rather than synthesize while studying. */
import {createRequire} from 'node:module';import fs from 'node:fs';import crypto from 'node:crypto';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'/Users/johnsmith/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/Users/johnsmith/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await browser.newPage(),dir='pips_sky_post/web/assets/audio';fs.mkdirSync(dir,{recursive:true});
try{
 await page.evaluate(source=>{(0,eval)(source);},fs.readFileSync('tools/audio_score.js','utf8'));
 const names=['chain','swoop','lantern','fan','recall','pickup','wind','launch','land','dip','bubble','encounter','hit','victory','finish','music'],manifest={schema:1,rate:24000,channels:1,original:true,clips:{}};
 for(const name of names){
  const rendered=await page.evaluate(async name=>{
   const rate=24000,frames=name==='music'?Math.round(32*60/78*rate):Math.round(rate*1.2),context=new OfflineAudioContext(1,name==='music'?frames*3:frames,rate),score=new SkyScore(context);
   if(name==='music'){for(let beat=0;beat<96;beat++)score.scoreBeat(beat*frames/32/rate,beat);}else score.play(name);
   const buffer=await context.startRendering();let samples=buffer.getChannelData(0).slice(name==='music'?frames:0,name==='music'?2*frames:frames);if(name!=='music'){let last=samples.length-1;while(last>0&&Math.abs(samples[last])<1e-6)last--;samples=samples.slice(0,Math.min(samples.length,last+720));}let energy=0,peak=0;for(const sample of samples){energy+=sample*sample;peak=Math.max(peak,Math.abs(sample));}
   const pcm=new Int16Array(samples.length);for(let i=0;i<samples.length;i++)pcm[i]=Math.round(Math.max(-1,Math.min(1,samples[i]))*32767);
   const bytes=new Uint8Array(pcm.buffer);let encoded='';for(let i=0;i<bytes.length;i+=16384)encoded+=String.fromCharCode(...bytes.subarray(i,i+16384));
   return {data:btoa(encoded),frames:samples.length,peak,rms:Math.sqrt(energy/samples.length),seam:Math.abs(samples[0]-samples[samples.length-1])};
  },name);
  const pcm=Buffer.from(rendered.data,'base64'),wav=Buffer.alloc(44+pcm.length);wav.write('RIFF');wav.writeUInt32LE(36+pcm.length,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(pcm.length,40);pcm.copy(wav,44);fs.writeFileSync(`${dir}/${name}.wav`,wav);
  manifest.clips[name]={frames:rendered.frames,duration:rendered.frames/24000,peak:rendered.peak,rms:rendered.rms,seam:rendered.seam,sha256:crypto.createHash('sha256').update(wav).digest('hex')};
 }
 fs.writeFileSync(`${dir}/manifest.json`,JSON.stringify(manifest,null,2)+'\n');console.log('Rendered original music and 15 effect clips:',Object.keys(manifest.clips).length);
}finally{await browser.close();}
