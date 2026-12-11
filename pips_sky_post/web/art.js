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
    const loaded=await Promise.all([svg(pack.assets.pip),...pack.assets.islands.map(svg),...Object.values(pack.assets.cosmetics).map(svg),svg(pack.assets.territories),svg(pack.assets.encounters),svg(pack.assets.wind)]);
    for(const node of loaded[9].querySelectorAll('symbol'))terrains[node.id]=node.innerHTML;
    for(const node of loaded[10].querySelectorAll('symbol'))encounters[node.id]=node.innerHTML;
    wind=loaded[11].innerHTML;pip=loaded[0].innerHTML;
    islands=loaded.slice(1,6).map(node=>node.firstElementChild.innerHTML);
    Object.keys(pack.assets.cosmetics).forEach((key,i)=>cosmetics[key]=loaded[6+i].innerHTML);
  });
  function island(x,y,s=1,kind=1){return `<g transform="translate(${x} ${y}) scale(${s})">${islands[kind]||islands[0]}</g>`;}
  function islandSvg(kind){return `<svg viewBox="0 0 220 170" aria-hidden="true">${island(110,58,.9,kind)}</svg>`;}
  function pipSvg(){return `<svg viewBox="-10 -15 190 170" aria-hidden="true">${pip}</svg>`;}
  function cosmetic(key){return `<svg viewBox="0 0 58 58" aria-hidden="true">${cosmetics[key]||''}</svg>`;}
  const envelope=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s}) rotate(-8)"><path d="M0 2 32 0 34 23 1 25Z" fill="${C.gold}"/><path d="m2 3 15 11L30 2M2 23l10-11m19 10-10-10" fill="none" stroke="${C.ink}" stroke-opacity=".4" stroke-width="1.3"/></g>`;
  function scene(){return `<svg id="flight-sky" viewBox="0 0 640 760" aria-hidden="true"><defs><linearGradient id="sky-gradient" x2="0" y2="1"><stop id="sky-top" stop-color="${C.sky}"/><stop id="sky-bottom" offset="1" stop-color="#dce5d4"/></linearGradient><radialGradient id="lantern-glow"><stop stop-color="#fff0a3" stop-opacity=".85"/><stop offset=".35" stop-color="#ffc553" stop-opacity=".48"/><stop offset="1" stop-color="#f08b35" stop-opacity="0"/></radialGradient><radialGradient id="lantern-paper" cx=".5" cy=".65" r=".8"><stop stop-color="#fff2a7"/><stop offset=".48" stop-color="#ffd16b"/><stop offset="1" stop-color="#ed963e"/></radialGradient></defs><rect id="sky-field" width="100%" height="100%" fill="url(#sky-gradient)"/><g id="star-layer" fill="${C.cream}"></g>
    <g id="height-ruler"></g><g id="far-layer" fill="${C.teal}" opacity=".14"></g><g id="cloud-layer" fill="${C.cream}" opacity=".48"></g>
    <g id="distant-islands" opacity=".4"></g><g id="near-cloud-layer" fill="${C.cream}" opacity=".65"></g>
    <g id="passing-far" opacity=".45"></g><g id="passing-near" opacity=".72"></g><g id="forward-streams" fill="none" stroke="${C.cream}" stroke-width="2"></g><g id="distance-posts"></g>
    <g id="near-layer"><g id="route-islands"></g><g id="ground-layer"></g><g id="launch-pad"></g></g>
    <g id="pickup-layer"><g id="world-pickups"></g></g><g id="best-marker"></g>
    <g id="fall-streams" fill="none" stroke="${C.cream}" stroke-width="1.4" opacity="0"></g>
    <g id="combat-effect"></g><g id="boss-actor"></g><g id="gust-pickup" style="display:none"></g><g id="pip-actor" class="pip-actor"><g id="pip-size" transform="scale(.5)"><g class="wind-trail" fill="none" stroke="${C.cream}" stroke-width="3"><path d="M-42 25h30m-52 17h42m-32 20h32"/></g>${pip}</g></g></svg>`;}
  window.SkyArt={C,ready,scene,wind:()=>wind,pipSvg,islandSvg,island,cosmetic,envelope,terrain:id=>terrains[id]||terrains.coast,encounter:id=>encounters[id]||''};
})();
