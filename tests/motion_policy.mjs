import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const systemMotion={matches:false};
const context={window:{matchMedia:()=>systemMotion}};vm.createContext(context);vm.runInContext(fs.readFileSync('pips_sky_post/web/motion.js','utf8'),context);
const {canCruise,canAnimate,nextPost}=context.window.SkyMotion;
const base={active:true,view:'flight',side:'question',flight:{phase:'flying'}};
assert(canCruise(base));assert(!canCruise(base,true));assert(!canCruise(base,false,true));
for(const change of [{active:false},{paused:true},{blocked:'Listening'},{overview:true},{view:'route'},{side:'answer'},{flight:{phase:'grounded'}},{flight:{phase:'ready'}},{flight:{phase:'finished'}}])assert(!canCruise({...base,...change}));
const handoff={...base,side:'answer',blocked:'Getting the card ready'};
assert(canAnimate(handoff,true),'A submitted boost can start before the next card is ready');
assert(!canAnimate(handoff),'The quiet glide still waits for the next question');
assert(!canAnimate({...handoff,audio_hold:true},true),'Submitted flight pauses when Anki loses focus');
assert(!canAnimate({...handoff,card_audio:true},true),'Submitted flight pauses for card audio');
for(const [d,next,remaining,progress]of[[0,100,100,0],[30,100,70,30],[99,100,1,99],[100,200,100,0],[12550,12600,50,50]])assert.deepEqual(JSON.parse(JSON.stringify(nextPost(d))),{next,remaining,progress});
// Submitted paths are joined from the displayed position, including vertical falls.
const {FlightTrack}=context.window.SkyMotion;
const track=new FlightTrack({distance:0,height:1000});
track.append([{distance:0,height:1000},{distance:100,height:1200}]);
track.step(1/60);const displayed={...track.position};
track.append([{distance:100,height:1200},{distance:180,height:1350}]);
assert.deepEqual(JSON.parse(JSON.stringify(track.position)),displayed,'Appending a rapid rating must not teleport Pip');
let last={...track.position};
for(let i=0;i<600&&track.active;i++){const p=track.step(1/60);assert(p.distance>=last.distance);assert(Math.hypot(p.distance-last.distance,p.height-last.height)<=850/60+.001);last={...p};}
assert(!track.active);assert.equal(track.position.height,1350);assert.equal(track.position.distance,180);
track.append([{distance:180,height:1350},{distance:180,height:0}],true);
let frames=0;while(track.active&&frames<1000){track.step(1/60);frames++;}
assert(frames>100,'A long vertical fall must animate across frames');assert(!track.active);assert.equal(track.position.height,0);
for(let i=0;i<1000;i++)track.append([{distance:181+i,height:i%1000}]);
assert(track.points.length<=384,'Rapid input keeps presentation memory bounded');
const before={...track.position};track.step(0);assert.deepEqual(JSON.parse(JSON.stringify(track.position)),before);
const boost=new FlightTrack({distance:0,height:1000});
boost.append([{distance:80,height:1080}]);
boost.kick(420);
assert(boost.step(1/60).distance>4,'A recall moves Pip on the first animation frame');

const route = new FlightTrack({distance:0,height:100});
route.append([{distance:110,height:280},{distance:240,height:100}]);
route.append([{distance:240,height:100},{distance:300,height:200}]);
route.kick(850);
let summit = 0;
for(let i=0;i<150&&route.active;i++){
  const before={...route.position}, after=route.step(i%2?.090:.065);
  assert(Math.hypot(after.distance-before.distance,after.height-before.height)<=850/40+.001,
    'Late animation frames must not jump ahead');
  if(after.distance>90&&after.distance<135)summit=Math.max(summit,after.height);
}
assert(!route.active);
assert(summit>260,'The pending climb must survive ratings submitted more than 220 m ahead');
assert.equal(route.position.distance,300);
assert.equal(route.position.height,200);
const {reduced}=context.window.SkyMotion;
assert(!reduced({}));
systemMotion.matches=true;
assert(reduced({}));
assert(!reduced({full_motion:true}));
assert(reduced({reduced_motion:true,full_motion:true}));
