import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const pack=JSON.parse(fs.readFileSync('pips_sky_post/web/content/sky-post.json','utf8'));
const context={window:{},SkyContent:{data:pack}};vm.createContext(context);vm.runInContext(fs.readFileSync('pips_sky_post/web/world.js','utf8'),context);
const world=context.window.SkyWorld;
for(const [height,zone] of [[1000,'Lower sky'],[1799,'Lower sky'],[1800,'Upper sky'],[2199,'Upper sky'],[2200,'Starlight'],[2999,'Starlight'],[3000,'Space']])assert.equal(world.palette(0,height).zone,zone);
assert.equal(world.palette(0,1800).space,0);assert.equal(world.palette(0,2200).stars,0);assert.equal(world.palette(0,2800).stars,1);assert.equal(world.palette(0,3000).space,1);assert.equal(world.palette(0,3000).top,'#10233f');
assert.equal(world.palette(0,3000).id,'coast');assert.equal(world.palette(11500,1000).id,'aurora');
pack.sky.full_space=4000;assert.equal(world.palette(0,3000).zone,'Starlight');assert.equal(world.palette(0,4000).zone,'Space');
console.log('Atmosphere boundaries, data-driven labels and independent distance territories passed.');
