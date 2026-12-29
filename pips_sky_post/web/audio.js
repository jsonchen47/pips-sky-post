/* Original local clips: no live synthesizer, compressor or music polling timer. */
(() => {
  'use strict';
  const CLIPS=new Set(['chain','swoop','lantern','fan','recall','pickup','wind','launch','land','dip','bubble','encounter','hit','victory','finish','music']);
  function policy(s,hidden=false){
    const enabled=!!s&&s.active&&!s.overview&&!s.paused&&!s.card_audio&&!s.audio_hold&&!hidden&&!s.settings.audio_muted;
    return {effects:enabled&&!!s.settings.sound&&(s.settings.sound_volume??35)>0&&['flight','settings'].includes(s.view),music:enabled&&!!s.settings.music&&(s.settings.music_volume??18)>0&&['flight','settings'].includes(s.view)&&['ready','flying','grounded'].includes(s.flight.phase)};
  }
  function cue(e){
    if(!e||['waiting','ready'].includes(e.kind))return null;
    if(e.boss_event==='victory')return 'victory';
    if(e.boss_event==='hit')return 'hit';
    if(e.chain_hits>1)return 'chain';
    if(e.pickup_event==='collected')return e.pickup_type==='lantern'?'lantern':e.pickup_type==='fan'?'fan':'bubble';
    if(e.shield_used)return 'bubble';
    if(e.gust_event==='collected')return 'wind';
    if(e.first_launch||e.rocket_used)return 'launch';
    if(e.kind==='delivery')return 'delivery';
    if(e.finished)return 'finish';
    if(e.kind==='grounded')return 'land';
    if(e.boss_event==='appeared')return 'encounter';
    if(e.boss_event==='strike')return 'dip';
    if(e.gust_event==='appeared')return 'pickup';
    if(e.gust_event==='missed')return 'miss';
    if(e.pose==='shield')return e.kind==='success'?'bubble':'miss';
    if(e.turn_aligned)return 'swoop';
    if(e.kind==='success')return 'recall';
    if(e.pose==='wobble')return 'dip';
    return null;
  }
  class AudioEngine {
    constructor(context=null,loader=null){
      this.context=context;this.loader=loader;this.state=null;this.fx=null;this.music=null;
      this.voices=new Set();this.buffers=new Map();this.pendingFx=new Set();this.serials=new Set();
      this.generation=0;this.ticket=0;this.musicGeneration=0;this.musicLoading=false;
      this.musicVoice=null;this.musicOffset=0;this.musicStartedAt=0;this.running=false;
      this.wantRunning=false;this.switching=false;this.idleTimer=0;this.previewTimer=0;this.previewUntil=0;
      this.played=0;this.lastCue=null;this.gains=new Map();this.error=null;
    }
    permissions(){
      const p=policy(this.state,document.hidden),s=this.state;
      if(s&&this.previewUntil>performance.now()&&s.view==='settings'&&s.settings.sound&&(s.settings.sound_volume??35)>0&&!s.settings.audio_muted&&!s.card_audio&&!s.audio_hold&&!s.paused&&!document.hidden)p.effects=true;
      return p;
    }
    ensure(){
      try{
        if(!this.context||this.context.state==='closed'){
          // Use the output device's sample rate and favour uninterrupted playback.
          this.context=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'playback'});
          this.fx=null;this.music=null;this.gains.clear();
        }
        if(!this.fx){this.fx=this.context.createGain();this.music=this.context.createGain();this.fx.gain.value=0;this.music.gain.value=0;this.fx.connect(this.context.destination);this.music.connect(this.context.destination);}
        return true;
      }catch(error){this.error=String(error);return false;}
    }
    effectsGain(voices){
      // Each bundled effect peaks below .16. Reserve headroom for the music
      // when a burst of reviews plays several clips at once.
      const requested=(this.state.settings.sound_volume??35)*.006;
      return Math.min(requested,5/Math.max(1,voices));
    }
    gain(bus,value){
      if(!bus||this.gains.get(bus)===value)return;
      this.gains.set(bus,value);const t=this.context.currentTime;
      bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(value,t,.015);
    }
    reconcile(){
      const c=this.context;if(!c||c.state==='closed'||this.switching)return;
      const wanted=this.wantRunning;
      if(wanted&&c.state==='running'||!wanted&&c.state!=='running')return;
      this.switching=true;
      Promise.resolve(wanted?c.resume():c.suspend()).catch(error=>{this.error=String(error);}).finally(()=>{
        this.switching=false;
        // A focus change can arrive while resume/suspend is still in flight.
        if(this.wantRunning!==wanted)this.reconcile();
      });
    }
    wake(){clearTimeout(this.idleTimer);this.idleTimer=0;this.wantRunning=true;this.reconcile();}
    idle(delay=120){
      if(this.idleTimer||!this.context)return;
      this.idleTimer=setTimeout(()=>{this.idleTimer=0;if(!this.voices.size&&!this.musicLoading&&!this.pendingFx.size){this.wantRunning=false;this.reconcile();}},delay);
    }
    unlock(){
      const p=this.permissions();
      // Ordinary clicks/keys must never reopen an idle or disabled audio device.
      if((p.music&&this.musicVoice)||(p.effects&&this.voices.size))this.wake();
    }
    clip(name){
      if(this.buffers.has(name))return this.buffers.get(name);
      const promise=(async()=>{
        if(this.loader)return this.loader(name);
        const response=await fetch(new URL('assets/audio/'+name+'.wav',window.SkyContent?.base||document.baseURI));
        if(!response.ok)throw new Error('The local sound could not be loaded');
        const bytes=await response.arrayBuffer(),p=this.permissions();
        if(!p.music&&!(p.effects&&this.pendingFx.size))return null;
        if(!this.ensure())return null;
        return this.context.decodeAudioData(bytes);
      })().catch(error=>{this.error=String(error);return null;});
      this.buffers.set(name,promise);
      promise.then(buffer=>{if(!buffer&&this.buffers.get(name)===promise)this.buffers.delete(name);});
      return promise;
    }
    source(buffer,bus,loop=false,offset=0){
      const source=this.context.createBufferSource(),gain=this.context.createGain();
      source.buffer=buffer;source.loop=loop;source.connect(gain);gain.connect(bus);
      const voice={source,gain,bus,loop};this.voices.add(voice);
      source.onended=()=>{source.disconnect();gain.disconnect();this.voices.delete(voice);this.idle();};
      this.wake();source.start(this.context.currentTime+.012,offset);return voice;
    }
    release(voice){
      if(!voice)return;
      this.voices.delete(voice);const t=this.context.currentTime;
      voice.gain.gain.cancelScheduledValues(t);voice.gain.gain.setTargetAtTime(0,t,.004);
      try{voice.source.stop(t+.025);}catch(_){}
    }
    silence(bus=null){for(const voice of [...this.voices])if(!bus||voice.bus===bus)this.release(voice);}
    stopMusic(){
      if(!this.musicLoading&&!this.musicVoice)return;
      this.musicGeneration++;this.musicLoading=false;this.running=false;
      if(this.musicVoice){const duration=this.musicVoice.source.buffer.duration;this.musicOffset=(this.musicOffset+Math.max(0,this.context.currentTime-this.musicStartedAt))%duration;this.release(this.musicVoice);this.musicVoice=null;}
    }
    stop(){
      this.previewUntil=0;clearTimeout(this.previewTimer);this.previewTimer=0;
      this.generation++;this.pendingFx.clear();this.stopMusic();this.silence();this.idle(40);
    }
    sync(s){
      this.state=s;const p=this.permissions();
      if(!p.effects&&!p.music){this.stop();return;}
      if(!p.effects){this.generation++;this.pendingFx.clear();this.silence(this.fx);}
      if(!p.music)this.stopMusic();
      // Effects being enabled is permission to play a cue, not a reason to run.
      if(!p.music&&!this.voices.size&&!this.pendingFx.size){this.idle();return;}
      if(this.context){this.gain(this.fx,p.effects?this.effectsGain(this.voices.size-(this.musicVoice?1:0)):0);this.gain(this.music,p.music?(s.settings.music_volume??18)/100*.22:0);}
      if(p.music&&!this.running&&!this.musicLoading){
        this.musicLoading=true;const generation=this.musicGeneration;
        this.clip('music').then(buffer=>{
          if(generation!==this.musicGeneration)return;
          this.musicLoading=false;
          if(!buffer||!this.permissions().music||!this.ensure()){this.idle();return;}
          this.gain(this.music,(this.state.settings.music_volume??18)/100*.22);
          this.musicOffset%=buffer.duration;this.musicVoice=this.source(buffer,this.music,true,this.musicOffset);
          this.musicStartedAt=this.context.currentTime+.012;this.running=true;
        });
      }
    }
    play(name){
      name=name==='miss'?'dip':name==='delivery'?'victory':name;
      if(!CLIPS.has(name)||name==='music'||!this.permissions().effects)return Promise.resolve(false);
      const generation=this.generation,ticket=++this.ticket;this.pendingFx.add(ticket);
      if(this.pendingFx.size>4)this.pendingFx.delete(this.pendingFx.values().next().value);
      return this.clip(name).then(buffer=>{
        const valid=this.pendingFx.delete(ticket);
        if(!valid||generation!==this.generation||!buffer||!this.permissions().effects||!this.ensure()){this.idle();return false;}
        const current=[...this.voices].filter(v=>v.bus===this.fx);if(current.length>=4)this.release(current[0]);
        this.gain(this.fx,this.effectsGain(Math.min(4,current.length+1)));
        this.source(buffer,this.fx);this.lastCue=name;this.played++;return true;
      });
    }
    effect(e){
      if(!e||this.serials.has(e.serial))return;
      this.serials.add(e.serial);if(this.serials.size>128)this.serials.delete(this.serials.values().next().value);
      if(e.mode&&e.mode!==this.state?.mode||!this.permissions().effects)return;
      const name=cue(e);if(name)this.play(name);
    }
    preview(){
      const s=this.state;if(!s||!s.settings.sound||s.settings.audio_muted||s.card_audio||s.audio_hold||s.paused||document.hidden)return;
      this.previewUntil=performance.now()+850;this.sync(s);this.play('wind');clearTimeout(this.previewTimer);
      this.previewTimer=setTimeout(()=>{this.previewUntil=0;this.sync(this.state);},900);
    }
    status(){return {initialized:!!this.context,contextState:this.context?.state||'off',voices:this.voices.size,musicRunning:this.running,played:this.played,lastCue:this.lastCue,loading:this.musicLoading||this.pendingFx.size>0,baseLatency:this.context?.baseLatency??null,buffered:true,error:this.error};}
  }
  const engine=new AudioEngine();
  document.addEventListener('pointerdown',()=>engine.unlock(),{capture:true});
  document.addEventListener('keydown',()=>engine.unlock(),{capture:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)engine.stop();else if(engine.state)engine.sync(engine.state);});
  window.addEventListener('pagehide',()=>engine.stop());
  window.SkyAudio={sync:s=>engine.sync(s),effect:e=>engine.effect(e),unlock:()=>engine.unlock(),preview:()=>engine.preview(),stop:()=>engine.stop(),status:()=>engine.status(),policy,cue,AudioEngine};
})();
