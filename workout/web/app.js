
'use strict';
const $=s=>document.querySelector(s), today=()=>dateKey(new Date()),native=window.XD;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const short=k=>`${+k.slice(5,7)}月${+k.slice(8)}日`;
const read=()=>JSON.parse(localStorage.getItem('xd-v1')||'null')||newData(today());
let data=read(),page=0,sel=today(),override=null,filter='全部',metric=1,dialog='',timer,
    lastDate=today(),effort='适中';
const time=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
const save=()=>{try{localStorage.setItem('xd-v1',JSON.stringify(data))}catch{toast('存储空间不足，记录无法保存')}};
save();
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',2800)}
const btn=(action,label,cls='btn')=>`<button class="${cls}" data-a="${action}">${label}</button>`;
const ib=(action,key,label)=>`<button aria-label="${label}" class="icon" data-a="${action}">${icon(key)}</button>`;
const section=(t,right='')=>`<div class="row section"><h2>${t}</h2>${right}</div>`;
const track=n=>`<div class="track"><span style="width:${Math.min(100,n*100)}%"></span></div>`;
const tip=t=>`<p class="info">${t}</p>`;
const pills=(arr,a,selected)=>`<div class="flex wrap filters">${arr.map((x,i)=>btn(a+':'+i,x,'pill'+(x===selected?' sel':''))).join('')}</div>`;
const field=(id,t,placeholder='',value='',type='text',attrs='')=>`<label>${t}<input id="${id}" autocomplete="off" type="${type}" placeholder="${esc(placeholder)}" value="${esc(value)}" ${attrs}></label>`;
function openBox(title,html,id='sheet'){
 dialog=id;
 $('#overlay').innerHTML=`<div class="shade" data-a="close"><section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${title}</h2>${ib('close','close','关闭')}</header>${html}</section></div>`;
}
function closeBox(){dialog='';$('#overlay').innerHTML=''}
function render(reset=false){
 closeBox();
 const live=page===4;
 const titles=['训练','动作库','进展','复盘'];
 const brand=`${logo}型动`;
 $('#app').innerHTML=`<main class="${live?'workout':''}">${live?sessionView():`<header>${page===0?`<div class="brand homebrand">${brand}</div><h1 class="desk" style="margin:0">我的训练</h1>`:`<h1>${titles[page]}</h1>`}<div class="flex">${page===0?`<button class="date" data-a="week">${short(today())} · 周${dayNames[dow(today())]}</button>`:''}${ib('settings','gear','训练设置')}</div></header>${[home,library,progress,coach][page]()}`}</main>${live?'':`<nav><div class="brand desk">${brand}</div>${titles.map((x,i)=>btn('page:'+i,`<span class="mini">${icon(['train','book','chart','star'][i],22)}</span>${x}`,'tab '+(page===i?'chosen':''))).join('')}</nav>`}`;
 if(native)native.awake(live&&!data.session.paused);
 if(reset)scrollTo(0,0);
 if(live)tick();
}
const fullOn=k=>data.logs.find(l=>l.date===k&&l.full);
function week(){
 return `<div class="week">${Array.from({length:7},(_,i)=>{
   const k=shift(cycleStart(today(),data.days),i),done=fullOn(k);
   return btn('day:'+k,`<span>${dayNames[dow(k)]}</span><strong>${+k.slice(-2)}</strong><b></b>`,`day ${k===sel?'active':''} ${k===today()?'today':''} ${schedule(k,data.days)>=0?'planned':''} ${done?'trained':''}`)
 }).join('')}</div>`;
}
function item(id,sets=2,action='detail:'+id,sub=''){
 const [name,g,e,n]=exercises[id],side=exercises[id][7];
 const tag=e==='哑铃'?'db':e==='弹力绳'?'band':'';
 return btn(action,`<div class="thumb ${tag} ${['bridge','press','dead'].includes(id)?'flat':''}">${pose(id)}</div><div class="grow"><h3>${name}</h3><small>${sub||`${g}　${sets} 组 × ${side?'每侧 ':''}${n} 次`}</small></div>${icon('next',16)}`,'item')
}
function home(){
 const s=data.session,scheduled=schedule(sel,data.days),finished=fullOn(sel);
 let p=override??finished?.plan??scheduled;
 if(s)p=s.plan;
 const rest=p<0,plan=plans[p],ids=s?.ids||plan?.ids,now=sel===today(),preview=!now&&!s;
 const count=doneDays(data,today());
 let title=s?'继续训练':finished&&override===null?'查看记录':rest?'记录有氧':preview?'今天练这节':'开始训练';
 const action=s?'resume':finished&&override===null?'log:'+finished.id:rest?'cardio':'begin:'+p;
 const tag=s?'进行中':finished&&override===null?'训练已完成':rest?'主动恢复':`${now?'今日训练':short(sel)}　/　${'ABC'[p]}`;
 return `${week()}<div class="homegrid"><div><div class="hero"><div class="eyebrow">${tag}</div><h1>${rest?'休息与恢复':plan.title}</h1><div class="flex">${icon('time',15)}${s?`${s.items.length} 组已练`:rest?'轻松活动':`约 25 分钟`}　${icon(rest?'stairs':'list',15)}${rest?'可选':ids.length+' 个动作'}</div>${btn(action,icon(s||!rest?'play':'plus',16)+title,'btn lime')}</div>
 ${s?tip('训练进度已保存。继续后，从上次停下的地方开始。'):now&&!finished&&fullOn(shift(today(),-1))&&!rest?tip('昨天刚完成力量训练，今天可先休息。若还有酸痛，等恢复后再练。'):''}
 ${section(rest?'恢复日建议':`训练清单 <small>${ids.length} 个动作</small>`,s?'':btn('switch',icon('swap',16)+'切换课程','textbtn'))}
 ${rest?`<div class="card"><h3>给肌肉留出恢复时间</h3><p class="note">可以完全休息，或散步几分钟。若双腿有明显酸痛，今天跳过楼梯。</p></div>`:`<div class="items">${ids.map(x=>item(x,s?.sets||2)).join('')}</div><p class="note">含 5 分钟热身和 5 分钟放松。第一次可先做每个动作 1 组。</p>`}
 <div class="mobileOnly">${stairCard()}</div></div>
 <aside class="side">${stats(count)}${section('本周计划')}${planList(false)}<div class="mt">${stairCard()}</div></aside></div>`;
}
function stairCard(){
 return `<button class="card row block" data-a="cardio"><span class="flex">${icon('stairs')}<b>爬楼梯与步行</b></span><span class="flex muted">记录有氧 ${icon('next',15)}</span></button>`
}
function planList(change){
 return `<div class="items">${plans.map((p,i)=>btn((change?'switchTo:':'preview:')+i,`<b class="icon lime">${'ABC'[i]}</b><div class="grow"><h3>${p.title}</h3><small>周${dayNames[data.days[i]]} · 约 25 分钟</small></div>${icon('next',16)}`,'item')).join('')}</div>`
}
function library(){
 const ids=Object.keys(exercises).filter(id=>filter==='全部'||exercises[id][1]===filter);
 return `${pills(['全部',...groups],'filter',filter)}${section('居家动作',`<small>${ids.length} 个动作</small>`)}<div class="items">${ids.map(id=>item(id,2,'detail:'+id,exercises[id][1]+' · '+exercises[id][2])).join('')}</div>`;
}
function demo(id){
 return `<div class="demo"><div>${pose(id,false)}<small>起始</small></div>${icon('next')}<div>${pose(id)}<small>发力</small></div></div>`;
}
const cues=id=>exercises[id].slice(4,7).map((t,i)=>`<div class="step"><b>${i+1}</b>${t}</div>`).join('');
function lastItem(id){for(const log of data.logs){const prev=log.items.filter(i=>i.id===id);if(prev.length)return `${prev.map(i=>i.reps+'次'+(i.kg?` × ${i.kg}kg`:'')).join('、')} · ${log.effort}`}return ''}
function detail(id){
 const [name,g,e,n]=exercises[id],prev=lastItem(id);
 openBox(name,`${demo(id)}<h3>${g} · ${e} · 每组${exercises[id][7]?'每侧':''} ${n} 次</h3>${cues(id)}${tip(prev?'上次记录　'+prev:'动作放慢，自然呼吸。有疼痛就停下。')}${btn('close','知道了','btn block')}`);
}
function settings(){
 openBox('训练设置',`<div class="card"><h3>居家入门 · 每周 3 练</h3><p class="note">哑铃、弹力绳、徒手，另可记录爬楼梯。选择第一节课的星期，其余两节隔天安排。</p>
 <div class="stack"><label>第一节课<select id="first">${[...dayNames].map((v,i)=>`<option value="${i}" ${i===data.days[0]?'selected':''}>周${v}</option>`).join('')}</select></label>
 <label>组间休息<select id="rest">${[60,75,90,120].map(v=>`<option ${v===data.rest?'selected':''} value="${v}">${v} 秒</option>`).join('')}</select></label></div><p class="note">每个训练周从第一节课开始计算，调整安排不会更改已存记录。</p>${btn('prefs','保存安排','btn block')}</div>
 <div class="items">${btn('safety',icon('book')+'<b class="grow">训练安全与参考资料</b>'+icon('next',16),'item')}</div><p class="note">型动 1.0.0 · 训练与围度仅存于本机。卸载或清除应用数据会丢失记录。</p>`)
}
function safety(){
 openBox('开始之前',`<div class="card"><h3>从轻重量开始</h3><p class="note">本计划面向一般健康成年人。若有慢性病、近期损伤或运动限制，开始前先咨询专业人士。选择能轻松控制的重量，动作变形就减重或停下。疼痛、眩晕或胸闷时立即停止，症状严重及时求助。</p><h3>给身体恢复时间</h3><p class="note">避免相同肌群连续两天负重训练。每周三节以力量为主，不能代替全部有氧活动。一般成人可逐步向每周 150 分钟中等强度有氧活动靠近。</p></div>
 <h3>编排参考</h3><p class="note">Mayo Clinic · Weight training: Do’s and don’ts of proper technique<br>American Heart Association · Warm Up, Cool Down<br>CDC · Adding Physical Activity as an Adult</p>`)
}


function intro(p){
 const plan=plans[p],recent=data.logs.some(l=>[today(),shift(today(),-1)].includes(l.date));
 openBox(plan.title,`<p class="note">现在开始会记入今天。轻重量起步，动作做稳后再增加次数或重量。</p>
 ${recent?tip('今天或昨天已有力量训练。建议先恢复，避免连续两天练同一肌群。'):''}
 <div class="card">${[['热身','5 分钟'],['力量训练','5 个动作'],['慢走放松','5 分钟']].map(([a,b])=>`<div class="row step"><b>✓</b><span class="grow">${a}</span><small>${b}</small></div>`).join('')}</div>
 <p class="note">如有伤病或运动限制，请先咨询专业人士。训练中疼痛或头晕，立即停止。</p>
 <div class="stack">${btn('start:'+p+':2','标准练习 · 2 组 / 约 25 分钟','btn block lime')}${btn('start:'+p+':1','轻量体验 · 1 组 / 约 17 分钟','btn white block')}${btn('safety','查看安全说明','textbtn')}</div>`);
}
function start(p,sets){
 if(data.session)return;
 data.session={plan:p,sets,ids:[...plans[p].ids],idx:0,items:[],elapsed:0,paused:false,stamp:Date.now(),phase:'warm',end:Date.now()+300000,duration:300};
 page=4;effort='适中';save();render(true);
}
const elapsed=s=>Math.max(0,s.elapsed+(s.paused?0:Date.now()-s.stamp));
const remaining=s=>Math.max(0,Math.ceil(((s.paused?s.left:s.end-Date.now())||0)/1000));
function pause(){
 const s=data.session;
 if(!s||s.paused)return;
 s.elapsed=elapsed(s);s.left=Math.max(0,s.end-Date.now());s.paused=true;save();
}
function resume(){
 const s=data.session;
 if(!s)return;
 if(s.paused){s.stamp=Date.now();s.end=s.stamp+s.left;s.paused=false}
 page=4;save();render(true)
}
function phase(name,seconds=0){
 const s=data.session;
 s.phase=name;s.duration=seconds;s.end=Date.now()+seconds*1000;s.left=seconds*1000;
 if(name==='work'){
   const id=s.ids[Math.floor(s.idx/s.sets)],prev=s.items.filter(i=>i.id===id).at(-1)||data.logs.flatMap(l=>l.items).find(i=>i.id===id);
   s.reps=exercises[id][3];s.kg=prev?.kg||'';
 }
 if(name==='done')pause();
 save();render(true);
}
function tick(){
 const s=data.session;if(!s||page!==4||s.paused)return;
 const left=remaining(s);
 if($('#elapsed'))$('#elapsed').textContent=time(Math.floor(elapsed(s)/1000));
 if($('#clock')){
   $('#clock').textContent=time(left);$('.dial').style.setProperty('--p',left/s.duration*100+'%');
   if(!left&&!dialog){if(native)native.beep();phase(s.phase==='cool'?'done':'work')}
 }
}
setInterval(()=>{
 if(today()!==lastDate&&page<4&&!dialog){lastDate=sel=today();override=null;render()}
 tick();
},500);
function sessionView(){
 const s=data.session;
 if(s.phase==='done')return finishView(s);
 const i=Math.floor(s.idx/s.sets),id=s.ids[i],x=exercises[id],work=s.phase==='work',warm=s.phase==='warm',cool=s.phase==='cool';
 const header=`<header>${ib('leave','back','退出训练')}<b>${plans[s.plan].title}</b><div class="flex"><b id="elapsed" class="mono">${time(Math.floor(elapsed(s)/1000))}</b>${ib(s.paused?'resume':'pause',s.paused?'play':'pause',s.paused?'继续':'暂停')}</div></header>${track(s.idx/totalSets(s))}`;
 if(s.paused)return `${header}<div class="centered" style="padding:68px 0"><h1>训练已暂停</h1><p class="note">已记录 ${s.items.length} 组</p><div class="stack mt">${btn('resume','继续训练','btn lime')}${btn('later','保存进度，返回首页','btn white')}${btn('endEarly','提前结束','textbtn center')}</div></div>`;
 if(!work){
   const [title,desc,action]=warm?['热身','先原地慢走，逐渐加快步伐。活动肩膀和髋部，再空手预演今天的动作。','已热身，进入训练']:cool?['慢走放松','逐渐放慢脚步，等呼吸平稳。身体舒适时再做轻柔拉伸，不要拉到痛。','完成放松']:['组间休息','放松双手，调整呼吸。感觉还没准备好就再多休息一会儿。','开始下一组'];
   return `${header}<div class="centered"><div class="dial" style="--p:${remaining(s)/s.duration*100}%"><div><small>${title}</small><div id="clock" class="bigtime">${time(remaining(s))}</div></div></div>
   <div class="card"><h2>${cool?'已练 '+s.items.length+' 组':'接下来 · '+x[0]}</h2><p class="note">${desc}</p></div>
   <div class="flex">${btn('more','+ 30 秒','btn white')}${btn('advance',action,'btn grow')}</div></div>`;
 }
 const prev=lastItem(id);
 return `${header}<div class="row mt mb"><div><small>动作 ${i+1} / ${s.ids.length}　·　第 ${s.idx%s.sets+1} / ${s.sets} 组</small><h1>${x[0]}</h1></div>${btn('replace',icon('swap',15)+'替换','pill')}</div>
 ${demo(id)}<div class="card">${cues(id)}</div>
 ${prev?`<p class="note">上次　${prev}</p>`:''}
 <div class="flex mb"><div class="counter grow"><small>${x[7]?'每侧实际次数':'实际次数'}</small><div class="row">${ib('rep:-1','minus','减一次')}<strong id="reps">${s.reps}</strong>${ib('rep:1','plus','加一次')}</div></div>
 ${x[2]==='哑铃'?`<div class="counter"><small>单只 kg</small><input id="kg" aria-label="单只哑铃千克" type="number" inputmode="decimal" step="any" min="0" max="300" placeholder="选填" value="${s.kg}"></div>`:''}</div>
 ${btn('record',icon('check')+'完成本组','btn lime block')}<div class="row mt">${btn('skip','跳过本组','textbtn')}${btn('leave','暂停或结束','textbtn')}</div>`;
}
function nextSet(record){
 const s=data.session;if(!s||s.phase!=='work'||s.paused)return;
 const id=s.ids[Math.floor(s.idx/s.sets)];
 if(record){
   if($('#kg')&&!$('#kg').checkValidity())return toast('请检查哑铃重量');
   s.items.push({id,reps:s.reps,kg:$('#kg')?.value?Number($('#kg').value):null});
 }
 s.idx++;
 if(s.idx===totalSets(s))phase('cool',300);
 else if(record)phase('rest',data.rest);
 else phase('work');
}
function replace(){
 const s=data.session,id=s.ids[Math.floor(s.idx/s.sets)],pool=Object.keys(exercises).filter(k=>k!==id&&exercises[k][1]===exercises[id][1]);
 openBox('替换当前动作',`<p class="note">只替换该动作剩下的组，之前的记录不会改变。</p><div class="items">${pool.map(k=>item(k,s.sets,'use:'+k,exercises[k][1]+' · '+exercises[k][2])).join('')}</div>`)
}
function finishView(s){
 return `<div class="centered" style="padding:38px 0 20px"><div class="icon lime" style="margin:0 auto 15px;width:66px;height:66px">${icon('check',34)}</div><h1>${s.items.length===totalSets(s)?'今天练完了':'本次训练结束'}</h1><p class="note">${plans[s.plan].title} · 实际 ${s.items.length} / ${totalSets(s)} 组 · ${time(Math.floor(elapsed(s)/1000))}</p></div>
 ${s.items.length?`<div class="card"><h3 class="mb">这次强度如何？</h3>${pills(['轻松','适中','吃力'],'effort',effort)}<p class="note">${{'轻松':'保持动作稳定，下次可以先多做 1 次。','适中':'下次试着保持这个节奏，先把动作练稳。','吃力':'下次减轻重量或先练 1 组，留足恢复时间。'}[effort]}</p></div>${btn('finish','保存训练','btn block lime')}`:`<p class="note">没有完成任何组，本次不计入进展。</p>${btn('finish','返回首页','btn block')}`}`
}
function finish(){
 const s=data.session;if(!s)return;
 if(s.items.length)data.logs.unshift({id:Date.now(),date:today(),plan:s.plan,items:s.items,full:s.items.length===totalSets(s),seconds:Math.floor(elapsed(s)/1000),effort});
 data.session=null;save();sel=today();override=null;page=s.items.length?2:0;render(true)
}
function cardio(){
 openBox('记录有氧',`<div class="stack"><label>今天的活动<select id="kind"><option>爬楼梯</option><option>步行</option></select></label>
 ${field('mins','实际分钟数','例如 5','','number','min="1" max="1440" inputmode="numeric"')}
 ${field('floors','上楼层数（选填）','例如 3','','number','min="1" max="999" inputmode="numeric"')}</div>
 ${tip('楼梯只作为可选有氧。先平地热身，空手扶稳扶手，逐级慢走，保持能说话的速度。膝盖不适就停，改为平地休息。')}${btn('saveCardio','保存活动','btn block')}`)
}
function stats(count){
 const mins=data.logs.reduce((a,b)=>a+b.seconds,0)/60+data.cardio.reduce((a,b)=>a+b.mins,0);
 return `<div class="stat"><div><strong>${count}/3</strong><small>本周完成天数</small></div><div><strong>${data.logs.length}</strong><small>力量记录</small></div><div><strong>${Math.round(mins)}</strong><small>累计分钟</small></div></div>`
}
function progress(){
 const start=cycleStart(today(),data.days);
 const items=data.logs.filter(l=>l.date>=start).flatMap(l=>l.items);
 const counts=groups.map(g=>items.filter(i=>exercises[i.id][1]===g).length);
 const logs=[...data.logs,...data.cardio].sort((a,b)=>b.id-a.id);
 return `${stats(doneDays(data,today()))}${section('本周训练部位','<small>${short(start)} – ${short(shift(start,6))}</small>')}
 <div class="card stack"><small>每组按动作的主要训练部位统计</small>${groups.map((g,i)=>`<div class="row"><span class="sm">${g}</span><div class="grow">${track(counts[i]/Math.max(6,...counts))}</div><small>${counts[i]} 组</small></div>`).join('')}</div>
 ${section('体型变化',btn('measure',icon('plus',15)+'记录围度','textbtn'))}
 ${pills(metrics,'metric',metrics[metric])}<div class="card mt">${chart()}</div>
 ${section('训练记录',btn('cardio',icon('plus',15)+'记录有氧','textbtn'))}
 ${logs.length?`<div class="items">${logs.map(l=>btn('log:'+l.id,`<span class="icon light">${icon(l.kind?'stairs':'train')}</span><div class="grow"><h3>${l.kind||plans[l.plan].title}${!l.kind&&!l.full?' · 部分完成':''}</h3><small>${l.date} · ${l.kind?l.mins+' 分钟':l.items.length+' 组 · '+time(l.seconds)}</small></div>${icon('next',16)}`,'item')).join('')}</div>`:'<div class="card muted">还没有记录。完成第一组并保存后，就能在这里查看。</div>'}`;
}
function showLog(id){
 const l=[...data.logs,...data.cardio].find(l=>l.id===id);
 openBox(l.kind||plans[l.plan].title,`<p class="note">${l.date}　${l.kind?l.mins+' 分钟'+(l.floors?' · '+l.floors+' 层':''):time(l.seconds)+' · '+l.effort}</p>
 ${l.items?`<div class="card stack">${l.items.map(i=>`<div class="row sm"><b>${exercises[i.id][0]}</b><span>${exercises[i.id][7]?'每侧 ':''}${i.reps} 次${i.kg?' × '+i.kg+' kg':''}</span></div>`).join('')}</div>`:''}${btn('delete:'+id,'删除记录','textbtn danger')}`);
}
function measure(){
 const prev=data.measures.find(x=>x.date===today());
 openBox('记录今天的变化',`<p class="note">任选一项即可。尽量在相同时间、相同位置测量。同一天再次保存会更新当天数据。</p><div class="grid">${metrics.map((x,i)=>field('m'+i,x+(i?' cm':' kg'),'选填',prev?.values[i]||'','number','inputmode="decimal" min="0.1" max="600" step="0.1"')).join('')}</div>${btn('saveM','保存测量','btn block mt')}`)
}
function chart(){
 const vals=data.measures.filter(x=>x.values[metric]).sort((a,b)=>a.date.localeCompare(b.date)),v=vals.map(x=>x.values[metric]),unit=metric?'cm':'kg';
 if(!v.length)return `<p class="note">还没有${metrics[metric]}记录。记下第一次测量值，之后可以查看趋势。</p>${btn('measure','添加'+metrics[metric],'btn light block')}`;
 const hi=Math.max(...v),lo=Math.min(...v),diff=+(v.at(-1)-v[0]).toFixed(1);
 const pts=v.map((x,i)=>[6+288*i/Math.max(1,v.length-1),hi===lo?50:88-76*(x-lo)/(hi-lo)]);
 return `<div class="row"><h2>${v.at(-1)} ${unit}</h2><small>${v.length>1?'较首次 '+(diff>0?'+':'')+diff+' '+unit:'首次测量'}</small></div>
 ${v.length>1?`<svg class="chart" viewBox="0 0 300 100" preserveAspectRatio="none"><path d="M0 12H300M0 50H300M0 88H300" stroke="#eee"/><polyline points="${pts.join(' ')}" fill="none" stroke="#96b91a" stroke-width="3" stroke-linejoin="round"/>${pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="#20241b"/>`).join('')}</svg>`:''}
 <div class="row"><small>${vals[0].date}</small><small>${v.length>1?vals.at(-1).date:''}</small></div>
 <details class="mt"><summary class="sm">测量历史</summary>${vals.reverse().map(x=>`<div class="row mt sm">${x.date}　${x.values[metric]} ${unit}${btn('removeM:'+x.date,'删除当天','textbtn danger')}</div>`).join('')}</details>`;
}


function coach(){
 const recent=data.logs.slice(0,3);
 const sets=recent.reduce((sum,log)=>sum+log.items.length,0);
 return section('最近三次力量训练')+
  '<div class="card"><h3>'+recent.length+' 次训练 · '+sets+' 组记录</h3>'+
  '<p class="note">记录仅保存在这台设备上。</p></div>'+
  (recent.length?recent.map(log=>'<div class="card"><h3>'+esc(log.date)+' · '+esc(plans[log.plan].title)+'</h3><p class="note">'+
    (log.full?'完成课程':'部分完成')+' · '+esc(log.effort)+'</p><p class="pre">'+esc(summary({logs:[log]}).split(' · ').slice(2).join(' · '))+'</p></div>').join(''):
    '<div class="card">完成一次训练后，可以在这里回看动作、次数和当时的感受。</div>')+
  btn('page:0','返回训练','btn block');
}
function back(){
 if(dialog){closeBox();return true}
 if(page===4){
   if(data.session.phase==='done')return finish(),true;
   if(data.session.paused){page=0;render(true)}else{pause();render(true)}
   return true
 }
 if(page){page=0;render(true);return true}
 return false
}
window.back=back;
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='kg'&&data.session&&t.checkValidity()){data.session.kg=t.value;save()}
 if(t.id==='kind')$('#floors').disabled=t.value!=='爬楼梯';
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')back()});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-a]');
 if(!el||el.classList.contains('shade')&&e.target!==el)return;
 const [a,b,c]=el.dataset.a.split(':'),n=+b,s=data.session;
 switch(a){
 case 'close':return closeBox();
 case 'page':page=n;sel=today();override=null;return render(true);
 case 'day':sel=b;override=null;if(s){sel=today();return toast('请先完成或结束当前训练')}return render();
 case 'week':sel=today();override=null;return render(true);
 case 'settings':return settings();
 case 'safety':return safety();
 case 'prefs':{const d=+$('#first').value;data.days=[d,(d+2)%7,(d+4)%7];data.rest=+$('#rest').value;override=null;save();render(true);return toast('训练安排已更新')}
 case 'switch':return openBox('选择今天的课程',planList(true)+`<p class="note">只切换本次训练，不更改每周安排。</p>`);
 case 'switchTo':if(s)return toast('已有训练进行中');override=n;sel=today();return render(true);
 case 'preview':if(s)return toast('已有训练进行中');override=null;sel=shift(cycleStart(today(),data.days),n*2);return render(true);
 case 'filter':filter=['全部',...groups][n];return render();
 case 'detail':return detail(b);
 case 'begin':return intro(n);
 case 'start':return start(n,+c);
 case 'pause':case 'leave':pause();return render(true);
 case 'later':page=0;return render(true);
 case 'resume':return resume();
 case 'endEarly':return openBox('提前结束？',`<p class="note">${s.items.length?'可保存已完成的 '+s.items.length+' 组。':'还没有完成的组，本次将不计入记录。'}</p><div class="stack">${btn('stop','结束本次训练')}${btn('resume','继续练习','btn white')}</div>`);
 case 'stop':return phase('done');
 case 'more':s.duration+=30;s.end+=30000;save();return tick();
 case 'advance':return phase(s.phase==='cool'?'done':'work');
 case 'rep':s.reps=Math.min(100,Math.max(1,s.reps+n));$('#reps').textContent=s.reps;return save();
 case 'record':return nextSet(true);
 case 'skip':return nextSet(false);
 case 'replace':return replace();
 case 'use':s.ids[Math.floor(s.idx/s.sets)]=b;return phase('work');
 case 'effort':effort=['轻松','适中','吃力'][n];return render();
 case 'finish':return finish();
 case 'cardio':return cardio();
 case 'saveCardio':{
   const kind=$('#kind').value,mins=+$('#mins').value,floors=kind==='爬楼梯'?+$('#floors').value:0;
   if(!mins||!$('#mins').checkValidity()||!$('#floors').checkValidity())return toast('请输入有效的整数分钟和层数');
   data.cardio.unshift({date:today(),id:Date.now(),kind,mins,floors});save();render();return toast('已记录 '+mins+' 分钟'+kind)
 }
 case 'log':return showLog(n);
 case 'delete':return openBox('删除这条记录？',btn('confirm:'+n,'确认删除','btn block'));
 case 'confirm':data.logs=data.logs.filter(x=>x.id!==n);data.cardio=data.cardio.filter(x=>x.id!==n);save();return render();
 case 'measure':return measure();
 case 'saveM':{
   const fields=metrics.map((_,i)=>$('#m'+i));
   if(fields.some(x=>!x.checkValidity())||!fields.some(x=>x.value))return toast('请填写正数，最多一位小数');
   const values=fields.map(x=>+x.value||null);
   if(!values[metric])metric=values.findIndex(Boolean);
   data.measures=data.measures.filter(x=>x.date!==today());data.measures.push({date:today(),values});save();render();return toast('测量已保存')
 }
 case 'metric':metric=n;return render();
 case 'removeM':return openBox('删除 '+b+' 全部测量？',btn('confirmM:'+b,'确认删除','btn block'));
 case 'confirmM':data.measures=data.measures.filter(x=>x.date!==b);save();return render();
 }
});
if(data.session){pause();if(data.session.phase==='done')page=4}
render();
