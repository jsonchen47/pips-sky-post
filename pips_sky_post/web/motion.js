/* Presentation only: moving scenery never advances the review journal. */
(() => {
  'use strict';
  const systemMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced = settings => settings.reduced_motion || (!settings.full_motion && !!systemMotion?.matches);
  // After a delayed paint, slow the animation instead of crossing several waypoints at once.
  const frameTime = seconds => Math.max(0, Math.min(1/40, seconds));
  const canCruise=(s,hidden=false,reduced=false)=>!!s&&s.active&&!hidden&&!reduced&&!s.overview&&!s.paused&&!s.blocked&&s.view==='flight'&&s.side==='question'&&s.flight.phase==='flying';
  function canAnimate(s, submitted=false, hidden=false) {
    if (!s.active || hidden || s.audio_hold || s.card_audio || s.overview || s.paused || s.view !== 'flight'
        || !['flying', 'ready', 'grounded', 'landed'].includes(s.flight.phase)) return false;
    if (submitted && s.blocked === 'Getting the card ready') return true;
    const celebrating = s.flight.phase === 'landed' && s.blocked === 'Enjoy the celebration';
    return (!s.blocked || celebrating) && (submitted || s.side === 'question');
  }
  function nextPost(distance){const next=(Math.floor(distance/100)+1)*100;return {next,remaining:next-distance,progress:distance%100};}
  // A presentation queue joins submitted paths at the position actually on screen.
  // It never rewrites the journal or waits before accepting another rating.
  class FlightTrack {
    constructor(position){this.points=[{...position}];this.speed=0;this.landing=false;}
    get position(){return this.points[0];}
    get active(){return this.points.length>1;}
    kick(speed){if(this.active)this.speed=Math.max(this.speed,speed);}
    append(path,landing=false){
      const incoming=path.filter(p=>Number.isFinite(p.distance)&&Number.isFinite(p.height)).map(p=>({...p}));
      if(!incoming.length)return;
      const current=this.position,first=incoming[0].distance;
      // Retain the earlier arc when the next card arrives before it has played.
      let tail=this.points.slice(1).filter(p=>p.distance<=first&&p.distance>=current.distance);
      let span=0, visible=0;
      for(let i=0;i<tail.length;i++){
        const previous=i===0?current:tail[i-1];
        span+=Math.hypot(tail[i].distance-previous.distance,tail[i].height-previous.height);
        if(span<=120)visible=i+1;
      }
      // Several immediately graded cards can leave seconds of old footage.
      // Keep the part about to be shown, then join the latest arc continuously.
      if(span>700)tail=tail.slice(0,visible);
      const future=incoming.filter(p=>p.distance>=current.distance);
      this.points=[{...current},...tail,...future].filter((p,i,a)=>!i||Math.hypot(p.distance-a[i-1].distance,p.height-a[i-1].height)>.0001);
      // Bound visual history if someone grades faster than the animation can run.
      if(this.points.length>384)this.points=this.points.filter((p,i,a)=>i===0||i===a.length-1||i%2===0);
      this.landing=landing;
    }
    step(dt){
      dt=frameTime(dt);
      let remaining=0;for(let i=1;i<this.points.length;i++)remaining+=Math.hypot(this.points[i].distance-this.points[i-1].distance,this.points[i].height-this.points[i-1].height);
      const target=Math.max(45,Math.min(this.landing?420:850,remaining/.45));
      this.speed+=(target-this.speed)*(1-Math.exp(-dt/.12));let budget=this.speed*dt;
      while(this.active&&budget>0){
        const a=this.points[0],b=this.points[1],length=Math.hypot(b.distance-a.distance,b.height-a.height);
        if(length<=budget+.00001){budget-=length;this.points.shift();}
        else{const t=budget/length;this.points[0]={distance:a.distance+(b.distance-a.distance)*t,height:a.height+(b.height-a.height)*t};budget=0;}
      }
      if(!this.active)this.speed=0;
      return this.position;
    }
  }
  window.SkyMotion={canCruise,canAnimate,nextPost,FlightTrack,reduced,systemMotion,frameTime};
})();
