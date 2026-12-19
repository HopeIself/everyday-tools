(() => {
'use strict';

const M = window.DayModel;
const KEY = 'daymark.personal.v1';
const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const toast = document.querySelector('#toast');
const glyphs = {
  overview:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  trend:'<path d="M3 4v16h18M6 15l5-5 4 3 6-8"/>',
  review:'<path d="M5 4h13a2 2 0 0 1 2 2v14H7a3 3 0 0 1-3-3V5zM4 17a2 2 0 0 1 2-2h14M8 8h7"/>',
  settings:'<path d="M4 6h7m5 0h4M4 12h2m5 0h9M4 18h9m5 0h2"/><circle cx="13.5" cy="6" r="2.5"/><circle cx="8.5" cy="12" r="2.5"/><circle cx="15.5" cy="18" r="2.5"/>',
  focus:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  learn:'<path d="M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v13"/>',
  move:'<path d="M2 13h5l3-8 4 14 3-7h5"/>',
  connect:'<path d="M14 15a6 6 0 1 0-8 1l-3 3 5-1a6 6 0 0 0 6-3zM17 8a5.5 5.5 0 0 1 3 9l1 3-4-1a5.5 5.5 0 0 1-4-1"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 10h16"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  edit:'<path d="m4 16-1 5 5-1L20 8l-4-4zM13 7l4 4"/>',
  demo:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
  shield:'<path d="m12 3 8 3v5c0 5-3 8-8 10-5-2-8-5-8-10V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flame:'<path d="M12 2c2 5 1 7 0 9 3-1 4-3 4-5 7 7 4 15-4 15-7 0-10-7-6-12 0 2 1 3 2 4 0-4 3-6 4-11z"/>',
  check:'<path d="m4 12 5 5 11-11"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
  archive:'<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v12h14V8m-10 4h6"/>',
  in:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  out:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  bars:'<path d="M5 18v-5m7 5V5m7 13V9"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/>',
  log:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h3"/>'
};
function icon(name,size=20){return '<svg class="icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(glyphs[name]||'')+'</svg>';}
function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
const pages={overview:'今日总览',trend:'数据趋势',review:'每周复盘',settings:'评估设置'};
const desc={focus:'无干扰地做一件事',learn:'学习、练习或主动回忆',move:'有意识地活动身体',connect:'一次有来有往的交流'};
const moods=['很低','偏低','一般','充沛','很充沛'];
const weekdays=['一','二','三','四','五','六','日'];
const nice=(d,opt)=>new Date(d+'T12:00:00').toLocaleDateString('zh-CN',opt);
const short=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8));
const count=e=>M.metrics.filter(m=>e?.values[m.key]!=null).length;
const mean=arr=>arr.length?Math.round(arr.reduce((a,b)=>a+b,0)/arr.length):null;
let selected=M.today(), week=M.monday(selected), span=7, series='score', page='overview', demo=false, sample;
let storeError='', real;
try{real=readReal();}catch(e){real=M.createState();storeError='无法读取此设备的记录。请先到评估设置导出原始数据。';}
let dialogName='', dirty=false, importText='', toastTimer, pickerTrack=null;
function readReal(){const raw=localStorage.getItem(KEY);return raw===null?M.createState():M.parseState(raw);}
function state(){return demo?sample:real;}
function save(fn){
  if(demo){sample=fn(sample);return;}
  if(storeError)throw new Error(storeError);
  const next=fn(readReal());
  try{localStorage.setItem(KEY,JSON.stringify(next));}catch(e){throw new Error('此设备无法保存数据，请检查剩余空间及存储权限。');}
  real=next;
}
function notify(msg){clearTimeout(toastTimer);toast.textContent=msg;toast.classList.add('show');toastTimer=setTimeout(()=>toast.classList.remove('show'),3500);}
function makeSample(){
  let s=M.createState();
  const notes=['把手机放在另一个房间，专注时比较顺畅。','和朋友散步时聊了聊近况。','早上先做练习，下午回顾了错题。'];
  for(let i=27;i>=0;i--){
    if(i%9===4)continue;
    const n=27-i, f=[30,45,60,40,55,70,48,60,32,52,64], l=[15,25,30,20,10,40,30], v=[10,20,30,25,15,35,30,20];
    s=M.saveEntry(s,M.shiftDate(M.today(),-i),{values:{focus:f[n%f.length],learn:l[n%l.length],move:v[n%v.length],connect:n%5===1?0:1},energy:2+(n%4),note:n%4===0?notes[n%3]:''});
  }
  const current=M.monday(M.today());
  return M.saveReview(s,current,{observation:'上午的专注时段更容易完成，周中活动时间较短。',action:'如果吃完午饭，就出门走一圈再回到书桌。'});
}
function nav(){
  return '<aside class="rail"><div class="brand"><img src="icon.svg" width="43" height="43" alt=""><div><strong>日衡</strong><small>DAYMARK</small></div></div><div class="rail-line"></div><div class="navset">'+Object.entries(pages).map(([id,label])=>'<button class="navitem '+(id===page?'active':'')+'" data-page="'+id+'" '+(id===page?'aria-current="page"':'')+'>'+icon(id)+'<span>'+label+'</span></button>').join('')+'</div><div class="rail-foot"><div class="device-icon">'+icon('shield',20)+'</div><div><b>本地工作区</b><small>数据保存在此设备</small></div></div></aside>';
}
function button(action,label,ico,style='secondary'){return '<button class="btn '+style+'" data-action="'+action+'">'+(ico?icon(ico,17):'')+label+'</button>';}
function top(){
  const info={overview:nice(selected,{year:'numeric',month:'long',day:'numeric',weekday:'long'}),trend:'查看行为与精力随时间的变化',review:'回顾一周记录，安排下一步行动',settings:'调整个人目标，管理本地数据'};
  return '<header class="page-head"><div><h1>'+(page==='overview'&&selected!==M.today()?'每日总览':pages[page])+'</h1><p>'+info[page]+'</p></div><div class="head-actions">'+(demo?button('demo','退出示例','close'):page==='overview'?button('demo','示例预览','demo'):'')+(page==='overview'?button('record',state().entries[selected]?'编辑记录':selected===M.today()?'记录今天':'添加记录',state().entries[selected]?'edit':'plus','primary'):'')+'</div></header>';
}
function datePick(d,label,attr){return '<label class="date-pick">'+icon('calendar',15)+'<span>'+label+'</span><input type="date" aria-label="'+label+'" data-date="'+attr+'" value="'+d+'" max="'+M.today()+'"></label>';}
function sectionTitle(title,sub,aside=''){return '<div class="section-title"><div><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+aside+'</div>';}
function overview(){
  const s=state(), e=s.entries[selected], val=M.score(e||null), n=count(e), start=M.monday(selected);
  const days=M.range(s,M.shiftDate(start,6),7), recorded=days.filter(v=>v.entry).length;
  const dayTitle=selected===M.today()?'今日':'当日';
  const hero='<div class="hero"><div class="hero-content"><div class="hero-label">'+icon('compass',18)+dayTitle+'综合得分<button class="info-btn" aria-label="查看评分规则" data-action="rules">'+icon('info',15)+'</button></div><div class="hero-number">'+(val??'—')+'<span>/ 100</span></div><div class="hero-caption"><span class="mini-bars">'+[0,1,2,3].map(i=>'<i class="'+(n>i?'on':'')+'"></i>').join('')+'</span>已记录 '+n+' / 4 项行为</div></div></div>';
  const weekCard='<div class="panel week-card"><div class="card-heading"><h2>'+icon('calendar',18)+'本周记录</h2><span class="meta">'+short(start)+' – '+short(M.shiftDate(start,6))+'</span></div><div class="week-number">'+recorded+'<span>/ 7 天</span></div><div class="week-days">'+days.map((v,i)=>'<button class="week-day '+(v.date===selected?'selected ':'')+(v.entry?'filled':'')+'" data-pick="'+v.date+'" '+(v.date>M.today()?'disabled':'')+' aria-label="'+v.date+(v.entry?' 已记录':' 未记录')+'"><span>'+weekdays[i]+'</span><b>'+(v.entry?icon('check',15):Number(v.date.slice(8)))+'</b></button>').join('')+'</div></div>';
  const metrics=M.metrics.map(m=>{
    const v=e?.values[m.key], t=e?.targets[m.key]??s.goals.values[m.key], pct=M.itemScore(v??null,t);
    return '<button class="metric '+m.key+'" data-metric="'+m.key+'"><div class="metric-top"><span class="metric-icon">'+icon(m.key,20)+'</span><h3>'+m.label+'</h3></div><div class="metric-value">'+(v??'—')+'<span>'+m.unit+'</span></div><div class="track"><i style="width:'+(pct||0)+'%"></i></div><div class="metric-foot"><span>目标 '+t+' '+m.unit+'</span><b>'+(pct==null?'待记录':Math.round(pct)+'%')+'</b></div></button>';
  }).join('');
  const rev=s.reviews[start];
  return '<div class="feature-grid">'+hero+weekCard+'</div>'+sectionTitle(dayTitle+'指标','',datePick(selected,'切换日期','overview'))+'<div class="metrics">'+metrics+'</div><div class="lower-grid"><section class="panel chart-card"><div class="card-heading"><h2>综合得分趋势</h2><button class="text-btn" data-page="trend">查看趋势 '+icon('right',14)+'</button></div><p class="sub">截至 '+short(selected)+' 的 7 天</p>'+plot(M.range(s,selected,7),'score',false)+'</section><section class="panel reflection-card"><div class="card-heading"><h2>每周复盘</h2><span class="tint-icon">'+icon('review',18)+'</span></div><p class="sub">'+short(start)+' – '+short(M.shiftDate(start,6))+'</p><div class="reflection-body"><div class="quote-mark">“</div><strong>'+(rev?'本周观察':'这周，什么帮你坚持了下来？')+'</strong><p>'+esc(rev?.observation||'回看一周的记录，留下一条观察和一个下周想试的行动。')+'</p></div><button class="text-btn" data-action="open-review">'+(rev?'查看复盘':'写本周复盘')+' '+icon('right',14)+'</button></section></div>';
}
function plot(rows,kind,large){
  const values=rows.map(r=>kind==='score'?r.score:kind==='energy'?r.entry?.energy:r.entry?.values[kind]);
  const metric=M.metrics.find(m=>m.key===kind);
  const max=kind==='score'?100:kind==='energy'?5:Math.max(4,Math.ceil(Math.max(...values.map(v=>v??0),state().goals.values[kind])/4)*4);
  const W=600,H=large?184:145,L=34,R=14,T=12,B=H-25;
  const X=i=>L+i*(W-L-R)/(rows.length-1),Y=v=>B-v/max*(B-T);
  const ticks=kind==='energy'?[0,1,3,5]:[0,max/2,max];
  let paths='',circles='',run=[];
  function flush(){if(run.length>1){const seg=run.map(p=>p.join(',')).join(' ');paths+='<polygon fill="url(#chart-fill)" points="'+run[0][0]+','+B+' '+seg+' '+run[run.length-1][0]+','+B+'"/><polyline points="'+seg+'" fill="none" stroke="#785bdb" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>';}run=[];}
  values.forEach((v,i)=>{if(v==null){flush();return;}const x=X(i),y=Y(v);run.push([x,y]);circles+='<circle cx="'+x+'" cy="'+y+'" r="3.5" fill="#785bdb" stroke="white" stroke-width="1.5"><title>'+rows[i].date+' · '+v+(metric?.unit??' 分')+'</title></circle>';});flush();
  const tickIndices=rows.length===7?[0,1,2,3,4,5,6]:[0,5,10,15,20,25,29];
  const empty=values.every(v=>v==null), label=kind==='score'?'综合得分':kind==='energy'?'主观精力':metric.label;
  return '<div class="plot '+(large?'large':'')+'"><svg role="img" aria-label="'+label+'趋势，'+values.filter(v=>v!=null).length+' 天有数据" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none"><defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#9174e8" stop-opacity=".26"/><stop offset="1" stop-color="#9174e8" stop-opacity=".03"/></linearGradient></defs>'+ticks.map(t=>'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(t)+'" y2="'+Y(t)+'" stroke="#e7e4ee" stroke-dasharray="4 4"/><text x="'+(L-8)+'" y="'+(Y(t)+4)+'" text-anchor="end">'+t+'</text>').join('')+paths+circles+tickIndices.map(i=>'<text x="'+X(i)+'" y="'+(H-4)+'" text-anchor="middle">'+short(rows[i].date)+'</text>').join('')+'</svg>'+(empty?'<div class="empty-chart"><span>'+icon('trend',17)+(kind==='score'?'完整记录四项行为后显示趋势':'记录后显示趋势')+'</span></div>':'')+'</div>';
}
function switcher(){
  return '<div class="seg">'+[7,30].map(n=>'<button data-span="'+n+'" class="'+(n===span?'chosen':'')+'" aria-pressed="'+(n===span)+'">'+n+' 天</button>').join('')+'</div>';
}
function stat(label,value,unit){return '<div class="stat"><small>'+label+'</small><b>'+(value??'—')+'<span>'+unit+'</span></b></div>';}
function history(rows){
  const entries=rows.filter(r=>r.entry).reverse();
  if(!entries.length)return '<div class="empty-list">'+icon('log',24)+'<div><b>这段时间还没有记录</b><p>可以从今天开始，也可以补记过去的一天。</p></div>'+button('record','添加记录','plus')+'</div>';
  return '<div class="history">'+entries.map(({date,entry,score})=>'<button class="history-row" data-edit="'+date+'"><div class="day-tile"><b>'+Number(date.slice(8))+'</b><small>'+Number(date.slice(5,7))+' 月</small></div><div class="history-summary"><b>'+nice(date,{weekday:'long'})+'</b><span>'+esc(entry.note||('已记录 '+count(entry)+' / 4 项行为'))+'</span></div><span class="history-energy">'+(entry.energy?'精力 '+entry.energy+' / 5':'精力待填')+'</span><b class="score-pill">'+(score==null?'待补全':score+' 分')+'</b>'+icon('right',16)+'</button>').join('')+'</div>';
}
function trends(){
  const rows=M.range(state(),selected,span), scores=rows.map(r=>r.score).filter(x=>x!=null);
  const names={score:'综合得分',energy:'主观精力',...Object.fromEntries(M.metrics.map(m=>[m.key,m.label]))};
  const unit=series==='score'?'满分 100':series==='energy'?'自评 1–5 分':M.metrics.find(m=>m.key===series).unit;
  return '<section class="panel trend-main"><div class="card-heading"><h2>趋势分析</h2>'+switcher()+'</div><div class="stat-grid">'+stat('记录天数',rows.filter(r=>r.entry).length,'天')+stat('完整评分',scores.length,'天')+stat('平均综合得分',mean(scores),'分')+'</div><div class="chart-tools"><label class="select-wrap"><select aria-label="趋势指标" id="series">'+Object.entries(names).map(([key,v])=>'<option value="'+key+'" '+(key===series?'selected':'')+'>'+v+'</option>').join('')+'</select></label><small>'+unit+'</small></div>'+plot(rows,series,true)+'</section>'+sectionTitle('记录明细',short(rows[0].date)+' – '+short(selected),datePick(selected,'截止日期','trend'))+'<section class="panel">'+history(rows)+'</section>';
}
function review(){
  const s=state(), rows=M.range(s,M.shiftDate(week,6),7), scores=rows.map(r=>r.score).filter(x=>x!=null), r=s.reviews[week];
  const energy=rows.filter(v=>v.entry?.energy!=null).map(v=>v.entry.energy);
  return '<section class="panel week-summary"><div class="card-heading"><h2>'+icon('calendar',19)+nice(week,{year:'numeric',month:'long',day:'numeric'})+' – '+nice(M.shiftDate(week,6),{month:'long',day:'numeric'})+'</h2><div class="week-nav"><button class="square-btn" data-action="prev-week" aria-label="上一周">'+icon('left',16)+'</button><button class="square-btn" data-action="next-week" aria-label="下一周" '+(week>=M.monday(M.today())?'disabled':'')+'>'+icon('right',16)+'</button></div></div><div class="stat-grid">'+stat('本周记录',rows.filter(r=>r.entry).length,'/ 7 天')+stat('完整日均分',mean(scores),'分')+stat('平均精力',energy.length?(energy.reduce((a,b)=>a+b,0)/energy.length).toFixed(1):null,'/ 5')+'</div><div class="review-days">'+rows.map((d,i)=>'<button class="'+(d.entry?'has':'')+'" data-edit="'+d.date+'" '+(d.date>M.today()?'disabled':'')+'><small>周'+weekdays[i]+'</small><b>'+(d.score??'—')+'</b><span>'+(!d.entry?d.date>M.today()?'未到':'未记录':d.score==null?'部分记录':'分')+'</span></button>').join('')+'</div></section>'+sectionTitle('复盘笔记','',r?'<span class="muted status-saved">'+icon('check',15)+'已保存</span>':'')+'<form id="review-form" class="panel form-panel"><label for="obs">本周观察</label><p class="help">对照上面的记录，哪一天最顺利？当时有什么不同？</p><textarea id="obs" name="observation" maxlength="1200" rows="3" placeholder="写下一条你从记录里看到的规律…">'+esc(r?.observation)+'</textarea><label for="act">下周行动</label><p class="help">用「如果……，我就……」把下一步放进具体情境里。</p><textarea id="act" name="action" maxlength="1200" rows="3" placeholder="如果午饭后回到工位，我就先做十分钟练习。">'+esc(r?.action)+'</textarea><div class="form-footer"><span class="form-error" role="alert"></span><button class="btn primary" type="submit">'+icon('check',17)+'保存复盘</button></div></form>';
}
function settings(){
  const s=state();
  return '<section class="panel form-panel"><div class="card-heading"><h2>'+icon('focus',19)+'每日行为目标</h2></div><p class="help">新记录使用这里的目标，已有记录保留当时的目标。</p><form id="goals-form"><div class="goal-grid">'+M.metrics.map(m=>'<label class="goal '+m.key+'"><span class="field-label"><span class="mini-icon">'+icon(m.key,16)+'</span>'+m.label+'</span><span class="number-wrap"><input type="number" inputmode="numeric" name="'+m.key+'" min="1" max="'+m.max+'" step="1" required value="'+s.goals.values[m.key]+'"><span>'+m.unit+'</span></span></label>').join('')+'</div><div class="form-footer"><span class="form-error" role="alert"></span><button class="btn primary">'+icon('check',17)+'保存目标</button></div></form></section><section class="panel setting-panel"><h2>'+icon('archive',19)+'数据备份与迁移</h2><p class="help">已保存 '+Object.keys(s.entries).length+' 天记录、'+Object.keys(s.reviews).length+' 篇周复盘。要在另一台设备继续使用，可导出 JSON 后在另一端导入。</p>'+(demo?'<p class="notice">退出示例预览后可管理个人备份。</p>':'<div class="inline-actions">'+button('export',storeError?'导出原始数据':'导出备份','out')+(storeError?'':button('import','导入并合并','in'))+'<input id="import-file" type="file" accept=".json,application/json" hidden></div>')+'</section><section class="panel setting-panel"><h2>'+icon('compass',19)+'评分与研究方法</h2><p class="help">四项行为等权计分，超出单项目标的部分封顶。精力与备注帮助解释变化。</p>'+button('rules','查看计算示例与依据','info')+'</section>';
}
function render(){
  app.innerHTML=nav()+'<main class="main"><div class="shell">'+(demo?'<div class="mode-banner">'+icon('demo',17)+'正在查看示例数据，体验中的修改仅在本次预览有效。</div>':'')+(storeError?'<div class="mode-banner">'+esc(storeError)+'</div>':'')+top()+(page==='overview'?overview():page==='trend'?trends():page==='review'?review():settings())+'</div></main>';
}
function dialogView(name,title,body){
  dialogName=name;dirty=false;modal.innerHTML='<div class="modal-head"><h2 id="modal-title">'+title+'</h2><button type="button" class="square-btn" data-action="cancel" aria-label="关闭">'+icon('close',18)+'</button></div>'+body;
  if(!modal.open)modal.showModal();
}
function closeDialog(){dirty=false;dialogName='';if(modal.open)modal.close();importText='';}
function record(d=selected,focusKey){
  const s=state(), e=s.entries[d], goals=e?.targets||s.goals.values;
  pickerTrack=d;
  dialogView('entry','每日记录','<form id="entry-form"><div class="modal-body"><label class="record-date">'+icon('calendar',16)+'记录日期<input type="date" data-date="entry" value="'+d+'" max="'+M.today()+'" required></label><div class="entry-grid">'+M.metrics.map(m=>'<label class="goal '+m.key+'"><span class="field-label"><span class="mini-icon">'+icon(m.key,16)+'</span>'+m.label+'</span><span class="number-wrap"><input aria-label="'+m.label+'" name="'+m.key+'" type="number" inputmode="numeric" step="1" min="0" max="'+m.max+'" placeholder="未记录" value="'+(e?.values[m.key]??'')+'"><span>'+m.unit+'</span></span><small>目标 '+goals[m.key]+' '+m.unit+'</small></label>').join('')+'</div><fieldset class="energy"><legend>主观精力 <small>可选 · 单独观察</small></legend><div class="energy-options">'+moods.map((word,i)=>'<label><input type="radio" name="energy" value="'+(i+1)+'" '+(e?.energy===i+1?'checked':'')+'><span><b>'+(i+1)+'</b>'+word+'</span></label>').join('')+'</div><button type="button" class="clear-energy" data-action="clear-energy">清除精力选择</button></fieldset><label for="entry-note" class="field-label">当日备注 <small>可选</small></label><textarea id="entry-note" name="note" maxlength="500" rows="2" placeholder="有什么影响了今天的状态？">'+esc(e?.note)+'</textarea></div><div class="modal-footer"><span class="form-error" role="alert"></span><button type="button" class="btn secondary" data-action="cancel">取消</button><button class="btn primary" type="submit">'+icon('check',16)+'保存记录</button></div></form>');
  if(focusKey)modal.querySelector('[name="'+focusKey+'"]')?.focus();
}
function rules(){
  dialogView('rules','评分与研究方法','<div class="modal-body rule-body"><h3>每天的分数怎么算？</h3><p>四项行为各占 25%。用实际值除以当天目标，单项最高按 100% 计算。四项都填完后取平均，四舍五入得到日分。</p><div class="formula">日分 = 四项达成率的平均值 × 100</div><p>例如专注 45/60 分钟、学习 30/30 分钟、活动 15/30 分钟、联结 1/1 次，达成率分别为 75%、100%、50%、100%，日分为 <strong>81 分</strong>。</p><h3>怎样读趋势？</h3><p>留空表示未知，填写 0 表示当天没有做。空缺处保留断点，平均分只使用可评分的日子。目标可自行调整，保存过的日期使用各自的目标。</p><h3>方法依据</h3><p>Harkin 等对 138 项随机研究的综述支持持续记录目标进展。Li 等人的个人信息学模型把记录、反思与行动连起来。每周复盘采用 Gollwitzer 与 Brandstätter 研究过的「如果……，我就……」行动计划。</p><p>四项选择、默认目标和等权公式是本工具的设计约定。分数描述个人目标的完成程度。</p></div><div class="modal-footer">'+button('cancel','知道了',null,'primary')+'</div>');
}
function download(filename,text){
  if(window.DaymarkNative?.saveBackup){window.DaymarkNative.saveBackup(filename,text);notify('请在系统窗口中选择保存位置');return;}
  const url=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function go(p){page=p;render();window.scrollTo(0,0);}
let pageDirty=false;
function canLeave(){if(pageDirty&&!window.confirm('放弃本页尚未保存的修改？'))return false;pageDirty=false;return true;}
function canClose(){return !dirty||window.confirm('放弃尚未保存的记录？');}
document.addEventListener('click',evt=>{
  const b=evt.target.closest('button');if(!b||b.disabled)return;
  const {action,page:dest,span:days,pick,metric,edit}=b.dataset;
  try{
    if(dest){if(canLeave())go(dest);return;}
    if(days){span=Number(days);render();return;}
    if(pick){selected=pick;render();return;}
    if(metric||edit){if(pageDirty&&!canLeave())return;record(edit||selected,metric);return;}
    if(action==='record')record();
    if(action==='open-review'){week=M.monday(selected);go('review');}
    if(action==='prev-week'||action==='next-week'){if(!canLeave())return;week=M.shiftDate(week,action==='prev-week'?-7:7);render();}
    if(action==='demo'){if(!canLeave())return;demo=!demo;if(demo)sample=makeSample();else {sample=null;if(!storeError)real=readReal();}selected=M.today();week=M.monday(selected);go('overview');}
    if(action==='rules')rules();
    if(action==='cancel'&&canClose())closeDialog();
    if(action==='clear-energy'){modal.querySelectorAll('[name=energy]').forEach(x=>{x.checked=false;});dirty=true;}
    if(action==='export'){const raw=storeError?localStorage.getItem(KEY):M.exportBackup(readReal());if(!raw)throw new Error('没有可导出的数据。');download('日衡-'+(storeError?'原始数据-':'备份-')+M.today()+'.json',raw);}
    if(action==='import'&&canLeave())document.querySelector('#import-file').click();
    if(action==='confirm-import'){let result;save(current=>{result=M.importBackup(current,importText);return result.state;});closeDialog();render();notify('合并完成，新增 '+result.added+' 项，更新 '+result.updated+' 项');}
  }catch(e){notify(e.message);}
});
async function readImport(file){
  if(!file)return;
  if(file.size>8*1024*1024)throw new Error('备份文件超过 8 MB。');
  const text=await file.text(), result=M.importBackup(readReal(),text);
  importText=text;
  dialogView('import','合并备份','<div class="modal-body rule-body"><p>将从 <b>'+esc(file.name)+'</b> 合并日期记录、周复盘和目标设置。同一天或同一周有两份记录时，采用编辑时间较晚的整条记录；时间相同则保留本机版本。</p><div class="stat-grid">'+stat('新增',result.added,'项')+stat('更新',result.updated,'项')+stat('保留本机',result.kept,'项')+'</div></div><div class="modal-footer">'+button('cancel','取消',null)+button('confirm-import','确认合并','check','primary')+'</div>');
}
document.addEventListener('change',async evt=>{
  const el=evt.target;
  try{
    if(el.id==='import-file'){const file=el.files[0];el.value='';await readImport(file);return;}
    if(el.id==='series'){series=el.value;render();return;}
    if(el.dataset.date){
      const old=el.dataset.date==='entry'?pickerTrack:selected;
      if(!el.value||el.value>M.today()||el.value<'1001-01-01'){el.value=old;notify('请选择有效的过去日期或今天');return;}
      if(el.dataset.date==='entry'){if(dirty&&!canClose()){el.value=old;return;}record(el.value);return;}
      selected=el.value;render();
    }
  }catch(e){notify(e.message);}
});
document.addEventListener('input',evt=>{
  if(evt.target.closest('#entry-form')&&!evt.target.dataset.date)dirty=true;
  if(evt.target.closest('#review-form,#goals-form'))pageDirty=true;
});
document.addEventListener('submit',evt=>{
  evt.preventDefault();
  const form=evt.target, data=new FormData(form), fields=Object.fromEntries(data.entries());
  try{
    if(form.id==='entry-form'){
      const d=pickerTrack;
      save(s=>M.saveEntry(s,d,{values:fields,energy:fields.energy??null,note:fields.note}));
      if(page!=='review')selected=d;
      closeDialog();render();notify(demo?'已保存到示例预览':'记录已保存');
    }else if(form.id==='goals-form'){save(s=>M.saveGoals(s,fields));pageDirty=false;render();notify('目标已保存');}
    else if(form.id==='review-form'){save(s=>M.saveReview(s,week,fields));pageDirty=false;render();notify('复盘已保存');}
  }catch(e){const target=form.querySelector('.form-error');if(target)target.textContent=e.message;else notify(e.message);}
});
modal.addEventListener('cancel',e=>{e.preventDefault();if(canClose())closeDialog();});
window.addEventListener('daymarkback',e=>{
  if(modal.open){e.preventDefault();if(canClose())closeDialog();return;}
  if(page!=='overview'){e.preventDefault();if(canLeave())go('overview');}
});
window.addEventListener('storage',e=>{if((e.key===KEY||e.key===null)&&!demo){try{real=readReal();if(!modal.open&&!pageDirty)render();}catch(err){notify(err.message);}}});
render();
})();
