import {createIronPropTexture,createWoodPropTexture} from './materials.js';
// Raycast the visible cargo itself. No screen-space aim assist or enlarged hit boxes.
export function createSalvage(T,scene,ship,world,onReward,onBlast){
  const woodTex=createWoodPropTexture(T,'#b37240','#6d3e1e');
  const slatTex=createWoodPropTexture(T,'#e7b06b','#a16c35');
  const ironTex=createIronPropTexture(T);
  const wood=new T.MeshStandardMaterial({map:woodTex,roughness:.72,metalness:.04});
  const iron=new T.MeshStandardMaterial({map:ironTex,roughness:.44,metalness:.66});
  const slat=new T.MeshStandardMaterial({map:slatTex,roughness:.68,metalness:.05});
  const rope=new T.MeshStandardMaterial({color:0xd8bc8c,roughness:.85});
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  const launches=[-1,1].map(side=>{
    const g=new T.Group();ship.add(g);g.position.set(side*1.02,1.91,-3.87);
    mesh(g,new T.CylinderGeometry(.25,.36,.29,7),wood,0,.12);
    const swivel=new T.Group();g.add(swivel);swivel.position.y=.39;swivel.rotation.y=side*(Math.PI*2/3);
    mesh(swivel,new T.BoxGeometry(.27,.27,.93),iron,0,0,.24);
    const tip=new T.Object3D();swivel.add(tip);tip.position.z=.74;
    for(const sign of [-1,1]){
      const prong=mesh(swivel,new T.ConeGeometry(.095,.32,4),slat,sign*.12,.025,.65);prong.rotation.x=1.93;prong.rotation.z=sign*.28;
    }
    return {tip,swivel};
  });
  const crate=new T.Group(),barrel=new T.Group();
  mesh(crate,new T.BoxGeometry(1.48,1.18,1.38),wood);
  for(const x of [-.52,.52])mesh(crate,new T.BoxGeometry(.14,1.24,1.43),slat,x);
  const brace=mesh(crate,new T.BoxGeometry(.13,.09,1.64),slat,0,.62);brace.rotation.y=.55;
  mesh(barrel,new T.CylinderGeometry(.61,.61,1.48,10),wood);
  for(const y of [-.48,.44])mesh(barrel,new T.CylinderGeometry(.65,.65,.15,10),iron,0,y);
  mesh(barrel,new T.CylinderGeometry(.59,.59,.06,10),slat,0,.76);
  // The same high-contrast stencil appears around the staves and on the lid.
  const size=128,ink=new Uint8Array(size*size*4);
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    const x=Math.abs((col+.5)*2/size-1),y=(row+.5)*2/size-1;
    const crown=(x/.68)**2+((y-.12)/.59)**2<1;
    const jaw=x<.43&&y>-.66&&y<.12;
    const eye=((x-.29)/.184)**2+((y-.13)/.173)**2<1;
    const nose=y>-.27&&y<-.06&&x<(-.06-y)*.55;
    const notch=y<-.48&&Math.abs(x-.16)<.048;
    const rgb=(crown||jaw)&&!notch?(eye||nose?[28,20,22]:[255,251,233]):[238,26,35];
    ink.set([...rgb,255],4*(row*size+col));
  }
  const stamp=new T.DataTexture(ink,size,size);
  stamp.colorSpace=T.SRGBColorSpace;stamp.generateMipmaps=true;
  stamp.magFilter=T.LinearFilter;stamp.minFilter=T.LinearMipmapLinearFilter;stamp.needsUpdate=true;
  const sideStamp=stamp.clone();sideStamp.wrapS=T.RepeatWrapping;sideStamp.repeat.x=4;sideStamp.needsUpdate=true;
  const paint=map=>new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.24,roughness:.85});
  const powder=new T.Group(),blackIron=new T.MeshStandardMaterial({color:0x191b20,metalness:.32,roughness:.65});
  mesh(powder,new T.CylinderGeometry(.71,.71,1.57,16),paint(sideStamp));
  for(const y of [-.62,.61])mesh(powder,new T.CylinderGeometry(.756,.756,.16,16),blackIron,0,y);
  mesh(powder,new T.CylinderGeometry(.74,.74,.10,16),blackIron,0,.79);
  const lid=mesh(powder,new T.CircleGeometry(.65,24),paint(stamp),0,.849);
  lid.rotation.x=-Math.PI/2;
  mesh(powder,new T.CylinderGeometry(.06,.075,.25,6),rope,.43,.96,-.27).rotation.z=-.32;
  const blastRadius=24,blasts=[];
  const ringGeometry=new T.RingGeometry(.93,1,36);
  const flashGeometry=new T.IcosahedronGeometry(1,0);
  function showBlast(position){
    const ring=mesh(scene,ringGeometry,new T.MeshBasicMaterial({color:0xacfff3,transparent:true,depthWrite:false,side:T.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.position.copy(position);
    const flash=mesh(scene,flashGeometry,new T.MeshBasicMaterial({color:0xffa52c,transparent:true,depthWrite:false}));
    flash.position.copy(position);blasts.push({ring,flash,age:0});
  }
  function animateBlasts(time,dt){
    for(let i=blasts.length-1;i>=0;i--){
      const b=blasts[i],u=Math.min(1,(b.age+=dt)/.7);
      b.ring.position.y=world.height(b.ring.position.x,b.ring.position.z,time)+.24;
      const radius=.8+(blastRadius-.8)*(1-(1-u)**2);
      b.ring.scale.setScalar(radius);
      for(let j=lots.length-1;j>=0;j--){
        const lot=lots[j];
        if(!lot.userData.explosive)continue;
        const dx=lot.position.x-b.ring.position.x,dz=lot.position.z-b.ring.position.z;
        if(dx*dx+dz*dz<=radius*radius)detonate(lot);
      }
      b.ring.material.opacity=(1-u)*.9;
      b.flash.scale.setScalar(.7+3*Math.sin(Math.PI*Math.min(1,u*2)));
      b.flash.material.opacity=Math.max(0,1-u*2);
      if(u===1){
        for(const part of [b.ring,b.flash]){part.removeFromParent();part.material.dispose()}
        blasts.splice(i,1);
      }
    }
  }
  const lots=[],v=new T.Vector3(),start=new T.Vector3(),end=new T.Vector3(),pointer=new T.Vector2(),ray=new T.Raycaster();
  const pending=new Map(),capacity=30;
  const area=(p,margin)=>(world.shores??world.islands).every(i=>Math.hypot(i.x-p.x,i.z-p.z)>i.r+margin);
  function place(lot){
    for(let tries=0;tries<5000;tries++){
      const p=new T.Vector3(Math.random()*348-174,0,Math.random()*252-154);
      if(!area(p,6)||lots.some(o=>o!==lot&&o.position.distanceTo(p)<10)||Math.hypot(p.x-ship.position.x,p.z-ship.position.z)<6)continue;
      lot.position.copy(p);lot.rotation.set(0,Math.random()*6.28,0);return true;
    }
  }
  function spawn(index){
    const explosive=Math.random()<.10;
    const lot=(explosive?powder:index%2?barrel:crate).clone();
    lot.name=explosive?'炸药桶':index%2?'漂流木桶':'漂流木箱';
    lot.userData.phase=Math.random()*6.28;lot.userData.explosive=explosive;
    lot.traverse(m=>{if(m.isMesh)m.userData.lot=lot});
    if(!place(lot)){pending.set(index,performance.now()+1000);return}
    lot.userData.slot=index;scene.add(lot);lots.push(lot);
    if(explosive)lot.userData.unregister=world.shotTargets.register(lot,{radius:.83,receiveDamage:()=>detonate(lot)});
  }
  function removeLot(lot){
    const index=lots.indexOf(lot);
    lot.userData.unregister?.();lot.removeFromParent();lots.splice(index,1);
    pending.set(lot.userData.slot,performance.now()+60000);
  }
  function detonate(lot){
    if(!lot.parent)return;
    if(job?.lot===lot){job=null;line.visible=hook.visible=false}
    showBlast(lot.position);onBlast(lot.position,blastRadius);removeLot(lot);
  }
  for(let i=0;i<capacity;i++)spawn(i);
  const segment=new T.BufferGeometry();segment.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(6),3));
  const line=new T.Line(segment,new T.LineBasicMaterial({color:0xf3c88a}));line.frustumCulled=false;line.visible=false;scene.add(line);
  const hook=mesh(scene,new T.OctahedronGeometry(.23),iron);hook.visible=false;
  let job=null;
  function pick(event,canvas,camera){
    const rect=canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(pointer,camera);
    const object=ray.intersectObjects(lots,true)[0];
    if(!object)return null;
    ray.far=object.distance;const blocked=ray.intersectObject(world.land,false).length>0;ray.far=Infinity;
    return blocked?null:object.object.userData.lot;
  }
  function cast(lot){
    if(job)return '钩索回收中';
    const local=ship.worldToLocal(v.copy(lot.position));
    const launcher=launches[local.x<0?0:1];
    const side=local.x<0?-1:1,base=launcher.swivel.parent.position;
    const bearing=Math.atan2(side*(local.x-base.x),base.z-local.z);
    const limit=2*Math.PI/3;
    const clamped=T.MathUtils.clamp(bearing,0,limit);
    launcher.swivel.rotation.y=side*(Math.PI-clamped);
    launcher.tip.getWorldPosition(start);
    const inRange=start.distanceTo(lot.position)<=50;
    const withinArc=bearing>=0&&bearing<=limit;
    const reach=start.distanceTo(lot.position);
    const aim=lot.position.clone();
    if(!withinArc){
      const horizontal=Math.hypot(local.x-base.x,local.z-base.z);
      ship.localToWorld(aim.set(base.x+side*Math.sin(clamped)*horizontal,local.y,base.z-Math.cos(clamped)*horizontal));
    }
    aim.sub(start).clampLength(0,50).add(start);
    const caught=inRange&&withinArc;
    job={lot:caught?lot:null,launcher,age:0,origin:lot.position.clone(),aim,castTime:.18+Math.min(50,reach)*.009};
    line.visible=hook.visible=true;return caught?'':!withinArc?'已到钩枪转角极限':'已到钩索长度极限';
  }
  function cancel(){
    if(job?.lot)job.lot.position.copy(job.origin);
    job=null;line.visible=hook.visible=false;
  }
  function tick(time,dt){
    const now=performance.now();
    for(const [slot,due] of pending){
      if(now>=due){pending.delete(slot);spawn(slot)}
    }
    animateBlasts(time,dt);
    for(let i=lots.length-1;i>=0;i--){
      const lot=lots[i];
      if(job?.lot===lot&&job.age>job.castTime)continue;
      const p=lot.position;
      p.y=world.height(p.x,p.z,time)+.28;lot.rotation.z=.13*Math.sin(time*1.5+lot.userData.phase);
      if(dt>0&&lot.userData.explosive){
        ship.worldToLocal(v.copy(p));
        // Rounded waterline footprint, including the floating barrel width.
        const keel=T.MathUtils.clamp(v.z,-3.45,2.95);
        if(v.x*v.x+(v.z-keel)**2<2.35**2)detonate(lot);
      }
    }
    if(!job)return;
    const {lot,launcher,origin}=job;job.age+=dt;launcher.tip.getWorldPosition(start);
    const travel=job.castTime;
    if(job.age<=travel){
      // If the ship sails away mid-cast, pay out only the remaining rope.
      if(job.aim.distanceToSquared(start)>2500){
        job.aim.sub(start).setLength(50).add(start);job.lot=null;
      }
      end.lerpVectors(start,job.aim,job.age/travel);
    }
    else{
      if(lot?.userData.explosive){detonate(lot);return}
      const u=Math.min(1,(job.age-travel)/.98);
      if(lot){
        ship.localToWorld(v.set(0,2.4,-2.65));lot.position.lerpVectors(origin,v,u);
        lot.position.y+=Math.sin(u*Math.PI)*1.15;end.copy(lot.position);
      }else end.lerpVectors(job.aim,start,u);
    }
    hook.position.copy(end);
    const attr=segment.attributes.position;attr.setXYZ(0,start.x,start.y,start.z);attr.setXYZ(1,end.x,end.y,end.z);attr.needsUpdate=true;
    if(job.age>=travel+.98){
      job=null;line.visible=hook.visible=false;if(lot){removeLot(lot);onReward(lot.name)}
    }
  }
  return {pick,cast,cancel,tick};
}
