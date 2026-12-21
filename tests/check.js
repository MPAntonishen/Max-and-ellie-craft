// Run before every push:  node tests/check.js
// 1) every save in tests/saves loads with nothing lost, and every screen opens
// 2) the problem generators always give exactly one right choice
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const PAGE='file://'+path.resolve(__dirname,'../index.html');
let fails=0;const APPVER=(fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8').match(/const APPVER='([^']+)'/)||[])[1];const bad=m=>{fails++;console.log('  FAIL',m)};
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
    for(const m in a.adv||{})if(a.adv[m]&&!n.adv[m])bad(`${id} lost ${m} adventure`);
    (a.hatsOwned||[]).forEach(h=>{if(!(n.hatsOwned||[]).includes(h))bad(`${id} lost hat ${h}`)});(a.team||[]).forEach(t=>{const u=n.team.find(x=>x.id===t.id);if(t.hat&&u&&u.hat!==t.hat)bad(`${id} pet ${t.id} lost its hat`)});for(const k in a.book||{})num(a.book[k].beat,((n.book||{})[k]||{beat:0}).beat,`${id} book ${k}`);
    for(const sk in a.skills||{}){const o=a.skills[sk],u=(n.skills||{})[sk];if(!u||u.state!==o.state||u.log.length<o.log.length)bad(`${id} skill ${sk} changed`)}
    if(n.learn&&n.learn.autoRead!==false&&(src.schema||0)<7)bad(`${id}: read-aloud still plays by itself (v4.1 turns it off)`);
    if(a.learn){if(!n.learn||n.learn.reading.placed!==a.learn.reading.placed||JSON.stringify(n.learn.mix)!==JSON.stringify(a.learn.mix))bad(`${id} learning settings changed`)}}}
  // open every screen for every player
  for(const id of Object.keys(src.profiles)){await pg.click(`[data-id="${id}"]`);await pg.waitForTimeout(600);
   if(await pg.$('#modal:not(.hide)')){const t=await pg.textContent('#modal');if(/gift/i.test(t))bad(`${id}: the fresh-start gift ran again`);const later=await pg.$('#modal .btn.ghost');if(later)await later.click();else bad(`${id}: unexpected pop-up: ${t.slice(0,60)}`)}
   if(await pg.$('[data-h]')){await pg.click('[data-h="ellie"]')}
   for(const t of ['#t3','#t4','#t5']){await pg.click(t);await pg.waitForTimeout(80);await pg.click('#bk');await pg.waitForTimeout(80)}
   await pg.click('#ms');await pg.waitForTimeout(80);await pg.click('#done');await pg.click('#gs');await pg.waitForTimeout(80);await pg.click('#done');
   await pg.click('#t2');await pg.waitForTimeout(80);const mb=await pg.$('#modal .btn');if(mb)await mb.click();await pg.waitForTimeout(200);
   if(await pg.$('#modal:not(.hide) .btn')){await pg.click('#modal:not(.hide) .btn')}await pg.waitForTimeout(150);const bk=await pg.$('#bk');if(bk)await bk.click();else{const g=await pg.$('#modal .btn.ghost');g&&await g.click()}
   await pg.waitForTimeout(100);const sw=await pg.$('#sw');if(sw)await sw.click();else await pg.evaluate(()=>location.reload());await pg.waitForTimeout(100)}
  {const ks=await pg.evaluate(()=>Object.keys(localStorage));if(src.appVer!==APPVER&&!ks.some(k=>k.startsWith('maxellie.craft.pre.')))bad('no before-update copy was kept');if(!ks.some(k=>k.startsWith('maxellie.craft.snap.')))bad('no daily snapshot')}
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
 // every map in every area can be finished: Crystal and every monster reachable, the boss last
 {const ctx=await b.newContext();const pg=await ctx.newPage();await pg.goto(PAGE);
  const r=await pg.evaluate(()=>{const {AREAS,MAPSET,areaMap}=window.__MEC,out=[];for(const mode of ['rescue','battle'])for(const a of AREAS)for(let mi=0;mi<MAPSET[mode].length;mi++){
   const g=areaMap(mode,a,mi).map(r=>[...r]);let sx,sy;g.forEach((r,y)=>r.forEach((c,x)=>{if(c==='P'){sx=x;sy=y;r[x]='.'}}));
   let changed=true;while(changed){changed=false;const left=g.flat().filter(c=>/[1-5]/.test(c)).length,seen=new Set([sx+','+sy]),q=[[sx,sy]];
    while(q.length){const [x,y]=q.pop();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy,c=g[Y]?.[X],k=X+','+Y;if(c==null||seen.has(k)||'#t~oC'.includes(c)||(c==='5'&&left>1))continue;seen.add(k);if(/[1-5Bb=]/.test(c)){g[Y][X]=c==='='?'_':'.';changed=true}q.push([X,Y])}}}
   const f=g.flat();if(mode==='battle'&&f.some(c=>/[1-5]/.test(c)))out.push(`${mode} ${a.id} map ${mi}`);
   if(mode==='rescue'){const seen=new Set([sx+','+sy]),q=[[sx,sy]];let hit=false;while(q.length){const [x,y]=q.pop();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy,c=g[Y]?.[X],k=X+','+Y;if(c==null||seen.has(k)||'#t~oC'.includes(c))continue;if(c==='H')hit=true;seen.add(k);q.push([X,Y])}}if(!hit)out.push(`${mode} ${a.id} map ${mi}: Crystal unreachable`)}}return out});
  r.forEach(x=>bad('map can not be finished: '+x));console.log('maps checked');await ctx.close()}
 // reading challenges: each one opens, takes the right answer, and finishes
 {const ctx=await b.newContext();const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));await pg.goto(PAGE);
  const raw=fs.readFileSync(path.join(__dirname,'saves','v3.4-rich.json'),'utf8');await pg.evaluate(v=>{localStorage.clear();localStorage.setItem('maxellie.craft.v2',v)},raw);await pg.reload();
  const info=await pg.evaluate(()=>{const M=window.__MEC,p=M.DB().profiles.max;M.setCur('max');['r.cvc.a','r.cvc.i','r.cvc.o','r.cvc.u','r.cvc.e','r.dig','r.blend','r.vce','r.vt','r.rc','r.dip'].forEach(k=>p.skills[k]={log:[],state:'practicing'});p.learn.reading.placed=true;
   const bad=[];Object.values(M.RW).forEach(x=>{if(!x.emo||/[a-z]/i.test(x.emo))bad.push(x.w)});const emo={};Object.values(M.RW).forEach(x=>{(emo[x.emo]=emo[x.emo]||[]).push(x.w)});Object.entries(emo).forEach(([e,ws])=>{if(ws.length>1)bad.push('same picture: '+ws)});
   for(let i=0;i<200;i++){const s=M.wordSet(p,'r.cvc.a');if(new Set(s.choices.map(c=>c.emo)).size!==s.choices.length)bad.push('repeat picture in a set')}return bad});
  info.forEach(x=>bad('reading words: '+x));
  for(const kind of ['askPassword','askBuild','askChain','askSilly','askHeart','askRune']){
   await pg.evaluate(k=>{window.__done=undefined;window.__MEC.read[k]('Test',{cancel:1},ok=>{window.__done=ok})},kind);await pg.waitForTimeout(200);
   for(let step=0;step<40&&(await pg.evaluate(()=>window.__done===undefined));step++){
    const did=await pg.evaluate(()=>{const m=document.querySelector('#modal');const btn=(sel)=>{const e=m.querySelector(sel);if(e&&!e.disabled){e.click();return true}return false};
     const rw=m.querySelectorAll('.rword');const word=rw.length?[...rw[rw.length-1].querySelectorAll('.gph')].map(e=>e.dataset.g==='e*'?'e':e.dataset.g).join(''):null;
     if(m.querySelector('.cb.pic')&&word&&!m.querySelector('#slot'))return btn(`.cb.pic[data-v="${word}"]`)||btn('.cb.pic:not(:disabled)');
     if(m.querySelector('.tile2')&&!m.querySelector('#slot')&&!m.querySelector('#tl')){const pl=[...m.querySelectorAll('.plank')],at=pl.findIndex(x=>!x.classList.contains('on'));const emo=m.querySelector('.bigemo').textContent,w=Object.values(window.__MEC.RW).find(x=>x.emo===emo).w,gs=window.__MEC.graphs(w).map(g=>g==='e*'?'e':g);const t=[...m.querySelectorAll('.tile2:not(:disabled)')].find(x=>x.textContent===gs[at]);if(t){t.click();return true}return btn('.tile2:not(:disabled)')}
     if(m.querySelector('#tl'))return btn('#tl');if(/Level \d+!|is level/.test(m.textContent))return btn('.btn');return btn('.cb:not(:disabled)')||btn('.cut')||btn('.tile2:not(:disabled)')});
    await pg.waitForTimeout(did?700:400)}
   const d=await pg.evaluate(()=>window.__done);if(d===undefined)bad(`${kind} never finished`);await pg.evaluate(()=>{document.querySelector('#modal').classList.add('hide')})}
  errs.forEach(e=>bad('reading page error: '+e));console.log('reading challenges checked');await ctx.close()}
 await b.close();console.log(fails?`\n${fails} problem(s) found`:'\nAll checks passed');process.exit(fails?1:0)})();
