'use strict';
const $ = id => document.getElementById(id);
const levels = [
 {name:'宿舍楼下', end:1290, limit:30, stamp:5, gaps:[[280,340],[675,744],[1030,1096]], blocks:[490,870], springs:[960], checks:[580,930], stars:[180,310,525,707,1060]},
 {name:'“我在门口”', end:1590, limit:36, stamp:6, gaps:[[231,290],[555,630],[913,994],[1311,1380]], blocks:[389,751,1125,1460], springs:[848,1249], checks:[465,810,1204], stars:[140,262,594,956,1345]},
 {name:'五星好评陷阱', end:1910, limit:42, stamp:7, gaps:[[232,298],[558,629],[935,1015],[1280,1360],[1601,1687]], blocks:[412,718,1080,1460,1770], springs:[876,1536], checks:[457,757,1166,1500], stars:[153,263,592,973,1318,1644]}
];
const colors=[['#f4a1b6','#8e4257'],['#a6ddef','#406385']];
const keys=new Set();
let order=null;
let mode=1,index=0,level=levels[0],players=[],elapsed=0,phase='home',last=0,muted=true,audio,action='retry';
function storage(key,value){try{if(value!==undefined)localStorage.setItem(key,value);return localStorage.getItem(key);}catch{return null;}}
function record(){ $('record').textContent=storage('rice-best')?'末关纪录 '+storage('rice-best')+' 秒':''; }
record();
function beep(freq,duration=.12){
 if(muted||!window.AudioContext)return;
 audio??=new AudioContext();
 if(audio.state==='suspended')audio.resume().catch(()=>{});
 const oscillator=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
 oscillator.frequency.value=freq;gain.gain.setValueAtTime(.075,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);
 oscillator.connect(gain).connect(audio.destination);oscillator.start(now);oscillator.stop(now+duration);
}
function player(){return {x:65,z:0,v:0,checkpoint:65,stars:new Set(),falls:0,lock:0,held:{},finished:false};}
function launch(nextMode,nextIndex){
 mode=nextMode;index=nextIndex;level=levels[index];players=Array.from({length:mode},player);elapsed=0;phase='run';keys.clear();
 order=mode===2?{marked:null,dropped:null,picked:null}:null;
 $('home').hidden=true;$('play').hidden=false;$('overlay').hidden=true;$('notice').hidden=true;$('pause').textContent='暂停';
 $('stage').textContent=(mode===2?'双人送餐 · ':'第 '+(index+1)+' / 3 关 · ')+level.name;
 $('game').classList.toggle('duo',mode===2);buildPads();updateMeter();beep(465);
}
function buildPads(){
 $('pads').replaceChildren();
 players.forEach((p,i)=>{
  const pad=document.createElement('div');pad.className='pad';
  const label=document.createElement('small');label.textContent=mode===1?'移动 / 跳跃':i===0?'外卖员':'学生';pad.append(label);
  for(const [key,text] of [['left','◀'],['right','▶'],['jump','跳']]){
   const button=document.createElement('button');button.type='button';button.textContent=text;button.setAttribute('aria-label',label.textContent+' '+({left:'向左',right:'向右',jump:'跳跃'}[key]));
   button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);p.held[key]=true;if(key==='jump')jump(p);};
   for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>{p.held[key]=false;});
   pad.append(button);
  }
  if(mode===2&&i===0){
   const mark=document.createElement('button');mark.id='mark-delivery';mark.type='button';
   mark.textContent='标送达';mark.onclick=markOrder;pad.append(mark);
  }
  $('pads').append(pad);
 });
}
function goHome(){phase='home';keys.clear();$('home').hidden=false;$('play').hidden=true;record();}
function jump(p){if(phase==='run'&&p&&p.z===0&&!p.lock){p.v=475;beep(360,.09);}}
function input(p,i,direction){
 const letter=direction==='left'?'KeyA':'KeyD',arrow=direction==='left'?'ArrowLeft':'ArrowRight';
 return p.held[direction]||(i===0&&keys.has(letter))||((mode===1||i===1)&&keys.has(arrow));
}
function pit(x){return level.gaps.some(([a,b])=>x>a&&x<b);}
function stampActive(){return order?order.marked!==null:elapsed>=level.stamp;}
function markOrder(){
 if(phase!=='run'||!order||order.marked!==null)return;
 order.marked=elapsed;
 $('mark-delivery').disabled=true;
 beep(570);
}
function atPickup(p){return p.x>=level.end-24&&p.z>=0&&p.z<39&&!p.lock;}
function updateHandoff(){
 if(order.dropped===null&&atPickup(players[0])){
  order.dropped=elapsed;
  markOrder();
 }
 if(order.dropped!==null&&atPickup(players[1])){
  order.picked=elapsed;
  players[1].finished=true;
 }
}
function hazards(){return stampActive()?[...level.blocks,level.checks[0]+41]:level.blocks;}
function recover(p){p.x=p.checkpoint;p.z=0;p.v=0;p.falls++;p.lock=.35;beep(155);}
function starHeight(x){return pit(x)?51:22;}
function advancePlayer(p,i,dt){
 if(p.lock>0){p.lock=Math.max(0,p.lock-dt);return;}
 const direction=Number(!!input(p,i,'right'))-Number(!!input(p,i,'left'));
 if(p.z>=-8)p.x=Math.min(level.end+20,Math.max(17,p.x+direction*231*dt));
 if(p.v||p.z||pit(p.x)){p.v-=1190*dt;p.z+=p.v*dt;if(p.z<=0&&!pit(p.x)&&p.z>-17){p.z=0;p.v=0;}}
 if(p.z< -60){recover(p);return;}
 for(const x of level.checks){if(p.x>=x&&p.z>=0)p.checkpoint=x;}
 if(p.z===0&&level.springs.some(x=>Math.abs(x-p.x)<13)){p.v=620;beep(660,.12);}
 if(p.z>=0&&hazards().some(x=>Math.abs(x-p.x)<18&&p.z<24)){recover(p);return;}
 level.stars.forEach((x,n)=>{if(!p.stars.has(n)&&Math.abs(x-p.x)<23&&Math.abs((p.z+17)-starHeight(x))<31){p.stars.add(n);beep(810,.12);}});
 if(mode===1)p.finished=elapsed>=level.stamp&&atPickup(p);
}
function updateMeter(){
 const pct=order?(stampActive()?100:Math.min(99,Math.floor(players[0].x/level.end*100))):Math.min(100,Math.floor(elapsed/level.stamp*100));
 $('fill').style.width=pct+'%';$('percent').textContent=pct+'%';$('progress').setAttribute('aria-valuenow',pct);
 $('status').textContent=stampActive()?'已送达':'配送中';$('time').textContent=Math.max(0,level.limit-elapsed).toFixed(1)+' 秒';
 const sinceMark=elapsed-(order?.marked??level.stamp);
 $('notice').textContent=order&&order.dropped===null?'已送达 · 餐仍在路上':'已送达 ✓';
 $('notice').hidden=!(stampActive()&&sinceMark<1.25);
}
function conclude(winners){
 phase='done';action='retry';$('pause').textContent='暂停';$('notice').hidden=true;
 const win=winners.length>0;
 $('outcome').textContent=mode===2?(win?'终于交接成功！':order.dropped!==null?'餐到了，学生还没拿到':'午休结束，餐还没放下'):(win?(index===2?'三关通关，终于吃饭！':'终于拿到饭！'):'午休结束，饭还没到');
 $('receipt').replaceChildren();
 for(const [i,p] of players.entries()){
  const line=document.createElement('div');
  const role=mode===2?(i===0?'外卖员 · '+(order.dropped!==null?'已放餐':'未放餐'):'学生 · '+(win?'已取餐':'未取餐')):(win?'实际拿到餐':'实际未拿到餐');
  line.textContent=role+' · 星星 '+p.stars.size+'/'+level.stars.length+' · 折返 '+p.falls+' 次';
  $('receipt').append(line);
 }
 const status=document.createElement('div');const timeLabel=value=>value===null?'未完成':value.toFixed(1)+' 秒';
 status.textContent=order?'标记 '+timeLabel(order.marked)+' · 放餐 '+timeLabel(order.dropped)+' · 取餐 '+timeLabel(order.picked):'系统显示已送达 · 本轮用时 '+elapsed.toFixed(1)+' 秒';$('receipt').append(status);
 $('again').textContent='重玩本关';$('advance').hidden=!(win&&(mode===2||index<2));
 $('advance').textContent=mode===2?'换条跑道':'下一关';$('overlay').hidden=false;
 if(win&&mode===1&&index===2){const old=Number(storage('rice-best'));if(!old||elapsed<old)storage('rice-best',elapsed.toFixed(1));}
 beep(win?700:190,.23);
}
function step(dt){
 elapsed=Math.min(level.limit,elapsed+dt);
 players.forEach((p,i)=>advancePlayer(p,i,dt));
 if(order)updateHandoff();
 updateMeter();
 const winners=players.flatMap((p,i)=>p.finished?[i]:[]);
 if(winners.length||elapsed>=level.limit)conclude(winners);
}
function pause(){
 if(phase==='run'){
  phase='paused';keys.clear();players.forEach(p=>p.held={});action='resume';$('pause').textContent='继续';
  $('outcome').textContent='先歇一会儿';$('receipt').textContent='计时已暂停';$('again').textContent='继续追饭';$('advance').hidden=true;$('overlay').hidden=false;
 }else if(phase==='paused'){phase='run';$('overlay').hidden=true;$('pause').textContent='暂停';}
}
function box(c,x,y,w,h,r,fill,stroke){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
 if(stroke){c.lineWidth=2;c.strokeStyle=stroke;c.stroke();}
}
function dot(c,x,y,r,fill){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill();}
function face(c,x,y,size){
 for(const offset of [-1,1]){dot(c,x+offset*size*.19,y,size*.045,'#4e3028');dot(c,x+offset*size*.28,y+size*.12,size*.055,'#ea7776');}
 c.beginPath();c.arc(x,y+size*.09,size*.075,0,Math.PI);c.strokeStyle='#57392e';c.lineWidth=1.4;c.stroke();
}
function character(c,x,y,factor,palette,bag,time){
 c.save();c.translate(x,y);c.scale(factor,factor);
 const bob=Math.sin(time*12)*3;
 box(c,-15,-11+bob,9,11,4,palette[1]);box(c,6,-11-bob,9,11,4,palette[1]);
 if(bag){c.beginPath();c.arc(0,-41,10,Math.PI,0);c.strokeStyle=palette[1];c.lineWidth=3;c.stroke();}
 box(c,-22,-42,44,34,bag?9:17,palette[0],palette[1]);
 if(!bag){dot(c,-15,-39,8,palette[0]);dot(c,15,-39,8,palette[0]);}
 face(c,0,-28,42);c.restore();
}
function star(c,x,y){
 c.beginPath();for(let i=0;i<10;i++){const angle=i*Math.PI/5-Math.PI/2,r=i%2?5:11;c.lineTo(x+Math.cos(angle)*r,y+Math.sin(angle)*r);}c.closePath();
 c.fillStyle='#f7b640';c.fill();c.strokeStyle='#8e5939';c.lineWidth=1.4;c.stroke();
}
function cover(){
 const c=$('cover').getContext('2d');
 for(let x=10;x<420;x+=22)for(let y=12;y<320;y+=22)dot(c,x,y,1.5,'#c6756850');
 c.save();c.translate(202,202);c.rotate(-.16);box(c,-187,-45,374,108,9,'#fffae9','#a86853');
 c.setLineDash([7,7]);c.beginPath();c.moveTo(-180,30);c.lineTo(180,30);c.stroke();c.setLineDash([]);
 c.font='bold 15px system-ui';c.fillStyle='#95614b';c.fillText('订单已完成',-173,53);c.restore();
 character(c,103,190,1.65,colors[0],false,.22);character(c,279,153,2.05,['#ffd684','#8b5340'],true,.4);
 star(c,189,113);star(c,342,208);star(c,47,145);
}
cover();
function lane(c,p,i,width,height){
 const scale=Math.min(1.2,height/168,width/305),view=width/scale,ground=height/scale-37;
 const cam=Math.max(0,p.x-view*.31);
 c.save();c.beginPath();c.rect(0,0,width,height);c.clip();c.fillStyle=i===1?'#e3f1f0':'#fff0d6';c.fillRect(0,0,width,height);c.scale(scale,scale);c.translate(-cam,0);
 for(let x=Math.floor(cam/23)*23;x<cam+view;x+=23)for(let y=12;y<ground;y+=20)dot(c,x,y,1,'#bb7c6047');
 let from=0;
 for(const [a,b] of [...level.gaps,[level.end+130,level.end+130]]){
  if(a>cam&&from<cam+view){
   box(c,from,ground,a-from,30,4,'#fffaf0','#cc9b81');
   c.setLineDash([6,5]);c.beginPath();c.moveTo(from+4,ground+16);c.lineTo(a-4,ground+16);c.strokeStyle='#cd9e87';c.lineWidth=1;c.stroke();c.setLineDash([]);
  }
  from=b;
 }
 for(const x of level.checks){box(c,x-6,ground-38,12,38,3,'#beceb0');dot(c,x,ground-38,8,p.checkpoint>=x?'#6e9a64':'#d5d3ad');}
 for(const x of level.springs){box(c,x-14,ground-9,28,9,4,'#97c58d','#5a7754');}
 for(const x of hazards()){
  const stamped=x===level.checks[0]+41;box(c,x-14,ground-24,28,24,7,stamped?'#ef9687':'#e6bae6','#96556d');
  c.font='bold 15px system-ui';c.fillStyle='#774153';c.textAlign='center';c.fillText(stamped?'章':'催',x,ground-7);
 }
 level.stars.forEach((x,n)=>{if(!p.stars.has(n))star(c,x,ground-starHeight(x));});
 const food=Math.min(level.end,Math.max(175+elapsed*110,p.x+90));
 if(order){
  const label=i===0?(order.dropped===null?'终点放餐':'已放餐'):(order.dropped===null?'取餐点 · 架子空着':'取餐点 · 饭到了');
  box(c,level.end-77,ground+1,150,26,6,'#ffe4aa','#a76850');
  c.font='bold 13px system-ui';c.fillStyle='#744936';c.textAlign='center';c.fillText(label,level.end,ground+19);
  if(order.dropped!==null)character(c,level.end,ground,1,['#ffd684','#8b5340'],true,0);
 }else{
  character(c,food,ground-(pit(food)?26:0),1,['#ffd684','#8b5340'],true,elapsed);
 }
 if(!p.lock||Math.floor(p.lock*30)%2===0)character(c,p.x,ground-p.z,1,colors[i],false,elapsed);
 if(order&&i===0&&order.dropped===null)character(c,p.x+17,ground-p.z-24,.55,['#ffd684','#8b5340'],true,0);
 c.restore();
 box(c,8,7,order?178:126,25,7,'#fffaf0',colors[i][1]);c.fillStyle=colors[i][1];c.font='bold 13px system-ui';c.textAlign='left';c.fillText((order?(i===0?'外卖员':'学生')+' · ':'')+'★ '+p.stars.size+' / '+level.stars.length+'   跑道 '+Math.min(100,Math.round(p.x/level.end*100))+'%',15,24);
}
function draw(){
 if(phase==='home')return;
 const canvas=$('game'),w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2);
 if(!w||!h)return;
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
 const height=(h-(mode===2?2:0))/mode;
 players.forEach((p,i)=>{c.save();c.translate(0,i*(height+2));lane(c,p,i,w,height);c.restore();});
 if(mode===2){c.fillStyle='#684239';c.fillRect(0,height,w,2);}
}
$('solo').onclick=()=>launch(1,0);$('duo').onclick=()=>launch(2,0);$('lobby').onclick=goHome;$('pause').onclick=pause;
$('help').onclick=()=>$('guide').showModal();$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'音效关':'音效开';$('sound').setAttribute('aria-pressed',!muted);beep(550);};
$('again').onclick=()=>action==='resume'?pause():launch(mode,index);
$('advance').onclick=()=>launch(mode,(index+1)%levels.length);
addEventListener('keydown',e=>{
 if(phase==='home'||phase==='done')return;
 if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause();return;}
 if(e.code==='KeyF'&&phase==='run'&&order){e.preventDefault();if(!e.repeat)markOrder();return;}
 if(!['ArrowLeft','ArrowRight','ArrowUp','Space','KeyW','KeyA','KeyD'].includes(e.code)||phase!=='run')return;
 e.preventDefault();keys.add(e.code);if(e.repeat)return;
 if(e.code==='KeyW'||(mode===1&&['ArrowUp','Space'].includes(e.code)))jump(players[0]);
 if(mode===2&&e.code==='ArrowUp')jump(players[1]);
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{keys.clear();if(phase==='run')pause();});
function frame(ms){const dt=Math.min((ms-last)/1000,.033);last=ms;if(phase==='run')step(dt);draw();requestAnimationFrame(frame);}
requestAnimationFrame(frame);

