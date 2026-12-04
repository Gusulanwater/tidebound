import {cannonEffects,cannonAudio} from './cannon-effects.js';
import {createShotTargets} from './shot-targets.js';
import {createIronPropTexture,createWoodPropTexture} from './materials.js';
// Solid cannonballs follow the preview curve until their first impact.
export function makeBroadside(T,scene,ship,world={}){
 const height=world.height??(()=>0);
 const fx=cannonEffects(T,scene),sound=cannonAudio(),targets=world.shotTargets??(world.shotTargets=createShotTargets(T));
 const radius=.31,damage=25;
 const terrainRay=new T.Raycaster(),step=new T.Vector3(),next=new T.Vector3();
 let shotId=0;
 const guns=[], salvos=[], aim=new T.Vector2(), hit=new T.Vector3(), ray=new T.Raycaster();
 const water=new T.Plane(new T.Vector3(0,1,0),0);
 const ironMap=createIronPropTexture(T),woodMap=createWoodPropTexture(T,'#9d5836','#5a2f18');
 const iron=new T.MeshStandardMaterial({map:ironMap,roughness:.44,metalness:.68});
 const rim=new T.MeshStandardMaterial({map:ironMap,color:0xc8d2de,roughness:.36,metalness:.74});
 const bore=new T.MeshBasicMaterial({color:0x0b0e13});
 const timber=new T.MeshStandardMaterial({map:woodMap,roughness:.70,metalness:.05});
 const trim=new T.MeshStandardMaterial({color:0xf6c05a,metalness:.78,roughness:.26,emissive:0x000000});
 function part(parent,geometry,mat,x,y,z){
   const obj=new T.Mesh(geometry,mat);obj.position.set(x,y,z);parent.add(obj);return obj;
 }
 for(const side of [-1,1])for(const z of [-2.85,-1.38,.12,1.62]){
   const base=new T.Group();ship.add(base);base.position.set(side*1.58,1.76,z);base.rotation.y=side*Math.PI/2;base.scale.setScalar(.76);
   part(base,new T.BoxGeometry(.57,.29,.95),timber,0,.11,.02);
   const barrel=new T.Group();base.add(barrel);barrel.position.y=.43;barrel.rotation.x=-.11;
   function tube(a,b,length,mat,offset){
     const m=part(barrel,new T.CylinderGeometry(a,b,length,12),mat,0,0,offset);m.rotation.x=Math.PI/2;
   }
   tube(.235,.31,1.36,iron,.32);tube(.29,.29,.14,rim,.95);tube(.19,.19,.015,bore,1.027);
   const band=trim.clone();tube(.30,.30,.10,band,.03);
   const muzzle=new T.Object3D();muzzle.position.z=1.04;barrel.add(muzzle);
   guns.push({side,muzzle,band,barrel,recoilAge:Infinity});
 }
 const dotMat=new T.MeshBasicMaterial({color:0xffeab0,transparent:true,depthWrite:false});
 const dotGeo=new T.SphereGeometry(.085,6,4),dotCount=22;
 const preview=new T.InstancedMesh(dotGeo,dotMat,4*dotCount);
 preview.visible=false;preview.frustumCulled=false;scene.add(preview);
 const ballGeo=new T.IcosahedronGeometry(radius,1);
 const ballMaterial=new T.MeshStandardMaterial({color:0x242830,metalness:.35,roughness:.38});
 const starMaterial=new T.MeshStandardMaterial({color:0xffcf67,emissive:0x965625});
 const stamp=new T.Matrix4(),p=new T.Vector3();
 let side=0,down=false,pointer=false,paths=[];
 function locate(e,canvas){
   const r=canvas.getBoundingClientRect();aim.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);pointer=true;
 }
 function sample(path,u,out){out.lerpVectors(path.start,path.end,u);out.y+=4*u*(1-u)*path.lift;return out}
 function cancel(){down=false;pointer=false;side=0;paths=[];preview.visible=false}
 function updateAim(camera){
   if(!pointer)return;
   ray.setFromCamera(aim,camera);
   if(!ray.ray.intersectPlane(water,hit)){side=0;return}
   const local=ship.worldToLocal(hit.clone());side=Math.sign(local.x);
   if(!down||!side)return;
   paths=guns.filter(g=>g.side===side).map(g=>{
     const start=g.muzzle.getWorldPosition(new T.Vector3());
     const reach=T.MathUtils.clamp(Math.abs(local.x),7,23);
     const end=ship.localToWorld(new T.Vector3(side*reach,0,T.MathUtils.clamp(local.z,-7,7)+g.muzzle.parent.parent.position.z*.6));
     end.y=.12;
     return {gun:g,start,end,lift:2.5+reach*.18};
   });
 }
 function release(camera){
   if(!down)return;
   updateAim(camera);
   if(side&&paths.length===4){
     const star=api.loadAmmo?.();
     sound.salvo();
     for(const path of paths){
       const ball=new T.Mesh(ballGeo,star?starMaterial:ballMaterial);ball.name='Cannonball';ball.castShadow=true;
       scene.add(ball);ball.position.copy(path.start);
       const direction=path.gun.muzzle.getWorldDirection(new T.Vector3());
       fx.muzzle(path.start,direction);path.gun.recoilAge=0;
       salvos.push({id:++shotId,damage:star?damage*2:damage,ball,path,age:0});
     }
     ship.dispatchEvent({type:'broadside-fired',side});
   }
   down=false;paths=[];preview.visible=false;
 }
 function tick(camera,t,dt){
   updateAim(camera);
   for(const g of guns){
     g.band.emissive.setHex(g.side===side?0x825226:0);
     g.recoilAge+=dt;
     const kick=g.recoilAge<.055?g.recoilAge/.055:Math.max(0,1-(g.recoilAge-.055)/.34)**2;
     g.barrel.position.z=-.48*kick;
   }
   fx.tick(dt,t,height);
   preview.visible=down&&side!==0&&paths.length===4;
   if(preview.visible){
     dotMat.opacity=.55+.43*(.5+.5*Math.sin(t*9));
     let n=0;for(const path of paths)for(let i=1;i<=dotCount;i++){
       sample(path,i/dotCount,p);preview.setMatrixAt(n++,stamp.makeTranslation(p.x,p.y,p.z));
     }
     preview.instanceMatrix.needsUpdate=true;
   }
   for(let i=salvos.length-1;i>=0;i--){
     const shot=salvos[i],from=shot.ball.position;shot.age+=dt;
     sample(shot.path,shot.age/.95,next);
     const contact=targets.sweep(from,next,radius,ship);
     let fraction=contact?.fraction??Infinity,kind='target';
     // Compare water, scenery and target contacts along the same frame segment.
     const before=from.y-radius-height(from.x,from.z,t-dt),after=next.y-radius-height(next.x,next.z,t);
     if(after<=0){
       const waterAt=before<=0?0:before/(before-after);
       if(waterAt<fraction){fraction=waterAt;kind='water'}
     }
     if(world.land&&(world.shores??world.islands).some(p=>Math.hypot(next.x-p.x,next.z-p.z)<p.r+4)){
       step.subVectors(next,from);const length=step.length();
       if(length>0){
         terrainRay.set(from,step.multiplyScalar(1/length));terrainRay.far=length+radius;
         const first=terrainRay.intersectObject(world.land,false)[0];
         if(first){const landAt=Math.max(0,(first.distance-radius)/length);if(landAt<fraction){fraction=landAt;kind='land'}}
       }
     }
     if(fraction===Infinity){from.copy(next);continue}
     from.lerp(next,fraction);
     if(kind==='water'){from.y=height(from.x,from.z,t);fx.splash(from)}
     else{
       fx.impact(from);
       if(kind==='target')targets.damage(contact.target,shot,from);
     }
     scene.remove(shot.ball);salvos.splice(i,1);
   }
 }
 const api={splash:fx.splash,registerTarget:targets.register,locate,cancel,release,tick,press(){sound.arm();down=true},leave(){if(!down)cancel()}};
 return api;
}
