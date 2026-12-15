/* UI adapter. Anki uses Python's journal; the sample preview uses parity-tested rules. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id),demo=new URLSearchParams(location.search).get('demo')==='1';
  let state=null,initialized=false,pack,names,items,letters,lastEffect=0,pose='glide',lastView='flight',selectedLetter=0;
  let lastMapKey='',lastWardrobeKey='',renderedMode=null,dismissedBatch=0,poseTimeout,feedback='Your first little gust is waiting.';
  const format=n=>Number(n).toLocaleString();
  function text(id,value){const node=$(id);if(node&&node.textContent!==String(value))node.textContent=String(value);}
  function send(action,value){
    if(!state)return;
    if(action==='dismiss-unlock'){dismissedUnlock=unlockKey;$('wardrobe-unlock').hidden=true;return;}
    if(action==='equip'&&value===unlockKey){dismissedUnlock=unlockKey;$('wardrobe-unlock').hidden=true;}
    if(action==='continue'||action==='rest'){
      dismissedBatch=Math.floor(state.session_reviews/25);
      if(action==='continue'&&state.paused||action==='rest'&&!state.paused)send('pause');
      $('rest-note').hidden=true;return;
    }
    if(demo)demoCommand(action,value);
    else if(typeof pycmd==='function')pycmd('pip:'+JSON.stringify({action,value}));
  }
  let milestoneTimeout,supportKey='',unlockKey='',dismissedUnlock='',glideKey='';
  let glideSounds=new Set();
  function effect(value){
    if(!value||value.serial===lastEffect)return;
    $('milestone').hidden=true;clearTimeout(milestoneTimeout);
    if(value.milestone&&value.mode===state.mode&&state.flight.phase==='flying'){
      text('milestone',`${format(value.milestone)} m travelled · Look how far you’ve flown!`);$('milestone').hidden=false;
      milestoneTimeout=setTimeout(()=>$('milestone').hidden=true,2200);
    }
    const audioValue={...value};
    if(value.glide_events?.length){const active=(value.route_events||[]).filter(e=>e.collected&&!e.during_glide);audioValue.chain_hits=active.length;if(!active.length)delete audioValue.pickup_event;}
    SkyAudio.effect(audioValue);
    lastEffect=value.serial;pose=value.pose||'glide';
    feedback=state.flight.phase==='landed'?'Safe landing':value.message||feedback;
    if(value.gust_event==='appeared')feedback='Wind charged · line up the next course pickup';if(value.gust_event==='missed')feedback+=' · wind pickup missed';if(value.distance_earned>0)feedback=`+${format(value.distance_earned)} m forward · ${feedback}`;
    if(value.pickup_event==='collected')feedback+=' · '+({lantern:'Lantern warmth · next 2 cards',fan:'+30 m · fan gust',shield:'Full shield ready'}[value.pickup_type]);
    else if(value.pickup_event==='missed')feedback+=' · pickup passed by';
    if(value.chain_hits)feedback+=` · ${value.chain_hits} pickup${value.chain_hits===1?'':'s'} chained`;
    if(value.turn_aligned)feedback+=' · '+(value.assisted?'assisted turn':'timed swoop');
    if(value.shield_used)feedback+=' · full shield protected your height';
    clearTimeout(poseTimeout);poseTimeout=setTimeout(()=>{pose='glide';renderActor();},value.flight_path?2200:value.rocket_used||value.first_launch?1500:850);
  }
  function renderActor(projected){if(state&&initialized)SkyFlight.update(state,pose,projected);}
  function celebration(f){
    const landed=f.phase==='landed';
    const ended=['finished','level_clear','journey_clear','defeat'].includes(f.phase);
    $('celebration').hidden=!ended;
    $('landing-prompt').hidden=!landed;
    $('scene-wrap').classList.toggle('has-celebration',ended);
    $('scene-wrap').classList.toggle('has-landing',landed);
    $('flight-view').classList.toggle('is-ended',ended);
    if(!ended){text('final-score','');text('personal-best','');return;}
    let title='Great job!',score=`${format(f.distance)} m`,note='Recall to return to the launchpad. The following recall launches Pip.';
    if(state.mode==='journey'){
      title=f.phase==='defeat'?'Good effort!':f.phase==='journey_clear'?'Journey complete!':'Delivered!';
      score=f.phase==='defeat'?`${format(f.distance)} m flown`:pack.levels[f.level].name;
      note=f.phase==='defeat'?'Recall to return to the launchpad and retry.':f.phase==='journey_clear'?'Recall to prepare a fresh tour.':'Recall to prepare the next delivery.';
    }
    text('celebration-title',title);text('final-score',score);text('next-flight',note);
    text('personal-best',state.mode==='distance'?(f.new_best?'A new personal best!':`Personal best · ${format(state.best_distance)} m`):f.phase==='defeat'?'Your seeds and earlier letters are safe.':'A letter is waiting in Route.');
    $('celebration').classList.toggle('is-retry',f.phase==='defeat');
  }
  function update(value){
    if(!initialized){state=value;return;}
    const theme=value.theme|| (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
    if(document.documentElement.dataset.theme!==theme)document.documentElement.dataset.theme=theme;
    const switched=renderedMode!==null&&renderedMode!==value.mode;
    renderedMode=value.mode;
    if(switched)$('milestone').hidden=true;
    state=value;SkyAudio.sync(state);effect(value.effect);
    const f=state.flight,journey=state.mode==='journey',level=pack.levels[f.level],completed=state.completed_stops;
    if(switched)feedback=journey?`Journey resumed · ${f.reviews} / ${level.reviews} cards`:`Distance resumed · ${format(f.distance)} m`;
    const reducedMotion=SkyMotion.reduced(state.settings);
    $('motion-shortcut').hidden=!reducedMotion;
    $('sky-post').className=(reducedMotion?'reduced-motion ':'')+((state.paused||state.audio_hold||state.card_audio||(state.blocked&&state.blocked!=='Enjoy the celebration')||state.side!=='question'||!state.active)?'motion-held ':'')+(state.equipped||[]).map(k=>'wear-'+k).join(' ');
    for(const mode of ['distance','journey'])$('mode-'+mode).setAttribute('aria-pressed',state.mode===mode);
    $('finish-button').hidden=journey;$('finish-button').disabled=journey||!['flying','grounded'].includes(f.phase)||f.reviews===0;
    text('mode-label',journey?`DELIVERY ${f.level+1} OF 4`:'2 ROCKETS · 3 LIVES');
    text('destination-name',journey?level.name:SkyWorld.at(SkyWorld.route(state)).name);
    text('seed-count',format(state.seeds));text('distance',format(f.distance));text('streak',f.streak);text('rocket-count',f.rockets);
    $('rocket-counter').setAttribute('aria-label',`${f.rockets} rescue rockets remaining; recall to relaunch`);
    const frame=SkyRules.project(f,state.card_kind,f.phase==='flying'?(state.glide_seconds||0):0);
    const drift=frame.glide,liveWarmth=drift?.warmth??f.warmth,liveShield=drift?.full_shield??f.full_shield;
    const contactKey=state.mode+':'+f.run_id+':'+state.card_token;
    if(contactKey!==glideKey){glideKey=contactKey;glideSounds=new Set();}
    for(const caught of drift?.events||[]){if(!glideSounds.has(caught.id)){glideSounds.add(caught.id);SkyAudio.effect({serial:'glide:'+contactKey+':'+caught.id,mode:state.mode,kind:'pickup',pickup_event:'collected',pickup_type:caught.kind});}}
    const height=Math.ceil(SkyFlight.height(state)??frame.lift*10),peak=Math.max(f.peak_lift??100,f.lift)*10;
    const scale=Math.max(1000,Math.ceil(peak/1000)*1000);
    text('altitude',format(height));$('altimeter').setAttribute('aria-valuenow',height);
    $('altimeter').setAttribute('aria-valuemax',scale);
    $('altimeter').setAttribute('aria-valuetext',`${height} metres above ground`);
    text('altitude-scale',`Peak ${format(peak)} m`);$('altitude-scale').title=`View scale 0–${format(scale)} m`;
    const critical=f.phase==='flying'&&frame.raw_penalty>0&&frame.miss_penalty>=frame.lift;
    $('ground-warning').hidden=!critical&&height>0;
    text('ground-warning',height===0?(f.phase==='landed'?'Safe landing':'Recall to launch'):f.rockets>0?'Next miss: rescue':'Next miss: landing');
    $('altimeter').classList.toggle('low-altitude',height<=200||critical);
    $('altitude-fill').style.transform=`scaleY(${height/scale})`;
    text('lift-value',`${format(Math.round(peak))} m`);$('lift-fill').style.width=(height/scale*100)+'%';
    const meter=$('lift-fill').parentElement;meter.setAttribute('aria-valuemax',scale);meter.setAttribute('aria-valuenow',height);
    const timerOn=state.settings.timer,seconds=Math.ceil(Math.max(0,state.remaining));
    text('seconds',timerOn?(state.timed_out?'↟':seconds):'∞');
    text('timer-label',state.overview?'READY':['landed','finished','defeat','level_clear','journey_clear'].includes(f.phase)?'RESTING':!timerOn?'UNTIMED':state.side!=='question'?'HOVERING':state.blocked?'WAITING':'SECONDS');
    $('timer-dial').classList.toggle('untimed',!timerOn);
    $('timer-dial').style.setProperty('--progress',(timerOn?(1-state.descent_progress)*100:100)+'%');
    $('timer-dial').setAttribute('aria-label',timerOn?`${seconds} seconds remaining; ${state.side==='question'?'question':'answer revealed'}`:'Untimed flight');
    text('pause-button',state.paused?'▶ Resume':'Ⅱ Pause');text('timer-button',timerOn?'◷ Timer on':'◷ Untimed');
    $('pause-button').setAttribute('aria-pressed',state.paused);$('timer-button').setAttribute('aria-pressed',timerOn);
    $('more-button').disabled=state.side!=='question'||!timerOn;
    $('shield-label').hidden=state.card_kind==='review'&&!f.bubble&&!liveShield;
    text('shield-label',liveShield?'✧ Full shield · next fall blocked':f.bubble?'◇ Bubble · softer next dip':state.card_kind==='new'?'◇ New · practice shield':state.card_kind==='overdue'?`◇ Comeback · ${state.overdue_days||60}d overdue`:'◇ Learning · softer misses');
    const post=SkyMotion.nextPost(f.distance);
    text('route-label',journey?`${f.reviews} / ${level.reviews} cards to delivery`:`${format(post.remaining)} m to the ${format(post.next)} m post`);
    $('route-label').title=journey?'Every rated card advances the delivery.':`Personal best: ${format(state.best_distance)} m`;
    text('card-count',`${f.reviews} card${f.reviews===1?'':'s'}`);
    const audioOn=(state.settings.sound||state.settings.music)&&!state.settings.audio_muted;
    text('audio-button',audioOn?'♪':'♪̸');$('audio-button').setAttribute('aria-pressed',String(!audioOn));$('audio-button').setAttribute('aria-label',audioOn?'Mute game audio':state.settings.sound||state.settings.music?'Unmute game audio':'Enable game audio');$('audio-button').title=$('audio-button').getAttribute('aria-label');
    text('audio-status',state.settings.audio_muted?'Game audio is muted. Use the speaker button to unmute.':state.card_audio?'Game audio waits while the card is speaking.':'Original music and sounds, available offline.');
    const links=state.creator_links||[],linkKey=JSON.stringify(links);$('creator-support').hidden=!links.length;if(supportKey!==linkKey){supportKey=linkKey;$('creator-buttons').textContent='';links.forEach(link=>{const button=document.createElement('button');button.type='button';button.dataset.action='support';button.dataset.value=link.id;button.textContent=link.label;$('creator-buttons').appendChild(button);});}
    $('audio-preview').disabled=!state.settings.sound||state.settings.audio_muted;

    $('route-fill').style.width=(journey?Math.min(1,f.reviews/level.reviews):post.progress/100)*100+'%';
    const batch=Math.floor((state.session_reviews||0)/25);
    $('rest-note').hidden=!(batch>dismissedBatch);
    text('feedback',drift?.events.length?`Glide catch · ${drift.events.map(e=>({fan:'fan lift',lantern:'lantern warmth',shield:'full shield'}[e.kind])).join(' + ')} · +${drift.metres} m on rating`:feedback);
    text('scene-caption',state.paused?'A little pause. Your reviews still count.':state.blocked&&state.side==='question'?state.blocked+'.':state.side!=='question'?(state.timed_out?'A leaf catches Pip. You still choose the rating.':'Hovering while you check your answer.'):state.card_kind==='overdue'?'Comeback bonus: gentler glide, softer dips and double seeds.':state.card_kind==='new'?'New cards: gentle glide; your shield covers misses.':!timerOn?'Glide at your pace. The next post is up ahead.':'A recall brings the next upward gust.');
    text('microcopy',state.paused?'Paused flight. Rate normally; rewards stay saved.':'Hard, Good and Easy earn the same reward.');
    if(state.overview)text('scene-caption','Your flight is saved. Start studying when you’re ready.');
    if(['ready','grounded'].includes(f.phase)){
      text('scene-caption',f.phase==='ready'?'Pip is ready. Recall a card to launch.':'Jetpack equipped. Recall a card to use one rocket.');
      if(!state.effect)text('feedback','Your first recall launches Pip.');
    }
    const world=SkyWorld.palette(SkyWorld.route(state),height,theme);
    text('territory-label',`${world.name} · ${world.zone}`);
    $('scene-wrap').style.setProperty('--sky-ink',world.ink);
    $('boss-hud').hidden=!f.boss;
    $('scene-wrap').classList.toggle('has-boss',!!f.boss);
    if(f.boss){const boss=pack.bosses[f.boss];text('boss-title',boss.name);text('boss-hits',`${f.boss_hits} / ${boss.hits} hits · ${f.boss_combo} / ${boss.combo} charge`);const charge=pack.bosses.recall_charge[state.card_kind],needed=Math.ceil(Math.max(0,boss.combo-f.boss_combo)/charge);text('boss-combo',`${needed} ${state.card_kind==='overdue'?'comeback':state.card_kind==='learning'?'learning':state.card_kind} recall${needed===1?'':'s'} to hit`);text('boss-rule',`Recall +${charge} · Again resets charge`);$('boss-combo-fill').style.width=(f.boss_combo/boss.combo*100)+'%';}
    const windWaiting=f.gust_streak===pack.balance.wind_pickup.chain&&f.phase==='flying',windLeft=Math.max(0,pack.balance.wind_pickup.seconds-(state.glide_seconds||0));
    $('gust-cue').hidden=!windWaiting;$('scene-wrap').classList.toggle('has-gust',windWaiting);
    text('gust-cue',pack.rules_version>=15?'Wind charged · catch a course pickup for +100 m':frame.lift<=0?'Wind out of reach · recall to relaunch':windLeft<=0?'Wind slipped past · keep gliding':state.paused||state.blocked?'Wind pickup · waiting for you':!timerOn?'Wind pickup · recall to catch':`Wind pickup · ${Math.ceil(windLeft)}s · recall to catch`);
    $('buff-status').hidden=!liveWarmth;text('buff-status',`◈ ${'▣'.repeat(liveWarmth||0)} Warmth · ${liveWarmth||0} cards`);
    const aim=SkyRules.preview(f,state.card_kind,state.glide_seconds||0,state.turn_timed??timerOn);
    const turn=aim?.turn;
    $('maneuver-cue').hidden=!aim||state.view!=='flight';
    if(aim){const elapsed=state.glide_seconds||0,holding=state.paused||state.blocked;
      text('maneuver-cue',holding?'Slow glide paused':state.side!=='question'?'Turn locked · rate your recall honestly':!timerOn?'Assisted turn · recall to follow the arc':turn.aligned?`Turn window · reveal when ready · ${aim.hits} pickup${aim.hits===1?'':'s'} in reach`:elapsed<turn.start?`Line up · turn window in ${(turn.start-elapsed).toFixed(1)}s`:'Window passed · a recall still gives a boost');
      if(matchMedia('(max-height:470px)').matches)text('maneuver-cue',holding?'Glide paused':state.side!=='question'?'Turn locked · rate honestly':!timerOn?`Assisted turn · ${aim.hits} in reach`:turn.aligned?`Turn now · ${aim.hits} in reach`:elapsed<turn.start?`Line up · ${(turn.start-elapsed).toFixed(1)}s`:'Keep gliding · recall for lift');
      $('maneuver-cue').classList.toggle('is-aligned',turn.aligned);
      $('maneuver-cue').title='Timing locks when you reveal the answer. Your normal Anki rating decides recall. Pauses and card audio hold the window.';
    }
    const target=f.phase==='flying'?SkyRules.targets(f).find(n=>!drift?.events.some(e=>e.id===n.id)):null;$('pickup-hint').hidden=!target;$('scene-wrap').classList.toggle('has-pickup',!!target);
    if(target){const delta=Math.round(target.height-height),ahead=Math.max(0,Math.round(target.distance-f.distance));text('pickup-hint',`${{lantern:'Lantern',fan:'Fan',shield:'Shield'}[target.kind]} ${delta>=0?'↑':'↓'} ${Math.abs(delta)} m · ${ahead} m ahead`);}
    const reward=state.effect?.mode===state.mode?state.effect?.wardrobe_unlock:null;unlockKey=reward||'';
    $('wardrobe-unlock').hidden=!reward||!state.unlocked.includes(reward)||dismissedUnlock===reward||state.view!=='flight';
    $('scene-wrap').classList.toggle('has-unlock',!$('wardrobe-unlock').hidden);
    if(reward){text('unlock-text',`Added to Wardrobe · ${items.find(i=>i.key===reward)?.name||''}`);$('unlock-equip').dataset.value=reward;}
    text('encounter-stamps',`Dragon stamps: ${state.game?.dragon_wins||0} · Alien stamps: ${state.game?.alien_wins||0}`);
    celebration(f);
    if(!state.active || state.view!=='flight')$('boss-gift').hidden=true;
    const view=state.view||'flight',enteredRoute=view==='route'&&lastView!=='route';
    if(enteredRoute){const waiting=Array.from({length:completed+1},(_,i)=>i).filter(i=>!state.letters_read.includes(i));if(waiting.length)selectedLetter=waiting[waiting.length-1];}
    lastView=view;
    for(const key of ['flight','route','wardrobe','settings'])$(key+'-view').hidden=key!==view;
    for(const tab of document.querySelectorAll('.tabs button')){if(tab.dataset.value===view)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');}
    $('unread').hidden=!Array.from({length:completed+1},(_,i)=>i).some(i=>!state.letters_read.includes(i));
    text('route-hint',journey?'Every rated card carries the letter closer.':'Deliver these letters in Journey mode. Switch modes above whenever you like.');
    renderActor({glide:drift,aim});
    if(view==='route')renderRoute();
    if(enteredRoute)setTimeout(()=>{if(state.view==='route'&&!state.letters_read.includes(selectedLetter))send('letter',selectedLetter);},0);
    if(view==='wardrobe')renderWardrobe();
    if(view==='settings'){
      for(const [id,key] of [['setting-timer','timer'],['setting-sound','sound'],['setting-music','music']])$(id).checked=state.settings[key];
      $('setting-motion').value=state.settings.reduced_motion?'reduced':state.settings.full_motion?'full':'system';
      text('motion-status',state.settings.reduced_motion?'Reduced motion is active for Pip.':reducedMotion?'Reduced motion is active because Pip follows your system. Choose Full animation to change Pip only.':'Flight animations are active.');
      for(const key of ['sound_volume','music_volume']){const id=key.replace('_','-');if(document.activeElement!==$('setting-'+id))$('setting-'+id).value=state.settings[key]??(key==='sound_volume'?35:18);text(id+'-value',`${state.settings[key]??(key==='sound_volume'?35:18)}%`);}
      if(document.activeElement!==$('setting-seconds'))$('setting-seconds').value=state.settings.seconds;
    }
  }
  function renderRoute(){
    const completed=state.completed_stops,current=state.mode==='journey'?state.flight.level+1:completed,key=[completed,current,state.letters_read.join(',')].join(':');
    if(key!==lastMapKey){
      lastMapKey=key;
      $('route-map').innerHTML=names.map((name,i)=>`<button class="route-stop ${i>completed?'locked':i===current?'current':''}" data-letter="${i}" ${i>completed?'disabled':''}>${SkyArt.islandSvg(i)}<span><span class="stop-title">${name}</span><small>${i===0?'THE FIRST LETTER':`${pack.levels[i-1].reviews} CARDS · ${pack.levels[i-1].rockets} RESCUES`}</small></span><span class="stop-seal">${i>completed?'⌑':state.letters_read.includes(i)?'✓':'✉'}</span></button>`).join('');
      selectedLetter=Math.min(selectedLetter,completed);
    }
    showLetter(selectedLetter);
  }
  function showLetter(index){const letter=letters[index];if(!letter)return;selectedLetter=index;text('letter-from',letter.from);text('letter-title',letter.title);text('letter-text',letter.text);}
  function renderWardrobe(){
    const key=state.unlocked.join(',')+':'+state.equipped.join(',');if(key===lastWardrobeKey)return;lastWardrobeKey=key;
    $('wardrobe-pip').innerHTML=SkyArt.pipSvg();
    $('wardrobe-items').innerHTML=items.map(item=>{const unlocked=state.unlocked.includes(item.key),equipped=state.equipped.includes(item.key);return `<button class="wardrobe-item" data-action="equip" data-value="${item.key}" ${!unlocked?'disabled':''}>${SkyArt.cosmetic(item.key)}<span><h2>${item.name}</h2><p>${item.detail}${item.key==='dragon'?'<br>Breathes fire in combat.':item.key==='star'?'<br>Fires a laser in combat.':''}<br>${item.boss?`Defeat the ${item.boss==='dragon'?'Poststorm Dragon':'Star Courier Alien'}`:`${format(item.cost)} lifetime seeds`}</p></span><span class="equip-state">${!unlocked?'Locked':equipped?'Wearing ✓':'Wear'}</span></button>`;}).join('');
  }
  async function init(){
    try{
      await Promise.all([SkyContent.ready,SkyArt.ready]);pack=SkyContent.data;items=pack.cosmetics;letters=pack.letters;names=['Home',...pack.levels.map(l=>l.name)];
      $('scene').innerHTML=SkyArt.scene();$('celebration-pip').innerHTML=SkyArt.pipSvg();initialized=true;
      document.addEventListener('click',e=>{
        const letter=e.target.closest('[data-letter]');if(letter&&!letter.disabled){const n=Number(letter.dataset.letter);showLetter(n);send('letter',n);return;}
        const button=e.target.closest('button[data-action]');
        if(!button||button.disabled)return;
        const action=button.dataset.action;
        if(action==='audio-preview'){SkyAudio.preview();return;}
        if(action==='audio'){
          const {sound,music,audio_muted}=state.settings;
          if((!sound&&!music)||(audio_muted&&music))SkyAudio.unlock();
          else if(!audio_muted)SkyAudio.stop();
        }
        send(action,button.dataset.value);
      });
      SkyMotion.systemMotion?.addEventListener('change',()=>{if(state)update(state);});
      document.addEventListener('change',e=>{
        const key=e.target.dataset.setting;if(!key)return;
        if(key==='motion'){
          const motion=e.target.value;
          send('settings',{reduced_motion:motion==='reduced',full_motion:motion==='full'});
          return;
        }
        const value=e.target.type==='checkbox'?e.target.checked:Number(e.target.value);
        if(['sound_volume','music_volume'].includes(key)&&(!Number.isInteger(value)||value<0||value>100))return;
        if(key==='seconds'&&(!Number.isInteger(value)||value<3||value>120)){e.target.value=state.settings.seconds;return;}
        send('settings',{[key]:value});
      });
      if(demo)startDemo();else{if(state)update(state);let attempts=0;const ready=setInterval(()=>{if(typeof pycmd==='function'){clearInterval(ready);send('ready');}else if(++attempts>100)clearInterval(ready);},50);}
    }catch(error){$('scene').textContent='The sky could not load. Your Anki cards are still available.';console.error(error);}
  }
  // Sample-card adapter. The add-on itself never accepts demo messages.
  let journal,ui,nextId=1,nextEffect=1,lastTick=performance.now(),redoIds=[];
  function replay(){
    let game=SkyRules.initial();
    const active=new Set(journal.filter(e=>e.type==='review'&&e.active).map(e=>e.id));
    for(const event of journal){
      if(event.type==='review'&&event.active)game=SkyRules.review(game,event.rating,event.card_kind,event.mode,event.glide_seconds||0,event.timed??true)[0];
      if(event.type==='restart')game=SkyRules.restart(game,event.mode)[0];
      if(event.type==='finish'&&(event.anchor===null||active.has(event.anchor)))game=SkyRules.finish(game)[0];
    }
    return game;
  }
  function demoPublish(){
    ui.game=replay();ui.flight=ui.game[ui.mode];ui.settings.mode=ui.mode;
    ui.seeds=ui.game.seeds;ui.best_distance=ui.game.best_distance;ui.completed_stops=ui.game.completed_stops;
    ui.unlocked=items.filter(i=>i.boss?ui.game[i.boss+'_wins']>0:ui.seeds>=i.cost).map(i=>i.key);ui.session_reviews=ui.game.reviews;update(ui);
    parent.postMessage({type:'pip-demo-history',canUndo:journal.some(e=>e.type==='review'&&e.active),canRedo:redoIds.length>0},location.origin);
  }
  function startDemo(){
    journal=[];ui={creator_links:SkyContent.creatorLinks||[],mode:'distance',settings:{enabled:true,timer:true,seconds:15,seconds_default_version:17,sound:false,music:false,audio_muted:false,sound_volume:35,music_volume:18,reduced_motion:false,mode:'distance'},equipped:[],letters_read:[],active:true,side:'question',card_kind:'new',paused:false,view:'flight',remaining:15,timer_total:15,descent_progress:0,glide_seconds:0,card_token:1,timed_out:false,blocked:'',effect:null};
    window.addEventListener('message',e=>{
      if(e.origin!==location.origin||e.source!==parent)return;const d=e.data;
      if(d?.type==='pip-demo-card'){if(ui.card_kind!==d.card_kind){ui.glide_seconds=0;ui.remaining=ui.settings.seconds;ui.timed_out=false;ui.side=d.side||'question';}ui.card_kind=d.card_kind;demoPublish();}
      if(d?.type==='pip-demo-reveal'){ui.side='answer';ui.turn_timed=ui.settings.timer;demoPublish();}
      if(d?.type==='pip-demo-answer'&&ui.side==='answer'&&[1,2,3,4].includes(d.rating)){
        const [,outcome]=SkyRules.review(replay(),d.rating,d.card_kind,ui.mode,Math.round(ui.glide_seconds*1000)/1000,ui.turn_timed??ui.settings.timer);
        journal.push({type:'review',id:nextId++,cid:d.cid,rating:d.rating,card_kind:d.card_kind,mode:ui.mode,glide_seconds:Math.round(ui.glide_seconds*1000)/1000,timed:ui.turn_timed??ui.settings.timer,active:true});redoIds=[];
        ui.effect={...outcome,serial:nextEffect++};ui.side='question';ui.remaining=ui.settings.seconds;ui.timer_total=ui.settings.seconds;ui.descent_progress=0;ui.glide_seconds=0;ui.timed_out=false;ui.card_token++;ui.turn_timed=undefined;
        demoPublish();parent.postMessage({type:'pip-demo-next'},location.origin);
      }
      if(d?.type==='pip-demo-undo'){
        const event=[...journal].reverse().find(e=>e.type==='review'&&e.active);
        if(event){event.active=false;redoIds.push(event.id);ui.effect={serial:nextEffect++,pose:'glide',message:'Flight updated to match your reviews'};ui.side='answer';ui.descent_progress=0;ui.glide_seconds=0;demoPublish();parent.postMessage({type:'pip-demo-undo-done',index:event.cid-1},location.origin);}
      }
      if(d?.type==='pip-demo-redo'){
        const id=redoIds.pop(),event=journal.find(e=>e.type==='review'&&e.id===id);
        if(event){event.active=true;ui.effect={serial:nextEffect++,pose:'glide',message:'Flight restored'};ui.side='question';ui.remaining=ui.settings.seconds;ui.descent_progress=0;ui.glide_seconds=0;ui.timed_out=false;ui.card_token++;demoPublish();parent.postMessage({type:'pip-demo-redo-done',index:event.cid},location.origin);}
      }
    });
    demoPublish();parent.postMessage({type:'pip-demo-ready'},location.origin);
    setInterval(()=>{
      const now=performance.now(),elapsed=(now-lastTick)/1000;lastTick=now;
      if(ui.side==='question'&&ui.settings.timer&&!ui.paused&&ui.view==='flight'&&['flying','ready','grounded'].includes(ui.flight.phase)&&!document.hidden&&elapsed<1){
        const spent=Math.min(elapsed,ui.remaining);ui.glide_seconds+=spent;
        ui.descent_progress=Math.min(1,ui.descent_progress+(1-ui.descent_progress)*Math.min(1,elapsed/Math.max(.00001,ui.remaining)));
        ui.remaining=Math.max(0,ui.remaining-spent);
        if(ui.remaining===0){ui.side='answer';ui.turn_timed=ui.settings.timer;ui.timed_out=true;parent.postMessage({type:'pip-demo-timeout'},location.origin);}
      }
      // Avoid replaying the entire preview journal for a timer tick.
      update(ui);
    },100);
  }
  function demoCommand(action,value){
    if(action==='pause')ui.paused=!ui.paused;
    if(action==='mode'&&['distance','journey'].includes(value)){ui.mode=value;ui.view='flight';}
    if(action==='view')ui.view=value;
    if(action==='support'){const link=ui.creator_links.find(e=>e.id===value);if(link)window.open(link.url,'_blank','noopener,noreferrer');}
    if(action==='audio'){if(!ui.settings.sound&&!ui.settings.music)Object.assign(ui.settings,{sound:true,music:true,audio_muted:false});else ui.settings.audio_muted=!ui.settings.audio_muted;}
    if(action==='timer')ui.settings.timer=!ui.settings.timer;
    if(action==='more'&&ui.side==='question'){ui.remaining+=10;ui.timer_total=Math.max(ui.timer_total,ui.remaining);}
    if(action==='settings'){Object.assign(ui.settings,value);if(value.seconds&&ui.side==='question'){ui.remaining=value.seconds;ui.timer_total=Math.max(ui.timer_total,value.seconds);}}
    if(action==='equip'&&ui.unlocked.includes(value)){const i=ui.equipped.indexOf(value);if(i<0)ui.equipped.push(value);else ui.equipped.splice(i,1);}
    if(action==='letter'&&!ui.letters_read.includes(value))ui.letters_read.push(value);
    if(action==='restart'){const [,outcome]=SkyRules.restart(replay(),ui.mode);journal.push({type:'restart',mode:ui.mode});ui.glide_seconds=ui.descent_progress=0;ui.view='flight';ui.effect={...outcome,serial:nextEffect++};}
    if(action==='finish'&&ui.mode==='distance'){
      const [,outcome]=SkyRules.finish(replay());
      if(outcome){ui.glide_seconds=ui.descent_progress=0;const anchor=[...journal].reverse().find(e=>e.type==='review'&&e.active&&e.mode==='distance')?.id??null;journal.push({type:'finish',anchor});ui.view='flight';ui.effect={...outcome,serial:nextEffect++};}
    }
    demoPublish();
    if(['pause','more','timer','mode','finish','restart'].includes(action)||action==='view'&&value==='flight')parent.postMessage({type:'pip-demo-focus'},location.origin);
  }
  window.SkyPost={update,send,getState:()=>state};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
