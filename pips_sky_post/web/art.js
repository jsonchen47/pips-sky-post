/* Original cut-paper assets are stored as separate, editable SVG files. */
(() => {
  'use strict';
  const C={cream:'#f4ebd8',ink:'#233641',teal:'#56877a',coral:'#cc7765',gold:'#d6ac4a',sky:'#bed4d1'};
  let pip='',islands=[],cosmetics={},terrains={},encounters={},wind='';
  async function svg(path){
    const r=await fetch(new URL(path,SkyContent.base));if(!r.ok)throw new Error('An artwork file is missing');
    const doc=new DOMParser().parseFromString(await r.text(),'image/svg+xml');
    if(doc.querySelector('parsererror'))throw new Error('An artwork file could not be read');
    return doc.documentElement;
  }
  const ready=SkyContent.ready.then(async pack=>{
    const [body,places,clothes,terrain,bosses,gust]=await Promise.all([svg(pack.assets.pip),Promise.all(pack.assets.islands.map(svg)),Promise.all(Object.values(pack.assets.cosmetics).map(svg)),svg(pack.assets.territories),svg(pack.assets.encounters),svg(pack.assets.wind)]);
    for(const node of terrain.querySelectorAll('symbol'))terrains[node.id]=node.innerHTML;
    for(const node of bosses.querySelectorAll('symbol'))encounters[node.id]=node.innerHTML;
    wind=gust.innerHTML;pip=body.innerHTML;
    islands=places.map(node=>node.firstElementChild.innerHTML);
    Object.keys(pack.assets.cosmetics).forEach((key,i)=>cosmetics[key]=clothes[i].innerHTML);
  });
  function island(x,y,s=1,kind=1){return `<g transform="translate(${x} ${y}) scale(${s})">${islands[kind]||islands[0]}</g>`;}
  function islandSvg(kind){return `<svg viewBox="0 0 220 170" aria-hidden="true">${island(110,58,.9,kind)}</svg>`;}
  function pipSvg(){return `<svg viewBox="-10 -15 190 170" aria-hidden="true">${pip}</svg>`;}
  function cosmetic(key){return `<svg viewBox="0 0 58 58" aria-hidden="true">${cosmetics[key]||''}</svg>`;}
  const envelope=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s}) rotate(-8)"><path d="M0 2 32 0 34 23 1 25Z" fill="${C.gold}"/><path d="m2 3 15 11L30 2M2 23l10-11m19 10-10-10" fill="none" stroke="${C.ink}" stroke-opacity=".4" stroke-width="1.3"/></g>`;
  function scene(){return `<svg id="flight-sky" viewBox="0 0 640 760" aria-hidden="true"><defs><linearGradient id="sky-gradient" x2="0" y2="1"><stop id="sky-top" stop-color="${C.sky}"/><stop id="sky-mid" offset=".55" stop-color="#cfded3"/><stop id="sky-bottom" offset="1" stop-color="#dce5d4"/></linearGradient><radialGradient id="lantern-glow"><stop stop-color="#fff0a3" stop-opacity=".85"/><stop offset=".35" stop-color="#ffc553" stop-opacity=".48"/><stop offset="1" stop-color="#f08b35" stop-opacity="0"/></radialGradient><radialGradient id="lantern-paper" cx=".5" cy=".65" r=".8"><stop stop-color="#fff2a7"/><stop offset=".48" stop-color="#ffd16b"/><stop offset="1" stop-color="#ed963e"/></radialGradient></defs><rect id="sky-field" width="100%" height="100%" fill="url(#sky-gradient)"/><g id="star-layer" fill="${C.cream}"></g>
    <g id="height-ruler"></g><g id="far-layer" fill="${C.teal}" opacity=".14"></g><g id="cloud-layer" fill="${C.cream}" opacity=".48"></g>
    <g id="distant-islands" opacity=".4"></g><g id="near-cloud-layer" fill="${C.cream}" opacity=".65"></g>
    <g id="passing-far" opacity=".45"></g><g id="passing-near" opacity=".72"></g><g id="forward-streams" fill="none" stroke="${C.cream}" stroke-width="2"></g><g id="distance-posts"></g>
    <g id="near-layer"><g id="route-islands"></g><g id="ground-layer"></g><g id="launch-pad"></g></g>
    <g id="pickup-layer"><g id="world-pickups"></g></g><g id="best-marker"></g>
    <g id="fall-streams" fill="none" stroke="${C.cream}" stroke-width="1.4" opacity="0"></g>
    <g id="boss-actor"></g><g id="aim-path"></g><g id="course-pickups"></g><g id="ordinary-pickup" style="display:none"></g><g id="gust-pickup" style="display:none"></g><g id="landing-fireworks"></g><g id="pip-actor" class="pip-actor"><g id="pip-size" transform="scale(.5)"><g class="wind-trail" fill="none" stroke="${C.cream}" stroke-width="3"><path d="M-42 25h30m-52 17h42m-32 20h32"/></g>${pip}</g></g><g id="combat-effect" pointer-events="none"></g></svg>`;}
  function fireworks(height){
    const scale=Math.max(.56,Math.min(1,height/440));
    const bursts=[
      {x:184,y:.27,size:.85,delay:0,ink:'#e6a94f',light:'#ffe5a2'},
      {x:399,y:.21,size:1.08,delay:.42,ink:'#d76b65',light:'#fff2cf'},
      {x:528,y:.40,size:.78,delay:.82,ink:'#5f988a',light:'#d7efd4'},
    ];
    return bursts.map(({x,y,size,delay,ink,light})=>{
      const rays=Array.from({length:10},(_,i)=>`<g transform="rotate(${i*36+9})">
        <path d="M0-13Q-4-28 -2-43" fill="none" stroke="${i%2?light:ink}" stroke-width="${i%2?2.4:3.3}" stroke-linecap="round"/>
        <path d="m-3-53 3-5 3 5-3 5z" fill="${i%2?ink:light}"/>
      </g>`).join('');
      return `<g transform="translate(${x} ${height*y}) scale(${scale*size})"><g class="landing-firework" style="--firework-delay:${delay}s">
        ${rays}<path d="M0-10 3-3 10 0 3 3 0 10-3 3-10 0-3-3Z" fill="${light}" stroke="${ink}" stroke-width="1.5"/>
      </g></g>`;
    }).join('');
  }
  function pickup(kind){
    if(kind==='lantern')return `<circle r="49" fill="url(#lantern-glow)"/><path d="M-17-23Q0-29 18-23L22 18Q1 27-19 18Z" fill="url(#lantern-paper)" stroke="#e9be70" stroke-width="1.5"/><path d="M-17-23Q1-17 18-23M-19 18Q1 25 22 18" fill="none" stroke="#b96930" stroke-width="1.5"/><path d="M-9-22-10 18M10-23 12 19" stroke="#fff2b3" opacity=".55"/><ellipse cy="20" rx="16" ry="3" fill="#efaa50"/>`;
    if(kind==='fan')return `<circle r="26" fill="#172b45" stroke="#e9be70" stroke-width="1.5"/><g class="fan-blades" fill="#bed7cd" stroke="#233641" stroke-width="1"><path d="M0-3Q-21-22-7-24 9-24 4-4M3 0Q26-12 25 4 20 18 4 5M-1 4Q-1 31-14 21-24 10-5 1Z"/></g><circle r="5" fill="#e9be70"/>`;
    return `<circle r="27" fill="#e9be70" fill-opacity=".12" stroke="#e9be70" stroke-width="2"/><path d="M0-17 16-10 13 9 0 20-13 9-16-10Z" fill="#e9be70" fill-opacity=".7" stroke="#fff2da" stroke-width="1.5"/>`;
  }
  window.SkyArt={pickup,C,ready,scene,fireworks,wind:()=>wind,pipSvg,islandSvg,island,cosmetic,envelope,terrain:id=>terrains[id]||terrains.coast,encounter:id=>encounters[id]||''};
})();
