'use strict';
const paths={
 game:'M8 6h8q3 0 4 4l1.7 7c.5 3-2.5 4-4 2l-2.8-3H9l-3 3c-2 2-4 0-3.6-2L4 10q1-4 4-4Z M6.5 11H11m-2.25-2.25v4.5M15 12h.1M17.2 10h.1',
 walk:'M15 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0 M5 12l1.5-4L12 6l4 4 4 1M12 6l-2 7 5 3 2 6M10 13l-2 5-4 3',
 food:'M3 11h18a9 9 0 0 1-18 0ZM8 21h8M8 8l-1-2 1-2m4 4-1-3 1-3m4 6-1-2 1-2',
 sleep:'M20.8 14A9 9 0 1 1 10.2 3.2 8.2 8.2 0 0 0 20.8 14ZM17 2v6m-3-3h6m1 4v2m-1-1h2',
 work:'M9 6V4q0-1 1-1h4q1 0 1 1v2M4 6h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2ZM2 11q10 4 20 0M12 12v3',
 study:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14',
 rest:'M3 9h14v5a7 7 0 0 1-14 0ZM17 10h2a3 3 0 0 1 0 6h-2M6 5V3m4 2V2m4 3V3',
 ride:'M4 17V6q0-3 3-3h10q3 0 3 3v11q0 2-2 2H6q-2 0-2-2ZM4 12h16M4 7h16M7 16h1m8 0h1M7 19v2m10-2v2',
 gym:'M6 4v16m12-16v16M3 8v8M21 8v8M6 12h12',
 social:'M21 11a9 8 0 0 1-12 7.5L3 21l1.5-5A9 8 0 1 1 21 11ZM8 11h.1m4 0h.1m4 0h.1',
 home:'M3 10l9-8 9 8v10H3zM10 20v-7h4v7',
 phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM11 18h2',
 other:'M3 5q0-2 2-2h6l10 10-8 8L3 11ZM8 8h.1',
 more:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6m-3-3h6',
 clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6.5V12l4 2.5',
 stats:'M4 20v-8h3v8zM10.5 20V4h3v16zM17 20V8h3v12z',
 auto:'M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9ZM19 2v6m-3-3h6m-2 11v4m-2-2h4',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4M8 14h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1',
 plus:'M12 5v14M5 12h14',next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',close:'M6 6l12 12M6 18 18 6',
 save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',open:'M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5',
 check:'M4 12l5 5L20 6', sync:'M4 11a8 8 0 0 1 14-5l2 3m0-6v6h-6M20 13a8 8 0 0 1-14 5l-2-3m0 6v-6h6',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5ZM8 11l3 3 5-5',
 edit:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1ZM14 6l4 4'
};
const icon=(key,size=22)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]||paths.other}"/></svg>`;
const base={
 game:['游戏','#9273ed','#ede6ff','#7450ce'],walk:['走路','#36bd8e','#dcf6e8','#128659'],
 food:['吃饭','#ff9953','#ffead8','#d56a19'],sleep:['睡觉','#729af9','#e4ecff','#476ddb'],
 work:['工作','#43b2c2','#def4f5','#148895'],study:['学习','#e6b443','#fff2ce','#b37b13'],
 rest:['休闲','#ef85a1','#ffe5ed','#cb4d77'],more:['更多','#819188','#ebefeb','#52655d'],
 ride:['通勤','#7995ad','#e8eff5','#507192'],gym:['运动','#e67e66','#ffebe2','#bc482e'],
 social:['社交','#b074b6','#f7e9fa','#9951ad'],home:['家务','#8cb95e','#eaf5d8','#60932b'],
 phone:['用手机','#57b6ef','#e2f4ff','#2582bb'],other:['其他','#9caaa4','#eff2f1','#617269']
};
function ring(s) {
  const pct=Math.min(100,Math.floor(100*s.total/s.span));
  let offset=0, arcs='';
  for(const [key,val] of s.ranked) {
    const length=100*val/s.span;
    arcs+=`<circle cx="70" cy="70" r="56" pathLength="100" stroke="${cats[key][1]}" stroke-dasharray="${Math.max(0.05,length-.35)} 100" stroke-dashoffset="-${offset}"/>`;
    offset+=length;
  }
  return `<div class="ring"><svg width="100%" height="100%" viewBox="0 0 140 140" fill="none">
    <circle cx="70" cy="70" r="68" stroke="#ffffff66" pathLength="96" stroke-dasharray=".32 3.68" stroke-width="3"/>
    <g stroke-width="11" transform="rotate(-90 70 70)"><circle cx="70" cy="70" r="56" stroke="#ffffff22"/>${arcs}</g>
    <circle cx="70" cy="14" r="4" fill="#d8ff91"/>
  </svg><div><strong>${pct}<em>%</em></strong><span>全天占比</span></div></div>`;
}
