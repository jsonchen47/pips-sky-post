import fs from 'node:fs';
import vm from 'node:vm';
const context={window:{SkyContent:{data:JSON.parse(fs.readFileSync('pips_sky_post/web/content/sky-post.json','utf8'))}}};
vm.createContext(context);vm.runInContext(fs.readFileSync('pips_sky_post/web/rules.js','utf8'),context);
const rules=context.window.SkyRules,input=JSON.parse(fs.readFileSync(0,'utf8'));
let game=rules.initial();const output=[];
for(const event of input){
 let result;
 if(event.type==='restart')result=rules.restart(game,event.mode);
 else if(event.type==='finish')result=rules.finish(game);
 else result=rules.review(game,event.rating,event.card_kind,event.mode,event.glide_seconds||0,event.timed??true);
 game=result[0];output.push({game,effect:result[1]});
}
process.stdout.write(JSON.stringify(output));
