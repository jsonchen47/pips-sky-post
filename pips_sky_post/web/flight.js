/* A moving window onto a larger sky. Camera coordinates never affect rewards. */
(() => {
  "use strict";
  const WIDTH = 640, FORWARD_SCALE = 4.2, HEIGHT_SCALE = 2.5, HEIGHT_UNIT = 25, GROUND = 2530;
  const PIP_CENTER = {x: 90, y: 70}, AIM_ORIGIN = {x: 119, y: 61};
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const hash = (x, y = 0) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const cloud = (x, y, scale) => `<path transform="translate(${x} ${y}) scale(${scale})" d="m-69 12 14-20 23 2 18-20 26 7 13 23 26-2 18 19-4 8-134-4Z"/>`;
  const mountains = '<path d="m0 10 65-44 41 22 63-73 52 56 45-26 68 72 48-21 54 44 50-52 48 21 56-39 49 40 61-27 37 27v200H0Z"/>';

  class FlightView {
    constructor() {
      this.root = document.getElementById('flight-sky');
      this.host = document.getElementById('scene');
      this.actor = document.getElementById('pip-actor');
      this.body = this.actor.querySelector('.pip-body');
      this.distanceSign = this.actor.querySelector('.victory-distance');
      this.state = null;
      this.pose = 'glide';
      this.height = 760;
      this.scale = .50;
      this.camera = null;
      this.target = null;
      this.lastDistance = null;
      this.runKey = '';
      this.anchor = null;
      this.eventSerial = 0;
      this.handoffToken = null;
      this.frame = 0;
      this.lastTime = 0;
      this.travel = 0;
      this.burst = 0;
      this.rush = 0;
      this.glideKey = '';
      this.glideMetres = 0;
      this.flightTween = null;
      this.combat = null;
      this.stillCombat = null;
      this.stillCombatTimer = 0;
      this.previousBoss = "";
      this.courseCache = new Map();
      this.landingStage = null;
      this.keys = {};
      this.layers = Object.fromEntries(['far-layer', 'cloud-layer', 'distant-islands',
        'near-cloud-layer', 'near-layer', 'route-islands', 'pickup-layer', 'world-pickups',
        'fall-streams', 'ground-layer', 'best-marker', 'height-ruler', 'star-layer', 'boss-actor', 'launch-pad', 'combat-effect',
        'passing-far', 'passing-near', 'forward-streams', 'distance-posts', 'ordinary-pickup', 'gust-pickup', 'aim-path', 'course-pickups', 'landing-fireworks'].map(id => [id, document.getElementById(id)]));
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.host);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.stop();
        else if (this.state) this.update(this.state, this.pose);
      });
      this.resize();
    }

    resize() {
      const rect = this.host.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      this.height = WIDTH * rect.height / rect.width;
      this.scale = .50 * clamp(this.height / 520, .5, 1);
      this.root.setAttribute('viewBox', `0 0 ${WIDTH} ${this.height}`);
      document.getElementById('pip-size').setAttribute('transform', `scale(${this.scale})`);
      this.keys = {};
      this.gustLayoutKey = '';
      if (this.state) {
        this.target = this.goal();
        if(!this.camera)this.camera = {...this.target};
        this.draw();
        this.update(this.state,this.pose);
      }
    }

    reduced() {
      return this.state.settings.reduced_motion;
    }

    cruising() {
      return SkyMotion.canCruise(this.state, document.hidden, this.reduced());
    }

    goal() {
      const s = this.state, f = s.flight;
      const seconds=f.phase==='flying'?(s.glide_seconds||0):0;
      const distance=f.distance+Math.min(16,seconds*2)+this.drift.metres;
      const cruise = (100 - f.lift) * HEIGHT_UNIT;
      const fraction = clamp(s.descent_progress || 0, 0, 1);
      const drop=this.reduced()?0:(f.lift-this.drift.lift)*HEIGHT_UNIT;
      // Hover just above the floor until a rating commits the landing.
      const onGround=['ready','grounded','landed'].includes(f.phase);
      const pipY = onGround?2500:Math.min(GROUND - 50, cruise + drop);
      // First let Pip fall across the window; follow only near the lower third.
      const startBand = f.boss ? (this.height < 350 ? .69 : .43) : .28;
      const followBand = f.boss && this.height < 350 ? .76 : .69;
      const cameraY = onGround ? 2500-this.height*.76 : this.reduced() ? cruise - this.height * (f.boss?startBand:.36) :
        Math.max((this.anchor ?? cruise) - this.height * startBand, pipY - this.height * followBand);
      return {x: distance * FORWARD_SCALE - WIDTH * .32, y: Math.min(cameraY,GROUND-this.height*.82),
        pipX: distance * FORWARD_SCALE, pipY, cruise, distance, fraction, route:SkyWorld.route(s)};
    }

    update(state, pose, projected) {
      this.state = state;
      if(state.effect?.mode&&state.effect.mode!==state.mode)pose='glide';
      this.pose = pose;
      const drift=this.drift=projected?.glide ?? SkyRules.glide(state.flight,state.card_kind,state.flight.phase==='flying'?(state.glide_seconds||0):0);
      const outfit = (state.equipped || []).map(k => 'wear-' + k).join(' ');
      const still = this.reduced() || state.paused;
      const freshEffect = state.effect && state.effect.serial !== this.eventSerial && state.effect.mode === state.mode;
      const recalling = state.effect?.mode === state.mode && state.effect?.kind === 'success' && !state.effect.rocket_used && !state.effect.first_launch && pose !== 'glide' && !still;
      const parachute = state.flight.phase!=='landed'&&(state.card_kind === 'learning' || state.side === 'answer' && state.timed_out);
      const shield = state.flight.phase!=='landed'&&(state.card_kind === 'new' || state.flight.bubble || drift.full_shield || pose === 'shield');
      const grounded=['ready','grounded'].includes(state.flight.phase);
      const displayPose=state.flight.phase==='landed'?'glide':grounded?(this.camera&&this.camera.pipY<2480?'land':state.flight.phase==='ready'?'prepare':'gear'):pose;
      const classes = `pip-actor actor-${still && !grounded ? 'glide' : displayPose} ${outfit} ${state.flight.phase==='landed'&&this.landingStage==='touchdown'?'world-touchdown':''} ${state.flight.phase==='landed'&&this.landingStage==='resting'?'world-dance':''} ${drift.warmth?'is-warm':''} ${drift.full_shield?'full-guard':''} ${shield ? 'has-bubble' : ''} ${parachute ? 'has-parachute' : ''} ${recalling ? 'recall-success' : ''} ${state.effect?.maneuver==='swoop'&&pose!=='glide'&&!still?'maneuver-turn':''}`;
      if (freshEffect && recalling && this.actor.classList.contains('recall-success')) {
        this.actor.classList.remove('recall-success','maneuver-turn');
        this.actor.getBoundingClientRect();
      }
      if (this.actor.getAttribute('class') !== classes) this.actor.setAttribute('class', classes);
      const runKey = state.mode + ':' + state.flight.run_id + ':' + state.flight.level;
      const cruise = (100 - state.flight.lift) * HEIGHT_UNIT;
      const geometryDistance = state.flight.distance;
      const newContext = !this.camera || runKey !== this.runKey;
      const rewound=geometryDistance<this.lastDistance;
      const glideKey=runKey+':'+state.card_token;
      if(!newContext&&!rewound&&!still&&glideKey===this.glideKey&&drift.metres>this.glideMetres)this.burst=1;
      this.glideKey=glideKey;
      this.glideMetres=drift.metres;
      if (newContext || rewound || !state.active || state.overview) this.combat = null;
      if(newContext||rewound){this.travel=0;this.burst=0;this.rush=0;this.flightTween=null;this.courseCache.clear();this.layers['course-pickups'].innerHTML='';this.landingStage=null;}
      if (freshEffect) {
        this.handoffToken = state.side === 'answer' ? state.card_token : null;
        const canFight = state.active && !state.overview && !newContext && !rewound && this.previousPhase === 'flying';
        const nextCombat = canFight
          ? SkyCombat.exchange(state.effect, state.flight.boss, this.previousBoss, state.card_kind, state.equipped || []) : null;
        if (nextCombat || this.combat?.result !== 'victory' || !canFight) this.combat = nextCombat;
      }
      this.previousBoss = state.flight.boss;
      this.previousPhase = state.flight.phase;
      const landed = state.flight.phase === 'landed';
      const showsFlight = landed ? state.effect?.kind === 'finish' : ['flying','grounded'].includes(state.flight.phase);
      if(freshEffect && showsFlight && !still && this.camera && !newContext && !rewound){
        const from={distance:this.camera.pipX/FORWARD_SCALE,height:Math.max(0,(2500-this.camera.pipY)/HEIGHT_SCALE)};
        let path=state.effect.flight_path?.length?state.effect.flight_path:[{distance:geometryDistance,height:state.flight.lift*10}];
        if(!this.flightTween){
          this.flightTween={track:new SkyMotion.FlightTrack(from),events:[],boosts:[]};
          // The first sample is the timer's final point. Blend into the recall
          // arc from the displayed glide so a late paint cannot play a vertical dip first.
          if(state.effect.kind==='success'&&path.length>1&&path[0].distance>=from.distance&&path[0].distance-from.distance<=16)path=path.slice(1);
        }
        this.flightTween.track.append(path,state.flight.phase!=='flying');
        if(state.effect.kind==='success'||state.effect.rocket_used)this.flightTween.track.kick(420);
        const events=state.effect.route_events||[];
        const pickups=events.filter(event=>event.collected&&!event.during_glide);
        this.flightTween.events.push(...events);
        this.flightTween.boosts.push(...pickups.map(event=>event.distance));
        if(state.flight.phase==='landed')this.landingStage='falling';
      }
      if(this.reduced()||!['flying','grounded','landed'].includes(state.flight.phase))this.flightTween=null;
      if(this.reduced() && landed) this.landingStage = 'resting';
      this.plan=state.flight.phase==='flying'?(projected ? projected.aim : SkyRules.preview(state.flight,state.card_kind,state.glide_seconds||0,state.turn_timed??state.settings.timer)):null;
      if(freshEffect && state.effect.distance_earned>0 && !still)this.burst=state.effect.kind==='success'?1:.4;
      if(freshEffect && (state.effect.gust_event==='collected'||state.effect.chain_hits>1) && !still)this.rush=SkyContent.data.balance.wind_pickup.rush_seconds;
      if (newContext || this.lastDistance !== null && geometryDistance < this.lastDistance) this.anchor = cruise;
      if (freshEffect && (state.effect.kind === 'success' || state.effect.rocket_used)) this.anchor = cruise;
      if (newContext && freshEffect && state.effect.new_run) this.anchor = 0;
      if (state.effect) this.eventSerial = state.effect.serial;
      this.target = this.goal();
      // A relaunch or undo changes the origin; don't fly the world backwards.
      if (!this.camera || runKey !== this.runKey || this.target.distance < this.lastDistance) {
        this.camera = {...this.target};
        if (freshEffect && state.effect.new_run && !this.reduced()) {
          this.camera.x = -WIDTH * .32;
          this.camera.pipX = 0;this.camera.pipY=2480;
          this.camera.y = 2500-this.height * .76;
        }
        this.keys = {};
        this.draw();
      }
      this.lastDistance = geometryDistance;
      this.runKey = runKey;
      const stillCombat = this.reduced() ? this.combat : null;
      if (this.stillCombat !== stillCombat) {
        clearTimeout(this.stillCombatTimer);
        this.stillCombat = stillCombat;
        if (stillCombat) this.stillCombatTimer = setTimeout(() => {
          if (this.combat !== stillCombat || !this.reduced()) return;
          this.combat = this.stillCombat = null;
          if (!document.hidden && this.state.view === 'flight') this.draw();
        }, SkyCombat.duration(stillCombat) * 1000);
      }
      // The guide must update even when the camera is still or Anki is on the answer.
      this.drawAim();
      if(freshEffect || (this.reduced() && landed))this.draw();
      const combatMoving = !!this.combat && !this.reduced();
      const canFinishMove = state.side === 'question' || landed || this.handoffToken === state.card_token;
      const submitted = canFinishMove && (!!this.flightTween?.track.active || combatMoving);
      if (!SkyMotion.canAnimate(state,submitted,document.hidden)) {
        this.stop();
        return;
      }
      if (this.reduced()) {
        this.stop();
        if (['x', 'y', 'pipX', 'pipY', 'route'].some(key => this.camera[key] !== this.target[key])) {
          this.camera = {...this.target};
          this.draw();
        }
      } else if (combatMoving || this.flightTween?.track.active || this.cruising() || ['x', 'y', 'pipX', 'pipY', 'route'].some(key => Math.abs(this.camera[key] - this.target[key]) > .08)) {
        this.schedule();
      }
    }

    stop() {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.lastTime = 0;
    }

    schedule() {
      if (!this.frame) this.frame = requestAnimationFrame(now => this.animate(now));
    }

    animate(now) {
      this.frame = 0;
      const dt = this.lastTime ? SkyMotion.frameTime((now - this.lastTime) / 1000) : 1 / 60;
      this.lastTime = now;
      if (this.combat) {
        this.combat.elapsed += dt;
        if (this.combat.elapsed >= SkyCombat.duration(this.combat)) this.combat = null;
      }
      const bracing = this.combat?.result === 'strike' && !this.combat.guarded && this.combat.elapsed < SkyCombat.IMPACT;
      // A quiet continuous glide, with a short stronger sweep on submitted cards.
      // Recheck here as well: no background motion after a focus/view change.
      if(this.cruising()||this.flightTween?.track.active){
        this.travel+=dt*(8+this.burst*270+(this.rush>0?180:0));
        this.rush=Math.max(0,this.rush-dt);
        this.burst=Math.max(0,this.burst-dt*1.3);
      }
      let unsettled = false;
      if(this.flightTween){
        const shot=this.flightTween,p=shot.track.step(bracing ? 0 : dt),x=p.distance,y=2500-p.height*HEIGHT_SCALE;
        if(shot.boosts.some(distance=>distance<=x)){
          shot.track.kick(620);
          shot.boosts=shot.boosts.filter(distance=>distance>x);
          this.burst=1;
        }
        this.camera.pipX=x*FORWARD_SCALE;this.camera.pipY=y;
        this.camera.x+=(x*FORWARD_SCALE-WIDTH*.32-this.camera.x)*(1-Math.exp(-dt/.08));
        const cameraY=Math.min(shot.track.landing?y-this.height*.76:Math.max((this.anchor??y)-this.height*(this.state.flight.boss?.43:.28),y-this.height*.69),GROUND-this.height*.82);
        this.camera.y+=(cameraY-this.camera.y)*(1-Math.exp(-dt/.28));this.camera.distance=x;this.camera.route=this.target.route-(this.state.flight.distance-x);
        unsettled=shot.track.active||Math.abs(this.camera.y-cameraY)>.08||Math.abs(this.camera.x-(x*FORWARD_SCALE-WIDTH*.32))>.08;
        if(!shot.track.active){this.flightTween=null;if(this.state.flight.phase==='landed')this.landingStage='touchdown';}
      }else for (const key of ['x', 'y', 'pipX', 'pipY', 'route']) {
        const delta = this.target[key] - this.camera[key];
        if (Math.abs(delta) > .08) {
          const follow=key.startsWith('pip')?.11:.20;
          const surge=(key==='pipX'||key==='x')&&this.burst>.15;
          this.camera[key] += delta * (1 - Math.exp(-dt / (surge?follow/2:follow)));
          unsettled = true;
        } else this.camera[key] = this.target[key];
      }
      if(!this.flightTween)this.camera.distance=this.camera.pipX/FORWARD_SCALE;
      this.draw();
      if (unsettled || this.combat || this.cruising()) this.schedule();
      else this.lastTime = 0;
    }

    content(id, key, markup) {
      if (this.keys[id] !== key) {
        this.layers[id].innerHTML = markup();
        this.keys[id] = key;
      }
    }

    clouds(id, depth, spacingX, spacingY) {
      const x = (this.camera.x + this.travel) * depth, y = this.camera.y * depth;
      const left = Math.floor((x - 420) / spacingX), right = Math.ceil((x + WIDTH + 420) / spacingX);
      const top = Math.floor((y - 500) / spacingY), bottom = Math.ceil((y + this.height + 500) / spacingY);
      this.content(id, [left, right, top, bottom].join(':'), () => {
        let result = '';
        for (let i = left; i <= right; i++) for (let j = top; j <= bottom; j++) {
          if (hash(i, j) > .48) continue;
          result += cloud(i * spacingX + hash(i + 4, j) * 100,
            j * spacingY + hash(i, j + 7) * 95, .55 + hash(i + 2, j + 1) * .65);
        }
        return result;
      });
      this.layers[id].setAttribute('transform', `translate(${-x} ${-y})`);
    }

    passers(id, depth, spacing, palette) {
      const x=(this.camera.x+this.travel)*depth,y=this.camera.y*depth,spacingY=330;
      const left=Math.floor((x-420)/spacing),right=Math.ceil((x+WIDTH+420)/spacing);
      const top=Math.floor((y-500)/spacingY),bottom=Math.ceil((y+this.height+500)/spacingY);
      this.content(id,`${left}:${right}:${top}:${bottom}:${palette.id}`,()=>{
        let result='';
        for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
          if(hash(i+depth,j)>.35)continue;
          const py=j*spacingY+hash(i+17,j+3)*180;
          const space=(2500-py/depth)/HEIGHT_SCALE>2800,scale=depth===1.25?.85:.55;
          let shape;
          if(space)shape=`<path d="m-23 0 10-17 22 4 12 17-16 17-21-3Z" fill="${palette.terrain}"/><path d="m-9-9 12 3m-7 12 10 4" stroke="${palette.accent}" stroke-width="2" fill="none"/>`;
          else if((i+j)%3===0)shape=`<path d="m-25 8 10-18 28-4 16 9-16 18-25 2Z" fill="${palette.terrain}"/><path d="m-19 12 40-19" stroke="${palette.accent}" stroke-width="2"/>`;
          else if((i+j)%3===1&&depth<1)shape=`<g class="wind-lantern"><circle class="lantern-halo" r="60" fill="url(#lantern-glow)"/><path class="lantern-core" d="M-17-23Q0-29 18-23L22 18Q1 27-19 18Z" fill="url(#lantern-paper)" stroke="#c57a36" stroke-width="1.4"/><path d="M-17-23Q1-17 18-23M-19 18Q1 25 22 18" fill="none" stroke="#b96930" stroke-width="1.5"/><ellipse cx="1" cy="20" rx="16" ry="3.5" fill="#dc822e"/></g>`;
          else shape=cloud(0,0,.48).replace('<path ','<path fill="'+SkyArt.C.cream+'" ');
          result+=`<g data-passer="${i}:${j}" transform="translate(${i*spacing+hash(i+17,j)*80} ${py}) scale(${scale})">${shape}</g>`;
        }
        return result;
      });
      this.layers[id].setAttribute('transform',`translate(${-x} ${-y})`);
    }

    flightMarkers() {
      const {x,y}=this.camera, layer=this.layers['world-pickups'];
      layer.style.display=this.state.flight.phase==='flying'?'':'none';
      if(this.state.flight.phase!=='flying')return;
      // Faint sky ornaments are fixed scenery and have no pickup ring.
      const stepX=188, stepY=185, left=Math.floor(x/stepX)-1, right=Math.ceil((x+WIDTH)/stepX)+1;
      const top=Math.floor(y/stepY)-1, bottom=Math.ceil((y+this.height)/stepY)+1;
      const key=[left,right,top,bottom].join(':');
      this.content('world-pickups',key,()=>{
        let markers='';
        const kinds=['lantern','fan','shield'];
        for(let col=left;col<=right;col++)for(let row=top;row<=bottom;row++){
          const px=col*stepX+28+hash(col,row)*100;
          const py=row*stepY+20+hash(col+4,row)*85;
          if(py>2440||hash(col+8,row+3)>.72)continue;
          const kind=kinds[((col+row)%3+3)%3];
          markers+=`<g class="flight-marker" data-marker-cell="${col}:${row}" transform="translate(${px} ${py}) scale(.43)">${SkyArt.pickup(kind)}</g>`;
        }
        return markers;
      });
      layer.setAttribute('transform',`translate(${-x} ${-y})`);
    }

    drawCombat(actorX, actorY) {
      const layer = this.layers['boss-actor'];
      const combatLayer = this.layers['combat-effect'];
      const action = this.combat;
      const boss = action?.kind || (this.state.flight.phase === 'landed' ? '' : this.state.flight.boss);
      if (!boss && this.keys['boss-actor'] === '') return;
      const reduced = this.reduced();
      const sceneShort = this.height < 350;
      const size = Math.min(clamp(this.height / 315, .29, .96), this.height / 205);
      const motion = SkyCombat.pose(action, reduced);
      const retreat = reduced && action?.result === 'victory';
      const x = (sceneShort ? 430 : 391) + motion.x;
      const showBoss = boss && !retreat && motion.opacity > .001;
      const y = (sceneShort ? Math.min(this.height * .36, this.height - size * 158 - 18) : this.height * .42) + motion.y;
      this.content('boss-actor', boss || '', () => boss ? SkyArt.encounter(boss) : '');
      layer.style.display = showBoss ? '' : 'none';
      layer.setAttribute('transform', `translate(${x} ${y}) scale(${size}) rotate(${motion.angle} 100 85)`);
      layer.setAttribute('opacity', motion.opacity);
      layer.dataset.boss = boss || '';
      layer.classList.toggle('boss-attacking', motion.attack);
      if (boss === 'dragon') layer.style.setProperty('--jaw-angle', `${motion.jaw ?? 0}deg`);
      if (!action || !boss) {
        this.drawGift(null);
        if (combatLayer.firstElementChild) combatLayer.innerHTML = '';
        combatLayer.removeAttribute('data-combat-result');
        return;
      }
      const pip = {x: actorX + 119 * this.scale, y: actorY + 66 * this.scale};
      const mouth = {x: x + (boss === 'dragon' ? 24 : 35) * size, y: y + (boss === 'dragon' ? 89 : 107) * size};
      const target = {x: x + (boss === 'dragon' ? 64 : 88) * size, y: y + (boss === 'dragon' ? 71 : 92) * size};
      combatLayer.dataset.combatResult = action.result;
      // Victory artwork stays at the impact point while the defeated boss falls away.
      const impactPoint = action.result === 'victory'
        ? {x: target.x - motion.x, y: target.y - motion.y}
        : target;
      combatLayer.innerHTML = SkyCombat.effects(action, pip, mouth, impactPoint, reduced);
      this.drawGift(action.gift && !reduced ? action : null, impactPoint);
    }

    drawGift(action, origin) {
      const gift = document.getElementById('boss-gift');
      if (!action || action.elapsed < .42 || this.state.view !== 'flight' || !this.state.unlocked.includes(action.gift)) {
        if (!gift.hidden) gift.hidden = true;
        return;
      }
      const label = action.gift === 'dragon' ? 'Dragonwing Cape' : 'Star Courier Helmet';
      if (gift.dataset.item !== action.gift) {
        gift.dataset.item = action.gift;
        gift.innerHTML = SkyArt.cosmetic(action.gift);
        gift.title = label;
      }
      const scene = this.host.getBoundingClientRect();
      const wardrobe = document.getElementById('wardrobe-tab').getBoundingClientRect();
      const scale = scene.width / WIDTH;
      const x = scene.left + origin.x * scale;
      const y = scene.top + origin.y * scale;
      const fly = clamp((action.elapsed - .76) / .73, 0, 1);
      const pop = clamp((action.elapsed - .42) / .25, 0, 1);
      const targetX = wardrobe.left + wardrobe.width / 2;
      const targetY = wardrobe.top + wardrobe.height / 2;
      gift.hidden = false;
      gift.style.transform = `translate(${x + (targetX - x) * fly}px,${y - 23 * Math.sin(fly * Math.PI) - 17 * pop * (1 - fly) + (targetY - y) * fly}px) translate(-50%,-50%) scale(${(.45 + pop * .55) * (1 - fly * .66)})`;
      gift.style.opacity = String(fly > .93 ? (1 - fly) / .07 : pop);
    }

    actorPosition() {
      const c = this.camera;
      return {
        x: clamp(c.pipX - c.x, WIDTH * .25, WIDTH * .63),
        y: clamp(c.pipY - c.y, this.height * .18, this.height * .82)
      };
    }

    aimOrigin() {
      const actor = this.actorPosition();
      // In a normal glide the body has no inner transform. Read SVG matrices
      // only during poses or parachute use, when CSS can move the visible face.
      if (this.pose !== 'glide' || this.actor.classList.contains('has-parachute')) {
        const bodyMatrix = this.body.getCTM(), rootMatrix = this.root.getCTM();
        if (bodyMatrix && rootMatrix) {
          return new DOMPoint(AIM_ORIGIN.x, AIM_ORIGIN.y).matrixTransform(rootMatrix.inverse().multiply(bodyMatrix));
        }
      }
      return {
        x: actor.x + (AIM_ORIGIN.x - PIP_CENTER.x) * this.scale,
        y: actor.y + (AIM_ORIGIN.y - PIP_CENTER.y) * this.scale
      };
    }

    drawAim() {
      const layer = this.layers['aim-path'];
      const inQuestion = this.state.active && this.state.view === 'flight' && this.state.side === 'question';
      const takingOff = !this.reduced() && (this.pose === 'launch' || this.pose === 'rescue');
      const path = inQuestion && !takingOff && !this.flightTween && !this.combat ? this.plan?.path : null;
      if (!path?.length) {
        this.content('aim-path', '', () => '');
        return;
      }
      const {x, y} = this.camera;
      const rendered = this.aimOrigin();
      const distance = x + rendered.x, height = y + rendered.y;
      const ahead = path.filter(point => point.distance * FORWARD_SCALE > distance);
      const d = ahead.length ? `M${distance} ${height}` + ahead.map(point =>
        ` L${point.distance * FORWARD_SCALE} ${2500 - point.height * HEIGHT_SCALE}`).join('') : '';
      const aligned = this.plan.turn.aligned;
      this.content('aim-path', d ? d + ':' + aligned : '', () => d ?
        `<path d="${d}" fill="none" stroke="${aligned ? '#f4cd7e' : '#bed4d1'}" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 8" opacity=".7"/>` : '');
      const transform = `translate(${-x} ${-y})`;
      if (d && layer.getAttribute('transform') !== transform) layer.setAttribute('transform', transform);
    }

    draw() {
      if (!this.camera || !this.state) return;
      const c = this.camera, t = this.target, f = this.state.flight;
      const depth = clamp(c.distance / 1500, 0, 1);
      const landed=f.phase==='landed';
      if(landed&&!this.landingStage&&!this.flightTween)this.landingStage='resting';
      this.actor.classList.toggle('world-touchdown',landed&&this.landingStage==='touchdown');
      this.actor.classList.toggle('world-dance',landed&&this.landingStage==='resting');
      this.actor.classList.toggle('is-surging',!landed&&this.burst>.17&&!this.reduced());
      if(f.phase==='grounded'&&c.pipY>=2499&&!this.flightTween){this.actor.classList.remove('actor-land');this.actor.classList.add('actor-gear');}
      this.host.dataset.landingStage=landed?(this.landingStage||'falling'):'';
      this.actor.dataset.worldDistance=c.pipX/FORWARD_SCALE;this.actor.dataset.worldHeight=Math.max(0,(2500-c.pipY)/HEIGHT_SCALE);
      const shownHeight=this.reduced()&&f.phase==='flying'?this.drift.lift*10:+this.actor.dataset.worldHeight;
      const metres=Math.ceil(shownHeight),scale=Math.max(1000,Math.ceil(Math.max(f.peak_lift*10,metres)/1000)*1000);
      const altitude=document.getElementById('altitude');if(altitude.textContent!==metres.toLocaleString())altitude.textContent=metres.toLocaleString();
      const meter=document.getElementById('altimeter');meter.setAttribute('aria-valuenow',metres);meter.setAttribute('aria-valuemax',scale);meter.setAttribute('aria-valuetext',`${metres} metres above ground`);
      document.getElementById('altitude-fill').style.transform=`scaleY(${metres/scale})`;
      if(landed)document.getElementById('ground-warning').hidden=metres>0;

      const celebrating=landed&&this.landingStage!=='falling';
      if(landed){
        const prompt=document.getElementById('landing-prompt');
        const message=celebrating?'Pip is safe. Recall the next card for your flight summary.':'Coming in for a soft landing.';
        if(prompt.textContent!==message)prompt.textContent=message;
      }
      if(celebrating){
        const label=f.distance.toLocaleString()+' m';
        if(this.distanceSign.textContent!==label){
          this.distanceSign.textContent=label;
          this.distanceSign.setAttribute('font-size',Math.min(34,340/label.length));
        }
      }
      this.content('landing-fireworks',celebrating?`${this.landingStage}:${Math.round(this.height)}`:'off',
        ()=>celebrating?SkyArt.fireworks(this.height):'');
      const palette=SkyWorld.palette(c.route,Math.max(0,(2500-c.pipY)/HEIGHT_SCALE),document.documentElement.dataset.theme);
      document.getElementById('sky-top').setAttribute('stop-color',palette.top);
      document.getElementById('sky-mid').setAttribute('stop-color',palette.mid);
      document.getElementById('sky-bottom').setAttribute('stop-color',palette.bottom);
      this.host.style.setProperty('--sky-ink',palette.ink);
      this.content('star-layer','stars',()=>[0,WIDTH].map(tile=>`<g transform="translate(${tile} 0)">`+Array.from({length:80},(_,i)=>{
        const x=hash(i+50)*640,y=hash(i+90)*1800,r=.7+hash(i+100)*1.7;
        return `<path d="M${x-r*2} ${y}h${r*4}m-${r*2} -${r*2}v${r*4}" stroke="#f4ebd8" stroke-width="${r*.5}"/>`;
      }).join('')+'</g>').join(''));
      this.layers['star-layer'].setAttribute('opacity',palette.stars*.8);
      this.layers['star-layer'].setAttribute('transform',`translate(${-((this.travel*.08)%WIDTH)} ${-((Math.abs(c.y)*.04)%200)})`);
      this.passers('passing-far',.45,360,palette);
      this.passers('passing-near',1.25,310,palette);
      const windX=(this.travel*1.8+c.x)%300;
      this.layers['forward-streams'].setAttribute('data-rush',String(this.rush>0&&!this.reduced()));
      this.content('forward-streams',`${Math.round(this.height)}:${palette.ink}`,()=>Array.from({length:12},(_,i)=>`<path d="M${(i%4)*300} ${this.height*(.51+Math.floor(i/4)*.17)}h${35+hash(i)*45}" stroke="${palette.ink}" stroke-opacity=".25"/>`).join(''));
      this.layers['forward-streams'].setAttribute('transform',`translate(${-windX} 0)`);
      this.layers['forward-streams'].setAttribute('opacity',this.reduced()?0:this.rush>0?.9:.25+this.burst*.6);
      // These posts follow committed metres only, independently of ambient drift.
      const visualDistance=Math.max(0,f.distance-(t.distance-c.distance)),firstPost=Math.floor(visualDistance/100)*100;
      this.content('distance-posts',`${firstPost}:${Math.round(this.height)}:${palette.ink}`,()=>[0,100,200,300].map(offset=>{
        const m=firstPost+offset;
        return `<g transform="translate(${(m-firstPost)*FORWARD_SCALE} ${this.height*.81})"><path d="M0 0v-28m0 1 74-2v20L0-7" fill="${SkyArt.C.cream}" stroke="${palette.ink}" stroke-opacity=".5"/><text x="5" y="-13" fill="${SkyArt.C.ink}" font-family="sans-serif" font-size="11">${m.toLocaleString()} m</text></g>`;
      }).join(''));
      this.layers['distance-posts'].setAttribute('transform',`translate(${firstPost*FORWARD_SCALE-c.x} 0)`);
      this.layers['distance-posts'].style.display=this.state.mode==='distance'&&f.phase==='flying'?'':'none';
      this.layers['cloud-layer'].setAttribute('opacity',.48*(1-palette.space*.9));
      this.layers['near-cloud-layer'].setAttribute('opacity',.65*(1-palette.space*.9));
      this.content('launch-pad',`${f.phase}:${Math.round(c.pipX)}`,()=>['ready','grounded'].includes(f.phase)?`<g transform="translate(${c.pipX-48} 2515)"><path d="M0 0 95-3 104 9 2 12Z" fill="#d6ac4a"/><path d="m10 13-3 17m82-18 5 18" stroke="#233641" stroke-width="4"/></g>`:'');
      const base = 0;
      const actor = this.actorPosition();
      const actorX = actor.x - PIP_CENTER.x * this.scale;
      const actorY = actor.y - PIP_CENTER.y * this.scale;
      this.actor.setAttribute('transform', `translate(${actorX} ${actorY})`);
      this.layers['ordinary-pickup'].style.display='none';
      this.layers['gust-pickup'].style.display='none';
      const nodes=f.phase==='flying'?SkyRules.targets(f):[];
      for(const node of nodes){if(!this.courseCache.has(node.id))this.courseCache.set(node.id,{...node});}
      for(const event of [...(this.flightTween?.events||[]),...(this.state.effect?.mode===this.state.mode?this.state.effect.route_events||[]:[])])this.courseCache.set(event.id,{...event});
      // A miss can end a run while its previous pickups are still above the camera.
      // Retain those world positions until they are outside a generous overscan area.
      for(const [id,node] of this.courseCache){if(node.distance*FORWARD_SCALE<c.x-500||node.distance*FORWARD_SCALE>c.x+WIDTH+2500)this.courseCache.delete(id);}
      const contacts=new Map(this.drift.events.map(e=>[e.id,e]));
      const combined=[...this.courseCache.values()].map(n=>contacts.has(n.id)?{...n,...contacts.get(n.id)}:n);
      const charged=f.gust_streak===SkyContent.data.balance.wind_pickup.chain;
      const visible=combined.filter(n=>Math.abs(2500-n.height*HEIGHT_SCALE-c.y-this.height/2)<this.height/2+600);
      this.flightMarkers();
      const layer=this.layers['course-pickups'],wanted=new Set();
      for(const n of visible){
        const key=String(n.id);wanted.add(key);
        let el=layer.querySelector(`[data-course-id="${key}"]`);
        if(!el){el=document.createElementNS('http://www.w3.org/2000/svg','g');el.dataset.courseId=key;el.dataset.worldX=n.distance;el.dataset.worldHeight=n.height;el.setAttribute('transform',`translate(${n.distance*FORWARD_SCALE} ${2500-n.height*HEIGHT_SCALE})`);el.innerHTML=`<g class="course-art"><circle r="35" fill="#172b4544" stroke="#e9be70" stroke-width="2"/><circle class="course-charge" r="42" fill="none" stroke="#bed4d1" stroke-width="4" stroke-dasharray="15 7"/>${SkyArt.pickup(n.kind)}</g>`;layer.appendChild(el);}
        const crossed=n.during_glide||(n.collected!==undefined&&n.distance*FORWARD_SCALE<=c.pipX);
        const cls=`course-node ${crossed?(n.collected?'course-caught':'course-missed'):''}`;
        if(el.getAttribute('class')!==cls)el.setAttribute('class',cls);
        const scale=this.height<350?.48:.72;
        if(el.firstElementChild.getAttribute('transform')!==`scale(${scale})`)el.firstElementChild.setAttribute('transform',`scale(${scale})`);
        const ring=el.querySelector('.course-charge');ring.style.display=charged&&n.id===nodes[0]?.id?'':'none';
      }
      for(const el of [...layer.children])if(!wanted.has(el.dataset.courseId))el.remove();
      this.layers['course-pickups'].setAttribute('transform',`translate(${-c.x} ${-c.y})`);
      this.drawAim();
      this.drawCombat(actorX, actorY);

      const bottom=Math.max(0,Math.floor((2500-c.y-this.height)/HEIGHT_SCALE/100)*100);
      const top=Math.max(0,Math.ceil((2500-c.y)/HEIGHT_SCALE/100)*100);
      this.content('height-ruler',`${bottom}:${top}:${palette.ink}`,()=>{
        let marks='';for(let metres=bottom;metres<=top;metres+=100){
          const y=2500-metres*HEIGHT_SCALE;
          marks+=`<g class="height-guide" transform="translate(0 ${y})"><path d="M65 0h12" stroke="${palette.ink}" stroke-opacity=".32"/><text x="12" y="4" font-family="sans-serif" font-size="10" fill="${palette.ink}" opacity=".55">${metres.toLocaleString()} m</text></g>`;
        }return marks;
      });
      this.layers['height-ruler'].setAttribute('transform',`translate(0 ${-c.y})`);
      const offset = (((c.x+this.travel) * .07) % WIDTH + WIDTH) % WIDTH;
      this.content('far-layer',palette.id,()=>SkyArt.terrain(palette.id)+`<g transform="translate(640 0)">${SkyArt.terrain(palette.id)}</g>`);
      this.layers['far-layer'].setAttribute('fill',palette.terrain);
      this.layers['far-layer'].setAttribute('transform', `translate(${-offset} ${this.height * .96 - c.y * .12})`);
      this.layers['far-layer'].setAttribute('opacity', .16 - depth * .07);
      this.clouds('cloud-layer', .28, 340, 245);
      this.clouds('near-cloud-layer', .75, 510, 390);

      const farX=(c.x+this.travel)*.23,farY=c.y*.36;
      const islandLeft=Math.floor((farX-420)/650),islandRight=Math.ceil((farX+WIDTH+420)/650);
      const islandTop=Math.floor((farY-500)/650),islandBottom=Math.ceil((farY+this.height+500)/650);
      this.content('distant-islands',`${islandLeft}:${islandRight}:${islandTop}:${islandBottom}`,()=>{
        let result='';
        for(let i=islandLeft;i<=islandRight;i++)for(let j=islandTop;j<=islandBottom;j++){
          if(hash(i+21,j)>.45)continue;
          result+=`<g data-island="${i}:${j}">${SkyArt.island(i*650+240+hash(i,j)*120,j*650+hash(i+7,j)*300,.16+hash(i+21,j)*.12,1+((i+j)%4+4)%4)}</g>`;
        }
        return result;
      });
      this.layers['distant-islands'].setAttribute('transform',`translate(${-farX} ${-farY})`);
      this.layers['distant-islands'].setAttribute('opacity', .43 - depth * .18);

      const from = Math.max(1, Math.ceil((base + (c.x - 180) / FORWARD_SCALE) / 1000));
      const to = Math.floor((base + (c.x + WIDTH + 180) / FORWARD_SCALE) / 1000);
      this.content('route-islands', `${from}:${to}:${base}:${depth.toFixed(3)}`, () => {
        let result = c.x < 180 ? SkyArt.island(-140, 480, .85, 0) : '';
        for (let i = from; i <= to; i++) {
          result += SkyArt.island((i * 1000 - base) * FORWARD_SCALE, 440 + hash(i) * 100,
            .85 - depth * .25, this.state.mode === 'journey' ? f.level + 1 : 1 + (i - 1) % 4);
        }
        return result;
      });
      this.layers['near-layer'].setAttribute('transform', `translate(${-c.x} ${-c.y})`);
      const groundFrom = Math.floor((c.x - 50) / WIDTH);
      this.content('ground-layer', `${groundFrom}:${Math.ceil(this.height)}:${palette.id}`, () => {
        let result = '';
        for (let i = groundFrom; i <= groundFrom + 2; i++) {
          result += `<g transform="translate(${i * WIDTH} ${GROUND})"><path d="M0 0 45-14 60-5 110-18 170 0 240-12 310-4 390-16 445-2 510-12 570-1 640 0v${this.height+500}H0Z" fill="${palette.ground}"/><path d="M0 0 110-5 210 4 320-3 430 5 540-4 640 0v8H0Z" fill="${palette.accent}" opacity=".55"/></g>`;
        }
        return result;
      });
      const best = this.state.best_distance * FORWARD_SCALE - c.x;
      this.content('best-marker', `${f.phase}:${this.state.mode}:${this.state.best_distance}:${Math.round(best)}:${Math.round(this.height)}`, () =>
        f.phase==='flying' && this.state.mode === 'distance' && this.state.best_distance > 0 && best > 30 && best < WIDTH - 85 ?
        `<g transform="translate(${best} ${this.height*.17})"><path d="M0 0v55" stroke="${SkyArt.C.ink}" stroke-width="2"/><path d="M0 0 75 4 62 17 74 31 0 29Z" fill="${SkyArt.C.gold}"/><text x="8" y="20" fill="${SkyArt.C.ink}" font-size="11" font-family="sans-serif">BEST</text></g>` : '');

      const streamY = ((c.y * .9) % 210 + 210) % 210;
      this.content('fall-streams', `${Math.ceil(this.height / 210)}`, () => {
        let result = '';
        for (let j = -1; j < this.height / 210 + 1; j++) for (const x of [85, 400, 575]) {
          result += `<path d="M${x} ${j * 210}v26m0 12v8"/>`;
        }
        return result;
      });
      this.layers['fall-streams'].setAttribute('transform', `translate(0 ${-streamY})`);
      this.layers['fall-streams'].setAttribute('opacity', this.reduced() ? 0 : Math.max(0, t.fraction - .25) * .7);
    }
  }

  let view;
  window.SkyFlight = {height(state){
    if(!view?.camera||state.settings.reduced_motion||view.runKey!==state.mode+':'+state.flight.run_id+':'+state.flight.level)return null;
    return Math.max(0,(2500-view.camera.pipY)/HEIGHT_SCALE);
  },update(state, pose, projected) {
    if(!view)view = new FlightView();
    view.update(state, pose, projected);
  }};
})();
