'use strict';
const {day,midnight,shift,range,summary,pad}=Trace;
const $=s=>document.querySelector(s), phone=window.Phone, main=$('main'),overlay=$('#overlay'),article=$('article');
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now=()=>Date.now(),today=()=>day(now());
const clock=(t,seconds=false)=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())+(seconds?':'+pad(d.getSeconds()):'')};
const md=(d,full=false)=>(full?d.slice(0,4)+'年':'')+(+d.slice(5,7))+'月'+(+d.slice(8))+'日';
function duration(ms){
  const m=Math.floor(ms/60000),h=Math.floor(m/60);
  return h?h+'小时'+(m%60?m%60+'分':''):m?m+'分钟':Math.max(0,Math.floor(ms/1000))+'秒';
}
const big=ms=>'<div class="big">'+(ms>0&&ms<60000?Math.floor(ms/1000)+'<span>秒</span>':Math.floor(ms/3600000)+'<span>小时</span>'+Math.floor(ms/60000%60)+'<span>分</span>')+'</div>';
const elapsed=ms=>[ms/3600000,ms/60000%60,ms/1000%60].map(n=>pad(Math.max(0,Math.floor(n)))).join(':');
const badge=k=>`<span class="badge" style="background:${cats[k][2]};color:${cats[k][3]}">${icon(k,25)}</span>`;
const name=k=>esc(cats[k][0]);
const btn=(action,body,cls='btn')=>`<button type="button" class="${cls}" data-do="${action}">${body}</button>`;
const ib=(action,key,label,disabled=false)=>`<button aria-label="${label}" class="icon" data-do="${action}" ${disabled?'disabled':''}>${icon(key,19)}</button>`;
const section=(label,right='')=>`<div class="heading"><h2>${label}</h2>${right}</div>`;
let data,cats,rows,date=today(),page=0,mode='day',info={},parts=[],draft,pending,apps=[],syncing=false,loaded=false,lastDay=today(),toastTimer,focusKind='';
function toast(text){
  const item=$('#toast');item.textContent=text;item.className='show';clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>item.className='',2350);
}
function popup(title,body){
  article.innerHTML=`<div class="between"><h2>${title}</h2>${ib('close','close','关闭')}</div>`+body;
  overlay.hidden=false;article.scrollTop=0;document.body.style.overflow='hidden';
}
function closeSheet(){overlay.hidden=true;document.body.style.overflow='';article.innerHTML='';pending=null}
function goBack(){
  if(!overlay.hidden){closeSheet();return true}
  if(page!==0||date!==today()){date=today();navigate(0);return true}
  return false;
}
function rebuild(){
  cats={...base};
  data.custom.forEach(({id,name},i)=>cats[id]=[name,...base[Object.keys(base)[i%7]].slice(1)]);
  rows=Trace.timeline(data);
}
function commit(next,msg='',dismiss=true){
  const json=JSON.stringify(next);
  if(phone){if(!phone.save(json))throw Error('保存失败，请检查可用空间')}
  else localStorage.setItem('trace',json);
  data=next;rebuild();if(dismiss)closeSheet();render();if(msg)toast(msg);
}
function status(){info=phone?JSON.parse(phone.status()):{}}
function resumeApp(){
  if(!loaded)return;
  status();render();
  if(phone&&!syncing){
    syncing=true;
    phone.scan(0);
  }
}
function receive(batch){
  syncing=false;
  if(!batch){toast('读取失败，请稍后再试');return}
  if(!batch.length)return;
  try{
    const events=Trace.mergeEvents(data.events,batch.filter(v=>v[1]<=now()));
    if(JSON.stringify(events)!==JSON.stringify(data.events))commit({...data,events},'',false);
    phone.prune(now()-5*86400000);
  }catch(e){toast(e.message)}
}
function restore(text){
  try{
    pending=Trace.check(JSON.parse(text),now());
    popup('恢复本地备份','<p class="help">包含 '+pending.rows.length+' 条手动记录和 '+pending.events.length+' 条自动采集数据。恢复会替换当前记录和分类设置，建议先导出备份。手机权限不变，设备近期数据仍可能同步。</p>'+btn('confirmRestore','替换并恢复','btn danger'));
  }catch(e){toast('备份无效，请选择时迹导出的 JSON 文件')}
}
const active=()=>data.rows.find(r=>r.e===null);
function navigate(target){
  closeSheet();page=target;render();window.scrollTo(0,0);
}
function datePicker(){
  popup('选择日期',`<input aria-label="日期" id="date" type="date" max="${today()}" value="${date}"><div class="row">${btn('today','回到今天','btn soft')}${btn('pickDate','查看')}</div>`);
}
function jump(n){
  if(page===1&&mode==='month'){
    const d=new Date(midnight(date));d.setDate(1);d.setMonth(d.getMonth()+n);date=day(d);
  } else date=shift(date,n*((page===1&&mode==='week')?7:1));
  if(date>today())date=today();render();
}
function picker(){
  const r=range(date,page===1?mode:'day');
  const dayLabel=date===today()?'今天':date===shift(today(),-1)?'昨天':md(date,date.slice(0,4)!==today().slice(0,4));
  const label=page===1&&mode==='month'?date.slice(0,4)+'年'+Number(date.slice(5,7))+'月':
    page===1&&mode==='week'?md(r.first)+' – '+md(shift(r.first,6)):dayLabel;
  return `<div class="row datebox">${ib('prev','prev','上一个')}${btn('calendar',icon('calendar',17)+label,'date')}${ib('next','next','下一个',r.to>now())}</div>`;
}
function tiles(keys,prefix,selected,totals){
  return '<div class="grid">'+keys.map(k=>{
    const v=totals?.[k];
    const detail=totals?'<small>'+(v?duration(v):k==='more'?'查看全部':'—')+'</small>':'';
    return btn(prefix+':'+k,badge(k)+'<span>'+name(k)+'</span>'+detail,'tile'+(selected===k?' selected':''));
  }).join('')+'</div>';
}
const all=()=>Object.keys(cats).filter(k=>k!=='more');
const runningText=r=>`<span class="dot"></span>${name(r.k)} <span class="live" id="timer">${elapsed(now()-r.s)}</span>`;
function hero(s){
  const current=active(), auto=info.usage&&info.access||info.walk;
  let bar=current?btn('editActive',runningText(current),'action')+btn('stop','结束','pill'):
    btn('nav:2',icon('auto',18)+(auto?'自动记录中':'开启自动记录')+icon('next',14),'action')+btn('add',icon('plus',17)+'补记','pill');
  return `<div class="hero"><div class="between"><div><div class="tag">${date===today()?'今日':'当日'}已记录</div>${big(s.total)}
    <div class="sub">未记录 ${duration(s.elapsed-s.total)}</div></div>${ring(s)}</div>
    <div class="between footer">${bar}</div></div>`;
}
function entries(list,r){
  parts=[...list].reverse();
  return parts.map(({r:row,a,b},i)=>{
    const open=row.e===null&&r.to>now();
    const source=open?'计时中':row.source;
    const mark=source?`<span class="source ${source==='推测'?'guess':''}">${source}</span>`:'';
    return btn('edit:'+i,badge(row.k)+`<div class="grow"><b>${name(row.k)}</b>${mark}
      <small>${clock(a)} – ${open?'现在':b===r.to?'24:00':clock(b)}${row.note?' · '+esc(row.note):''}</small></div>
      <b class="nowrap">${duration(b-a)}</b>`+icon('next',14),'entry');
  }).join('');
}
function home(){
  const r=range(date),s=summary(rows,r.from,r.to,now()),isToday=date===today();
  const markers=s.parts.map(({r:row,a,b})=>`<i style="left:${100*(a-r.from)/s.span}%;width:${100*(b-a)/s.span}%;background:${cats[row.k][1]}"></i>`).join('');
  const label=date===today()?'今天':md(date);
  return `<header><div class="row"><span class="brand">${icon('clock',23)}</span><h1>时迹</h1></div>${picker()}</header>
    ${hero(s)}
    ${section(isToday?'快捷计时':'快捷补记','<span class="sub">'+(isToday?(active()?'轻点切换活动':'轻点开始计时'):'轻点补记活动')+'</span>')}
    ${tiles(Object.keys(base).slice(0,8),isToday?'start':'past',isToday?active()?.k:null,s.total?Object.fromEntries(s.ranked):null)}
    ${section('时间线',btn('add',icon('plus',16)+' 补记','link'))}
    <div class="card"><div class="daybar"><div class="track">${markers}</div><div class="between scale"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div></div>
    <div class="entries">${s.parts.length?entries(s.parts,r):`<div class="empty">${icon('clock',28)}<p>${label}还没有记录</p>${!info.usage&&!info.walk?btn('nav:2','设置自动记录','link'):btn('add','补记一段时间','link')}</div>`}</div></div>`;
}
function stats(){
  const r=range(date,mode),s=summary(rows,r.from,r.to,now());
  const buttons=['day','week','month'].map((m,i)=>btn('mode:'+m,['日','周','月'][i],m===mode?'active':'')).join('');
  let bars='';
  for(let i=0;i<r.count;i++){
    const d=shift(r.first,i),{from,to}=range(d),slice=summary(rows,from,to,now());
    const label=mode==='week'?'一二三四五六日'[i]:i%5===0?i+1:'';
    bars+=`<button class="bar" data-do="bar:${d}" aria-label="${md(d)} ${duration(slice.total)}" ${d>today()?'disabled':''}>
      ${mode==='week'?'<b>'+(slice.total?(slice.total/3600000).toFixed(1)+'h':'')+'</b>':''}
      <div>${slice.ranked.map(([k,v])=>`<i style="height:${100*v/slice.span}%;background:${cats[k][1]}"></i>`).join('')}</div><span>${label||'&nbsp;'}</span></button>`;
  }
  const ranks=s.ranked.map(([k,v])=>btn('detail:'+k,`${badge(k)}<div class="grow"><div class="between"><b>${name(k)}</b><b>${duration(v)}</b></div>
    <div class="track"><i style="left:0;width:${100*v/s.total}%;background:${cats[k][1]}"></i></div></div><span class="sub">${(100*v/s.total).toFixed(1)}%</span>`,'rank row' )).join('');
  const count=Math.min(r.count,Math.round((midnight(today())-r.from)/86400000)+1);
  return `<header><h1>统计</h1>${picker()}</header><div class="segment">${buttons}</div>
    <div class="hero" style="margin-top:16px"><div class="between"><div>累计记录${big(s.total)}<small>${mode==='day'?'未记录 '+duration(s.elapsed-s.total):'日均记录 '+duration(s.total/count)}</small></div>${mode==='day'?ring(s):''}</div>
    ${mode!=='day'?'<div class="chart" style="gap:'+(mode==='week'?2:.6)+'%">'+bars+'</div>':''}</div>
    ${section('时间分配','<span class="sub">占已记录时长</span>')}
    <div class="card settings">${ranks||'<div class="empty">这段时间还没有记录<p>'+btn('nav:0','去记录','link')+'</p></div>'}</div>
    ${s.total?'<p class="help">用时最多的是「'+name(s.ranked[0][0])+'」。点击分类查看明细。</p>':''}`;
}
function detail(k){
  const r=range(date,mode),s=summary(rows,r.from,r.to,now());
  const list=s.parts.filter(p=>p.r.k===k);
  popup(name(k)+' · '+duration(list.reduce((sum,p)=>sum+p.b-p.a,0)),list.reverse().map(({a,b,r:row})=>
    btn('bar:'+day(a),`<div class="grow"><b>${md(day(a))} · ${duration(b-a)}</b><small>${clock(a)} – ${day(a)!==day(b)?md(day(b))+' ':''}${clock(b)} ${esc(row.note)}</small></div>`+icon('next',18),'entry')).join(''));
}
function setting(action,key,label,hint,on){
  return btn(action,`<span class="badge">${icon(key,20)}</span><div class="grow"><b>${label}</b><small>${hint}</small></div>`+
    (on===undefined?icon('next',17):'<span class="switch '+(on?'on':'')+'"></span>'),'setting');
}
function settings(){
  const used=info.usage&&info.access;
  return `<header><h1>自动记录</h1>${btn('sync',icon('sync',17)+' 刷新','link')}</header>
  <div class="card settings">
    ${setting('usage','phone','应用使用记录',used?'已开启 · 自动统计前台应用和游戏':'轻点授权，统计应用使用时间',used)}
    ${setting('apps','game','应用分类','把未识别的游戏或常用应用指定到分类')}
    ${setting('walk','walk','步行识别',info.walk?'后台计步中 · 无需定位':info.sensor?'携带手机时按连续步数估算时长':'此设备未检测到计步传感器',info.walk)}
  </div>
  ${section('作息推测')}
  <div class="card settings">
    ${setting('sleep','sleep','睡觉','取每晚最长的 3–13 小时熄屏时段',data.sleep)}
    ${setting('food','food','吃饭','饭点附近熄屏 10–90 分钟，每餐最多一段',data.food)}
    ${setting('meals','clock','我的饭点',data.meals.map(esc).join('　'))}
  </div>
  <p class="help">${used?'':'先开启应用使用记录，才能获取熄屏时间。'}推测结果带有标记，点时间线即可修正。关闭推测会隐藏该类推测结果。</p>
  ${section('活动和数据')}
  <div class="card settings">
    ${setting('custom','plus','添加活动','例如做实验、陪家人、练琴')}
    ${setting('backup','save','导出备份','含时间线、应用名称和分类设置')}
    ${setting('import','open','恢复备份','从时迹的 JSON 文件恢复')}
    ${setting('about','shield','记录说明','时迹 1.0.0 · 仅存本机')}
  </div>`;
}
function render(){
  main.innerHTML=[home,stats,settings][page]();
  $('nav').innerHTML=['clock','stats','auto'].map((k,i)=>btn('nav:'+i,'<span>'+icon(k,22)+'</span>'+['记录','统计','自动'][i],i===page?'active':'')).join('');
}
function appList(){
  const unique=new Map();
  for(const v of data.events)if(!v[2].startsWith('@'))unique.set(v[2],v);
  apps=[...unique.values()].reverse();
  popup('应用分类','<p class="help">按最近使用排序。更改后，历史和今后的同一应用都会重新归类。可以把游戏指定为「游戏」，也可以忽略某个应用。</p>'+
    (apps.length?apps.map((v,i)=>btn('map:'+i,`<div class="grow"><b>${esc(v[3])}</b><small>${esc(v[2])}</small></div>${Trace.appKind(data,v)==='skip'?'忽略':name(Trace.appKind(data,v))}${icon('next',15)}`,'entry')).join(''):'<p class="note">暂无应用记录。授权后使用其他应用几秒，再回到时迹刷新。</p>'));
}
function editor(row=null,k=''){
  const t=now(),r=range(date);
  const free=Trace.gaps(data.rows,r.from,Math.min(t,r.to));
  const last=free[free.length-1];
  if(!row&&!last){toast('已有手动记录覆盖这段时间，请先编辑或结束计时');return}
  const e=row?row.e:last.e;
  const s=row?row.s:Math.max(last.s,e-1800000);
  draft={row,k:row?row.k:k,s,e};
  const fields=(id,value)=>`<div class="timegrid"><input type="date" aria-label="${id}日期" id="${id}d" value="${day(value)}" max="${today()}"><input aria-label="${id}时间" type="time" id="${id}t" value="${clock(value)}"></div>`;
  const open=e===null;
  popup(row?'编辑记录':'补记活动',`
    ${row?.source?'<p class="note">'+row.source+' · '+esc(row.note)+'。保存为手动记录后，此段原始结果将被隐藏。</p>':''}
    <div id="choices">${tiles(all(),'choose',draft.k)}</div>
    <label>开始时间</label>${fields('s',s)}
    ${open?'<p class="help">正在计时，结束时间随当前时间更新。</p>':'<label>结束时间</label>'+fields('e',e)+
    '<div class="chips">'+[15,30,60,120].map(m=>btn('length:'+m,m>=60?m/60+' 小时':m+' 分钟','chip')).join('')+'</div>'}
    <label>备注</label><input type="text" maxlength="100" id="note" placeholder="选填" value="${esc(row?.note||'')}">
    <p class="help" id="span"></p><div class="warning" id="error"></div>
    ${btn('save','保存记录')}${open?btn('stop','结束计时','btn soft'):''}${row?btn('delete',row.source?'忽略这段时间':'删除记录','btn danger'):''}`);
  describe();
}
function field(id){
  const d=$('#'+id+'d').value,t=$('#'+id+'t').value;
  if(d===day(draft[id])&&t===clock(draft[id]))return draft[id];
  return Date.parse(d+'T'+t);
}
function describe(){
  const s=field('s'),e=draft.e===null?now():field('e');
  $('#span').textContent=e>s?'本次 '+duration(e-s)+(day(s)!==day(e)?' · 跨天自动拆分':'')+'，手动记录优先。':'结束时间应晚于开始时间';
}
function saveDraft(remove){
  const row=draft.row;
  try{
    const next=Trace.change(data,now(),state=>{
      if(row?.source)state.blocks=[...state.blocks,[row.s,row.e]];
      else if(row){
        const i=state.rows.findIndex(x=>x.s===row.s);
        if(i<0)throw Error('记录已变化，请重新打开');
        state.rows.splice(i,1);
      }
      if(!remove){
        if(!draft.k)throw Error('请先选择活动');
        const s=field('s'),e=draft.e===null?null:field('e');
        if(!Number.isFinite(s)||e!==null&&!(e>s))throw Error('结束时间应晚于开始时间');
        state.rows.push({k:draft.k,s,e,note:$('#note').value.trim()});
      }
    });
    commit(next,remove?'已移除':'已保存');
  }catch(e){$('#error').textContent=e.message;$('#error').scrollIntoView({block:'nearest'})}
}
function start(k){
  if(k==='more'){actions.more();return}
  if(date!==today()){editor(null,k);return}
  if(active()?.k===k){editor(active());return}
  const previous=active();
  commit(Trace.timer(data,k,now()),(previous?'已结束'+cats[previous.k][0]+'，':'')+'开始'+cats[k][0]);
}
function openCustom(){
  popup('添加活动','<input id="custom" placeholder="活动名称，最多 12 个字符" maxlength="12">'+btn('addCustom','添加到全部活动'));
}
const actions={
 close:closeSheet,nav:v=>navigate(+v),prev:()=>jump(-1),next:()=>jump(1),calendar:datePicker,
 today:()=>{date=today();closeSheet();render()},
 pickDate:()=>{const d=$('#date').value;if(!d||d>today()||d<'1970-01-01')return toast('请选择有效日期');date=d;closeSheet();render()},
 mode:v=>{mode=v;render()},bar:d=>{date=d;navigate(0)},detail,
 add:()=>editor(),edit:i=>editor(parts[i].r),editActive:()=>editor(active()),
 start,past:start,stop:()=>{if(active())commit(Trace.timer(data,null,now()),'计时已结束')},
 more:()=>popup('全部活动',tiles(all(),'start',active()?.k)+btn('custom',icon('plus',18)+'添加活动','btn soft')),
 choose:k=>{draft.k=k;$('#choices').innerHTML=tiles(all(),'choose',k)},
 length:v=>{
   const t=field('e')-v*60000;
   if(!Number.isFinite(t))return toast('请先选择结束时间');
   draft.s=t;$('#sd').value=day(t);$('#st').value=clock(t);describe();
 },
 save:()=>saveDraft(false),delete:()=>{$('[data-do="delete"]').textContent='再点一次确认移除';$('[data-do="delete"]').dataset.do='remove'},
 remove:()=>saveDraft(true),custom:openCustom,addCustom:()=>{
   const text=$('#custom').value.trim();
   if(!text||Object.values(cats).some(c=>c[0]===text))return toast('请填写不重复的活动名称');
   commit(Trace.change(data,now(),state=>state.custom.push({id:'c'+now(),name:text})),'已添加');
   actions.more();
 },
 sync:()=>{resumeApp();toast('正在更新本机记录')},
 usage:()=>{
   if(!phone)return toast('请在安卓手机上使用');
   if(info.usage&&info.access){phone.usage(false);status();render();toast('已暂停采集，历史记录保留');return}
   popup('授权应用使用记录','<p class="help">在系统设置中找到「时迹」，允许访问使用情况。时迹会读取近几天的应用名称、前台起止和亮灭屏时间，自动分类游戏。睡眠与用餐推测需要另外开启。所有数据只保存在本机。</p><p class="note">可以随时在这里暂停采集，或在系统设置撤销权限。</p>'+btn('allowUsage','前往系统授权'));
 },
 allowUsage:()=>{closeSheet();phone.usage(true);status();render()},
 walk:()=>{
   if(!info.sensor)return toast('此设备缺少计步传感器，可用快捷计时');
   if(info.walk){phone.walk(false);return}
   popup('开启步行识别','<p class="help">请允许身体活动和通知权限。时迹会在后台使用手机计步传感器，连续行走约 8 步后计入，超过 18 秒没有新步数就分段。短距离行走可能漏记，跑步也可能被算入。</p><p class="note">若手机限制后台运行，请在系统中允许时迹自启动并取消省电限制。</p>'+btn('allowWalk','开启识别'));
 },
 allowWalk:()=>{closeSheet();phone.walk(true)},
 sleep:()=>commit({...data,sleep:!data.sleep}),food:()=>commit({...data,food:!data.food}),
 meals:()=>popup('我的饭点','<p class="help">设置通常用餐的中间时间。时迹会挑选中点相差不超过 45 分钟、最接近的一段熄屏时间。</p>'+data.meals.map((v,i)=>'<label>'+['早餐','午餐','晚餐'][i]+'</label><input class="meal" type="time" value="'+v+'">').join('')+btn('saveMeals','保存饭点')),
 saveMeals:()=>{const meals=[...document.querySelectorAll('.meal')].map(x=>x.value);if(!meals.every(Boolean))return toast('请填写完整');commit({...data,meals},'已更新推测')},
 apps:appList,map:i=>{focusKind=apps[i][2];popup(esc(apps[i][3]),tiles(all(),'assign',Trace.appKind(data,apps[i]))+btn('assign:skip','忽略此应用','btn soft'))},
 assign:k=>{commit({...data,map:{...data.map,[focusKind]:k}},'分类已更新');appList()},
 backup:()=>{if(phone){commit(data);phone.document(true,'时迹-'+today()+'.json')}else toast('请使用安卓应用')},
 import:()=>phone?phone.document(false,''):toast('请使用安卓应用'),
 confirmRestore:()=>commit(pending,'备份已恢复'),
 about:()=>popup('时迹 · 记录说明','<p class="help">打开应用时同步近期记录，系统也会定期尝试采集。长时间未打开、省电限制、系统清理或缺少权限可能造成遗漏。应用前台时长不一定等于实际操作时长。</p><p class="help">点一个活动即可计时，再点其他活动会自动切换。跨午夜的记录按自然日分摊。每段时间只计算一次，优先采用手动记录，其次为步行、已分类应用、作息推测，最后是其他手机使用。</p><p class="help">熄屏不等于睡觉或吃饭。点击时间线可修正或忽略，手动修改的时间不再重复推测。备份包含私人使用记录，请妥善保管。</p>')
};
document.addEventListener('click',event=>{
  if(event.target===overlay)return closeSheet();
  const b=event.target.closest('[data-do]');
  if(!b)return;
  const [action,value]=b.dataset.do.split(':');
  try{actions[action](value)}catch(e){toast(e.message)}
});
article.addEventListener('change',()=>{if($('#span'))describe()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')goBack()});
function init(){
  try{
    const raw=phone?phone.load():localStorage.getItem('trace');
    data=raw?Trace.check(JSON.parse(raw),now()):Trace.fresh();
    rebuild();loaded=true;resumeApp();
  }catch(e){loaded=false;main.textContent='读取失败，请检查系统时间后重新打开。原数据已保留。'+e.message}
}
init();
let minute=Math.floor(now()/60000);
setInterval(()=>{
  if(!loaded||!overlay.hidden||document.hidden)return;
  if(today()!==lastDay){
    if(date===lastDay)date=today();lastDay=today();render();
  }
  if($('#timer')&&active())$('#timer').textContent=elapsed(now()-active().s);
  if(Math.floor(now()/60000)!==minute){minute=Math.floor(now()/60000);render()}
},1000);
