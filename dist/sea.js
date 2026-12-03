// Each swell travels in a different direction. The hull and the ocean sample the same surface.
const swells = [
  [.22, .29, .23, .94],
  [-.34, .14, .13, .76],
  [.49, .41, .075, 1.28],
];
const shaderHeight = swells.map(([x,z,a,s]) =>
  a+' * sin(dot(p, vec2('+x+', '+z+')) + t * '+s+')'
).join(' + ');

export function createSea(THREE, scene, islands) {
  function height(x,z,t) {
    return swells.reduce((h,[kx,kz,a,s])=>h+a*Math.sin(kx*x+kz*z+s*t),0);
  }
  const uniforms = {
    time:{value:0}, reefs:{value:islands.map(p=>new THREE.Vector3(p.x,p.z,p.r))},
    vessel:{value:new THREE.Vector4()},
  };
  // The detailed patch follows the vessel in whole grid increments so swells stay in world space.
  const geo = new THREE.PlaneGeometry(320,320,256,256);
  geo.rotateX(-Math.PI/2);
  const sea = new THREE.Mesh(geo,new THREE.ShaderMaterial({
    uniforms,
    vertexShader:`
      uniform float time; varying vec3 surface;
      float height(vec2 p,float t){return ${shaderHeight};}
      void main(){
        surface=(modelMatrix*vec4(position,1.)).xyz;
        surface.y=height(surface.xz,time);
        gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
      }`,
    fragmentShader:`
      varying vec3 surface; uniform float time; uniform vec3 reefs[${islands.length}]; uniform vec4 vessel;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=surface.xz;
        float grain=noise(p*.47+vec2(.09*time,0.));
        float beds=noise(p*.09);
        vec3 normal=normalize(cross(dFdx(surface),dFdy(surface)));
        float facet=dot(normal,normalize(vec3(-.6,.68,.44)));
        float shade=smoothstep(.51,.86,facet);
        vec3 ink=mix(vec3(.025,.265,.37),vec3(.065,.56,.59),shade*.72+beds*.28);
        float shore=0.,breaker=0.;
        for(int i=0;i<${islands.length};i++){
          vec2 delta=(p-reefs[i].xy)*vec2(1.,1.2);
          float angle=atan(delta.y,delta.x);
          float edge=length(delta)-reefs[i].z+.5*sin(angle*6.)+.45*(beds-.5);
          shore=max(shore,1.-smoothstep(-.5,8.5,edge));
          float surf=fract(edge*.48+time*.27+.09*sin(angle*9.)+.13*grain);
          breaker=max(breaker,(1.-smoothstep(.045,.16,abs(surf-.47)))*
            smoothstep(-.9,.35,edge)*(1.-smoothstep(.7,4.5,edge))*smoothstep(.17,.59,grain));
        }
        ink=mix(ink,vec3(.20,.77,.68)+.06*shade,shore*.91);
        // Refracted light on shallow sand, with broken edges like brush marks.
        vec2 bend=vec2(noise(p*.32+time*.08),noise(p*.27-time*.07));
        float lines=abs(sin(p.x*1.4+bend.y*4.+time*.27)+.82*cos(p.y*1.68+bend.x*4.));
        ink+=vec3(.065,.083,.036)*(1.-smoothstep(.02,.14,lines))*shore;
        // Short crest highlights run across the wind. Only the lit faces pick them up.
        float sweep=sin(dot(p,vec2(.49,1.33))+1.45*sin(p.x*.48)+2.2*grain+time*.96);
        float crest=smoothstep(.91,.99,sweep)*smoothstep(.57,.78,grain)*(.19+.73*shade);
        ink=mix(ink,vec3(.65,.88,.83),crest*.69);
        vec2 rel=p-vessel.xy;
        vec2 boat=vec2(dot(rel,vec2(cos(vessel.z),-sin(vessel.z))),dot(rel,vec2(sin(vessel.z),cos(vessel.z))));
        float shadow=length((boat-vec2(.24,.32))/vec2(2.15,5.3));
        ink*=1.-.36*(1.-smoothstep(.7,1.25,shadow));
        float cut=length(boat/vec2(1.97,4.98));
        float bow=(1.-smoothstep(.025,.13,abs(cut-1.)))*
                  (1.-smoothstep(-3.,2.,boat.y))*smoothstep(.08,.55,grain)*clamp(abs(vessel.w)*.16,0.,1.);
        ink=mix(ink,vec3(.90,.97,.85),max(bow,breaker)*.88);
        gl_FragColor=vec4(ink,1.);
      }`
  }));
  scene.add(sea);

  // Detached foam strokes remember the actual path of the stern through a turn.
  const foam=new THREE.InstancedMesh(new THREE.CircleGeometry(1,7),new THREE.MeshBasicMaterial({
    color:0xc4eee4,side:THREE.DoubleSide,transparent:true,opacity:.72,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2
  }),120);
  foam.count=0;foam.frustumCulled=false;scene.add(foam);
  const strokes=[], stamp=new THREE.Object3D();
  let lastEmission=-1,prevX=Infinity,prevZ=Infinity;
  function update(t,x,z,heading,speed){
    uniforms.time.value=t;uniforms.vessel.value.set(x,z,heading,speed);
    sea.position.set(Math.round(x/5)*5,0,Math.round(z/5)*5);
    if(Math.hypot(x-prevX,z-prevZ)>16)strokes.length=0;
    prevX=x;prevZ=z;
    if(Math.abs(speed)>1.3&&t-lastEmission>.095){
      lastEmission=t;
      for(const side of [-1,1]){
        const sideOffset=side*(1.15+Math.random()*.36),aft=speed>0?3.75:-3.9;
        strokes.push({x:x+sideOffset*Math.cos(heading)+aft*Math.sin(heading),
          z:z-sideOffset*Math.sin(heading)+aft*Math.cos(heading),side,heading,born:t,
          life:1.55+Math.random()*.8,size:.55+Math.random()*.55});
      }
    }
    for(let i=strokes.length-1;i>=0;i--)if(t-strokes[i].born>strokes[i].life)strokes.splice(i,1);
    foam.count=strokes.length;
    for(let i=0;i<strokes.length;i++){
      const s=strokes[i],age=t-s.born,f=age/s.life,drift=age*(1.25+.18*age)*s.side;
      const sx=s.x+Math.cos(s.heading)*drift,sz=s.z-Math.sin(s.heading)*drift;
      const width=s.size*Math.sin(Math.PI*(.13+.87*f));
      stamp.position.set(sx,height(sx,sz,t)+.065,sz);
      stamp.rotation.set(-Math.PI/2,0,-s.heading+s.side*.4,'YXZ');
      stamp.scale.set(width*.31,width,1);stamp.updateMatrix();foam.setMatrixAt(i,stamp.matrix);
    }
    foam.instanceMatrix.needsUpdate=true;
  }
  return {height,update};
}
