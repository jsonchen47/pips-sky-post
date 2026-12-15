/* Original Pip composition. Build-time synthesis only; never loaded by Anki. */
(() => {
  const midi=n=>440*2**((n-69)/12);
  const chords=[[48,55,60,64],[45,52,57,60],[41,48,53,57],[43,50,55,62]];
  const melody=[76,null,79,74,72,null,69,72,76,null,77,76,74,null,71,74];
  class SkyScore {
    constructor(context){this.context=context;this.voices=new Set();this.played=0;const limiter=context.createDynamicsCompressor();limiter.threshold.value=-20;limiter.ratio.value=4;limiter.connect(context.destination);this.fx=context.createGain();this.music=context.createGain();this.fx.connect(limiter);this.music.connect(limiter);}
    ensure(){return true;}
    tone(frequency,time,length,level,bus,type='sine',end=null){
      const c=this.context,osc=c.createOscillator(),gain=c.createGain();osc.type=type;osc.frequency.setValueAtTime(frequency,time);if(end)osc.frequency.exponentialRampToValueAtTime(end,time+length);
      gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,level),time+Math.min(.025,length/4));gain.gain.exponentialRampToValueAtTime(.0001,time+length);
      osc.connect(gain);gain.connect(bus);const voice={osc,gain,bus};this.voices.add(voice);osc.onended=()=>{osc.disconnect();gain.disconnect();this.voices.delete(voice);};osc.start(time);osc.stop(time+length+.02);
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
  }
  window.SkyScore=SkyScore;
})();
