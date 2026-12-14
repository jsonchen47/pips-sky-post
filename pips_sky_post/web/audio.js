/* Original procedural score and effects. No recordings, network or game rewards. */
(() => {
  'use strict';
  const midi=n=>440*2**((n-69)/12);
  const chords=[[48,55,60,64],[45,52,57,60],[41,48,53,57],[43,50,55,62]];
  const melody=[76,null,79,74,72,null,69,72,76,null,77,76,74,null,71,74];
  function policy(s,hidden=false){
    const enabled=!!s&&s.active&&!s.overview&&!s.paused&&!s.card_audio&&!s.audio_hold&&!hidden&&!s.settings.audio_muted;
    return {effects:enabled&&!!s.settings.sound&&['flight','settings'].includes(s.view),music:enabled&&!!s.settings.music&&['flight','settings'].includes(s.view)&&['ready','flying','grounded'].includes(s.flight.phase)};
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
    constructor(context=null){this.context=context;this.voices=new Set();this.state=null;this.timer=0;this.beat=0;this.next=0;this.lastSerial=0;this.played=0;this.lastCue=null;this.running=false;this.previewUntil=0;this.previewTimer=0;this.fx=null;this.music=null;}
    ensure(){
      try{
        if(!this.context)this.context = new (window.AudioContext||window.webkitAudioContext)();
        if(!this.fx){const compressor=this.context.createDynamicsCompressor();compressor.threshold.value=-20;compressor.ratio.value=4;compressor.connect(this.context.destination);this.fx=this.context.createGain();this.music=this.context.createGain();this.fx.connect(compressor);this.music.connect(compressor);this.fx.gain.value=0;this.music.gain.value=0;}
        return true;
      }catch(_){return false;}
    }
    unlock(){if(this.ensure()&&this.context.state==='suspended')this.context.resume().catch(()=>{});}
    tone(frequency,time,length,level,bus,type='sine',end=null){
      const c=this.context,osc=c.createOscillator(),gain=c.createGain();osc.type=type;osc.frequency.setValueAtTime(frequency,time);if(end)osc.frequency.exponentialRampToValueAtTime(end,time+length);
      gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,level),time+Math.min(.025,length/4));gain.gain.exponentialRampToValueAtTime(.0001,time+length);
      osc.connect(gain);gain.connect(bus);const voice={osc,gain,bus};this.voices.add(voice);osc.onended=()=>{osc.disconnect();gain.disconnect();this.voices.delete(voice);};osc.start(time);osc.stop(time+length+.02);
    }
    silence(bus=null){for(const v of [...this.voices])if(!bus||v.bus===bus){try{v.osc.stop();}catch(_){}v.osc.disconnect();v.gain.disconnect();this.voices.delete(v);}}
    stopMusic(){clearInterval(this.timer);this.timer=0;this.running=false;this.silence(this.music);}
    stop(){this.previewUntil=0;clearTimeout(this.previewTimer);this.stopMusic();this.silence();if(this.context&&this.context.state==='running')this.context.suspend().catch(()=>{});}
    sync(s){
      this.state=s;const p=policy(s,document.hidden);
      if(this.previewUntil>performance.now()&&s.view==='settings'&&s.settings.sound&&!s.settings.audio_muted&&!s.card_audio&&!s.audio_hold&&!document.hidden)p.effects=true;
      if(!p.effects&&!p.music){this.stop();return;}
      if(!this.ensure())return;
      const t=this.context.currentTime;
      this.fx.gain.setTargetAtTime(p.effects?(s.settings.sound_volume??35)/100*.6:0,t,.025);
      this.music.gain.setTargetAtTime(p.music?(s.settings.music_volume??18)/100*.22:0,t,.08);
      if(!p.effects)this.silence(this.fx);
      if(this.context.state==='suspended')this.context.resume().catch(()=>{});
      if(p.music&&!this.running){this.running=true;this.next=t+.06;this.tick();this.timer=setInterval(()=>this.tick(),100);}
      else if(!p.music&&this.running)this.stopMusic();
    }
    tick(){
      if(!this.running||!this.context||this.context.state!=='running')return;
      if(!policy(this.state,document.hidden).music){this.stopMusic();return;}
      const c=this.context,step=60/78;
      if(this.next<c.currentTime-.2)this.next=c.currentTime+.04;
      while(this.next<c.currentTime+.18){
        this.scoreBeat(this.next,this.beat);
        this.beat++;this.next+=step;
      }
    }
    scoreBeat(time,beat){
      const n=beat%32,chord=chords[Math.floor(n/8)],step=60/78;
      if(n%8===0)for(const note of chord)this.tone(midi(note),time,step*7.6,.10,this.music,'sine');
      if(n%2===0){const note=melody[Math.floor(n/2)];if(note)this.tone(midi(note),time,step*1.5,.075,this.music,'triangle');}
    }
    play(name){
      if(!this.ensure())return;
      const t=this.context.currentTime+.008,b=this.fx;
      const notes=(values,duration=.17,gap=.08,level=.13)=>values.forEach((n,i)=>this.tone(midi(n),t+i*gap,duration,level,b));
      if(name==='chain')notes([76,79,83,88],.26,.08,.09);
      else if(name==='swoop')this.tone(240,t,.42,.08,b,'sine',720);
      else if(name==='lantern')notes([79,83,86],.35,.10,.09);
      else if(name==='fan'){this.tone(196,t,.55,.09,b,'sine',784);notes([72,79],.2,.10,.08);}
      else if(name==='recall')notes([76,79],.16,.06,.10);
      else if(name==='pickup')notes([79,84],.23,.12,.12);
      else if(name==='wind'){this.tone(220,t,.48,.10,b,'sine',1100);notes([72,79,84],.25,.08,.11);}
      else if(name==='launch'){this.tone(110,t,.55,.13,b,'triangle',660);notes([67,72],.25,.12,.10);}
      else if(name==='land')this.tone(130,t,.25,.10,b,'sine',65);
      else if(name==='dip'||name==='miss')this.tone(392,t,.20,.075,b,'sine',262);
      else if(name==='bubble')notes([84,91],.12,.05,.085);
      else if(name==='encounter')notes([55,62,67],.25,.14,.095);
      else if(name==='hit')notes([79,86],.14,.055,.13);
      else if(name==='victory'||name==='delivery')notes([72,76,79,84],.35,.11,.12);
      else if(name==='finish')notes([79,76,72],.4,.15,.10);
      else return;
      this.lastCue=name;this.played++;
    }
    effect(e){
      if(!e||e.serial===this.lastSerial)return;this.lastSerial=e.serial;
      if(e.mode&&e.mode!==this.state?.mode||!policy(this.state,document.hidden).effects)return;
      const name=cue(e);if(name)this.play(name);
    }
    preview(){const s=this.state;if(!s||!s.settings.sound||s.settings.audio_muted||s.card_audio||s.audio_hold||document.hidden)return;this.previewUntil=performance.now()+850;this.unlock();this.sync(s);this.play('wind');clearTimeout(this.previewTimer);this.previewTimer=setTimeout(()=>this.sync(this.state),900);}
    status(){return {initialized:!!this.context,contextState:this.context?.state||'off',voices:this.voices.size,musicRunning:this.running,played:this.played,lastCue:this.lastCue};}
  }
  const engine=new AudioEngine();
  document.addEventListener('pointerdown',()=>{if(engine.state&&(engine.state.settings.sound||engine.state.settings.music))engine.unlock();},{capture:true});
  document.addEventListener('keydown',()=>{if(engine.state&&(engine.state.settings.sound||engine.state.settings.music))engine.unlock();},{capture:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)engine.stop();else if(engine.state)engine.sync(engine.state);});
  window.addEventListener('pagehide',()=>engine.stop());
  window.SkyAudio={sync:s=>engine.sync(s),effect:e=>engine.effect(e),unlock:()=>engine.unlock(),preview:()=>engine.preview(),stop:()=>engine.stop(),status:()=>engine.status(),policy,cue,AudioEngine};
})();
