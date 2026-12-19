'use strict';
const Trace = (() => {
  const pad = v => String(v).padStart(2,'0');
  function day(t) {
    const d = new Date(t);
    return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  }
  const midnight = key => Date.parse(key+'T00:00:00');
  function shift(key,n) {
    const d = new Date(midnight(key));
    d.setDate(d.getDate()+n);
    return day(d);
  }
  function range(key,mode='day') {
    let first=key, count=1;
    const d=new Date(midnight(key));
    if(mode==='week') {
      first=shift(key,-((d.getDay()+6)%7)); count=7;
    } else if(mode==='month') {
      first=key.slice(0,7)+'-01';
      count=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    }
    return {first,count,from:midnight(first),to:midnight(shift(first,count))};
  }
  // All intervals are half open. Only the last row may have an open end.
  const end = row => row.e ?? Infinity;
  function check(state,now) {
    if(state?.version!==1 || !Array.isArray(state.rows) || !Array.isArray(state.custom)) throw Error('无法识别这份备份');
    const ids=new Set(['game','walk','food','sleep','work','study','rest','ride','gym','social','home','other','phone']);
    for(const c of state.custom) {
      if(!/^c[0-9]+$/.test(c.id)||ids.has(c.id)||typeof c.name!=='string'||!c.name.trim()||c.name.length>12) throw Error('自定义活动格式有误');
      ids.add(c.id);
    }
    let prev=0;
    for (const r of state.rows) {
      if(!ids.has(r.k)||!Number.isSafeInteger(r.s)||r.s<0||!(r.e===null||Number.isSafeInteger(r.e))||end(r)<=r.s||typeof r.note!=='string'||r.note.length>100) throw Error('请检查活动、起止时间和备注');
      if(Math.max(r.s,r.e||0)>now) throw Error('不能记录未来时间，请检查日期');
      if(r.s<prev) throw Error('时间与已有记录重叠，请修改起止时间');
      prev=end(r);
    }
    if(!Array.isArray(state.events)||!Array.isArray(state.blocks)||!Array.isArray(state.meals)||state.meals.length!==3||
      !state.meals.every(x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x))||!state.map||typeof state.map!=='object'||
      !Object.values(state.map).every(k=>ids.has(k)||k==='skip')) throw Error('自动记录配置有误');
    for(const v of [...state.events,...state.blocks]) {
      if(!Array.isArray(v)||!Number.isSafeInteger(v[0])||!Number.isSafeInteger(v[1])||v[0]<0||v[1]<=v[0]||v[1]>now) throw Error('自动记录时间有误');
    }
    if(state.events.some(v=>typeof v[2]!=='string'||typeof v[3]!=='string'||![0,1].includes(v[4]))) throw Error('来源信息不完整');
    return state;
  }
  function change(state,now,operation) {
    const next={...state,custom:[...state.custom],rows:state.rows.map(r=>({...r}))};
    operation(next);
    next.rows.sort((a,b)=>a.s-b.s);
    return check(next,now);
  }
  function timer(state,k,now) {
    return change(state,now,({rows})=>{
      const last=rows[rows.length-1];
      if(last && last.e===null) {
        if(last.s===now) rows.pop();
        else last.e=now;
      }
      if(k) rows.push({k,s:now,e:null,note:''});
    });
  }
  function summary(rows,from,to,now) {
    const by={},parts=[];
    let total=0;
    for(const r of rows) {
      if(r.s>=to) break;
      if(end(r)<=from) continue;
      const a=Math.max(r.s,from), b=Math.min(r.e??now,to,now);
      if(b<a || (b===a && r.e!==null)) continue;
      total+=b-a;
      by[r.k]=(by[r.k]||0)+b-a;
      parts.push({r,a,b});
    }
    const ranked=Object.entries(by).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
    return {total,parts,ranked,span:to-from,elapsed:Math.max(0,Math.min(now,to)-from)};
  }
  function gaps(rows,from,to) {
    const result=[];
    let cursor=from;
    for(const r of rows) {
      if(r.s>=to||cursor>=to) break;
      if(end(r)<=cursor) continue;
      if(r.s>cursor) result.push({s:cursor,e:r.s});
      cursor=end(r);
    }
    if(cursor<to) result.push({s:cursor,e:to});
    return result;
  }
  const fresh=()=>({version:1,rows:[],custom:[],events:[],blocks:[],map:{},sleep:false,food:false,meals:['08:00','12:00','18:00']});
  function mergeEvents(old,incoming) {
    const entries=new Map();
    for(const v of [old,incoming]) for(const r of v) {
      const key=r[0]+'|'+r[2];
      if(!entries.has(key)||entries.get(key)[1]<r[1]) entries.set(key,r);
    }
    return [...entries.values()].sort((a,b)=>a[0]-b[0]);
  }
  const appKind=(state,event)=>Object.hasOwn(state.map,event[2])?state.map[event[2]]:(event[4]?'game':'phone');
  function inferred(state) {
    const best=new Map(), rows=[];
    for(const event of state.events){
      const [s,e,p,name]=event;
      if(p==='@walk') rows.push({s,e,k:'walk',note:'计步传感器',source:'自动',weight:5});
      else if(p==='@off'){
        const mins=(e-s)/60000,a=new Date(s).getHours(),b=new Date(e).getHours();
        let key,score,k,note;
        if(state.sleep && mins>=180 && mins<=780 && (a>=19||a<7) && b>=3 && b<15){
          key=day(e)+'sleep';score=mins;k='sleep';note='夜间熄屏';
        } else if(state.food && mins>=10 && mins<=90) {
          const mid=(s+e)/2, date=day(mid);
          const distances=state.meals.map(clock=>Math.abs(Date.parse(date+'T'+clock)-mid)/60000);
          const dist=Math.min(...distances),idx=distances.indexOf(dist);
          if(dist>45) continue;
          key=date+idx;score=100-dist;k='food';note=['早餐','午餐','晚餐'][idx]+' · 饭点熄屏';
        } else continue;
        if(!best.has(key)||best.get(key).score<score)best.set(key,{s,e,k,note,score,source:'推测',weight:2});
      } else {
        const k=appKind(state,event);
        if(k!=='skip')rows.push({s,e,k,note:name,source:'自动',weight:k==='phone'?1:4});
      }
    }
    return rows.concat([...best.values()]);
  }
  // Sweep interval boundaries, giving manual edits precedence and keeping suppressed spans blank.
  function timeline(state) {
    const auto=inferred(state);
    if(!auto.length)return state.rows;
    const points=[];
    for(const r of [...auto,...state.blocks.map(([s,e])=>({s,e,weight:8})),...state.rows.map(r=>({s:r.s,e:r.e,weight:9,manual:r}))]) {
      points.push([r.s,1,r],[end(r),0,r]);
    }
    points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const active=new Set(),out=[];
    for(let i=0;i<points.length-1;i++){
      const [s,on,r]=points[i], e=points[i+1][0];
      if(on)active.add(r);else active.delete(r);
      if(s===e)continue;
      let winner;
      for(const x of active)if(!winner||x.weight>=winner.weight) winner=x;
      if(!winner)continue;
      const prev=out[out.length-1];
      if(winner.manual){
        if(prev!==winner.manual)out.push(winner.manual);
      } else if(winner.k) {
        if(prev?.source===winner.source&&prev.e===s&&prev.k===winner.k&&prev.note===winner.note)prev.e=e;
        else out.push({...winner,s,e});
      }
    }
    return out;
  }
  return {day,midnight,shift,range,check,change,timer,summary,gaps,pad,fresh,mergeEvents,appKind,timeline};
})();
if(typeof module!=='undefined') module.exports=Trace;
