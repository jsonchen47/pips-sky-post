/* A moving window onto a larger sky. Camera coordinates never affect rewards. */
(() => {
  "use strict";
  const WIDTH = 640, METRE = 2.5, HEIGHT_UNIT = 25, GROUND = 2530;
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
      this.frame = 0;
      this.lastTime = 0;
      this.travel = 0;
      this.burst = 0;
      this.rush = 0;
      this.keys = {};
      this.layers = Object.fromEntries(['far-layer', 'cloud-layer', 'distant-islands',
        'near-cloud-layer', 'near-layer', 'route-islands', 'pickup-layer', 'world-pickups',
        'fall-streams', 'ground-layer', 'best-marker', 'height-ruler', 'star-layer', 'boss-actor', 'launch-pad', 'combat-effect',
        'passing-far', 'passing-near', 'forward-streams', 'distance-posts', 'ordinary-pickup', 'gust-pickup'].map(id => [id, document.getElementById(id)]));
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
        this.camera = {...this.target};
        this.draw();
      }
    }

    reduced() {
      return this.state.settings.reduced_motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    cruising() {
      return SkyMotion.canCruise(this.state, document.hidden, this.reduced());
    }

    goal() {
      const s = this.state, f = s.flight;
      const level = SkyContent.data.levels[f.level];
      const distance = s.mode === 'journey' ? f.reviews / level.reviews * 1000 : f.distance;
      const cruise = (100 - f.lift) * HEIGHT_UNIT;
      const fraction = clamp(s.descent_progress || 0, 0, 1);
      const shown=SkyRules.project(f,s.card_kind,f.phase==='flying'?(s.glide_seconds||0):0);
      const drop=this.reduced()?0:(f.lift-shown.lift)*HEIGHT_UNIT;
      // Hover just above the floor until a rating commits the landing.
      const pipY = Math.min(GROUND - 50, cruise + drop);
      // First let Pip fall across the window; follow only near the lower third.
      const startBand=f.boss?(this.height<350?.78:this.height<550?.58:.43):.28,followBand=f.boss&&this.height<350?.80:.69;
      const cameraY = ['ready','grounded'].includes(f.phase) ? pipY-this.height*.76 : this.reduced() ? cruise - this.height * (f.boss?startBand:.36) :
        Math.max((this.anchor ?? cruise) - this.height * startBand, pipY - this.height * followBand);
      return {x: distance * METRE - WIDTH * .32, y: cameraY,
        pipX: distance * METRE, pipY, cruise, distance, fraction, route:SkyWorld.route(s)};
    }

    update(state, pose) {
      this.state = state;
      if(state.effect?.mode&&state.effect.mode!==state.mode)pose='glide';
      this.pose = pose;
      const outfit = (state.equipped || []).map(k => 'wear-' + k).join(' ');
      const still = this.reduced() || state.paused;
      const freshEffect = state.effect && state.effect.serial !== this.eventSerial && state.effect.mode === state.mode;
      const recalling = state.effect?.mode === state.mode && state.effect?.kind === 'success' && !state.effect.rocket_used && !state.effect.first_launch && pose !== 'glide' && !still;
      const parachute = state.card_kind === 'learning' || state.side === 'answer' && state.timed_out;
      const shield = state.card_kind === 'new' || state.flight.bubble || state.flight.full_shield || pose === 'shield';
      const grounded=['ready','grounded'].includes(state.flight.phase)||SkyRules.project(state.flight,state.card_kind,state.glide_seconds||0).lift<=0;
      const displayPose=grounded?(state.flight.phase==='ready'?'prepare':'gear'):pose;
      const classes = `pip-actor actor-${still && !grounded ? 'glide' : displayPose} ${outfit} ${state.flight.warmth?'is-warm':''} ${state.flight.full_shield?'full-guard':''} ${shield ? 'has-bubble' : ''} ${parachute ? 'has-parachute' : ''} ${recalling ? 'recall-success' : ''}`;
      if (freshEffect && recalling && this.actor.classList.contains('recall-success')) {
        this.actor.classList.remove('recall-success');
        this.actor.getBoundingClientRect();
      }
      if (this.actor.getAttribute('class') !== classes) this.actor.setAttribute('class', classes);
      const runKey = state.mode + ':' + state.flight.run_id + ':' + state.flight.level;
      const cruise = (100 - state.flight.lift) * HEIGHT_UNIT;
      const geometryDistance = state.mode === 'journey' ? state.flight.reviews / SkyContent.data.levels[state.flight.level].reviews * 1000 : state.flight.distance;
      const newContext = !this.camera || runKey !== this.runKey;
      if(newContext || geometryDistance < this.lastDistance){this.travel=0;this.burst=0;this.rush=0;}
      if(freshEffect && state.effect.distance_earned>0 && !still)this.burst=state.effect.kind==='success'?1:.4;
      if(freshEffect && state.effect.gust_event==='collected' && !still)this.rush=SkyContent.data.balance.wind_pickup.rush_seconds;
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
          this.camera.y = 2500-this.height * .28;
        }
        this.keys = {};
        this.draw();
      }
      this.lastDistance = this.target.distance;
      this.runKey = runKey;
      if (!state.active || state.paused || state.blocked || state.overview || state.view !== 'flight' || !['flying','ready','grounded'].includes(state.flight.phase) || document.hidden) {
        this.stop();
        return;
      }
      if (this.reduced()) {
        this.stop();
        if (['x', 'y', 'pipX', 'pipY', 'route'].some(key => this.camera[key] !== this.target[key])) {
          this.camera = {...this.target};
          this.draw();
        }
      } else if (this.cruising() || ['x', 'y', 'pipX', 'pipY', 'route'].some(key => Math.abs(this.camera[key] - this.target[key]) > .08)) {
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
      const dt = this.lastTime ? Math.min((now - this.lastTime) / 1000, .05) : 1 / 60;
      this.lastTime = now;
      // A quiet continuous glide, with a short stronger sweep on submitted cards.
      // Recheck here as well: no background motion after a focus/view change.
      if(this.cruising()){
        this.travel+=dt*(42+this.burst*240+(this.rush>0?180:0));
        this.rush=Math.max(0,this.rush-dt);
        this.burst=Math.max(0,this.burst-dt*1.3);
      }
      let unsettled = false;
      for (const key of ['x', 'y', 'pipX', 'pipY', 'route']) {
        const delta = this.target[key] - this.camera[key];
        if (Math.abs(delta) > .08) {
          this.camera[key] += delta * (1 - Math.exp(-dt / (key.startsWith('pip') ? .11 : .20)));
          unsettled = true;
        } else this.camera[key] = this.target[key];
      }
      this.draw();
      if (unsettled || this.cruising()) this.schedule();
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
      const left = Math.floor((x - 130) / spacingX), right = Math.ceil((x + WIDTH + 130) / spacingX);
      const top = Math.floor((y - 60) / spacingY), bottom = Math.ceil((y + this.height + 60) / spacingY);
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
      const x=(this.camera.x+this.travel)*depth,first=Math.floor((x-130)/spacing);
      const space=palette.space>.6;
      this.content(id,`${first}:${Math.round(this.height)}:${palette.id}:${space}`,()=>{
        let result='';
        for(let i=first;i<=first+Math.ceil(WIDTH/spacing)+2;i++){
          const lane=this.state.flight.boss?(this.height<350?.68:.44):.23;
          const y=this.height*clamp(lane+hash(i+depth)*.30,.20,.87),scale=depth===1.25?.85:.55;
          let shape;
          if(space)shape=`<path d="m-23 0 10-17 22 4 12 17-16 17-21-3Z" fill="${palette.terrain}"/><path d="m-9-9 12 3m-7 12 10 4" stroke="${palette.accent}" stroke-width="2" fill="none"/>`;
          else if((i%3+3)%3===0)shape=`<path d="m-25 8 10-18 28-4 16 9-16 18-25 2Z" fill="${palette.terrain}"/><path d="m-19 12 40-19" stroke="${palette.accent}" stroke-width="2"/>`;
          else if((i%3+3)%3===1&&depth<1)shape=`<g class="wind-lantern"><circle class="lantern-halo" r="60" fill="url(#lantern-glow)"/><path class="lantern-core" d="M-17-23Q0-29 18-23L22 18Q1 27-19 18Z" fill="url(#lantern-paper)" stroke="#c57a36" stroke-width="1.4"/><path d="M-17-23Q1-17 18-23M-19 18Q1 25 22 18" fill="none" stroke="#b96930" stroke-width="1.5"/><path d="M-9-22-10 18M10-23 12 19" stroke="#fff2b3" stroke-opacity=".55" fill="none"/><ellipse cx="1" cy="20" rx="16" ry="3.5" fill="#dc822e"/><path class="lantern-flame" d="M1 18Q-5 13 0 6Q0 10 3 10Q8 15 1 18Z" fill="#fff4b6"/></g>`;
          else shape=cloud(0,0,.48).replace('<path ','<path fill="'+SkyArt.C.cream+'" ');
          result+=`<g data-passer="${i}" transform="translate(${i*spacing+hash(i+17)*80} ${y}) scale(${scale})">${shape}</g>`;
        }
        return result;
      });
      this.layers[id].setAttribute('transform',`translate(${-x} 0)`);
    }

    draw() {
      if (!this.camera || !this.state) return;
      const c = this.camera, t = this.target, f = this.state.flight;
      const depth = clamp(t.distance / 1500, 0, 1);
      const palette=SkyWorld.palette(c.route,Math.max(0,(2500-c.pipY)/METRE),document.documentElement.dataset.theme);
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
        return `<g transform="translate(${(m-firstPost)*METRE} ${this.height*.81})"><path d="M0 0v-28m0 1 74-2v20L0-7" fill="${SkyArt.C.cream}" stroke="${palette.ink}" stroke-opacity=".5"/><text x="5" y="-13" fill="${SkyArt.C.ink}" font-family="sans-serif" font-size="11">${m.toLocaleString()} m</text></g>`;
      }).join(''));
      this.layers['distance-posts'].setAttribute('transform',`translate(${WIDTH*.32-(visualDistance-firstPost)*METRE} 0)`);
      this.layers['distance-posts'].style.display=this.state.mode==='distance'&&f.phase==='flying'?'':'none';
      this.layers['cloud-layer'].setAttribute('opacity',.48*(1-palette.space*.9));
      this.layers['near-cloud-layer'].setAttribute('opacity',.65*(1-palette.space*.9));
      const boss=f.boss;
      this.content('boss-actor',boss,()=>boss?SkyArt.encounter(boss):'');
      const compactDock=matchMedia('(max-height:470px)').matches;
      this.layers['boss-actor'].setAttribute('transform',`translate(${compactDock&&this.height<350?435:390} ${this.height*(compactDock?(this.height<350?.02:.35):.50)}) scale(${clamp(this.height/300*.85,.25,.85)})`);
      const bossEvent=this.state.effect?.mode===this.state.mode?this.state.effect.boss_event:'';
      const bossKey=`${this.state.effect?.serial}:${bossEvent}`;
      if(this.bossKey!==bossKey){this.bossKey=bossKey;this.layers['boss-actor'].setAttribute('class',`boss-${bossEvent||'idle'} ${this.reduced()?'still':''}`);}
      this.layers['boss-actor'].style.display=boss?'':'none';
      this.content('launch-pad',`${f.phase}:${Math.round(c.pipX)}`,()=>['ready','grounded'].includes(f.phase)?`<g transform="translate(${c.pipX-48} 2515)"><path d="M0 0 95-3 104 9 2 12Z" fill="#d6ac4a"/><path d="m10 13-3 17m82-18 5 18" stroke="#233641" stroke-width="4"/></g>`:'');
      const base = 0;
      const actorX = clamp(c.pipX - c.x, WIDTH * .25, WIDTH * .55) - 90 * this.scale;
      const actorY = clamp(c.pipY - c.y, this.height * .22, this.height * .78) - 70 * this.scale;
      this.actor.setAttribute('transform', `translate(${actorX} ${actorY})`);
      const pickup=SkyContent.data.balance.wind_pickup,age=this.state.glide_seconds||0,waiting=f.gust_streak===pickup.chain;
      const recent=this.pose!=='glide'&&(this.state.effect?.gust_event==='collected'||this.state.effect?.gust_event==='missed'&&(this.state.effect.glide_seconds||0)<pickup.seconds);
      const expired=waiting&&age>=pickup.seconds&&age<pickup.seconds+.6;
      const pickupVisible=f.phase==='flying'&&SkyRules.project(f,this.state.card_kind,this.state.glide_seconds||0).lift>0&&(waiting&&age<pickup.seconds||recent||expired);
      const small=this.height<350,iconScale=small?.45:.8,cx=actorX+90*this.scale,cy=actorY+70*this.scale,radius=38*iconScale+4;
      let px=f.boss&&small?WIDTH*.65:cx+110,py=clamp(cy-(small?55:70),38,this.height-30);
      if(pickupVisible){
        const layoutKey=[this.height,f.boss,f.gust_streak,f.phase,document.documentElement.dataset.theme].join(':');
        if(this.gustLayoutKey!==layoutKey){
          this.gustLayoutKey=layoutKey;const host=this.host.getBoundingClientRect(),ratio=WIDTH/host.width;
          this.gustObstacles=['boss-hud','altimeter'].map(id=>document.getElementById(id).getBoundingClientRect()).filter(r=>r.width>0).map(r=>({x:(r.left-host.left)*ratio,y:(r.top-host.top)*ratio,r:(r.right-host.left)*ratio,b:(r.bottom-host.top)*ratio}));
        }
        const fits=(x,y)=>x>cx&&y<cy&&x-radius>=0&&x+radius<WIDTH&&y-radius>=0&&y+radius<this.height&&this.gustObstacles.every(o=>x+radius<=o.x||x-radius>=o.r||y+radius<=o.y||y-radius>=o.b);
        const candidates=[];for(const y of [py,cy-110,cy-40,cy-150,cy-20])for(const x of [px,WIDTH*.65,WIDTH*.78,WIDTH*.90])candidates.push([x,y]);
        const place=candidates.find(([x,y])=>fits(x,y));if(place)[px,py]=place;
      }
      this.content('gust-pickup','wind',()=>`<g class="gust-icon">${SkyArt.wind()}<circle id="gust-clock" r="32" fill="none" stroke="#d6ac4a" stroke-width="3" stroke-dasharray="201.1" transform="rotate(-90)"/></g>`);
      this.layers['gust-pickup'].setAttribute('transform',`translate(${px} ${py}) scale(${small?.45:.8})`);
      if(recent&&this.state.effect.gust_event==='collected'){this.layers['gust-pickup'].style.setProperty('--gust-catch-x',`${(cx-px)/iconScale}px`);this.layers['gust-pickup'].style.setProperty('--gust-catch-y',`${(cy-py)/iconScale}px`);}
      this.layers['gust-pickup'].style.display=pickupVisible?'':'none';
      const gustClass=recent?`gust-${this.state.effect.gust_event}`:expired?'gust-missed':'gust-ready';
      if(this.layers['gust-pickup'].getAttribute('class')!==gustClass)this.layers['gust-pickup'].setAttribute('class',gustClass);
      document.getElementById('gust-clock').setAttribute('stroke-dashoffset',201.1*Math.min(1,age/pickup.seconds));

      // Position follows committed world metres and absolute height, never HUD avoidance.
      const ordinary=f.pickup_kind&&f.phase==='flying'&&SkyRules.project(f,this.state.card_kind,this.state.glide_seconds||0).lift>0;
      const recentItem=!ordinary&&this.pose!=='glide'&&this.state.effect?.mode===this.state.mode&&this.state.effect?.pickup_event;
      const item=this.layers['ordinary-pickup'];item.style.display=ordinary||recentItem?'':'none';
      if(recentItem)item.setAttribute('class',`collectible collectible-${this.state.effect.pickup_type} collectible-${this.state.effect.pickup_event==='collected'?'caught':'missed'}`);
      if(ordinary){
        const height=SkyRules.project(f,this.state.card_kind,this.state.glide_seconds||0).lift*10;
        const preview=Math.min(20,(this.state.glide_seconds||0)*2);
        const ix=cx+(f.pickup_distance-f.distance-preview)*METRE,iy=cy+(height-f.pickup_height)*METRE;
        const size=this.height<350?.5:.8;
        this.content('ordinary-pickup',`${f.pickup_index}:${f.pickup_kind}:${size}`,()=>`<g><path class="pickup-height-guide" d="M-180 0H60" fill="none" stroke="#e9be70" stroke-opacity=".5" stroke-dasharray="3 8"/><g transform="scale(${size})"><circle r="32" fill="none" stroke="#e9be70" stroke-width="1.5" opacity=".8"/>${SkyArt.pickup(f.pickup_kind)}</g></g>`);
        item.setAttribute('transform',`translate(${ix} ${iy})`);
        item.setAttribute('class',`collectible collectible-${f.pickup_kind}`);
      }
      this.content('combat-effect',bossKey,()=>!this.reduced()&&['hit','strike'].includes(bossEvent)?`<path class="combat-bolt" d="M${actorX+90*this.scale} ${actorY+60*this.scale} Q320 ${this.height*.18} 480 ${this.height*.4}" fill="none" stroke="${bossEvent==='hit'?'#d6ac4a':'#cc7765'}" stroke-width="6" stroke-dasharray="8 16"/>`:'');

      const bottom=Math.max(0,Math.floor((2500-c.y-this.height)/METRE/100)*100);
      const top=Math.max(0,Math.ceil((2500-c.y)/METRE/100)*100);
      this.content('height-ruler',`${bottom}:${top}:${palette.ink}`,()=>{
        let marks='';for(let metres=bottom;metres<=top;metres+=100){
          const y=2500-metres*METRE;
          marks+=`<g class="height-guide" transform="translate(0 ${y})"><path d="M78 0H640" stroke="${palette.ink}" stroke-opacity=".10" stroke-dasharray="4 8"/><text x="12" y="4" font-family="sans-serif" font-size="10" fill="${palette.ink}" opacity=".55">${metres.toLocaleString()} m</text></g>`;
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

      const farX = (c.x+this.travel) * .23, firstFar = Math.floor((farX - 100) / 650);
      this.content('distant-islands', `${firstFar}:${depth.toFixed(3)}`, () => {
        let result = '';
        for (let i = firstFar; i <= firstFar + 2; i++) {
          const scale = (.24 + hash(i + 21) * .16) * (1 - depth * .28);
          result += SkyArt.island(i * 650 + 240 + hash(i) * 120,
            290 + hash(i + 7) * 370, scale, 1 + ((i % 4) + 4) % 4);
        }
        return result;
      });
      this.layers['distant-islands'].setAttribute('transform', `translate(${-farX} ${-c.y * .36})`);
      this.layers['distant-islands'].setAttribute('opacity', .43 - depth * .18);

      const from = Math.max(1, Math.ceil((base + (c.x - 180) / METRE) / 1000));
      const to = Math.floor((base + (c.x + WIDTH + 180) / METRE) / 1000);
      this.content('route-islands', `${from}:${to}:${base}:${depth.toFixed(3)}`, () => {
        let result = c.x < 180 ? SkyArt.island(-140, 480, .85, 0) : '';
        for (let i = from; i <= to; i++) {
          result += SkyArt.island((i * 1000 - base) * METRE, 440 + hash(i) * 100,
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
      const best = this.state.best_distance * METRE - c.x;
      this.content('best-marker', `${this.state.mode}:${this.state.best_distance}:${Math.round(best)}:${Math.round(this.height)}`, () =>
        this.state.mode === 'distance' && this.state.best_distance > 0 && best > 30 && best < WIDTH - 85 ?
        `<g transform="translate(${best} ${this.height*.17})"><path d="M0 0v55" stroke="${SkyArt.C.ink}" stroke-width="2"/><path d="M0 0 75 4 62 17 74 31 0 29Z" fill="${SkyArt.C.gold}"/><text x="8" y="20" fill="${SkyArt.C.ink}" font-size="11" font-family="sans-serif">BEST</text></g>` : '');

      const firstPickup = Math.floor((c.x + 60) / 150), lastPickup = Math.ceil((c.x + WIDTH) / 150);
      this.content('world-pickups', `${firstPickup}:${lastPickup}:${t.cruise}`, () => {
        let result = '';
        for (let i = firstPickup; i <= lastPickup; i++) {
          result += SkyArt.envelope(i * 150 + 50, t.cruise - 45 + Math.sin(i * 1.4) * 48, .48);
        }
        return result;
      });
      this.layers['pickup-layer'].setAttribute('transform', `translate(${-c.x} ${-c.y})`);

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
  window.SkyFlight = {update(state, pose) {
    if(!view)view = new FlightView();
    view.update(state, pose);
  }};
})();
