'use strict';
const test=require('node:test'), assert=require('node:assert/strict'),T=require('../web/core');
const t=v=>Date.parse('2026-12-19T'+v),now=t('23:59'),start=t('00:00'),m=60000;
const sum=(d,day='2026-12-19')=>{
  const {from,to}=T.range(day);
  return T.summary(T.timeline(d),from,to,now);
};
test('跨天睡眠按两天分摊，切换计时无重复',()=>{
  let state=T.timer(T.fresh(),'sleep',start-60*m);
  state=T.timer(state,'walk',t('07:00'));
  state=T.timer(state,null,t('07:30'));
  assert.equal(sum(state,'2026-12-18').total,60*m);
  assert.deepEqual(sum(state).ranked,[['sleep',420*m],['walk',30*m]]);
  assert.deepEqual(T.gaps(state.rows,start,t('08:00')),[{s:t('07:30'),e:t('08:00')}]);
});
test('拒绝重叠、未来时间、损坏的备份',()=>{
  const d=T.timer(T.fresh(),'work',t('09:00'));
  assert.throws(()=>T.change(d,now,x=>x.rows.push({s:t('09:01'),e:t('09:30'),k:'game',note:''})),/重叠/);
  assert.throws(()=>T.check(d,start),/未来/);
  assert.throws(()=>T.check({...d,meals:['aa']},now));
  assert.equal(d.rows.length,1);
});
test('计步优先于游戏，手动记录优先于计步，忽略项不会恢复',()=>{
  const d=T.fresh();
  d.events=[[t('08:00'),t('09:00'),'abc','示例',1],[t('08:10'),t('08:30'),'@walk','',0]];
  d.rows=[{k:'work',s:t('08:15'),e:t('08:20'),note:''}];
  d.blocks=[[t('08:40'),t('08:50')]];
  assert.deepEqual(sum(d).ranked,[['game',30*m],['walk',15*m],['work',5*m]]);
  d.map.abc='study';
  assert.equal(sum(d).ranked[0][0],'study');
  d.map.abc='skip';assert.equal(sum(d).total,20*m);
});
test('睡眠和饭点使用熄屏证据，同一餐只取最接近的时段',()=>{
  const d=T.fresh();
  d.food=true;d.sleep=true;d.meals[1]='12:15';
  d.events=[[start-60*m,t('07:00')],[t('11:30'),t('11:55')],[t('12:00'),t('12:30')],[t('14:00'),t('14:30')]].map(v=>[...v,'@off','',0]);
  assert.deepEqual(sum(d).ranked,[['sleep',420*m],['food',30*m]]);
  d.food=false;d.sleep=false;assert.equal(sum(d).total,0);
});
test('重复同步幂等，计步片段按最新结束时间延长',()=>{
  const a=[start,start+10*m,'@walk','',0],b=[...a];b[1]+=m;
  assert.deepEqual(T.mergeEvents([a],[b,a]),[b]);
});
test('跨年一周、闰月与运行中的计时',()=>{
  assert.equal(T.range('2027-01-01','week').first,'2026-12-28');
  assert.equal(T.range('2024-02-02','month').count,29);
  const d=T.timer(T.fresh(),'rest',start);
  d.events=[[start,start+m,'app','app',1]];
  assert.equal(sum(d).total,now-start);
  assert.equal(T.timeline(d).length,1);
});
test('随机重叠片段每秒只计算一次',()=>{
  const d=T.fresh(),covered=new Set();
  for(let i=1;i<=300;i++){
    const a=i*17%1500,b=a+i%32+1;
    for(let x=a;x<b;x++)covered.add(x);
    d.events.push([start+a*1000,start+b*1000,'app'+i,'test',i%2]);
  }
  assert.equal(sum(d).total,covered.size*1000);
});
