import fs from 'node:fs';import vm from 'node:vm';
const context={window:{SkyContent:{data:JSON.parse(fs.readFileSync('pips_sky_post/web/content/legacy-v15.json','utf8'))}}};vm.createContext(context);vm.runInContext(fs.readFileSync('tests/legacy_ui/rules_v15.js','utf8'),context);
let game=context.window.SkyRules.initial();const out=[];for(const e of JSON.parse(fs.readFileSync(0,'utf8'))){const r=context.window.SkyRules.review(game,e.rating,e.kind,e.mode,e.seconds);game=r[0];out.push({game,effect:r[1]});}process.stdout.write(JSON.stringify(out));
