import {createArrival} from './island-arrival.js';
import {setupMusic} from './music.js';
import {createSalvage} from './salvage.js';
import {anchorAudio} from './anchor-audio.js';
import {makeAnchor} from './anchor.js';
import {liveries} from './liveries.js';
import {makeBroadside} from './broadside.js';
import {createIslandLettering} from './island-lettering.js';
import {sections,sectionForIsland} from './personal.js';
import {makeChart} from './chart.js';
import * as THREE from './vendor/three.module.js';
import {createGulls} from './gulls.js';
import {makeShip} from './ship.js';
import {makeWorld} from './world.js';

const byId=id=>document.getElementById(id);
const dialog=byId('sheet'), page=byId('page'), scene=new THREE.Scene();
const light=new THREE.DirectionalLight(0xffdaa9,2.35);
light.position.set(-30,50,-10);
light.castShadow=true;
Object.assign(light.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:110});
light.shadow.mapSize.set(1024,1024);
light.shadow.normalBias=.045;
light.shadow.bias=-.0003;
scene.add(light,light.target,new THREE.HemisphereLight(0xfff0cf,0x75b1b5,1.52));
const world=makeWorld(THREE,scene), islands=world.islands;
const updateGulls=createGulls(THREE,scene,islands);
const ship=makeShip(THREE); scene.add(ship);
const broadside=makeBroadside(THREE,scene,ship,world);
const bindMusicPlayer=setupMusic(byId('tidebound-audio'));
const deckAudio=anchorAudio();
window.addEventListener('keydown',()=>deckAudio.arm(),{capture:true});
window.addEventListener('pointerdown',()=>deckAudio.arm(),{capture:true});
const anchor=makeAnchor(THREE,ship,broadside.splash,world.height,byId('anchor-status'),deckAudio);
const maxSailingSpeed=14;
const sailTravelSeconds=1;
let sailSet=0,sailTarget=0;
function stopShip(){
 sailTarget=0;sailSet=0;speed=0;
}
function setSailCommand(code){
 if(code==='KeyW'||code==='ArrowUp')sailTarget=1;
 if(code==='KeyS'||code==='ArrowDown')sailTarget=0;
}
const tales=[
 ['CORAL HARBOR','珊瑚与旧码头','潮水把碎珊瑚留在木桩之间。每天早晨，守港人沿着浅滩走一圈，重新标出昨夜移动的沙脊。','航路笔记','港口外缘的浅色水带是沙洲。沿深青色水面绕行，能看到码头的另一侧。'],
 ['WRECK BAY','最后一片船帆','半截龙骨在退潮时露出海面。湾里的渔人用旧船板修补木栈道，木头上还留着上一艘船的名字。','打捞记录','湾底的残骸挡住了外海的浪，曾是修补帆索的临时锚地。'],
 ['BEACON CAPE','守灯人的夜班','岬角最先迎来海风。天色一暗，守灯人便合上塔门，让灯光越过礁石，替归船标出最后一段航路。','灯塔日志','从岬角回望，可以把群岛的海岸线连成一张完整的航图。'],
 ['CINDER ISLE','尚有余温的山口','一道橙红的熔岩从豁开的山口蜿蜒下来。鞋底踩过黑色浮石时，能听见轻轻的碎裂声。','船匠的记号','从珊瑚港向西南航行，先看见暗紫色山脊，再看见岩壁上的火线。'],
 ['WHALEBONE SHOAL','白骨拱廊','一列鲸肋从沙中探出，像一艘倒扣的船。退潮后，肋骨之间就成了一条遮阳的小路。','拾潮笔记','灯塔岬以西的南部浅滩藏着一只旧木箱，铜边已被海风磨亮。'],
 ['ASTROLABE CAY','守星人的铜镜','青铜镜筒探出蓝绿色的圆顶。天文学家曾从这里测量星高，把偏航的船带回群岛。','观星手记','从沉船湾驶向东南，绕过浅礁，就能看见山顶望远镜的金色边缘。'],
 ['PIPER SHOAL','风里的帆翼','磨坊用退役商船的帆布做翼。风经过礁沟时，这些布翼就像一支展开的船队。','船长笔记','珊瑚港往西北航行，西北浅洲上的四翼磨坊就是风笛洲。'],
 ['SALTGLASS ISLE','盐光','淡青色的晶簇从礁石上长出来。旧日盐工把最亮的一支留给从沉船湾归来的船员认路。','航路笔记','从灯塔岬沿东北航线驶过浅滩，盐晶岛在东部海湾等你。']
];
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;byId('world').append(renderer.domElement)}catch{byId('world').style.background='linear-gradient(#99d7df,#459c9b 45%,#09676c)';}
const camera=new THREE.PerspectiveCamera(25,1,.15,660);
let saved={};try{saved=JSON.parse(localStorage.getItem('tidebound-v1')||'{}')||{}}catch{}
let visit=new Set((Array.isArray(saved.visit)?saved.visit:[]).filter(i=>Number.isInteger(i)&&islands[i])), target=islands[saved.target]?Number(saved.target):0;
const validList=value=>Array.isArray(value)?value:[];
const fired=new Set(validList(saved.fired).filter(side=>side===1||side===-1));
const earned=new Set(validList(saved.earned).filter(id=>liveries.some(s=>s.achievement&&s.id===id)));
if(visit.size===islands.length)earned.add('atlas');
if(fired.size===2)earned.add('twin');
let equipped=liveries.find(s=>s.id===saved.equipped&&(!s.achievement||earned.has(s.id)))??liveries[0];
ship.userData.applyLivery(equipped);
const spawn=islands[0];
let x=spawn.x+26,z=spawn.z+30,heading=.12,speed=0,last=0,time=0,drag=null;
const focus=new THREE.Vector3(x,2,z), desired=new THREE.Vector3(), offset=new THREE.Vector3();
const pan=new THREE.Vector2(),cameraLead=new THREE.Vector2();
let zoom=1,range=innerWidth/innerHeight<.95?67:56;
let cameraSpeedBlend=0;
const keys=new Set();
const stock=Object.fromEntries(['木料','帆布','星砂弹'].map(k=>[k,Number.isSafeInteger(saved.stock?.[k])&&saved.stock[k]>=0?saved.stock[k]:0]));
const maxHull=100,repairAmount=25;
let hull=Number.isFinite(saved.hull)&&saved.hull>0?Math.min(maxHull,saved.hull):maxHull;
let sankAt=null,lastShore=null;
let hullHitAt=-Infinity,hitPitch=0,hitRoll=0;
const bar=byId('hull-bar'),barPoint=new THREE.Vector3();
function damageHull(amount){
 if(sankAt!==null||!Number.isFinite(amount)||amount<=0)return;
 hull=Math.max(0,hull-amount);save();
 if(hull>0)return;
 sankAt=performance.now();keys.clear();stopShip();anchor.reset();broadside.cancel();salvage.cancel();
 if(dialog.open)dialog.close();
 byId('seascape').inert=true;notify('船体沉没 · 即将重新起航');
 window.setTimeout(()=>location.reload(),3200);
}
broadside.registerTarget(ship,{radius:2.5,localCenter:new THREE.Vector3(0,1,0),receiveDamage:damageHull});
ship.addEventListener('cannon-hit',event=>damageHull(event.damage));
function drawHealth(){
 bar.hidden=hull===maxHull||dialog.open;
 if(bar.hidden)return;
 // Project the lowest hull point, so the bar sits below the ship on every heading.
 let bottom=-Infinity;
 for(const z of [-5.4,4.85])for(const x of [-1.9,1.9]){
   ship.localToWorld(barPoint.set(x,-.65,z)).project(camera);bottom=Math.max(bottom,(1-barPoint.y)*50);
 }
 barPoint.copy(ship.position).project(camera);
 bar.style.left=(barPoint.x+1)*50+'%';bar.style.top=bottom+'%';
 bar.firstElementChild.style.transform='scaleX('+hull/maxHull+')';
 bar.setAttribute('aria-valuenow',String(hull));
}
const blastDrift=new THREE.Vector2();
function rockHull(now,nx,nz,amplitude){
 hullHitAt=now;
 hitPitch=amplitude*(nx*Math.sin(heading)+nz*Math.cos(heading));
 hitRoll=-amplitude*(nx*Math.cos(heading)-nz*Math.sin(heading));
}
function applyBlast(center,radius){
 const dx=x-center.x,dz=z-center.z,d=Math.hypot(dx,dz);
 broadside.splash(center,1.8);
 deckAudio.explosion(1/(1+d/22));
 if(d>=radius||sankAt!==null)return;
 const nx=d?dx/d:Math.sin(heading),nz=d?dz/d:Math.cos(heading);
 rockHull(performance.now(),nx,nz,.42*(1-d/radius));
 const impulse=54*(1/Math.max(1,d)-1/radius);
 // At exact overlap, push opposite the bow as the radial direction is undefined.
 blastDrift.x+=impulse*nx;
 blastDrift.y+=impulse*nz;
 const contactRadius=2.5;
 const falloff=1-Math.max(0,d-contactRadius)/(radius-contactRadius);
 damageHull(Math.ceil(maxHull*.20*falloff));
}
const salvage=createSalvage(THREE,scene,ship,world,name=>{
 const item=Object.keys(stock)[Math.floor(Math.random()*3)],count=item==='星砂弹'?4:1+Math.floor(Math.random()*4);
 stock[item]+=count;save();notify(name+'已上船 · '+item+' +'+count);
},applyBlast);
broadside.loadAmmo=()=>{if(stock['星砂弹']<4)return false;stock['星砂弹']-=4;save();return true};
function save(){try{localStorage.setItem('tidebound-v1',JSON.stringify({target,visit:[...visit],fired:[...fired],earned:[...earned],equipped:equipped.id,stock,hull}))}catch{}}
if(saved.hull===0)save();
const distance=i=>Math.hypot(x-islands[i].x,z-islands[i].z);
function nearby(){return islands.findIndex((p,i)=>distance(i)<=p.r+10)}
function show(html,detail=false){if(arrival.playing)arrival.cancel();if(!detail)dialog.querySelector('.page-location')?.remove();anchor.release();broadside.cancel();page.innerHTML=html;if(!dialog.open)dialog.showModal();keys.clear()}
const arrival=createArrival(THREE,scene,world,byId('seascape'));
const updateLettering=createIslandLettering(islands,byId('island-labels'),dock,byId('island-bearing'));
const mountChart=makeChart(world.land,islands,world.fort);
function chart(){
 show('<section class="chart-sheet" aria-label="群岛航海图"><div class="chart-scroll" tabindex="0" aria-label="航海图视窗"><div class="atlas"></div></div><h2>群岛航海图</h2><div class="chart-tools"><span>▲ 船位</span><button type="button" aria-label="放大航海图" aria-pressed="false">2×</button></div></section>');
 mountChart(page.querySelector('.atlas'),x,z,heading,visit);
}
let noticeTimer;
function award(id){
 if(earned.has(id))return;
 earned.add(id);
 const skin=liveries.find(s=>s.id===id);
 notify('成就 · '+skin.achievement+'　已解锁「'+skin.name+'」');
}
function notify(text){
 const notice=byId('reward-notice');notice.textContent=text;
 notice.hidden=false;clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>notice.hidden=true,3600);
}
ship.addEventListener('broadside-fired',({side})=>{
 if(fired.has(side))return;
 fired.add(side);if(fired.size===2)award('twin');save();
});
function collection(warehouse=false){
 const warehouseIndex=islands.findIndex(p=>p.facility);
 show('<div class="eyebrow">'+(warehouse?'余烬岛':'TIDEBOUND')+'</div><h2>'+(warehouse?'皮肤仓库':'航海成就')+'</h2><div class="liveries"></div><div class="collection-links"></div>');
 const list=page.querySelector('.liveries');
 for(const skin of liveries){
   if(!warehouse&&!skin.achievement)continue;
   const unlocked=!skin.achievement||earned.has(skin.id);
   const row=document.createElement('section');row.className='livery-row';
   const info=document.createElement('div'),title=document.createElement('strong'),description=document.createElement('small');
   title.textContent=warehouse?skin.name:skin.achievement;
   const progress=skin.id==='twin'?fired.size+'/2':visit.size+'/'+islands.length;
   description.textContent=skin.achievement?(warehouse?skin.achievement+' · ':'')+skin.requirement+(unlocked?' · 已完成':' · '+progress):'船厂原装';
   info.append(title,description);
   row.style.setProperty('--swatch',skin.swatch);row.append(info);
   if(warehouse){
     const button=document.createElement('button');button.className='brass';
     button.disabled=!unlocked||skin===equipped;button.textContent=!unlocked?'未解锁':skin===equipped?'使用中':'换上';
     button.onclick=()=>{equipped=skin;ship.userData.applyLivery(skin);save();collection(true)};
     row.append(button);
   }else{
     const reward=document.createElement('span');reward.textContent='奖励 · '+skin.name;row.append(reward);
   }
   list.append(row);
 }
 const links=page.querySelector('.collection-links');
 if(warehouse){
   links.innerHTML='<button class="menu-guide">岛屿日志</button>　<button class="action" data-leave>返回甲板</button>';
   links.firstElementChild.onclick=()=>islandLog(warehouseIndex);
 }else{
   links.innerHTML='<button class="menu-guide" data-options>返回选项</button>　<button class="action">查看仓库位置</button>';
   links.lastElementChild.onclick=chart;
 }
}
function dock(){
 const i=nearby();
 if(i<0||arrival.playing||sankAt!==null)return;
 stopShip();keys.clear();broadside.cancel();visit.add(i);if(visit.size===islands.length)award('atlas');save();
 const finish=()=>{
   openDockPage(i);
   if(dialog.open&&!reduced)dialog.querySelector('article').animate(
     [{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],
     {duration:320,easing:'ease-out'}
   );
 };
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(renderer)arrival.start(islands[i],finish,camera,focus,reduced);
 else finish();
}
function openDockPage(i){
 if(islands[i].facility){collection(true);return}
 const section=sectionForIsland(islands[i].name);
 if(section)openSection(section,i);
 else islandLog(i);
}
function addPageBar(index, names, openPage) {
 let bar=dialog.querySelector('.page-location');
 if(!bar){
   bar=document.createElement('nav');
   bar.className='page-location';
   bar.setAttribute('aria-label','详情翻页');
   bar.innerHTML='<button type="button"></button><span aria-live="polite"></span><button type="button"></button>';
   dialog.append(bar);
 }
 bar.querySelector('span').textContent=(index+1)+' / '+names.length;
 const buttons=bar.querySelectorAll('button');
 for(const [side,button] of buttons.entries()){
   const next=index+(side===0?-1:1);
   const name=names[next];
   button.disabled=!name;
   button.textContent=name?(side===0?'‹  '+name:name+'  ›'):'';
   button.setAttribute('aria-label',(side===0?'上一页':'下一页')+(name?'，'+name:''));
   button.onclick=name?()=>openPage(next):null;
 }
}
function openSection(section,islandIndex){
 if(section.url){window.location.assign(section.url);return}
 const fromIsland=islandIndex!==undefined;
 show('<div class="eyebrow"></div><h2 tabindex="-1"></h2><p class="personal-copy"></p><div class="section-actions"></div>',true);
 page.querySelector('.eyebrow').textContent=section.island;
 page.querySelector('h2').textContent=section.title;
 page.querySelector('.personal-copy').textContent=section.text;
 const actions=page.querySelector('.section-actions');
 if(fromIsland){
   actions.innerHTML='<button class="menu-guide">查看岛屿日志</button>　<button class="action" data-leave>返回甲板</button>';
   actions.firstElementChild.onclick=()=>islandLog(islandIndex);
 }else actions.innerHTML='<button class="menu-guide" data-options>返回选项</button>';
 addPageBar(sections.indexOf(section),sections.map(item=>item.title),next=>openSection(sections[next]));
 page.querySelector('h2').focus();
}
function islandLog(i){const t=tales[i];show('<div class="eyebrow">'+t[0]+'</div><h2>'+islands[i].name+'</h2><h3>'+t[1]+'</h3><p>'+t[2]+'</p><h3>'+t[3]+'</h3><p>'+t[4]+'</p><button class="action" data-leave>返回甲板</button>',true);
 addPageBar(i,islands.map(item=>item.name),islandLog);
 const heading=page.querySelector('h2');heading.tabIndex=-1;heading.focus();
}
function guide(){show('<div class="eyebrow">SAILING GUIDE</div><h2>掌舵指南</h2><p>按一下 W，一秒扬满帆并达到最高航速；按一下 S，一秒收尽帆并停船。用 A、D 左右转舵，按住鼠标右键拖动查看周围，滚轮可调整远近。</p><p>按空格，锚链在半秒内放尽；转舵中抛锚可急转。再次按住空格三秒升锚，提前松开会重新落锚。</p><p>指针精准指在漂流木箱或木桶上，左键发射钩枪。每舷从正前方向外转 120°，钩索最长 50 米；收回的物资可在选项里查看。</p><p>鼠标移至船的一侧，按住左键预览弹道，松开四炮齐射。</p><p>按 M 展开航海图，点击岛屿可快速抵达锚地。到达近岸时按 E 探索岛屿，记录会保存在本浏览器。</p><button class="action" data-leave>回到海上</button>')}
function openHold(){
 show('<h2>船舱物资</h2>'+Object.entries(stock).map(([k,v])=>'<p>'+k+'　× '+v+'</p>').join('')+'<p>星砂弹满四枚时，下次齐射自动装填。</p><p id="repair-info"></p><button class="action" id="repair">消耗 1 木料修复船体</button>　<button class="menu-guide" data-options>返回选项</button>');
 byId('repair-info').textContent='船体 '+hull+' / '+maxHull+' · 每份木料修复 '+repairAmount+' 点';
 const repair=byId('repair');repair.disabled=stock['木料']<1||hull===maxHull||sankAt!==null;
 repair.onclick=()=>{if(stock['木料']<1||hull>=maxHull||sankAt!==null)return;stock['木料']--;hull=Math.min(maxHull,hull+repairAmount);save();openHold()};
}
function options(){
 show('<div class="eyebrow">TIDEBOUND</div><h2>选项</h2><nav class="option-list" aria-label="个人网站栏目"></nav><div id="music-player" role="group" aria-label="背景音乐"><span><small>背景音乐</small><strong id="music-track"></strong></span><button type="button" data-prev aria-label="上一首" title="上一首">│◀</button><button type="button" id="tidebound-toggle"></button><button type="button" data-next aria-label="下一首" title="下一首">▶│</button><input type="range" min="0" max="100" step="1" data-volume aria-label="背景音乐音量"><button type="button" data-mute aria-label="静音">静音</button></div><span id="tidebound-status" role="status"></span> <button class="menu-guide" data-guide>航行指南</button>');
 bindMusicPlayer(byId('music-player'));
 const list=page.querySelector('.option-list');
 for(const section of sections){
   const item=document.createElement('button');
   item.textContent=section.title;
   item.onclick=()=>openSection(section);
   list.append(item);
 }
 const achievements=document.createElement('button');achievements.textContent='航海成就';
 achievements.onclick=()=>collection();list.append(achievements);
 const cargo=document.createElement('button');cargo.textContent='船舱物资';
 cargo.onclick=openHold;
 list.append(cargo);list.firstElementChild?.focus();
}
byId('options').onclick=options;
byId('map').onclick=chart;byId('close').onclick=()=>dialog.close();
page.onclick=e=>{if(e.target.closest('[data-options]')){options();return}if(e.target.closest('[data-guide]')){guide();return}const route=e.target.closest('[data-route]');if(route){target=Number(route.dataset.route);const port=islands[target];x=port.x+port.r+5;z=port.z;heading=Math.PI/2;blastDrift.set(0,0);salvage.cancel();anchor.reset();stopShip();pan.set(0,0);focus.set(x,2,z);save();dialog.close();if(!renderer)dock()}else if(e.target.closest('[data-leave]'))dialog.close()};
dialog.addEventListener('close',()=>{if(!dialog.open&&!arrival.playing)arrival.cancel()});
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
const drive=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
window.addEventListener('keydown',e=>{if(sankAt!==null)return;if(e.code==='Escape'){
 e.preventDefault();if(!e.repeat){if(dialog.open)dialog.close();else options()}return;
}if(arrival.playing)return;
if(dialog.open){if(e.code==='KeyM'&&!e.repeat){if(page.querySelector('.atlas'))dialog.close();else chart()}return}if(e.code==='Space'&&!(e.target instanceof HTMLElement&&e.target.closest('button,a,input'))){
 e.preventDefault();if(!e.repeat)anchor.press(performance.now(),speed,steering());return;
}if(drive.includes(e.code)){e.preventDefault();if(!e.repeat&&anchor.locked()&&['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code))notify('请先升锚！');keys.add(e.code);if(!e.repeat)setSailCommand(e.code)}if(!e.repeat){if(e.code==='KeyM')chart();if(e.code==='KeyE')dock()}});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space')anchor.release()});
function interruptControls(){keys.clear();anchor.release()}
window.addEventListener('blur',interruptControls);
document.addEventListener('visibilitychange',()=>{if(document.hidden)interruptControls()});
function steering(){return Number(keys.has('KeyA')||keys.has('ArrowLeft'))-Number(keys.has('KeyD')||keys.has('ArrowRight'))}
const canvas=renderer?.domElement;
if(canvas){
 let active=null,touchStart=null,hookGesture=false;
 function endTouch(){
   if(!touchStart)return;
   touchStart=null;
   for(const code of ['KeyA','KeyD','KeyW','KeyS'])keys.delete(code);
 }
 canvas.oncontextmenu=e=>e.preventDefault();
 const islandRay=new THREE.Raycaster();
 const pointer=new THREE.Vector2();
 function pointsAtDock(e){
   const i=nearby();
   if(i<0)return false;
   const rect=canvas.getBoundingClientRect();
   pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
   islandRay.setFromCamera(pointer,camera);
   const hit=islandRay.intersectObject(world.land,false)[0];
   const port=islands[i];
   return !!hit&&Math.hypot(hit.point.x-port.x,hit.point.z-port.z)<port.r*1.12;
 }
 let dockPress=null;
 canvas.onpointerdown=e=>{
   if(active!==null||arrival.playing)return;
   active=e.pointerId;canvas.setPointerCapture(active);
   if(e.button===0){
     const target=salvage.pick(e,canvas,camera);
     if(target){hookGesture=true;broadside.cancel();const msg=salvage.cast(target);if(msg)notify(msg);return}
   }
   if(e.button===0&&pointsAtDock(e)){dockPress={x:e.clientX,y:e.clientY};return}
   if(e.pointerType==='touch'){touchStart={x:e.clientX,y:e.clientY};return}
   if(e.button===0){broadside.locate(e,canvas);broadside.press()}
   else drag={x:e.clientX,y:e.clientY};
 };
 canvas.onpointermove=e=>{
   if(active!==null&&e.pointerId!==active)return;
   if(hookGesture||dockPress)return;
   if(e.pointerType!=='touch'&&active===null)canvas.style.cursor=salvage.pick(e,canvas,camera)?'crosshair':'';
   if(touchStart){
     const dx=e.clientX-touchStart.x,dy=e.clientY-touchStart.y;
     for(const [code,on] of [['KeyA',dx<-12],['KeyD',dx>12],['KeyW',dy<-12],['KeyS',dy>12]]){
       if(on){
         if(!keys.has(code)&&anchor.locked()&&(code==='KeyA'||code==='KeyD'))notify('请先升锚！');
         keys.add(code);setSailCommand(code)
       }else keys.delete(code);
     }
     return;
   }
   if(!drag){if(e.pointerType!=='touch')broadside.locate(e,canvas);return}
   const dx=(e.clientX-drag.x)*.06,dy=(e.clientY-drag.y)*.08;
   pan.x=THREE.MathUtils.clamp(pan.x-dx,-13,13);pan.y=THREE.MathUtils.clamp(pan.y-dy,-13,13);
   drag={x:e.clientX,y:e.clientY};
 };
 canvas.onpointerup=e=>{
   if(active!==e.pointerId)return;
   if(dockPress){
     const click=Math.hypot(e.clientX-dockPress.x,e.clientY-dockPress.y)<9;
     dockPress=null;active=null;if(click)dock();return;
   }
   if(hookGesture){hookGesture=false;active=null;return}
   if(touchStart){endTouch();active=null;return}
   if(!drag&&!dialog.open){broadside.locate(e,canvas);broadside.release(camera)}
   active=null;drag=null;
 };
 canvas.onlostpointercapture=()=>{dockPress=null;hookGesture=false;endTouch();if(active!==null)broadside.cancel();active=null;drag=null};
 canvas.onpointerleave=()=>broadside.leave();
 window.addEventListener('blur',()=>broadside.cancel());
 canvas.onwheel=e=>{e.preventDefault();if(arrival.locked)return;zoom=THREE.MathUtils.clamp(zoom+Math.sign(e.deltaY)*.08,.72,1.4)};
}
function resize(){
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 renderer?.setPixelRatio(Math.min(devicePixelRatio,2.5));
 renderer?.setSize(innerWidth,innerHeight);
}resize();window.addEventListener('resize',resize);
let introStarted=false;
function startIntro(){
 introStarted=true;
 const sceneView=byId('seascape'),hint=byId('first-sail');
 async function reveal(){
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
     const iris=sceneView.animate([{clipPath:'circle(34px at 50% 50%)'},{clipPath:'circle(145vmax at 50% 50%)'}],
       {duration:1500,easing:'cubic-bezier(.58,0,.3,1)',fill:'both'});
     await iris.finished;sceneView.style.clipPath='none';iris.cancel();
   }else sceneView.style.clipPath='none';
   hint.hidden=false;
   const inputs=new AbortController();
   const dismiss=()=>{
     inputs.abort();
     hint.classList.add('departing');
     setTimeout(()=>hint.remove(),2000);
   };
   const listener={capture:true,signal:inputs.signal};
   window.addEventListener('keydown',e=>{if(drive.includes(e.code)||['KeyE','KeyM','Escape','Enter','Space'].includes(e.code))dismiss()},listener);
   window.addEventListener('pointerdown',dismiss,listener);
   window.addEventListener('wheel',dismiss,listener);
 }
 reveal();
}
function tick(now){
 const elapsed=last?(now-last)/1000:0;
 const dt=Math.min(elapsed,.05);last=now;time+=dt;
 let turn=0;
 if(!dialog.open&&!arrival.playing&&sankAt===null){
 const brake=anchor.step(now,dt);
 turn=steering()*1.22;
 const delta=sailTarget-sailSet;
 sailSet+=Math.sign(delta)*Math.min(Math.abs(delta),elapsed/sailTravelSeconds);
 const sailSpeed=maxSailingSpeed*sailSet;
 speed=brake.locked?brake.speed:Math.min(sailSpeed,speed+maxSailingSpeed*elapsed);
 const oldX=x,oldZ=z;
 heading+=brake.locked?brake.yaw:turn*dt;
 const decay=Math.exp(-2.4*dt),driftStep=(1-decay)/2.4;
 x=THREE.MathUtils.clamp(x+blastDrift.x*driftStep-Math.sin(heading)*speed*dt,-194,194);z=THREE.MathUtils.clamp(z+blastDrift.y*driftStep-Math.cos(heading)*speed*dt,-174,116);
 blastDrift.multiplyScalar(decay);
 let touching=null;
 for(const island of world.shores){
   const dx=x-island.x,dz=z-island.z,d=Math.hypot(dx,dz),edge=island.r+3;
   if(d<edge+.25&&lastShore===island)touching=island;
   if(d>=edge||d<.001)continue;
   touching=island;
   const approach=dt>0?((oldX-x)*dx+(oldZ-z)*dz)/(d*dt):0;
   x=island.x+dx/d*edge;z=island.z+dz/d*edge;
   if(island!==lastShore&&approach>0){
     const hard=approach>4,amplitude=hard?.23:.085;
     rockHull(now,dx/d,dz/d,amplitude);
     deckAudio.shoreImpact(hard);
     damageHull(maxHull*(hard?.10:.05));
   }
 }
 lastShore=touching;
 if(dt>0&&speed>0&&Math.hypot(x-oldX,z-oldZ)<speed*dt*.08)stopShip();
 }
 const foreX=Math.sin(heading),foreZ=Math.cos(heading);
 const pitch=(world.height(x+3*foreX,z+3*foreZ,time)-world.height(x-3*foreX,z-3*foreZ,time))/6;
 const roll=(world.height(x+1.6*foreZ,z-1.6*foreX,time)-world.height(x-1.6*foreZ,z+1.6*foreX,time))/3.2;
 ship.position.set(x,world.height(x,z,time),z);
 const hitAge=(now-hullHitAt)/1000;
 const rock=hitAge<1?Math.sin(hitAge*25)*Math.exp(-hitAge*5.8):0;
 ship.rotation.set(-pitch*.8+hitPitch*rock,heading,roll*.78+hitRoll*rock,'YXZ');
 if(sankAt!==null){
   const u=THREE.MathUtils.clamp((now-sankAt)/3000,0,1);
   ship.position.y-=13*u*u;ship.rotation.z+=u*.9;ship.rotation.x+=u*.33;
 }
 ship.userData.update(time,sailSet,dialog.open?0:steering(),dt);anchor.draw(time);
 updateGulls(time);
 light.position.set(x-26,42,z+9);light.target.position.set(x,0,z);
 if(!drag)pan.multiplyScalar(Math.exp(-dt*2));

 range=THREE.MathUtils.damp(range,(camera.aspect<.95?67:56)*zoom,5,dt);
 offset.setFromSphericalCoords(range,Math.PI*.31,0);
 // Raise the camera above its normal resting position without changing the compass bearing.
 const speedBlend=THREE.MathUtils.smoothstep(speed/maxSailingSpeed,0,1);
 cameraSpeedBlend=THREE.MathUtils.damp(cameraSpeedBlend,speedBlend,7,dt);
 offset.y+=24*zoom*cameraSpeedBlend;
 offset.multiplyScalar(1+cameraSpeedBlend);
 // Keep north up. Leave room below the focal point for the ship even on a southerly course.
 const leadScale=zoom*speedBlend;
 const leadDamping=speedBlend>0.5?3:1.65;
 cameraLead.x=THREE.MathUtils.damp(cameraLead.x,-foreX*8*leadScale,leadDamping,dt);
 cameraLead.y=THREE.MathUtils.damp(cameraLead.y,-(7+foreZ*5)*leadScale,leadDamping,dt);
 desired.set(x+pan.x+cameraLead.x,2,z+pan.y+cameraLead.y);
 focus.lerp(desired,1-Math.exp(-dt*6));
 // Measure the haze band from the sailing area as the camera pulls back.
 const viewDistance=offset.length();
 scene.fog.near=Math.max(1,viewDistance-16);
 scene.fog.far=viewDistance+160;
 camera.position.copy(focus).add(offset);camera.lookAt(focus);
 if(sankAt!==null)arrival.cancel();
 arrival.frame(now,camera,focus);
 camera.updateMatrixWorld();broadside.tick(camera,time,dt);
 salvage.tick(time,dialog.open||sankAt!==null?0:dt);world.update(time,x,z,heading,speed);renderer?.render(scene,camera);
 drawHealth();
 const deg=((Math.round(-heading*180/Math.PI)%360)+360)%360;
 byId('bearing').value=['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8]+' · '+String(deg).padStart(3,'0')+'°';
 const near=nearby();
 updateLettering(camera,x,z,near,arrival.playing||dialog.open||sankAt!==null||!renderer);
 if(!introStarted)startIntro();
 requestAnimationFrame(tick)
}
requestAnimationFrame(tick);if(!renderer)chart();
