
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url');
const m=require('../web/data.js');
for(let i=0;i<7;i++){
 const date=m.shift('2026-12-28',i),d=m.newData(date);
 const pattern=Array.from({length:7},(_,j)=>m.schedule(m.shift(date,j),d.days));
 assert.deepEqual(pattern,[0,-1,1,-1,2,-1,-1]);
 d.logs=[0,2,4,4,-1,7].map(n=>({date:m.shift(date,n),full:true}));
 assert.equal(m.doneDays(d,date),3)
}
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try{
const page=await browser.newPage({viewport:{width:375,height:810}});
page.setDefaultTimeout(3200);
const errors=[];
page.on('pageerror',err=>errors.push(err.message));
const click=a=>page.locator('[data-a="'+a+'"]').first().click();
const seq=async(...actions)=>{for(const a of actions)await click(a)};
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('xd-v1')));
const text=()=>page.locator('body').innerText();
await page.goto(pathToFileURL(resolve(process.argv[2]||'web/index.html')).href);
await seq('begin:0','start:0:2','more','pause','later');
assert.ok((await state()).session.paused);
await page.reload();
await seq('resume','advance','rep:1','record');
assert.equal((await state()).session.items[0].reps,11);
await page.evaluate(()=>{data.session.end=Date.now()-1;tick()});
await seq('record','advance');
await page.fill('#kg','2.5');

await click('record');
assert.equal((await state()).session.items[2].kg,2.5);
for(let j=3;j<10;j++)await seq('advance','record');
await seq('advance','effort:2','finish');
const done=await state();
assert.equal(done.logs.length,1);assert.equal(done.logs[0].items.length,10);assert.ok(done.logs[0].full);assert.equal(done.logs[0].effort,'吃力');
console.log('PASS 10 sets, pause, resume, auto timer, weight, cooldown, completion');
await click('measure');await page.fill('#m1','94.5');await click('saveM');await page.reload();
await click('page:2');assert.match(await text(),/94.5 cm/);
await click('cardio');await page.fill('#mins','5');await page.fill('#floors','4');await click('saveCardio');
assert.equal((await state()).cardio[0].floors,4);
await seq('page:0','switch','switchTo:1','begin:1','start:1:1','advance','replace','use:row','record','advance','skip','leave','endEarly','stop','finish');
assert.equal((await state()).logs[0].full,false);
assert.equal((await state()).logs[0].items[0].id,'row');
await seq('page:0','switch','switchTo:2','begin:2','start:2:1','advance','record','advance','record','advance','record','advance','record','advance','record','advance','finish');
assert.equal((await state()).logs.length,3);
console.log('PASS all courses, partial training, swap, stair and measurement persistence');
await click('page:3');
assert.match(await text(),/3 次训练/);
assert.ok((await text()).includes('2.5kg'));
assert.ok(!(await text()).includes('94.5'));
await seq('page:1','filter:3');
assert.equal(await page.locator('.items .item').count(),2);
console.log('PASS local training summary, measurements excluded');
for(const width of [320,360,390,768,1280]){
 await page.setViewportSize({width,height:800});
 for(let i=0;i<4;i++){
   await click('page:'+i);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px tab '+i);
 }
}
assert.deepEqual(errors,[]);
console.log('PASS 20 screen checks, no JS errors');
}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
