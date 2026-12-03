// Shared low-poly fragments keep a whole broadside inexpensive to draw.
export function cannonEffects(T,scene){
 const capacity=600, particles=[];
 const mat=new T.MeshBasicMaterial({vertexColors:false});
 const cloud=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat,capacity);
 cloud.name='Broadside bursts';cloud.frustumCulled=false;cloud.count=0;scene.add(cloud);
 const stamp=new T.Object3D(),color=new T.Color();
 const ringGeo=new T.RingGeometry(.88,1,28);
 const ringMat=new T.MeshBasicMaterial({color:0xc8fff2,side:T.DoubleSide,transparent:true,opacity:.78,depthWrite:false});
 const rings=[];
 function puff(origin,velocity,size,life,tint,kind,stretch=1){
   if(particles.length>=capacity)particles.shift();
   particles.push({p:origin.clone(),v:velocity,size,life,tint,kind,stretch,age:0});
 }
 function muzzle(origin,dir){
   for(let i=0;i<6;i++){
     const v=dir.clone().multiplyScalar(2+i*.9);
     const pos=origin.clone().addScaledVector(dir,.15+i*.19);
     puff(pos,v,.58-i*.055,.13+Math.random()*.07,i<3?0xffec91:0xff9438,'flash');
   }
   for(let i=0;i<7;i++){
     const v=dir.clone().multiplyScalar(1.7+Math.random()*2.5);
     v.y+=1+Math.random()*1.6;v.z+=Math.random()-.5;
     puff(origin,v,.39+Math.random()*.31,.68+Math.random()*.42,i%2?0xfff5df:0xcfd4ca,'smoke');
   }
 }
 function splash(pos,scale=1){
   const ring=new T.Mesh(ringGeo,ringMat);ring.rotation.x=-Math.PI/2;scene.add(ring);
   ring.position.copy(pos);ring.position.y+=.08;rings.push({ring,age:0});
   const count=Math.round(14*scale);
   for(let i=0;i<count;i++){
     const a=i*Math.PI*2/count,r=1.1+Math.random()*2.7;
     puff(pos,new T.Vector3(Math.sin(a)*r,3.4+Math.random()*3.8,Math.cos(a)*r).multiplyScalar(scale),
       (.13+Math.random()*.19)*scale,(.46+Math.random()*.26)*Math.sqrt(scale),i%3?0xc2f7f2:0xffffff,'drop',1.9);
   }
 }
 function impact(pos){
   for(let i=0;i<8;i++)puff(pos,new T.Vector3((Math.random()-.5)*4,1.4+Math.random()*4,(Math.random()-.5)*4),.18,.46,i%2?0xd2ab75:0xffdc8c,'chip');
 }
 function tick(dt,time,height){
   for(let i=particles.length-1;i>=0;i--){
     const f=particles[i];f.age+=dt;
     if(f.age>=f.life){particles.splice(i,1);continue}
     if(f.kind==='drop'||f.kind==='chip')f.v.y-=13*dt;
     f.p.addScaledVector(f.v,dt);
   }
   cloud.count=particles.length;
   particles.forEach((f,i)=>{
     const u=f.age/f.life,scale=f.size*(f.kind==='smoke'?(1+u*2.8)*Math.min(1,(1-u)*3):1-u*.86);
     stamp.position.copy(f.p);stamp.scale.set(scale,scale*f.stretch,scale);
     stamp.updateMatrix();cloud.setMatrixAt(i,stamp.matrix);cloud.setColorAt(i,color.setHex(f.tint));
   });
   cloud.instanceMatrix.needsUpdate=true;if(cloud.instanceColor)cloud.instanceColor.needsUpdate=true;
   for(let i=rings.length-1;i>=0;i--){
     const r=rings[i];r.age+=dt;r.ring.scale.setScalar(.25+r.age*2.7);
     const pos=r.ring.position;pos.y=height(pos.x,pos.z,time)+.09;
     if(r.age>.62){scene.remove(r.ring);rings.splice(i,1)}
   }
 }
 return {muzzle,splash,impact,tick};
}

export function cannonAudio(){
 let ctx,noise,output;
 function arm(){
   const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!Audio)return;
   if(!ctx){
     ctx=new Audio();
     output=ctx.createDynamicsCompressor();output.connect(ctx.destination);
     noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.65),ctx.sampleRate);
     const samples=noise.getChannelData(0);
     for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }
 function salvo(){
   if(ctx?.state!=='running')return;
   for(let i=0;i<4;i++){
     const start=ctx.currentTime+i*.018;
     const tone=ctx.createOscillator(),gain=ctx.createGain();
     tone.frequency.setValueAtTime(108+i*6,start);tone.frequency.exponentialRampToValueAtTime(39,start+.31);
     gain.gain.setValueAtTime(.16,start);gain.gain.exponentialRampToValueAtTime(.001,start+.46);
     tone.connect(gain).connect(output);tone.start(start);tone.stop(start+.47);
     const burst=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain();
     burst.buffer=noise;filter.type='lowpass';filter.frequency.setValueAtTime(2400,start);filter.frequency.exponentialRampToValueAtTime(230,start+.48);
     env.gain.setValueAtTime(.26,start);env.gain.exponentialRampToValueAtTime(.001,start+.57);
     burst.connect(filter).connect(env).connect(output);burst.start(start);burst.stop(start+.58);
   }
 }
 return {arm,salvo};
}
