// Brief dockside performances use the same landmarks as the sailing view and chart.
export function createArrival(THREE,scene,world,host){
 const position=world.land.geometry.attributes.position;
 const normals=world.land.geometry.attributes.normal;
 const vec=new THREE.Vector3(),axis=new THREE.Vector3();
 const aim=new THREE.Vector3(),eye=new THREE.Vector3();
 const landmarkHeights={'珊瑚港':5,'沉船湾':6,'灯塔岬':11,'余烬岛':8,'鲸骨滩':5,'星盘屿':9,'风笛洲':8,'盐晶岛':7};
 let shot=null;
 const motions={
   '珊瑚港':p=>.25*Math.sin(p*18)*Math.sin(Math.PI*p),
   '沉船湾':p=>.55*Math.sin(p*11)*Math.sin(Math.PI*p),
   '星盘屿':p=>1.45*Math.sin(Math.PI*p),
   '风笛洲':p=>Math.PI*2*p*p*(3-2*p)
 };
 const cloud=document.createElement('div');
 cloud.className='arrival-nebula';cloud.hidden=true;cloud.setAttribute('aria-hidden','true');
 host.append(cloud);
 let active=null;
 function pose(state,angle){
   const {joint,rest,restNormals}=state;
   axis.set(0,0,0);axis[joint.axis]=1;
   for(let k=0;k<rest.length;k+=3){
     vec.fromArray(rest,k).sub(joint.pivot).applyAxisAngle(axis,angle).add(joint.pivot).toArray(position.array,joint.start+k);
     vec.fromArray(restNormals,k).applyAxisAngle(axis,angle).toArray(normals.array,joint.start+k);
   }
   for(const attribute of [position,normals]){
     attribute.addUpdateRange(joint.start,rest.length);
     attribute.needsUpdate=true;
   }
 }
 function start(island,finish,camera,focus,reduced){
   cancel();
   shot={
     center:new THREE.Vector3(island.x,landmarkHeights[island.name]??6,island.z),
     fromEye:camera.position.clone(),fromAim:focus.clone(),reduced
   };
   const joint=world.joints.get(island.name);
   const group=new THREE.Group();
   group.position.set(island.x,0,island.z);
   const s={island,joint,group,start:performance.now(),finish,parts:[]};
   if(joint){
     s.rest=position.array.slice(joint.start,joint.end);
     s.restNormals=normals.array.slice(joint.start,joint.end);
   }
   function add(geometry,color){
     const material=new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:THREE.DoubleSide});
     const mesh=new THREE.Mesh(geometry,material);
     group.add(mesh);s.parts.push(mesh);return mesh;
   }
   switch(island.name){
     case '星盘屿': cloud.style.opacity='0';cloud.hidden=reduced;break;
     case '灯塔岬':{
       const beam=add(new THREE.ConeGeometry(3.2,26,24,1,true),'#fff6b4');
       beam.geometry.rotateZ(Math.PI/2);beam.geometry.translate(13,0,0);
       beam.position.set(-.34,17.5,-2.62);break;
     }
     case '余烬岛':
       for(let j=0;j<30;j++)add(new THREE.OctahedronGeometry(.13+(j%4)*.07),j%3?'#ffae55':'#ff6539');
       break;
     case '鲸骨滩':
       for(let j=0;j<4;j++)add(new THREE.TorusGeometry(2,.075,5,48),'#b2f6de');
       break;
     case '盐晶岛':
       for(let j=0;j<16;j++)add(new THREE.OctahedronGeometry(.45),j%2?'#d6fffd':'#86e5ea');
       break;
   }
   scene.add(group);active=s;
 }
 function clearEffects(){
   if(!active)return;
   if(active.joint)pose(active,0);
   scene.remove(active.group);
   for(const mesh of active.parts){mesh.geometry.dispose();mesh.material.dispose()}
   cloud.hidden=true;active=null;
 }
 function cancel(){clearEffects();shot=null}
 function frame(now,camera,focus){
   if(!shot)return;
   const s=active;
   const elapsed=s?Math.max(0,now-s.start):Infinity;
   const settle=shot.reduced?0:850;
   const travel=settle?THREE.MathUtils.smoothstep(elapsed,0,settle):1;
   // Frame the landmark independently of the boat, also on narrow screens.
   const range=Math.min(96,Math.max(46,36/camera.aspect));
   eye.set(.22*range,.57*range,.79*range).add(shot.center);
   camera.position.lerpVectors(shot.fromEye,eye,travel);
   aim.lerpVectors(shot.fromAim,shot.center,travel);
   camera.lookAt(aim);
   if(!s)return;
   const {island}=s;
   const p=THREE.MathUtils.clamp((elapsed-settle)/(shot.reduced?450:1700),0,1);
   const wave=Math.sin(Math.PI*p);
   if(p>=(shot.reduced?1:.84)&&s.finish){
     const open=s.finish;
     s.finish=null;
     open();
   }
   if(p===1){clearEffects();return}
   if(shot.reduced){s.group.visible=false;return}
   if(s.joint)pose(s,motions[island.name](p));
   if(island.name==='星盘屿'){
     cloud.style.opacity=String(Math.max(wave,Math.sin(Math.PI*travel)*.65)*.85);
     cloud.style.transform='translate('+(-camera.quaternion.y*210)+'px,'+(camera.quaternion.x*55)+'px) rotate('+wave*3+'deg)';
   }
   s.parts.forEach((mesh,j)=>{
     const angle=j*2.4;
     switch(island.name){
       case '灯塔岬':mesh.rotation.y=-p*4;mesh.material.opacity=.27*wave;break;
       case '余烬岛':{
         const t=(p*1.4+j/30)%1;
         mesh.position.set(-5.2+Math.cos(angle)*t*5,12+t*12,-4.3+Math.sin(angle)*t*5);
         mesh.material.opacity=wave*(1-t);break;
       }
       case '鲸骨滩':{
         const t=(p+j/4)%1;
         mesh.position.set(0,.65,10);mesh.rotation.x=Math.PI/2;
         mesh.scale.setScalar(1+t*8);mesh.material.opacity=wave*(1-t);break;
       }
       case '盐晶岛':
         mesh.position.set(Math.cos(angle)*(2+j%6),5+(j%7)+wave*2,Math.sin(angle)*(2+j%6));
         mesh.rotation.y=p*4+j;mesh.scale.set(.6,2,.6).multiplyScalar(wave*(1+.55*Math.sin(10*p+j)));
         mesh.material.opacity=wave;break;
     }
   });
 }
 return {start,cancel,frame,get locked(){return shot!==null},get playing(){return Boolean(active?.finish)}};
}
