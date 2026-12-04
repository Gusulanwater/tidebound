import {anchorAudio} from './anchor-audio.js';
import {createIronPropTexture,createWoodPropTexture} from './materials.js';
// A fresh press releases the anchor. A separate, uninterrupted hold weighs it.
export function makeAnchor(T,ship,splash,height,status,audio=anchorAudio()){
  // The deck is 1.66 high here. Foremast and mainmast stand at z=-2.63 and +0.05.
  const base=new T.Group();base.name='Anchor capstan';base.position.set(.18,1.63,-1.29);ship.add(base);
  const rotor=new T.Group();rotor.name='Four-bar spindle';base.add(rotor);
  const iron=new T.MeshStandardMaterial({map:createIronPropTexture(T),roughness:.42,metalness:.68});
  const brass=new T.MeshStandardMaterial({color:0xf4bc5c,metalness:.78,roughness:.26});
  const wood=new T.MeshStandardMaterial({map:createWoodPropTexture(T,'#a85f34','#613218'),roughness:.68,metalness:.04});
  const cord=new T.MeshStandardMaterial({color:0xe8cea0,roughness:.88});
  function cylinder(parent,top,bottom,length,y,material){
    const mesh=new T.Mesh(new T.CylinderGeometry(top,bottom,length,12),material);
    mesh.position.y=y;mesh.castShadow=true;parent.add(mesh);return mesh;
  }
  cylinder(base,.42,.50,.16,.08,iron);
  cylinder(rotor,.27,.32,.50,.37,wood);
  for(const y of [.23,.33,.43])cylinder(rotor,.31,.31,.055,y,cord);
  cylinder(rotor,.40,.34,.17,.64,brass);
  cylinder(rotor,.26,.32,.11,.76,iron);
  for(let i=0;i<4;i++){
    const arm=new T.Group();arm.rotation.y=i*Math.PI/2;rotor.add(arm);
    const handle=cylinder(arm,.073,.085,.73,.62,wood);
    handle.position.x=.64;handle.rotation.z=-Math.PI/2;
    const grip=cylinder(arm,.088,.088,.22,.62,i===0?cord:brass);
    grip.position.x=.94;grip.rotation.z=-Math.PI/2;
  }
  const waterPoint=new T.Vector3();
  // Paid-out chain length divided by drum radius gives its angular travel.
  const angularTravel=3.05/.31;
  const dropMs=500,hoistMs=3000,anglePerTooth=Math.PI/4;
  let dropFrom=0,previousTooth=0;
  let state='up',started=0,depth=0,entrySpeed=0,swerve=0,pivotAge=0,splashPending=false;
  function press(now,speed,steer){
    audio.arm();
    if(state==='up'){
      audio.drop(dropMs/1000);state='dropping';dropFrom=0;started=now;entrySpeed=speed;
      swerve=steer*Math.min(speed/14,1)*(Math.PI/2);pivotAge=0;splashPending=true;
    }else if(state==='down'){
      audio.stop();state='raising';started=now;
    }
  }
  function release(now=performance.now()){
    if(state!=='raising')return;
    const complete=now-started>=hoistMs;
    if(complete){state='up';depth=0;return}
    dropFrom=T.MathUtils.clamp(1-(now-started)/hoistMs,0,1);
    state='dropping';started=now;entrySpeed=0;depth=dropFrom;
    splashPending=dropFrom<.5;
    previousTooth=Math.floor(dropFrom*angularTravel/anglePerTooth);
    if(dropFrom<1)audio.drop((1-dropFrom)*dropMs/1000);
  }
  function reset(){audio.stop();previousTooth=0;state='up';depth=0;swerve=0;splashPending=false}
  function step(now,dt){
    if(state==='dropping'){
      depth=T.MathUtils.clamp(dropFrom+(now-started)/dropMs,dropFrom,1);
      if(depth>=1){state='down';audio.takeStrain()}
    }else if(state==='raising'){
      depth=T.MathUtils.clamp(1-(now-started)/hoistMs,0,1);
      if(depth<=0)state='up';
    }
    const previous=Math.min(1,pivotAge/.48);pivotAge+=dt;
    const current=Math.min(1,pivotAge/.48);
    const yaw=swerve*((1-previous)**2-(1-current)**2);
    return {locked:state!=='up',speed:state==='dropping'?entrySpeed*(1-depth):0,yaw};
  }
  function draw(t){
    const angle=depth*angularTravel;
    const tooth=Math.floor(angle/anglePerTooth);
    if(tooth!==previousTooth){
      if(tooth<previousTooth)audio.tooth();
      previousTooth=tooth;
    }
    rotor.rotation.y=angle;
    if(splashPending&&depth>.5){
      ship.localToWorld(waterPoint.set(1.8,0,-3.6));waterPoint.y=height(waterPoint.x,waterPoint.z,t);
      splash(waterPoint);audio.splash();splashPending=false;
    }
    const text=state==='raising'?'升锚 '+Math.floor((1-depth)*100)+'%':state==='down'?'已抛锚 · 长按空格升锚':state==='dropping'?'抛锚':'';
    if(status.textContent!==text)status.textContent=text;
  }
  return {press,release,reset,step,draw,locked:()=>state!=='up'};
}
