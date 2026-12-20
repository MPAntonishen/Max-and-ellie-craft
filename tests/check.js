// Run before every push:  node tests/check.js
// 1) every save in tests/saves loads with nothing lost, and every screen opens
// 2) the problem generators always give exactly one right choice
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const PAGE='file://'+path.resolve(__dirname,'../index.html');
let fails=0;const bad=m=>{fails++;console.log('  FAIL',m)};
const num=(a,b,m)=>{if(!(b>=a))bad(`${m}: was ${a}, now ${b}`)};
(async()=>{const b=await chromium.launch();
 for(const f of fs.readdirSync(path.join(__dirname,'saves')).filter(x=>x.endsWith('.json'))){
  console.log('save',f);const raw=fs.readFileSync(path.join(__dirname,'saves',f),'utf8'),src=JSON.parse(raw);
  const key=f.startsWith('v1')?'maxellie.craft.v1':'maxellie.craft.v2';
  const ctx=await b.newContext();const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.goto(PAGE);await pg.evaluate(([k,v])=>{localStorage.clear();localStorage.setItem(k,v)},[key,raw]);
  for(let round=0;round<2;round++){await pg.reload();
   const DB=JSON.parse(await pg.evaluate(()=>localStorage.getItem('maxellie.craft.v2')));
   for(const id of Object.keys(src.profiles)){const a=src.profiles[id],n=DB.profiles[id];if(!n){bad(`${id} missing`);continue}
    for(const k of ['level','gems','eggs','xp','power','hpBonus','stage','rescues','rareEggs'])if(a[k]!=null)num(a[k],n[k],`${id}.${k}`);
    for(const k of ['sword','armor','pick'])num(a.items[k]||0,n.items[k],`${id}.items.${k}`);
    if(a.hero&&a.hero!==n.hero)bad(`${id}.hero ${a.hero} -> ${n.hero}`);
    (a.moves||[]).forEach(m=>{if(!n.moves.includes(m))bad(`${id} lost move ${m}`)});
    (a.team||[]).forEach(t=>{const u=n.team.find(x=>x.id===t.id);if(!u)bad(`${id} lost pet ${t.id}`);else if(t.lv)num(t.lv,u.lv,`${id} pet ${t.id} lv`)});
    for(const it in a.ench||{}){const e=a.ench[it];const want=typeof e.id==='string'?{[e.id]:e.lv}:e;for(const x in want)num(want[x],(n.ench[it]||{})[x]||0,`${id} ench ${it}.${x}`)}
    for(const c in a.stats||{})num(a.stats[c][1],(n.stats[c]||[0,0])[1],`${id} stats ${c}`);
    for(const m in a.adv||{})if(a.adv[m]&&!n.adv[m])bad(`${id} lost ${m} adventure`)}}
  // open every screen for every player
  for(const id of Object.keys(src.profiles)){await pg.click(`[data-id="${id}"]`);await pg.waitForTimeout(600);
   if(await pg.$('#modal:not(.hide)')){const t=await pg.textContent('#modal');if(/gift/i.test(t))bad(`${id}: the fresh-start gift ran again`);const later=await pg.$('#modal .btn.ghost');if(later)await later.click();else bad(`${id}: unexpected pop-up: ${t.slice(0,60)}`)}
   if(await pg.$('[data-h]')){await pg.click('[data-h="ellie"]')}
   for(const t of ['#t3','#t4']){await pg.click(t);await pg.waitForTimeout(80);await pg.click('#bk');await pg.waitForTimeout(80)}
   await pg.click('#ms');await pg.waitForTimeout(80);await pg.click('#done');await pg.click('#gs');await pg.waitForTimeout(80);await pg.click('#done');
   await pg.click('#t2');await pg.waitForTimeout(80);const mb=await pg.$('#modal .btn');if(mb)await mb.click();await pg.waitForTimeout(200);
   if(await pg.$('#modal:not(.hide) .btn')){await pg.click('#modal:not(.hide) .btn')}await pg.waitForTimeout(150);const bk=await pg.$('#bk');if(bk)await bk.click();else{const g=await pg.$('#modal .btn.ghost');g&&await g.click()}
   await pg.waitForTimeout(100);const sw=await pg.$('#sw');if(sw)await sw.click();else await pg.evaluate(()=>location.reload());await pg.waitForTimeout(100)}
  {const ks=await pg.evaluate(()=>Object.keys(localStorage));if(!ks.some(k=>k.startsWith('maxellie.craft.pre.')))bad('no before-update copy was kept');if(!ks.some(k=>k.startsWith('maxellie.craft.snap.')))bad('no daily snapshot')}
  errs.forEach(e=>bad('page error: '+e));await ctx.close()}
 // corrupt save is parked, not thrown away
 {const ctx=await b.newContext();const pg=await ctx.newPage();await pg.goto(PAGE);await pg.evaluate(()=>{localStorage.clear();localStorage.setItem('maxellie.craft.v2','{"profiles":{"max":{"name":"Ma')});await pg.reload();
  const ks=await pg.evaluate(()=>Object.keys(localStorage));if(!ks.some(k=>k.startsWith('maxellie.craft.broken.')))bad('broken save was not kept');console.log('corrupt save kept: ok');await ctx.close()}
 // empty player list keeps players
 {const ctx=await b.newContext();const pg=await ctx.newPage();await pg.goto(PAGE);const raw=fs.readFileSync(path.join(__dirname,'saves','v3.4-rich.json'),'utf8');const d=JSON.parse(raw);d.order=[];
  await pg.evaluate(v=>{localStorage.clear();localStorage.setItem('maxellie.craft.v2',v)},JSON.stringify(d));await pg.reload();const DB=JSON.parse(await pg.evaluate(()=>localStorage.getItem('maxellie.craft.v2')));
  if(DB.profiles.max.level!==d.profiles.max.level)bad('empty order wiped players');console.log('empty order: ok');await ctx.close()}
 // generators
 {const ctx=await b.newContext();const pg=await ctx.newPage();await pg.goto(PAGE);
  const r=await pg.evaluate(()=>{const M=window.__MEC,out=[];const val=x=>{x=String(x);if(/^\d+\/\d+$/.test(x)){const [a,b]=x.split('/');return a/b}return x};
   for(const pre of Object.keys(M.PRESETS)){const s={};M.applyPreset(s,pre);for(const k of Object.keys(M.CATS)){s.cats=Object.fromEntries(Object.keys(M.CATS).map(c=>[c,c===k]));if(k==='story')s.cats.mult=s.cats.div=pre==='g3'||pre==='g4';
    for(let i=0;i<400;i++){const q=M.gen(s,'Max');const right=q.choices.filter(c=>val(c)===val(q.answer));if(right.length!==1)out.push(`${pre}/${k}: ${q.q} answer ${q.answer} choices ${q.choices}`);if(new Set(q.choices).size!==q.choices.length)out.push(`${pre}/${k}: duplicate choices ${q.choices}`);if(!q.steps||q.steps.length<1)out.push(`${pre}/${k}: no hints`);
     if(k==='story'&&s.max<=20&&(+q.answer>Math.max(20,s.max)))out.push(`${pre}/story too big ${q.q}`)}}}return out.slice(0,10)});
  r.forEach(x=>bad('generator: '+x));console.log('generators checked');await ctx.close()}
 await b.close();console.log(fails?`\n${fails} problem(s) found`:'\nAll checks passed');process.exit(fails?1:0)})();
