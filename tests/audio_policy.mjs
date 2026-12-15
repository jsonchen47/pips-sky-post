import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const context={window:{addEventListener(){}},document:{addEventListener(){},hidden:false},setInterval(){},clearInterval(){}};vm.createContext(context);vm.runInContext(fs.readFileSync('pips_sky_post/web/audio.js','utf8'),context);
const {policy,cue}=context.window.SkyAudio,base={active:true,view:'flight',flight:{phase:'flying'},settings:{sound:true,music:true,audio_muted:false}};
assert(policy(base).effects&&policy(base).music);assert(!policy(base,true).effects&&!policy(base,true).music);
for(const change of [{active:false},{paused:true},{overview:true},{card_audio:true},{audio_hold:true},{view:'route'},{settings:{...base.settings,audio_muted:true}}]){const value=policy({...base,...change});assert(!value.effects&&!value.music);}
assert(policy({...base,view:'settings'}).music);assert(policy({...base,flight:{phase:'finished'}}).effects);assert(!policy({...base,flight:{phase:'finished'}}).music);
assert.equal(cue({boss_event:'victory',gust_event:'collected',kind:'success'}),'victory');assert.equal(cue({gust_event:'collected',kind:'success'}),'wind');assert.equal(cue({kind:'grounded'}),'land');assert.equal(cue({message:'Flight restored'}),null);

assert.equal(cue({pose:'shield',kind:'neutral'}),'miss');assert.equal(cue({pose:'shield',kind:'success'}),'bubble');

class FakeAudioContext {
    state = 'suspended';
    resumes = 0;
    destination = {};
    currentTime = 0;

    createDynamicsCompressor() {
        return {threshold: {}, ratio: {}, connect() {}};
    }

    createGain() {
        return {gain: {value:0,setTargetAtTime() {},cancelScheduledValues() {}}, connect() {},disconnect() {}};
    }

    createBufferSource() { return {connect(){},disconnect(){},start(){},stop(){}}; }

    async resume() {
        this.resumes++;
        this.state = 'running';
    }

    async suspend() {
        this.state = 'suspended';
    }
}

Object.assign(context, {performance, setTimeout, clearTimeout});
context.window.AudioContext = FakeAudioContext;
const engine = new context.window.SkyAudio.AudioEngine(null,async()=>({duration:.3}));
const effectsOnly = {...base, settings: {...base.settings, music: false}};
const away = {...effectsOnly, audio_hold: true};
const cues = [];
const play=engine.play.bind(engine);engine.play=name=>{cues.push(name);return play(name);};
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};

engine.sync(effectsOnly);
engine.sync(away);
engine.sync(effectsOnly);
assert.equal(engine.status().initialized, false, 'Returning to Anki does not start effects audio');

engine.effect({serial: 1, kind: 'grounded'});await flush();
assert.deepEqual(cues, ['land']);
assert.equal(engine.context.resumes, 1);

engine.sync(away);
await new Promise(resolve=>setTimeout(resolve,60));
engine.sync(effectsOnly);
assert.equal(engine.status().contextState, 'suspended', 'Returning to Anki leaves the idle context suspended');
assert.equal(engine.context.resumes, 1);

engine.effect({serial: 2, kind: 'success'});await flush();
assert.deepEqual(cues, ['land', 'recall']);
assert.equal(engine.context.resumes, 2);

engine.stop();await new Promise(resolve=>setTimeout(resolve,60));
