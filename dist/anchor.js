// A fresh press releases the anchor. A separate, uninterrupted hold weighs it.
export function makeAnchor(T,ship,splash,height,status){
  const mount=new T.Group();
  mount.name='Bow anchor';mount.position.set(1.48,2.48,-3.6);ship.add(mount);
  const iron=new T.MeshStandardMaterial({color:0x39464a,flatShading:true,metalness:.38,roughness:.52});
  const brass=new T.MeshStandardMaterial({color:0xd8ab69,metalness:.32,roughness:.5});
  const head=new T.Group();mount.add(head);
  const eye=new T.TorusGeometry(.14,.048,5,10);
  head.add(new T.Mesh(eye,brass));
  function bar(ax,ay,bx,by,r,mat){
    const v=new T.Vector3(bx-ax,by-ay,0);
    const b=new T.Mesh(new T.CylinderGeometry(r,r,v.length(),6),mat);
    b.position.set((ax+bx)/2,(ay+by)/2,0);b.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());head.add(b);
  }
  bar(0,-.1,0,-1.04,.10,iron);bar(-.38,-.28,.38,-.28,.075,brass);
  for(const side of [-1,1]){
    bar(0,-1.03,side*.46,-.82,.11,iron);bar(side*.46,-.82,side*.60,-.49,.09,iron);
    const tip=new T.Mesh(new T.ConeGeometry(.16,.38,3),iron);
    tip.position.set(side*.59,-.50,0);head.add(tip);
  }
  const links=new T.InstancedMesh(eye,iron,21);links.frustumCulled=false;mount.add(links);
  const stamp=new T.Object3D(),waterPoint=new T.Vector3();
  let state='up',started=0,depth=0,entrySpeed=0,swerve=0,pivotAge=0,splashPending=false;
  function press(now,speed,steer){
    if(state==='up'){
      state='dropping';started=now;entrySpeed=speed;
      swerve=steer*Math.min(speed/14,1)*Math.PI*.65;pivotAge=0;splashPending=true;
    }else if(state==='down'){
      state='raising';started=now;
    }
  }
  function release(now=performance.now()){
    if(state!=='raising')return;
    const complete=now-started>=5000;
    state=complete?'up':'down';depth=complete?0:1;
  }
  function reset(){state='up';depth=0;swerve=0;splashPending=false}
  function step(now,dt){
    if(state==='dropping'){
      depth=T.MathUtils.clamp((now-started)/100,0,1);
      if(depth>=1)state='down';
    }else if(state==='raising'){
      depth=T.MathUtils.clamp(1-(now-started)/5000,0,1);
      if(depth<=0)state='up';
    }
    const previous=Math.min(1,pivotAge/.48);pivotAge+=dt;
    const current=Math.min(1,pivotAge/.48);
    const yaw=swerve*((1-previous)**2-(1-current)**2);
    return {locked:state!=='up',speed:state==='dropping'?entrySpeed*(1-depth):0,yaw};
  }
  function draw(t){
    head.position.set(depth*.32,-.22-depth*3.05,0);head.rotation.y=.5+depth*.36;
    const n=Math.ceil(depth*20)+1;links.count=n;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n;stamp.position.copy(head.position).multiplyScalar(u);
      stamp.rotation.set(0,(i%2)*Math.PI/2+.4,0);stamp.scale.set(.69,.86,.69);
      stamp.updateMatrix();links.setMatrixAt(i,stamp.matrix);
    }
    links.instanceMatrix.needsUpdate=true;
    if(splashPending&&depth>.5){
      head.getWorldPosition(waterPoint);waterPoint.y=height(waterPoint.x,waterPoint.z,t);
      splash(waterPoint);splashPending=false;
    }
    const text=state==='raising'?'升锚 '+Math.floor((1-depth)*100)+'%':state==='down'?'已抛锚 · 长按空格升锚':state==='dropping'?'抛锚':'';
    if(status.textContent!==text)status.textContent=text;
  }
  return {press,release,reset,step,draw};
}
