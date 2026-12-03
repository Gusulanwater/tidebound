// Raycast the visible cargo itself. No screen-space aim assist or enlarged hit boxes.
export function createSalvage(T,scene,ship,world,onReward){
  const color=hex=>new T.MeshStandardMaterial({color:hex,flatShading:true});
  const wood=color(0xa76a3c),iron=color(0x394c50),slat=color(0xebae67),rope=color(0xccac78);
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
  const lots=[],v=new T.Vector3(),start=new T.Vector3(),end=new T.Vector3(),pointer=new T.Vector2(),ray=new T.Raycaster();
  const area=(p,margin)=>world.islands.every(i=>Math.hypot(i.x-p.x,i.z-p.z)>i.r+margin);
  function place(lot){
    for(let tries=0;tries<5000;tries++){
      const p=new T.Vector3(Math.random()*174-87,0,Math.random()*126-77);
      if(!area(p,6)||lots.some(o=>o!==lot&&o.position.distanceTo(p)<10)||Math.hypot(p.x-ship.position.x,p.z-ship.position.z)<6)continue;
      lot.position.copy(p);lot.rotation.set(0,Math.random()*6.28,0);return;
    }
  }
  for(let i=0;i<10;i++){
    const lot=(i%2?barrel:crate).clone();lot.name=i%2?'漂流木桶':'漂流木箱';lot.userData.phase=Math.random()*6.28;
    lot.traverse(m=>{if(m.isMesh)m.userData.lot=lot});
    scene.add(lot);place(lot);lots.push(lot);
  }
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
    for(const lot of lots){
      if(job?.lot===lot&&job.age>job.castTime)continue;
      const p=lot.position;
      p.y=world.height(p.x,p.z,time)+.28;lot.rotation.z=.13*Math.sin(time*1.5+lot.userData.phase);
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
      const u=Math.min(1,(job.age-travel)/.98);
      if(lot){
        ship.localToWorld(v.set(0,2.4,-2.65));lot.position.lerpVectors(origin,v,u);
        lot.position.y+=Math.sin(u*Math.PI)*1.15;end.copy(lot.position);
      }else end.lerpVectors(job.aim,start,u);
    }
    hook.position.copy(end);
    const attr=segment.attributes.position;attr.setXYZ(0,start.x,start.y,start.z);attr.setXYZ(1,end.x,end.y,end.z);attr.needsUpdate=true;
    if(job.age>=travel+.98){
      job=null;line.visible=hook.visible=false;if(lot){place(lot);onReward(lot.name)}
    }
  }
  return {pick,cast,cancel,tick};
}
