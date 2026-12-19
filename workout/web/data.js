'use strict';
const exercises = {
  bridge:['自重臀桥','臀部','徒手',10,'仰卧屈膝，双脚与髋同宽，脚掌踩稳。','呼气收臀，抬髋至肩、髋、膝近一直线。','顶端停一秒，慢慢落下。不要挺腰追求高度。'],
  squat:['哑铃杯式深蹲','臀部','哑铃',8,'双手将一只轻哑铃抱在胸前，双脚略宽于髋。','吸气，屈髋屈膝向后坐，膝盖顺着脚尖方向。','脚掌踩稳，呼气站起。先空手练，蹲到舒适深度即可。'],
  press:['哑铃地板卧推','胸部','哑铃',8,'仰卧屈膝，双手各握轻哑铃，肘与身体约成 45°。','前臂竖直，呼气推至胸口上方，手腕保持中立。','吸气慢放，直到上臂轻触地面。不弹起，不撞铃。'],
  row:['弹力绳俯身划船','背部','弹力绳',10,'检查绳体无破损。穿鞋，双脚用足中部踩牢绳中段，握住两端。','微屈膝，髋向后、背平直，呼气把肘向后拉至腰侧。','缓慢伸臂，始终控制回弹。绳子打滑或太短就停。'],
  dead:['仰卧死虫式','腹肌','徒手',6,'仰卧，双臂指向天花板，髋膝弯曲约 90°。','腰背贴稳，呼气慢慢伸出对侧手脚，幅度从小开始。','吸气收回，交替换边。腰部拱起时改为脚跟轻点地面。',true],
  hinge:['哑铃罗马尼亚硬拉','臀部','哑铃',8,'双脚与髋同宽，双手各握轻哑铃放在大腿前侧。','微屈膝，髋向后推，背部平直，哑铃沿腿下移。','大腿后侧有牵拉感就停，呼气收臀站直。先空手学屈髋。'],
  curl:['哑铃锤式弯举','手臂','哑铃',10,'双手各握一只哑铃自然下垂，掌心相对。','大臂靠近身体，呼气弯肘提起哑铃，手腕保持平直。','慢慢放下，身体不要前后摆动借力。'],
  wall:['靠墙俯卧撑','胸部','徒手',10,'面向稳固墙面，双手与肩同高、略宽于肩，脚底防滑。','从头到脚保持直线，屈肘让胸口靠近墙面。','呼气推离墙面，不塌腰。离墙越近越容易。'],
  bird:['四点跪姿鸟狗式','腹肌','徒手',6,'双手在肩下，双膝在髋下，背部平直，视线朝下。','呼气伸出对侧手和腿，躯干稳定，不转髋。','缓慢回到起点再换侧。先试只伸一条腿。',true],
  dbrow:['哑铃俯身划船','背部','哑铃',8,'双手各持轻哑铃，微屈膝、屈髋俯身，脊柱保持中立。','呼气，双肘贴近身体向后拉，哑铃靠近腰侧。','慢慢放回，肩膀远离耳朵，避免耸肩或甩动。'],
  bend:['弹力绳弯举','手臂','弹力绳',10,'检查绳体，穿鞋用双脚中部踩稳绳子，双手握牢两端。','手肘贴近腰侧，呼气弯肘，肩部放松。','慢慢放下，保持轻微张力。阻力过大或脚底打滑就停。'],
  air:['徒手深蹲','臀部','徒手',8,'双脚略宽于髋，脚尖自然略向外，双手前伸。','向后坐，膝盖顺着脚尖弯曲，脚跟保持着地。','呼气站起。先从小幅度开始，站不稳就先停。']
};
const plans=[
 {title:'臀腿与胸部',ids:['bridge','squat','press','row','dead']},
 {title:'背部与手臂',ids:['dbrow','hinge','wall','curl','bird']},
 {title:'全身塑形',ids:['squat','press','row','bend','dead']}
];
const groups=['臀部','胸部','手臂','背部','腹肌'];
const metrics=['体重','臀围','胸围','臂围','腰围'];
const dayNames='一二三四五六日';
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const localDate=k=>new Date(k+'T12:00:00');
function shift(k,n){const d=localDate(k);d.setDate(d.getDate()+n);return dateKey(d)}
const dow=k=>(localDate(k).getDay()+6)%7;
const schedule=(day,days)=>days.indexOf(dow(day));
function newData(k){
 const d=dow(k);
 return {days:[d,(d+2)%7,(d+4)%7],rest:60,logs:[],measures:[],cardio:[],session:null};
}
const totalSets=s=>s.ids.length*s.sets;
const cycleStart=(k,days)=>shift(k,-((dow(k)-days[0]+7)%7));
function doneDays(data,k){
 const start=cycleStart(k,data.days);
 return new Set(data.logs.filter(l=>l.date>=start&&l.date<=shift(start,6)&&l.full).map(l=>l.date)).size;
}
function summary(data){
 return data.logs.slice(0,3).map(l=>plans[l.plan].title+' · '+l.effort+' · '+l.items.map(i=>exercises[i.id][0]+i.reps+'次'+(i.kg?'('+i.kg+'kg)':'')).join('、')).join('\n')
}
if(typeof module!=='undefined')module.exports={exercises,plans,shift,dow,schedule,newData,doneDays,summary};
