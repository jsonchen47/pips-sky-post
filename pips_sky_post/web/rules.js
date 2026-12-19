/* Preview rules; Python remains authoritative in Anki. Parity-tested together. */
(() => {
 'use strict';
 const clone=v=>JSON.parse(JSON.stringify(v)),pack=()=>window.SkyContent.data,q=v=>Math.round(v*1000)/1000;
 const metres=v=>(Math.round(v*100)/10).toLocaleString('en-US',{maximumFractionDigits:1});
 function fresh(mode='distance',level=0,run_id=1){return {lift:0,peak_lift:0,rockets:mode==='journey'?pack().levels[level].rockets:pack().balance.distance_rockets,distance:0,streak:0,gust_streak:0,bubble:false,full_shield:false,warmth:0,pickup_cards:0,pickup_index:0,pickup_kind:'',pickup_distance:0,pickup_height:0,pickup_age:0,reviews:0,phase:'ready',level,run_id,new_best:false,end_reason:'',boss:'',boss_combo:0,boss_hits:0,dragon_defeated:false,alien_defeated:false};}
 function initial(){return {distance:fresh(),journey:fresh('journey'),seeds:0,reviews:0,total_distance:0,best_distance:0,completed_stops:0,journeys_completed:0,dragon_wins:0,alien_wins:0};}
 function glide(run,kind,seconds=0){
  const p=pack(),c=p.balance.glide_pickups,gravity=p.balance.cards[kind].glide_per_second||0;
  const empty={lift:run.phase==='flying'?q(Math.max(0,run.lift-gravity*seconds)):run.lift,events:[],metres:0,warmth:run.warmth,full_shield:run.full_shield,fan_remaining:0};
  if(!c||run.phase!=='flying'||!run.pickup_kind)return empty;
  const nodes=targets(run),events=[],fans=[],start=run.lift*10,x=t=>run.distance+Math.min(16,t*2);
  const height=t=>start-gravity*10*t+fans.reduce((sum,at)=>sum+c.fan_lift*Math.min(1,Math.max(0,(t-at)/c.fan_seconds)),0);
  function entry(x0,y0,x1,y1,node){
   let low=0,high=1;
   for(const [a,b,centre,radius]of[[x0,x1,node.distance,c.radius.x],[y0,y1,node.height,c.radius.y]]){
    const delta=b-a;if(Math.abs(delta)<1e-10){if(Math.abs(a-centre)>radius+1e-8)return null;}
    else{const lo=(centre-radius-a)/delta,hi=(centre+radius-a)/delta;low=Math.max(low,Math.min(lo,hi));high=Math.min(high,Math.max(lo,hi));if(low>high+1e-8)return null;}
   }
   return low<=1+1e-8&&high>=0?Math.max(0,low):null;
  }
  let time=0,floor=false;
  while(time<seconds+1e-10){
   if(height(time)<=0){floor=true;break;}
   const ends=[seconds,...(time<8&&8<seconds?[8]:[]),...fans.map(at=>at+c.fan_seconds).filter(at=>time+1e-9<at&&at<seconds)];
   let end=Math.min(...ends),h0=height(time),h1=height(end);
   if(h1<=0&&h0>0){end=time+(end-time)*h0/(h0-h1);h1=0;}
   const choices=[];
   for(const node of nodes){if(events.some(e=>e.id===node.id))continue;const fraction=entry(x(time),h0,x(end),h1,node);if(fraction!==null){const at=time+(end-time)*fraction;if(height(at)>0)choices.push({at,node});}}
   choices.sort((a,b)=>a.at-b.at||a.node.id-b.node.id);
   if(choices.length&&events.length<c.max_catches){const {at,node}=choices[0];events.push({...node,at:q(at),collected:true,during_glide:true,height_at_crossing:q(height(at))});if(node.kind==='fan')fans.push(at);time=at;if(time>=seconds&&events.length>=nodes.length)break;}
   else{time=end;if(h1<=0){floor=true;break;}if(time>=seconds)break;}
  }
  return {lift:floor?0:q(Math.max(0,height(seconds))/10),events,metres:events.reduce((sum,e)=>sum+(e.kind==='fan'?c.fan_metres:c.pickup_metres),0),warmth:events.some(e=>e.kind==='lantern')?p.balance.pickups.warm_cards:run.warmth,full_shield:run.full_shield||events.some(e=>e.kind==='shield'),fan_remaining:floor?0:q(fans.reduce((sum,at)=>sum+c.fan_lift*(1-Math.min(1,Math.max(0,(seconds-at)/c.fan_seconds))),0)/10)};
 }
 function project(run,kind,seconds=0){
  const b=pack().balance,r=b.cards[kind],waiting=['ready','grounded'].includes(run.phase),base=waiting?run.lift:q(Math.max(0,run.lift-r.glide_per_second*seconds)),drift=glide(run,kind,seconds),lift=drift.lift;
  let raw=q(Math.max(r.penalty,lift*(r.penalty_fraction||0)));
  if(run.boss&&!waiting){const boss=pack().bosses;raw=q(Math.max(raw,Math.max(boss.strike_lift,lift*boss.strike_fraction)*boss.card_factor[kind]));}
  if(waiting)raw=0;if(drift.warmth)raw=q(raw*b.pickups.warm_damage);const absorbed=drift.full_shield?raw:run.bubble?Math.min(raw,b.bubble_absorb):0;
  return {lift,fall:q(Math.max(0,run.lift-lift)),raw_penalty:raw,miss_penalty:q(raw-absorbed),glide:drift};
 }
 function end(state,run,reason){run.pickup_kind='';run.phase='finished';run.end_reason=reason;run.new_best=run.distance>state.best_distance;state.best_distance=Math.max(state.best_distance,run.distance);}
 function singleLife(state){
  for(const mode of ['distance','journey']){
   const run=state[mode];run.rockets=0;
   if(run.phase==='grounded'){
    if(mode==='distance')end(state,run,'rockets');
    else{run.end_reason='rockets';run.pickup_kind='';}
    run.phase='landed';
   }
  }
 }
 function finish(game){
  if(!['flying','grounded'].includes(game.distance.phase)||game.distance.reviews===0)return [game,null];
  const state=clone(game);end(state,state.distance,'manual');
  return [state,{pose:'celebrate',kind:'finish',mode:'distance',message:`Great job! You flew ${state.distance.distance.toLocaleString('en-US')} m`,finished:true}];
 }
 function turn(kind,seconds,timed=true){
  const c=pack().balance.maneuver,[start,end]=c.windows[kind],aligned=!timed||seconds>=start&&seconds<=end;
  return {aligned,start,end,lift:aligned?(kind==='new'?c.new_lift:c.lift):0,metres:aligned?c.metres:0};
 }
 function targets(run){
  if(!run.pickup_kind)return [];
  const c=pack().balance.maneuver,slot=run.pickup_index%3;
  return Array.from({length:3-slot},(_,j)=>({id:run.pickup_index+j,kind:j===0?run.pickup_kind:c.sequence[(run.pickup_index+j)%c.sequence.length],distance:run.pickup_distance+c.spacing*j,height:run.pickup_height+c.offsets[slot+j]-c.offsets[slot]}));
 }
 function heightAt(start,end,distance,span,fans,arc=true){
  const c=pack().balance.maneuver,t=Math.min(1,Math.max(0,distance/span));
  let height=start+(end-start)*t+(arc?c.arc*4*t*(1-t):0)-Math.max(0,distance-span)*c.coast_drop;
  for(const at of fans)height+=c.fan_lift*10*Math.min(1,Math.max(0,(distance-at)/c.fan_ramp));
  return q(Math.max(0,height));
 }
 function resolveCourse(run,frame,travelled,kind,rating,effect,timed=true,launched=false){
  const c=pack().balance.maneuver,pickups=pack().balance.pickups,offset=!launched?Math.min(16,(effect.glide_seconds||0)*2):0,origin=run.distance+offset,start=frame.lift*10,end=run.lift*10,span=Math.max(1,(effect.maneuver_span??travelled)-offset);
  const nodes=targets(run),events=[],fans=[],drift=new Map((effect.glide_events||[]).map(e=>[e.id,e])),eligible=!launched&&start>0,tolerance=timed?c.tolerance[kind]:c.assist_tolerance;let used=0;
  for(const node of nodes){
   if(!eligible||node.distance>run.distance+travelled)break;
   if(drift.has(node.id)){if(effect.wind_metres&&effect.gust_event!=='collected'){travelled+=effect.wind_metres;run.gust_streak=0;Object.assign(effect,{gust_event:'collected',pose:'boost',message:`Wind rush! +${effect.wind_metres} m ahead`});}events.push(drift.get(node.id));used++;continue;}
   const at=node.distance-origin,crossing=heightAt(start,end,at,span,fans,rating!==1),caught=rating!==1&&at>=0&&Math.abs(crossing-node.height)<=tolerance+1e-8;
   events.push({...node,height_at_crossing:crossing,collected:caught});used++;
   if(caught){if(effect.wind_metres&&effect.gust_event!=='collected'){travelled+=effect.wind_metres;run.gust_streak=0;Object.assign(effect,{gust_event:'collected',pose:'boost',message:`Wind rush! +${effect.wind_metres} m ahead`});}travelled+=node.kind==='fan'?c.fan_metres:c.pickup_metres;if(node.kind==='fan')fans.push(at);else if(node.kind==='lantern')run.warmth=pickups.warm_cards;else run.full_shield=true;}
  }
  if(eligible){
   const samples=[...new Set([0,travelled-offset,...Array.from({length:11},(_,i)=>q((travelled-offset)*(i+1)/12)),...events.filter(e=>e.distance>=origin).map(e=>e.distance-origin)])].sort((a,b)=>a-b);
   effect.flight_path=samples.map(x=>({distance:q(origin+x),height:heightAt(start,end,x,span,fans,rating!==1)}));run.lift=q(effect.flight_path[effect.flight_path.length-1].height/10);
  }
  if(events.length){
   const last=events[events.length-1],caught=events.filter(e=>e.collected);
   Object.assign(effect,{route_events:events,chain_hits:caught.length,pickup_event:caught.length?'collected':'missed',pickup_type:caught.length?caught[caught.length-1].kind:last.kind,pickup_id:last.id,pickup_height:last.height,pickup_distance:last.distance});
   run.pickup_index+=used;const remaining=nodes.slice(used);
   if(remaining.length){const n=remaining[0];Object.assign(run,{pickup_kind:n.kind,pickup_distance:n.distance,pickup_height:n.height});}else run.pickup_kind='';
  }
  if(!launched&&(start<=0||run.lift<=0))run.pickup_kind='';
  else if(!run.pickup_kind){
   run.pickup_index=Math.ceil(run.pickup_index/3)*3;run.pickup_kind=c.sequence[run.pickup_index%c.sequence.length];run.pickup_distance=run.distance+travelled+c.ahead;run.pickup_height=Math.max(25,q(run.lift*10+c.offsets[0]));run.pickup_age=0;effect.pickup_spawned=run.pickup_kind;
  }
  return travelled;
 }
 function preview(run,kind,seconds=0,timed=true){
  if(run.phase!=='flying')return null;
  const c=pack().balance,b=c.cards[kind],frame=project(run,kind,seconds),maneuver=turn(kind,seconds,timed),candidate=clone(run);
  candidate.warmth=frame.glide.warmth;candidate.full_shield=frame.glide.full_shield;candidate.lift=q(frame.lift+frame.glide.fan_remaining+b.boost*(candidate.warmth?c.pickups.warm_gain:1)+(frame.lift>0?maneuver.lift:0));
  const e={glide_events:frame.glide.events,glide_seconds:seconds,maneuver_span:c.base_metres+frame.glide.metres+b.bonus+(frame.lift>0?maneuver.metres:0)};
  if(run.gust_streak===c.wind_pickup.chain&&maneuver.aligned)e.wind_metres=c.wind_pickup.metres;
  resolveCourse(candidate,frame,e.maneuver_span,kind,3,e,timed);
  return {turn:maneuver,path:e.flight_path||[],events:e.route_events||[],hits:e.chain_hits||0};
 }
 function airborne(game,rating,kind,mode='distance',seconds=0,launched=false,timed=true){
  if(![1,2,3,4].includes(rating)||!['new','learning','review','overdue'].includes(kind)||!['distance','journey'].includes(mode)||typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<0)throw new Error('Invalid review');
  const state=clone(game),p=pack(),b=p.balance;let run=state[mode];const new_run=run.phase!=='flying';
  if(new_run){const level=run.phase==='level_clear'?run.level+1:run.phase==='journey_clear'?0:run.level;run=fresh(mode,level,run.run_id+1);state[mode]=run;}
  const rule=b.cards[kind],frame=project(run,kind,seconds),before=run.lift;run.warmth=frame.glide.warmth;run.full_shield=frame.glide.full_shield;let boost=q(rule.boost*(run.warmth&&!launched?b.pickups.warm_gain:1));
  const effect={mode,pose:'glide',kind:'neutral',rocket_used:false,finished:false,new_run,lift_before:before,card_kind:kind,glide_seconds:seconds,fall:frame.fall,rise:0,lift_at_rating:frame.lift};
  effect.glide_events=frame.glide.events;effect.glide_metres=frame.glide.metres;run.lift=q(frame.lift+frame.glide.fan_remaining);let travelled=b.base_metres+frame.glide.metres,earned=0;state.reviews++;run.reviews++;
  if(rating!==1){
   if(!launched&&frame.lift>0){const aim=turn(kind,seconds,timed);boost=q(boost+aim.lift);travelled+=aim.metres;Object.assign(effect,{maneuver:aim.aligned?'swoop':'glide',turn_aligned:aim.aligned,assisted:!timed});}
   earned=rule.seeds;travelled+=rule.bonus;run.lift=q(run.lift+boost);run.streak++;
   const net=q(Math.abs(run.lift-before)),sign=run.lift>=before?'+':'−';effect.rise=boost;
   Object.assign(effect,{pose:'flap',kind:'success',message:`↓${metres(frame.fall)} m glide · ↑${metres(boost)} m boost · net ${sign}${metres(net)} m`});
   if(run.streak%10===0){run.bubble=true;Object.assign(effect,{pose:'shield',message:`↑${metres(boost)} m · Bubble softens your next dip`});}
  }else{
   const guarded=frame.raw_penalty>0&&run.full_shield,cushioned=frame.raw_penalty>0&&run.bubble&&!guarded;run.lift=q(Math.max(0,run.lift-frame.miss_penalty));
   if(guarded){run.full_shield=false;Object.assign(effect,{pose:'shield',shield_used:true,message:'Full shield caught the fall · streak kept'});}
   else if(cushioned){run.bubble=false;Object.assign(effect,{pose:'shield',message:`Bubble softened dip · −${metres(frame.miss_penalty)} m · streak kept`});}
   else{if(['review','overdue'].includes(kind))run.streak=0;Object.assign(effect,{pose:kind==='new'?'shield':'wobble',message:kind==='new'?'New-card shield · keep practising · streak kept':kind==='learning'?`Learning dip · −${metres(frame.miss_penalty)} m · streak kept`:`−${metres(frame.miss_penalty)} m dip · find the next gust`});}
  }
  effect.maneuver_span=travelled;
  const pickup=b.wind_pickup,waitingPickup=run.gust_streak===pickup.chain;
  if(rating===1){run.gust_streak=0;if(waitingPickup)effect.gust_event='missed';}
  else if(waitingPickup){run.gust_streak=frame.lift>0?1:0;effect.gust_event='missed';if(effect.turn_aligned&&frame.lift>0)effect.wind_metres=pickup.metres;}
  else{run.gust_streak=frame.lift>0?run.gust_streak+1:0;if(run.gust_streak===pickup.chain)effect.gust_event='appeared';}
  if(!launched)run.warmth=Math.max(0,run.warmth-1);travelled=resolveCourse(run,frame,travelled,kind,rating,effect,timed,launched);run.lift=q(run.lift);
  run.peak_lift=Math.max(run.peak_lift,run.lift);
  const previous=Math.floor(run.distance/500);run.distance+=travelled;state.total_distance+=travelled;state.seeds+=earned;
  if(mode==='distance'&&Math.floor(run.distance/500)>previous)effect.milestone=Math.floor(run.distance/500)*500;
  Object.assign(effect,{distance_earned:travelled,seeds_earned:earned,lift_after:run.lift});
  if(mode==='journey'&&run.reviews>=p.levels[run.level].reviews){
   state.completed_stops=Math.max(state.completed_stops,run.level+1);run.phase=run.level===p.levels.length-1?'journey_clear':'level_clear';if(run.phase==='journey_clear')state.journeys_completed++;
   Object.assign(effect,{pose:'celebrate',kind:'delivery',finished:true,delivery:run.level+1,message:run.phase==='journey_clear'?'Journey complete! The letters found their way.':`Letter delivered · ${p.levels[run.level].name} is lit`});
  }else if(run.lift<=0||frame.lift<=0){
   run.lift=0;
   if(run.rockets>0&&rating===1){run.phase='grounded';Object.assign(effect,{pose:'gear',kind:'grounded',message:'Jetpack ready · recall a card to relaunch'});}
   else if(run.rockets>0){run.rockets--;run.lift=b.initial_lift;Object.assign(effect,{pose:'rescue',rocket_used:true,message:`Rocket rescue! ${run.rockets} remaining`});}
   else{if(mode==='distance')end(state,run,'rockets');else{run.phase='defeat';run.end_reason='rockets';}run.phase='landed';Object.assign(effect,{pose:'celebrate',kind:'finish',finished:true,message:'Safe landing · recall a card to reveal your score'});}
  }
  if(run.phase!=='flying')run.pickup_kind='';
  effect.lift_after=run.lift;if(!launched&&effect.kind==='success'){const net=q(Math.abs(run.lift-before)),sign=run.lift>=before?'+':'−',wind=effect.gust_event==='collected'?'Wind rush · ':'';effect.message=`${wind}↓${metres(frame.fall)} m glide · ↑${metres(boost)} m boost · net ${sign}${metres(net)} m`;}return [state,effect];
 }
 function review(game,rating,kind,mode='distance',seconds=0,timed=true){
  if(typeof timed!=='boolean')throw new Error('Invalid timing mode');
  if(![1,2,3,4].includes(rating)||!['new','learning','review','overdue'].includes(kind)||!['distance','journey'].includes(mode)||typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<0)throw new Error('Invalid review');
  let state=clone(game),effect;const b=pack().balance,bosses=pack().bosses;
  if(pack().rules_version>=17)singleLife(state);
  let run=state[mode];const new_run=['finished','level_clear','journey_clear','defeat'].includes(run.phase);
  if(run.phase==='landed'){state.reviews++;const earned=rating!==1?b.cards[kind].seeds:0;state.seeds+=earned;if(rating!==1)run.phase=mode==='distance'?'finished':'defeat';return [state,{mode,pose:'celebrate',kind:rating!==1?'score':'waiting',new_run:false,rocket_used:false,finished:true,seeds_earned:earned,message:rating!==1?'Your flight score is ready':'Pip is safe · recall a card to see your score'}];}
  if(new_run&&rating===1){state.reviews++;return [state,{mode,pose:'celebrate',kind:'waiting',new_run:false,rocket_used:false,finished:true,message:'Recall a card to return to the launchpad'}];}
  if(new_run){const previous=run,level=run.phase==='level_clear'?run.level+1:run.phase==='journey_clear'?0:run.level;run=fresh(mode,level,run.run_id+1);
   if(mode==='journey'&&(previous.phase==='level_clear'||previous.phase==='journey_clear'&&previous.boss))for(const k of ['boss','boss_combo','boss_hits','dragon_defeated','alien_defeated'])run[k]=previous[k];if(mode==='journey'&&previous.phase==='level_clear')run.gust_streak=previous.gust_streak;
   if(mode==='journey'&&previous.phase==='level_clear')for(const key of ['warmth','full_shield','pickup_cards','pickup_index'])run[key]=previous[key];
   state[mode]=run;state.reviews++;run.reviews++;state.seeds+=b.cards[kind].seeds;return [state,{mode,pose:'prepare',kind:'ready',new_run:true,rocket_used:false,finished:false,distance_earned:0,seeds_earned:b.cards[kind].seeds,message:'Launchpad ready · your next recall launches Pip'}];}
  run.rockets=Math.min(run.rockets,2);
  const active_boss=run.boss;
  if(['ready','grounded'].includes(run.phase)){
   const ready=run.phase==='ready';
   if(rating===1){run.gust_streak=0;state.reviews++;run.reviews++;if(['review','overdue'].includes(kind))run.streak=0;
    effect={mode,pose:ready?'ready':'gear',kind:'waiting',rocket_used:false,finished:false,new_run,first_launch:false,lift_before:0,card_kind:kind,glide_seconds:seconds,fall:0,rise:0,lift_at_rating:0,distance_earned:0,seeds_earned:0,lift_after:0,message:ready?'First recall launches Pip':'Jetpack ready · recall a card to relaunch'};
   }else{
    if(!ready&&run.rockets<=0)throw new Error('A grounded flight needs a rescue');if(!ready)run.rockets--;
    run.phase='flying';run.lift=b.initial_lift-b.cards[kind].boost;
    [state,effect]=airborne(state,rating,kind,mode,0,true,timed);run=state[mode];
    Object.assign(effect,{new_run,first_launch:ready,rocket_used:!ready,lift_before:0,lift_at_rating:0,glide_seconds:seconds,fall:0,rise:b.initial_lift});
    if(!effect.finished)Object.assign(effect,{pose:ready?'launch':'rescue',message:ready?'Takeoff! Your first recall lit the rocket':`Jetpack rescue! ${run.rockets} rockets remaining`});
   }
  }else{[state,effect]=airborne(state,rating,kind,mode,seconds,false,timed);run=state[mode];}
  if(active_boss){const spec=bosses[active_boss];
   if(rating===1){run.boss_combo=0;Object.assign(effect,{boss_event:'strike',boss_name:active_boss});if(run.phase==='flying')effect.message=kind==='new'?'New-card shield · combo reset':`${spec.name} struck · combo reset`;}
   else{run.boss_combo+=bosses.recall_charge?.[kind]??1;if(run.boss_combo>=spec.combo){run.boss_combo=0;run.boss_hits++;Object.assign(effect,{boss_event:'hit',boss_name:active_boss,message:`Hit! ${spec.name} · ${run.boss_hits} / ${spec.hits}`});
    if(run.boss_hits>=spec.hits){run[active_boss+'_defeated']=true;state[active_boss+'_wins']++;run.boss='';run.boss_hits=0;if(state[active_boss+'_wins']===1)effect.wardrobe_unlock=active_boss==='dragon'?'dragon':'star';Object.assign(effect,{boss_event:'victory',message:`${spec.name} defeated! A new stamp for your post`});}
   }}
  }else if(run.phase==='flying'){
   const route=run.distance+(mode==='journey'?[0,2000,4500,7500][run.level]:0);
   const boss=!run.alien_defeated&&run.lift*10>=bosses.alien.height?'alien':!run.dragon_defeated&&route>=bosses.dragon.distance?'dragon':'';
   if(boss){run.boss=boss;run.boss_combo=run.boss_hits=0;Object.assign(effect,{boss_event:'appeared',boss_name:boss,message:`${bosses[boss].name} ahead · fill the hit meter`});}
  }
  return [state,effect];
 }
 function restart(game,mode){const state=clone(game);if(pack().rules_version>=17)singleLife(state);const run=state[mode];if(mode==='distance'&&run.distance&&run.phase!=='finished')end(state,run,'restart');
  const level=run.phase==='level_clear'?run.level+1:run.phase==='journey_clear'?0:run.level;state[mode]=fresh(mode,level,run.run_id+1);
  return [state,{mode,pose:'prepare',kind:'restart',message:'Launchpad ready · your first recall launches Pip'}];
 }
 window.SkyRules={fresh,initial,review,finish,project,restart,turn,targets,preview,heightAt,glide};
})();
