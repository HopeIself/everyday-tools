const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('url');
const path=require('path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
    page.setDefaultTimeout(3000);
    const errors=[];
    page.on('pageerror',x=>errors.push(String(x)));
    const click=async id=>page.locator('[data-do="'+id+'"]').last().click();
    await page.clock.setFixedTime(new Date('2026-12-19T20:45:13'));
    await page.goto(pathToFileURL(path.resolve('web/index.html')).href);
    await click('start:game');
    await page.clock.setFixedTime(new Date('2026-12-19T21:00:13'));
    await click('start:walk');
    await page.reload();
    await page.clock.setFixedTime(new Date('2026-12-19T21:22:13'));
    await click('stop');
    assert.match(await page.locator('.big').innerText(),/37/);
    await click('add');await click('choose:food');await click('length:15');await click('save');
    await click('edit:0');await click('choose:study');await click('save');
    await click('nav:2');await click('meals');await click('saveMeals');await click('custom');
    await page.fill('#custom','练琴');await click('addCustom');await click('close');
    await page.evaluate(()=>{
      const d=Trace.fresh(),t=v=>Date.parse('2026-12-19T'+v);
      if(d.sleep||d.food) throw Error('默认推测应关闭');
      d.sleep=true;d.food=true;
      d.events=[[t('00:00')-1800000,t('07:23'),'@off','',0],[t('07:25'),t('07:54'),'@off','',0],[t('08:02'),t('08:30'),'@walk','',0],
      [t('12:00'),t('12:31'),'@off','',0],[t('18:21'),t('18:50'),'@off','',0],[t('19:30'),t('20:43'),'game.example','模拟游戏',1],[t('21:00'),t('21:21'),'@walk','',0]];
      d.rows=[{k:'study',s:t('09:00'),e:t('11:30'),note:'英语'},{k:'work',s:t('13:20'),e:t('17:30'),note:'项目开发'}];
      for(let i=1;i<6;i++)d.rows.unshift({k:'study',s:t('08:00')-86400000*i,e:t('12:00')-86400000*i+i*4300000,note:''});
      commit(d);info={usage:true,access:true,walk:true,sensor:true};navigate(0);
      document.querySelector('#toast').hidden=true;
    });
    async function snap(name){await page.screenshot({path:'.local/'+name+'.png'})}
    await snap('home');await click('nav:1');await snap('stats');await click('mode:week');await snap('week');await click('mode:month');
    await click('detail:sleep');await click('close');await click('nav:2');await snap('settings');await click('apps');await click('map:0');await click('assign:study');await click('close');
    await click('nav:0');await click('edit:0');await click('delete');await click('remove');
    await page.reload();assert.equal(await page.evaluate(()=>data.blocks.length),1);
    for(const w of [320,360,430,768]){
      await page.setViewportSize({width:w,height:760});
      for(const id of ['nav:0','nav:1','mode:month','nav:2']){
        await click(id);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+id+' '+w);
      }
    }
    assert.deepEqual(errors,[]);console.log('UI workflow passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
