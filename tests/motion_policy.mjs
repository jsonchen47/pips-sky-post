import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const context={window:{}};vm.createContext(context);vm.runInContext(fs.readFileSync('pips_sky_post/web/motion.js','utf8'),context);
const {canCruise,nextPost}=context.window.SkyMotion;
const base={active:true,view:'flight',side:'question',flight:{phase:'flying'}};
assert(canCruise(base));assert(!canCruise(base,true));assert(!canCruise(base,false,true));
for(const change of [{active:false},{paused:true},{blocked:'Listening'},{overview:true},{view:'route'},{side:'answer'},{flight:{phase:'grounded'}},{flight:{phase:'ready'}},{flight:{phase:'finished'}}])assert(!canCruise({...base,...change}));
for(const [d,next,remaining,progress]of[[0,100,100,0],[30,100,70,30],[99,100,1,99],[100,200,100,0],[12550,12600,50,50]])assert.deepEqual(JSON.parse(JSON.stringify(nextPost(d))),{next,remaining,progress});
