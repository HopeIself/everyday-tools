'use strict';
const paths={
 gear:'M4 7h9m4 0h3M4 17h3m4 0h9M17 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 train:'M3 7v10m3-13v16M1 12h22M18 4v16m3-13v10',
 chart:'M4 20v-6m7 6V9m7 11V4',
 book:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 star:'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6m-3-3h6',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 next:'m9 6 6 6-6 6',back:'m15 6-6 6 6 6',close:'M6 6l12 12M6 18 18 6',
 swap:'M3 8h17l-4-4m5 12H4l4 4',check:'m4 12 5 5L20 6',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',pause:'M8 5v14M16 5v14',
 stairs:'M2 20h6v-6h6V8h7M3 9l6-6H4m5 0v5',
 list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
 play:'M6 4L20 12 6 20Z', calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4',
 send:'M12 20V4m-7 7 7-7 7 7', bolt:'M14 2 4 14h7l-1 8 10-12h-7z'
};
const icon=(id,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${id==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
const logo='<svg width="34" height="34" viewBox="0 0 36 36"><rect width="36" height="36" rx="11" fill="#191b1a"/><path fill="#d0fe27" d="M5 26 16 8h6L11 26zm10 0L26 8h5L20 26zM8 12h6l8 12h-6z"/></svg>';
// Side views. Points describe the shoulder, hip, knee, ankle, elbow and hand.
function pose(id,end=true){
 const a=end;
 let p,far='',obj='',tilt=0,ext='',facing=1,db=false,band=false;
 const line=(P,w,c)=>`<polyline points="${P.join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
 const circle=(pt,r,c)=>`<circle cx="${pt[0]}" cy="${pt[1]}" r="${r}" fill="${c}"/>`;
 const foot=([x,y],col)=>line([[x-1,y],[x+6,y]],4,col);
 const pants='#222738',shirt='#b6df18',skin='#d59672',shadow='#ad7259';
 const leg=([h,k,f],bk=false)=>line([h,k],10,bk?'#555969':pants)+line([k,f],6,bk?shadow:skin)+foot(f,bk?'#515566':pants);
 const arm=([s,e,w],bk=false)=>line([s,e],6,bk?shadow:skin)+line([e,w],5,bk?shadow:skin);
 const stand=[[54,33],[54,59],[54,78],[54,97]];
 switch(id){
 case 'bridge':
   p=[[27,83],a?[58,69]:[58,83],a?[85,57]:[80,61],[94,88],[44,88],[60,89]];tilt=-90;break;
 case 'press':case 'dead':
   p=[[31,83],[61,83],[80,60],[93,88],a?[31,65]:[46,87],a?[31,48]:[46,70]];tilt=-90;db=id==='press';
   if(!db){p=[[31,83],[61,83],[61,56],[87,56],a?[18,75]:[31,65],a?[5,64]:[31,48]];
   far=leg([p[1],a?[83,73]:[65,55],a?[105,66]:[92,55]],true)+arm([p[0],[32,65],[32,48]],true)}break;
 case 'air':case 'squat':
   p=a?[[59,47],[42,73],[68,78],[59,97],[68,62],[72,46]]:[...stand,[62,49],[68,34]];
   tilt=a?27:0;db=id==='squat';
   if(!db){p[4]=[p[0][0]+17,p[0][1]];p[5]=[p[0][0]+34,p[0][1]]}break;
 case 'hinge':case 'row':case 'dbrow':
   p=[[71,55],[43,66],[57,79],[54,97],a?[53,49]:[71,72],a?[58,65]:[71,88]];
   tilt=60;band=id==='row';db=!band;
   if(id==='hinge'){p=a?[[67,53],[43,66],[56,79],[54,97],[65,70],[63,85]]:[...stand,[58,50],[60,66]];tilt=a?52:0}break;
 case 'curl':case 'bend':
   p=[...stand,[57,50],a?[68,36]:[61,66]];db=id==='curl';band=!db;break;
 case 'wall':
   p=a?[[78,36],[65,62],[55,80],[46,97],[69,49],[92,36]]:[[59,33],[53,61],[49,79],[46,97],[76,34],[92,36]];
   obj=line([[95,12],[95,99]],3,'#999e9a');tilt=a?23:10;break;
 case 'bird':
   p=[[72,56],[42,56],[43,79],[23,79],a?[88,56]:[72,72],a?[104,56]:[72,84]];
   far=leg([p[1],a?[24,56]:[39,79],a?[6,56]:[19,79]],true)+arm([p[0],[71,71],[71,84]],true);tilt=85;break;
 }
 const [s,h,k,f,e,w]=p;
 const [x,y]=s;
 const group=(markup,t)=>`<g transform="${t}">${markup}</g>`;
 if(!far)far=group(leg([h,k,f],true)+arm([s,e,w],true),'translate(5 -2)');
 if(band)obj+=line([[f[0],f[1]+2],w],2.4,'#ee5c34');
 if(db)ext=circle(w,7,pants)+circle(w,4,'#54586a')+circle(w,1.6,'#e6e7eb');
 let head=group(line([[0,1],[0,-9]],7,skin)+circle([1,-13],8,skin)+'<path d="M-6 -7Q-13 -21 0 -22Q12 -22 9 -16L1 -15 0 -10-3 -10-3 -7Z" fill="#1e2131"/>'+circle([6,-12],.8,pants),`translate(${x} ${y}) rotate(${tilt})`);
 const torso=line([h,s],15,shirt)+line([s,[x+(h[0]-x)*.38,y+(h[1]-y)*.38]],17,shirt);
 const floor=id==='bird'?85:tilt===-90?93:101;
 return `<svg class="person" viewBox="0 ${floor-106+(tilt===-90?14:0)} 112 112" aria-hidden="true"><ellipse cx="56" cy="${floor}" rx="49" ry="3" fill="#15232b" opacity=".09"/>${obj+far+head+torso+leg([h,k,f])+arm([s,e,w])+ext}</svg>`;
}
