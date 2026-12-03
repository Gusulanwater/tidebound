/** The sea, sky and the three sailing destinations. All meshes are drawn locally. */
export function makeWorld(THREE, scene) {
  const islands = [
    { x: -32, z: -38, r: 8.4, name: '珊瑚港' },
    { x: 45, z: -52, r: 8.8, name: '沉船湾' },
    { x: 55, z: 20, r: 8.2, name: '灯塔岬' }
  ];
  let seed = 72683;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const range = (a, b) => a + random() * (b - a);
  const tau = Math.PI * 2;
  const vec = (x,y,z) => [x,y,z];
  const plus = (a,b) => a.map((v,i) => v+b[i]);
  const mix = (a,b,f) => a.map((v,i) => v+(b[i]-v)*f);
  const positions = [], colors = [];
  function tri(a,b,c,tint,shade=1) {
    positions.push(...a,...b,...c);
    const col = new THREE.Color(tint).multiplyScalar(shade);
    for(let i=0;i<3;i++) colors.push(col.r,col.g,col.b);
  }
  function quad(a,b,c,d,tint,shade=1) {
    tri(a,b,c,tint,shade); tri(a,c,d,tint,shade);
  }
  // Connect polygon rings, winding outward on all vertical faces.
  function join(bottom,top,tint,variation=.10) {
    bottom.forEach((v,i) => {
      const j=(i+1)%bottom.length;
      quad(v,top[i],top[j],bottom[j],tint,range(1-variation,1+variation));
    });
  }
  function flatRing(x,y,z,rx,rz,n,spin=0) {
    return Array.from({length:n},(_,i)=>[x+Math.cos(spin+tau*i/n)*rx,y,z+Math.sin(spin+tau*i/n)*rz]);
  }
  function ringPole(a,b,ra,rb,tint,n=7) {
    const av=new THREE.Vector3(...a), bv=new THREE.Vector3(...b);
    const axis=bv.clone().sub(av).normalize();
    const u=new THREE.Vector3().crossVectors(axis,Math.abs(axis.y)>.92?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).normalize();
    const v=new THREE.Vector3().crossVectors(u,axis).normalize();
    const ring=(p,r)=>Array.from({length:n},(_,i)=>p.clone().addScaledVector(u,r*Math.cos(i*tau/n)).addScaledVector(v,r*Math.sin(i*tau/n)).toArray());
    const low=ring(av,ra), high=ring(bv,rb);
    join(low,high,tint); high.forEach((p,i)=>tri(p,b,high[(i+1)%n],tint));
  }
  function block(x,y,z,w,h,d,tint,yaw=0) {
    const local=(a,b,c)=>[x+a*Math.cos(yaw)-c*Math.sin(yaw),y+b,z+a*Math.sin(yaw)+c*Math.cos(yaw)];
    const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
    const low=corners.map(([a,c])=>local(a,0,c)), high=corners.map(([a,c])=>local(a,h,c));
    join(low,high,tint); quad(high[3],high[2],high[1],high[0],tint);
  }
  function crag(x,y,z,rx,h,rz,tint,tilt=.2) {
    const n=Math.floor(range(5,9)), a=range(0,tau);
    const radial=Array.from({length:n},()=>range(.75,1.18));
    let last;
    for(const [height,scale,off] of [[0,.82,0],[.24,1,.05],[.78,.75,.14],[1,.38,.22]]) {
      const ring=radial.map((r,i)=>[x+rx*(Math.cos(a+tau*i/n)*r*scale+off*tilt),y+h*height+range(0,.05*h),z+rz*Math.sin(a+tau*i/n)*r*scale]);
      if(last) join(last,ring,tint,.19);
      last=ring;
    }
    last.forEach((p,i)=>tri(p,[x+tilt*rx*.22,y+h*1.04,z],last[(i+1)%n],tint,1.1));
  }
  function palm(x,y,z,h,a) {
    const lean=h*range(.21,.42);
    const point=t=>[x+Math.cos(a)*lean*t*t,y+h*t,z+Math.sin(a)*lean*t*t];
    for(let i=0;i<7;i++) {
      const t=i/7, s=(i+1)/7;
      ringPole(point(t),point(s),h*(.044-.018*t),h*(.040-.018*s),i%2?'#9a6a3c':'#af804d',7);
    }
    const head=point(1);
    for(let f=0;f<11;f++) {
      const angle=f*tau/11+range(-.13,.13), dx=Math.cos(angle),dz=Math.sin(angle);
      const length=h*range(.5,.86), lift=h*range(.12,.28), droop=h*range(.12,.31);
      const color=['#208a66','#408d47','#78a846','#4fa452','#15916b'][f%5];
      const at=(t,side)=> {
        const width=Math.pow(Math.sin(Math.PI*t),.72)*length*.15*side;
        return [head[0]+dx*length*t-dz*width,head[1]+Math.sin(Math.PI*t)*lift-droop*t*t-Math.abs(width)*.39,head[2]+dz*length*t+dx*width];
      };
      for(let j=0;j<6;j++){
        const t=j/6,s=(j+1)/6;
        for(const side of [-1,1]) {
          const notch=(j===2||j===4)?.53:.97;
          quad(at(t,0),at(s,0),at(s,side*notch),at(t,side),color,side<0?.84:1.14);
        }
      }
    }
  }
  function islandBase(cx,cz,r) {
    const n=25, spin=range(0,1),rad=Array.from({length:n},()=>range(.89,1.13));
    const ring=(s,y)=>rad.map((v,i)=>[cx+Math.cos(spin+tau*i/n)*r*v*s,y+range(-.065,.065),cz+Math.sin(spin+tau*i/n)*r*v*s*.82]);
    const reef=ring(1.06,-.26), beach=ring(1,.24), sand=ring(.80,1.06),grass=ring(.71,1.40), middle=ring(.36,1.69);
    join(reef,beach,'#e8cb89');join(beach,sand,'#ffdf91',.055);
    join(sand,grass,'#bbbc59',.08);join(grass,middle,'#83ad50',.1);
    middle.forEach((p,i)=>tri(p,[cx,1.7,cz],middle[(i+1)%n],'#77a54c',range(.94,1.07)));
  }
  function hut(x,z,size,yaw) {
    const y=1.45;
    const p=(a,b,c)=>[x+(a*Math.cos(yaw)-c*Math.sin(yaw))*size,y+b*size,z+(c*Math.cos(yaw)+a*Math.sin(yaw))*size];
    block(x,y,z,2.2*size,1.6*size,1.65*size,'#a66b40',yaw);
    quad(p(-1.44,1.32,-1.05),p(-1.44,1.32,1.05),p(0,2.65,1.05),p(0,2.65,-1.05),'#dcac55');
    quad(p(0,2.65,-1.05),p(0,2.65,1.05),p(1.44,1.32,1.05),p(1.44,1.32,-1.05),'#bb883e');
    tri(p(-1.35,1.38,1.04),p(1.35,1.38,1.04),p(0,2.65,1.04),'#be9554');
    quad(p(-.36,.01,.83),p(.36,.01,.83),p(.36,1.3,.83),p(-.36,1.3,.83),'#4e4836');
    for(const c of [-.89,.89]) ringPole(p(0,2.68,c),p(1.47,1.3,c),.045,.035,'#785230',5);
  }
  function lighthouse(x,z) {
    crag(x,1.0,z,3.1,2,2.9,'#637a75');
    const tiers=[[2.8,1.12,0],[5,1,1],[6.3,.91,2],[8,.81,1],[8.5,.95,2]];
    for(let i=1;i<tiers.length;i++){
      const p=tiers[i-1],q=tiers[i];ringPole([x,p[0],z],[x,q[0],z],p[1],q[1],q[2]===1?'#fff0c9':'#c76549',8);
    }
    ringPole([x,8.5,z],[x,8.72,z],1.19,1.19,'#666057',8);
    ringPole([x,8.72,z],[x,9.68,z],.60,.60,'#efc77a',8);
    for(let i=0;i<8;i++){
      const dx=.76*Math.cos(i*tau/8),dz=.76*Math.sin(i*tau/8);
      ringPole([x+dx,8.72,z+dz],[x+dx,9.70,z+dz],.047,.047,'#51483b',5);
    }
    ringPole([x,9.7,z],[x,10.52,z],1.15,.07,'#a74639',8);
  }
  function wreck(x,z) {
    const t=(a,b,c)=>[x+a+.20*b,b+.14*a,z+c];
    for(const side of [-1,1]) {
      for(let i=0;i<8;i++){
        const a=-3.4+i*.84,b=a+.79;
        const width=q=>.56+1.02*Math.sin((q+3.5)/7*Math.PI);
        const height=range(1.15,2.1);
        for(let k=0;k<3;k++)quad(t(a,.15+k*.41,side*width(a)*(.69+.11*k)),t(b,.15+k*.41,side*width(b)*(.69+.11*k)),t(b,.12+(k+1)*.41,side*width(b)*(.8+.11*k)),t(a,.12+(k+1)*.41,side*width(a)*(.8+.11*k)),k%2?'#84583c':'#624734');
        ringPole(t(a,.25,side*.74*width(a)),t(a+.09,height,side*1.1*width(a)),.12,.075,'#483f35',5);
      }
    }
    ringPole(t(-1.4,.25,0),t(-3.1,5.25,.8),.24,.10,'#755237');
    ringPole(t(-4.4,3.6,.6),t(-.8,3.8,.6),.10,.09,'#765638');
    tri(t(-4.25,3.55,.6),t(-2.1,3.67,.6),t(-2.35,2.24,.85),'#d6be8f');
  }
  islands.forEach((isle,k)=>{
    const {x,z,r}=isle;islandBase(x,z,r);
    if(k===0){
      hut(x+1,z+1,1.17,-.24);hut(x+3.7,z-.8,.83,.61);
      for(let j=0;j<14;j++)block(x-2,.65,z+4+j*.46,1.65,.18,.4,'#a47646',.04);
      for(let j=0;j<4;j++)for(const side of [-1,1])ringPole([x-2+side*.83,-.45,z+4+j*1.95],[x-2+side*.83,1.0,z+4+j*1.95],.10,.09,'#745236');
    }
    if(k===1) wreck(x-1,z+6.6);
    if(k===2) lighthouse(x+1,z-1);
    const grove=k===0?[[-4,-1,7.4],[-2,-3,6.6],[4,-3,5.4],[5,1,4.5]]:k===1?[[-4,-2,6],[-2,-3.3,7.2],[4,1,4.7]]:[[-4,0,5.9],[-2.8,2.4,4.5],[3,2.1,4.9]];
    grove.forEach(([dx,dz,h])=>palm(x+dx,1.17,z+dz,h,range(0,tau)));
    for(let j=0;j<28;j++){
      const angle=range(0,tau),radius=range(.39,.83)*r;
      const cx=x+Math.cos(angle)*radius,cz=z+Math.sin(angle)*radius*.8;
      const leafy=random()>.31;
      if(k===0&&Math.abs(cx-x-1)<2&&Math.abs(cz-z-1)<2)continue;
      crag(cx,leafy?1.04:.65,cz,range(.4,1.1),range(.5,1.65),range(.4,1.1),leafy?['#447a43','#4c9354','#70a34b'][j%3]:['#859087','#78908a'][j%2]);
    }
    for(let j=0;j<5;j++){
      const a=range(0,tau),rr=range(1.05,1.3)*r;
      crag(x+Math.cos(a)*rr,-.35,z+Math.sin(a)*rr*.83,range(.40,1.45),range(.5,1.8),range(.5,1.4),'#778c88');
    }
  });
  // Far rock spires anchor the horizon whichever direction the visitor sails.
  for(let k=0;k<19;k++){
    const a=(k+range(-.27,.27))*tau/19,r=range(137,226), x=Math.cos(a)*r,z=Math.sin(a)*r;
    for(let j=0;j<Math.floor(range(3,7));j++) {
      const rx=range(3,8.4),h=range(4,15)*(j===0?1.35:1);
      crag(x+range(-13,13),-.9,z+range(-7,7),rx,h,rx*.77,['#69949b','#759c9e','#749897'][j%3]);
    }
  }
  let geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  const land=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1,side:THREE.DoubleSide}));
  land.receiveShadow=true;scene.add(land);
  scene.fog=new THREE.FogExp2(0x9fcbd0,.0063);
  scene.background=new THREE.Color(0x8bc9dc);

  const sky=new THREE.Mesh(new THREE.SphereGeometry(435,36,24), new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 ray;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
      float cloud(vec2 p){return noise(p)*.50+noise(p*2.15)*.27+noise(p*4.3)*.145+noise(p*8.5)*.07;}
      void main(){
        vec3 d=normalize(ray);float y=max(d.y,0.);
        vec3 color=mix(vec3(.71,.85,.83),vec3(.22,.60,.77),smoothstep(-.03,.40,y));
        color=mix(color,vec3(.09,.40,.65),smoothstep(.35,1.,y));
        vec2 p=d.xz/(y+.13)*1.47+vec2(3.3,-4.);
        float mass=cloud(p*.79); float edge=smoothstep(.50,.545,mass)*smoothstep(.005,.095,y);
        float lit=smoothstep(.47,.63,cloud(p*.79+vec2(-.065,.11)));
        vec3 cloudColor=mix(vec3(.68,.79,.80),vec3(1.,.95,.83),lit);
        color=mix(color,cloudColor,edge*.94);
        float sun=max(dot(d,normalize(vec3(-.72,.45,-.51))),0.);
        color+=vec3(.14,.085,.03)*pow(sun,13.);
        gl_FragColor=vec4(color,1.);
      }`
  }));sky.renderOrder=-20;scene.add(sky);
  const oceanUniforms={time:{value:0},reefs:{value:islands.map(({x,z,r})=>new THREE.Vector3(x,z,r))}};
  const seaGeo=new THREE.PlaneGeometry(760,760,200,200);
  seaGeo.rotateX(-Math.PI/2);
  const ocean=new THREE.Mesh(seaGeo,new THREE.ShaderMaterial({
    uniforms:oceanUniforms,
    vertexShader:`
      varying vec3 wp;uniform float time;
      void main(){wp=position; wp.y+=.13*sin(wp.x*.23+wp.z*.29+time*.88)+.07*cos(wp.z*.53-time*1.13);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);}
    `,
    fragmentShader:`
      varying vec3 wp;uniform float time; uniform vec3 reefs[3];
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
      void main(){
        vec2 p=wp.xz;float d=distance(cameraPosition,wp);
        float n=noise(p*.065+vec2(time*.009,0.));
        float w=sin(p.x*.48+p.y*1.2+time*1.27+2.1*sin(p.x*.21+p.y*.20))*.58
               +sin(p.y*.76-p.x*.19+time*.93+3.*n)*.42;
        vec3 c=mix(vec3(.035,.37,.46),vec3(.075,.61,.63),smoothstep(.18,.85,n));
        c+=w*vec3(.012,.044,.047);
        float shallow=0.;float foam=0.;
        for(int j=0;j<3;j++){
          vec2 rel=(p-reefs[j].xy)*vec2(1.,1.18);
          float edge=length(rel)-reefs[j].z+1.3*(noise(p*.34)-.5);
          shallow=max(shallow,1.-smoothstep(-.7,7.,edge));
          float ring=(1.-smoothstep(.05,.34,abs(edge-1.0-.36*sin(time*1.15+atan(rel.y,rel.x)*4.))));
          foam=max(foam,ring*smoothstep(.27,.74,noise(p*.9+time*.1)));
        }
        c=mix(c,vec3(.18,.76,.68)+w*.035,shallow*.86);
        float ripple=sin(p.y*3.7+p.x*.53+time*1.7+4.*noise(p*vec2(.35,.4)));
        float mask=noise(p*vec2(.40,1.08)-vec2(time*.03,.0));
        float glint=smoothstep(.71,.83,mask)*smoothstep(.78,.965,ripple);
        c=mix(c,vec3(.74,.92,.83),glint*.78*(1.-smoothstep(20.,110.,d)));
        c=mix(c,vec3(.86,.97,.87),foam*.94);
        c=mix(c,vec3(.55,.76,.79),smoothstep(65.,310.,d)*.86);
        gl_FragColor=vec4(c,1.);
      }`
  }));scene.add(ocean);
  return {islands,update(t){oceanUniforms.time.value=t;}};
}
