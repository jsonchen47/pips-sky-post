/* Offline scenery follows distance; the atmosphere follows actual height. */
(() => {
 const clamp=v=>Math.max(0,Math.min(1,v));
 const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
 const route=s=>s.flight.distance+(s.mode==='journey'?SkyContent.data.sky.journey_offsets[s.flight.level]:0);
 const at=d=>[...SkyContent.data.territories].reverse().find(r=>d>=r.start)||SkyContent.data.territories[0];
 function palette(distance,height,theme='light'){
  const p=SkyContent.data,region=at(distance),i=p.territories.indexOf(region),prev=p.territories[Math.max(0,i-1)],t=clamp((distance-region.start)/400),sky=p.sky;
  const space=clamp((height-sky.darken_start)/(sky.full_space-sky.darken_start)),stars=clamp((height-sky.stars_start)/(sky.stars_full-sky.stars_start));
  const night=theme==='dark',n=sky.night,top=night?mix(n.top,n.space_top,space):mix(mix(prev.top,region.top,t),'#10233f',space),bottom=night?mix(n.bottom,n.space_bottom,space):mix(mix(prev.bottom,region.bottom,t),'#2c4164',space),mid=night?mix(n.mid,n.space_mid,space):mix(top,bottom,.55);
  return {...region,top,mid,bottom,space,stars,ink:night?'#fff2da':mix('#233641','#f4ebd8',space),zone:height>=sky.full_space?'Space':height>=sky.stars_start?'Starlight':height>=sky.darken_start?'Upper sky':'Lower sky'};
 }
 window.SkyWorld={route,at,palette};
})();
