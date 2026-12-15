/* Regression checks for device activation, idle DSP, and focus transition races. */
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
function harness(){
 let now=0,next=1;const timers=new Map(),contexts=[];
 class Param{constructor(){this.value=0;this.updates=0;}cancelScheduledValues(){}setTargetAtTime(v){this.value=v;this.updates++;}}
 class Gain{constructor(){this.gain=new Param();}connect(){}disconnect(){}}
 class Source{connect(){}disconnect(){}start(t,offset){this.offset=offset;this.started=true;}stop(){this.stopped=true;}}
 class Context{
  constructor(options){this.options=options;this.state='running';this.currentTime=0;this.destination={};this.sources=[];this.resumes=0;this.suspends=0;contexts.push(this);}
  createGain(){return new Gain();}createBufferSource(){const s=new Source();this.sources.push(s);return s;}
  resume(){this.resumes++;this.state='running';return Promise.resolve();}
  suspend(){this.suspends++;if(this.holdSuspend)return new Promise(resolve=>this.finishSuspend=()=>{this.state='suspended';resolve();});this.state='suspended';return Promise.resolve();}
 }
 const sandbox={window:{AudioContext:Context,addEventListener(){}},document:{hidden:false,addEventListener(){}},performance:{now:()=>now},setTimeout(fn,ms){const id=next++;timers.set(id,{fn,at:now+ms});return id;},clearTimeout(id){timers.delete(id);},setInterval(){throw new Error('Music must not use a JavaScript scheduling interval');},clearInterval(){}};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync('pips_sky_post/web/audio.js','utf8'),sandbox);
 return {Engine:sandbox.window.SkyAudio.AudioEngine,contexts,advance(ms){now+=ms;for(const [id,t]of [...timers])if(t.at<=now){timers.delete(id);t.fn();}},timerCount:()=>timers.size};
}
const state=(change={})=>({active:true,view:'flight',mode:'distance',flight:{phase:'flying'},settings:{sound:true,music:false,audio_muted:false,sound_volume:35,music_volume:18},...change});
const buffer={duration:24.615};const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
{
 const h=harness(),e=new h.Engine(null,async()=>buffer);e.sync(state());for(let i=0;i<10000;i++){e.sync(state());e.unlock();}assert.equal(h.contexts.length,0);assert.equal(h.timerCount(),0);assert(!e.status().initialized);
}
{
 const h=harness();let loads=0;const e=new h.Engine(null,async()=>{loads++;return buffer;}),s=state();s.settings.music=true;e.sync(s);await flush();assert(e.running);assert.equal(e.voices.size,1);assert.equal(h.contexts[0].options.latencyHint,'playback');
 for(let i=0;i<10000;i++)e.sync(s);assert.equal(loads,1);assert.equal(e.voices.size,1);assert(e.fx.gain.updates+e.music.gain.updates<=2);assert.equal(h.contexts[0].resumes,0);assert.equal(h.contexts[0].suspends,0);assert.equal(h.timerCount(),0);
 const c=h.contexts[0];c.currentTime=1.25;e.sync({...s,audio_hold:true});h.advance(60);await flush();assert.equal(c.state,'suspended');assert.equal(e.voices.size,0);assert(!e.running);
 for(let i=0;i<500;i++){e.sync({...s,audio_hold:true});e.unlock();}h.advance(60);await flush();assert.equal(c.resumes,0);
 e.sync(s);await flush();assert(e.running);assert.equal(c.state,'running');assert(e.musicVoice.source.offset>1.2);assert.equal(loads,1);
}
{
 const h=harness();let release;const e=new h.Engine(null,()=>new Promise(resolve=>release=resolve)),s=state();s.settings.music=true;e.sync(s);e.sync({...s,active:false});release(buffer);await flush();assert.equal(h.contexts.length,0);assert.equal(e.voices.size,0);assert(!e.running);
}
{
 const h=harness(),e=new h.Engine(null,async()=>buffer);e.sync(state());e.effect({serial:1,mode:'distance',kind:'success'});await flush();assert.equal(e.played,1);const c=h.contexts[0];assert.equal(c.state,'running');c.sources[0].onended();h.advance(150);await flush();assert.equal(c.state,'suspended');assert.equal(e.voices.size,0);
 e.effect({serial:1,mode:'distance',kind:'success'});await flush();assert.equal(e.played,1);assert.equal(c.state,'suspended');
}
{
 const h=harness();let release;const e=new h.Engine(null,()=>new Promise(resolve=>release=resolve));e.sync(state());e.effect({serial:1,kind:'success'});e.sync(state({paused:true}));release(buffer);await flush();assert.equal(h.contexts.length,0);assert.equal(e.played,0);
}
{
 const h=harness(),e=new h.Engine(null,async()=>buffer),s=state();s.settings.music=true;s.settings.music_volume=0;s.settings.sound_volume=0;e.sync(s);e.unlock();await flush();assert.equal(h.contexts.length,0);
}
{
 const h=harness(),e=new h.Engine(null,async()=>buffer),s=state();s.settings.music=true;e.sync(s);await flush();const c=h.contexts[0];c.holdSuspend=true;e.sync({...s,overview:true});h.advance(60);assert(e.switching);e.sync(s);await flush();c.finishSuspend();await flush();assert.equal(c.state,'running');assert(e.running);assert.equal(c.resumes,1);
}
{
 const h=harness(),e=new h.Engine(null,async()=>buffer);e.sync(state());for(let i=0;i<100;i++)e.effect({serial:i+1,kind:'success'});await flush();assert.equal(e.voices.size,4);assert.equal(e.played,4);
}
{
 const h=harness(),e=new h.Engine(null,async()=>buffer);e.sync(state({active:false,view:'settings'}));e.preview();await flush();assert.equal(e.played,1);assert.equal(e.voices.size,1);h.advance(950);h.advance(60);await flush();assert.equal(e.voices.size,0);assert.equal(h.contexts[0].state,'suspended');
}
console.log('Audio idle/focus regression groups passed: 9');
