import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const context={window:{addEventListener(){}},document:{addEventListener(){},hidden:false},setInterval(){},clearInterval(){}};vm.createContext(context);vm.runInContext(fs.readFileSync('pips_sky_post/web/audio.js','utf8'),context);
const {policy,cue}=context.window.SkyAudio,base={active:true,view:'flight',flight:{phase:'flying'},settings:{sound:true,music:true,audio_muted:false}};
assert(policy(base).effects&&policy(base).music);assert(!policy(base,true).effects&&!policy(base,true).music);
for(const change of [{active:false},{paused:true},{overview:true},{card_audio:true},{audio_hold:true},{view:'route'},{settings:{...base.settings,audio_muted:true}}]){const value=policy({...base,...change});assert(!value.effects&&!value.music);}
assert(policy({...base,view:'settings'}).music);assert(policy({...base,flight:{phase:'finished'}}).effects);assert(!policy({...base,flight:{phase:'finished'}}).music);
assert.equal(cue({boss_event:'victory',gust_event:'collected',kind:'success'}),'victory');assert.equal(cue({gust_event:'collected',kind:'success'}),'wind');assert.equal(cue({kind:'grounded'}),'land');assert.equal(cue({message:'Flight restored'}),null);

assert.equal(cue({pose:'shield',kind:'neutral'}),'miss');assert.equal(cue({pose:'shield',kind:'success'}),'bubble');
