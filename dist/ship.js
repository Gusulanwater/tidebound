// All dimensions are in model space. Forward is -Z, with the keel below the waterline.
export function makeShip(THREE) {
  const ship = new THREE.Group();
  ship.name = 'The Sunward';
  const positions = [], colors = [], windWeights = [];
  let windAt = () => 0;
  const gathered=[],faceInks=[];
  let gatherPoint=p=>p;
  const palette = new Map();
  const shade = color => {
    if (!palette.has(color)) palette.set(color, new THREE.Color(color));
    return palette.get(color);
  };
  function triangle(a, b, c, ink) {
    faceInks.push(ink);
    positions.push(...a, ...b, ...c);
    gathered.push(...gatherPoint(a),...gatherPoint(b),...gatherPoint(c));
    windWeights.push(windAt(a),windAt(b),windAt(c));
    const { r, g, b: blue } = shade(ink);
    for (let i = 0; i < 3; i++) colors.push(r, g, blue);
  }
  function quad(a, b, c, d, ink) {
    triangle(a,b,c,ink);
    triangle(a,c,d,ink);
  }
  const brown = '#54362b', timber = '#875237', dark = '#382e29', gold = '#d89b49';
  const teal = '#187677', line = '#49342e';
  const up = new THREE.Vector3(0,1,0);
  function primitive(geometry, position, rotation, ink) {
    geometry.applyQuaternion(rotation);
    geometry.translate(...position);
    const attribute = geometry.getAttribute('position');
    const index = geometry.getIndex();
    const point = i => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)];
    for(let i=0;i<(index?.count ?? attribute.count);i+=3){
      triangle(...[i,i+1,i+2].map(j=>point(index ? index.getX(j) : j)),ink);
    }
    geometry.dispose();
  }
  const identity = new THREE.Quaternion();
  function beam(a,b,base,top,ink,sides=7){
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b);
    const direction=end.clone().sub(start);
    const geometry=new THREE.CylinderGeometry(top,base,direction.length(),sides);
    const rotation=new THREE.Quaternion().setFromUnitVectors(up,direction.normalize());
    primitive(geometry,start.lerp(end,0.5).toArray(),rotation,ink);
  }
  function box(x,y,z,w,h,d,ink){
    primitive(new THREE.BoxGeometry(w,h,d),[x,y,z],identity,ink);
  }
  function rope(a,b,r=.018){
    beam(a,b,r,r,line,4);
  }
  // The broad midships section narrows into a raked bow and a squared-off transom.
  const sections = [
    [-5.35,.045,2.24],[-4.6,.94,1.93],[-3.65,1.56,1.73],[-2,1.98,1.68],
    [.35,2.05,1.66],[2.2,1.96,1.79],[3.6,1.72,2.08],[4.48,1.50,2.27]
  ];
  const ring = (s,side,width,height) => [side*s[1]*width,height,s[0]];
  const deckInk=['#ab7046','#aa6b43','#b67b50','#a96e45'];
  for(let i=0;i<sections.length-1;i++){
    const a=sections[i],b=sections[i+1];
    const bands = s => [[.12,-.85],[.58,-.5],[.92,.13],[1,.59],[1.025,.70],[1,.79],[1.01,s[2]-.33],[1.015,s[2]-.20],[1.015,s[2]-.12],[1.01,s[2]]];
    const stripInk=['#443033','#75412d',i%2?'#ae6440':'#a85b34','#f4ad57','#643a2e',i%2?'#894932':'#995035',teal,'#ffbd5e','#63392a'];
    for(const side of [-1,1]){
      for(let j=0;j<stripInk.length;j++){
        const aa=bands(a),bb=bands(b);
        quad(ring(a,side,...aa[j]),ring(b,side,...bb[j]),ring(b,side,...bb[j+1]),ring(a,side,...aa[j+1]),stripInk[j]);
      }
      // Tapered brush marks follow each hull plank in perspective.
      const grain=(t,y)=>[side*(a[1]+(b[1]-a[1])*t)*1.015,y,a[0]+(b[0]-a[0])*t];
      for (let k=0;k<2;k++) {
        const v=.90+.17*k;
        const start=.11+((i+k)%3)*.07;
        triangle(grain(start,v),grain(.82,v+.015),grain(.35,v+.043),k?'#b97449':'#a55f3c');
      }
      beam(ring(a,side,1.005,a[2]+.18),ring(b,side,1.005,b[2]+.18),.045,.045,gold);
      beam(ring(a,side,1.005,a[2]-.01),ring(a,side,1.005,a[2]+.18),.04,.04,brown);
    }
    for(let j=0;j<8;j++){
      const p=(s,n)=>[(n/4-1)*s[1],s[2]-.055,s[0]];
      quad(p(a,j),p(a,j+1),p(b,j+1),p(b,j),deckInk[(i+j)%4]);
    }
  }
  const stern=sections.at(-1);
  const sternBands=[[-.7,.45],[.12,1.39],[.72,1.50],[1.27,1.52],[2.12,1.51],[2.27,1.50]];
  for(let i=0;i<sternBands.length-1;i++){
    const [y,w]=sternBands[i],[h,v]=sternBands[i+1];
    quad([-w,y,stern[0]],[w,y,stern[0]],[v,h,stern[0]],[-v,h,stern[0]],i===3?teal:brown);
  }
  // Brass-trimmed stern gallery, recessed amber glass and sea-green transom.
  for(const x of [-.96,-.48,0,.48,.96]){
    box(x,1.7,4.51,.38,.51,.08,gold);
    box(x,1.7,4.56,.29,.38,.036,'#f7bc65');
    box(x,1.7,4.59,.032,.40,.02,brown);
    box(x,1.74,4.59,.31,.035,.02,brown);
  }
  for(const y of [1.25,2.10,2.34])box(0,y,4.52,2.83,.105,.18,gold);
  // The raised captain's house has a curved tiled roof and a generous glazed stern.
  box(0,2.59,3.98,2.40,.97,1.14,'#235b61');
  for (const x of [-.82,-.28,.28,.82]) {
    box(x,2.62,4.57,.48,.71,.13,'#543a35');
    box(x,2.63,4.65,.36,.55,.05,'#ffcb69');
    box(x,2.69,4.68,.36,.045,.025,'#99603c');
    box(x,2.63,4.68,.045,.55,.025,'#99603c');
  }
  for(let j=0;j<6;j++) {
    const xa=-1.52+j*.505, xb=xa+.505;
    const roof=(x,z)=>[x,3.02+.36*Math.cos(x/1.52*Math.PI/2),z];
    quad(roof(xa,3.30),roof(xb,3.30),roof(xb,4.82),roof(xa,4.82),['#265c66','#2c7580','#368491'][j%3]);
    beam(roof(xa,4.83),roof(xb,4.83),.075,.075,'#f1b85f');
    beam(roof(xa,3.29),roof(xb,3.29),.06,.06,'#c68c4b');
  }
  for (const side of [-1,1]) {
    const x=side*1.22;
    box(x,2.61,3.98,.07,.63,.68,gold);
    box(x+side*.046,2.61,3.98,.05,.45,.50,'#ffce6b');
    box(x+side*.08,2.61,3.98,.04,.46,.055,timber);
  }
  // Fixed pedestal between the mainmast and mizzen; the wheel turns on its own axle.
  const helmZ=.56, axleHeight=2.87;
  box(.26,1.76,helmZ,.55,.18,.55,brown);
  beam([.26,1.78,helmZ],[.26,axleHeight+.03,helmZ],.18,.13,timber);
  beam([.26,axleHeight,helmZ],[.26,axleHeight,helmZ+.23],.115,.115,gold);
  for(const side of [-1,1]){
    const x=side*1.56;
    beam([x,2.26,4.36],[x,2.93,4.36],.044,.035,dark);
    beam([x,2.85,4.36],[x,2.85,4.66],.04,.03,dark);
    beam([x,2.49,4.63],[x,2.72,4.63],.115,.13,'#ffcb75',5);
    beam([x,2.72,4.63],[x,2.84,4.63],.17,.045,dark,5);
    beam([x,2.45,4.63],[x,2.49,4.63],.085,.15,dark,5);

  }
  const foot=[0,2.02,-4.62],tip=[0,3.55,-6.8];
  beam(foot,tip,.115,.045,timber);
  // Seahorse figurehead: carved amber body, little curled crest and swept-back fins.
  function carving(x,y,z,rx,ry,rz,ink) {
    const g=new THREE.IcosahedronGeometry(1,1);
    g.scale(rx,ry,rz);
    primitive(g,[x,y,z],identity,ink);
  }
  carving(0,2.03,-5.22,.22,.56,.52,'#de8937');
  beam([0,2.13,-5.35],[0,2.73,-5.56],.24,.16,'#ffc262');
  carving(0,2.77,-5.62,.255,.29,.36,'#ffca66');
  carving(0,2.66,-5.91,.19,.145,.26,'#ffc76b');
  carving(0,2.40,-5.40,.15,.20,.19,'#ffe7a0');
  for (const side of [-1,1]) {
    carving(side*.203,2.85,-5.72,.065,.074,.062,'#312b34');
    carving(side*.251,2.872,-5.75,.019,.019,.02,'#fff5d8');
    triangle([side*.08,2.91,-5.60],[side*.31,3.26,-5.29],[side*.21,2.84,-5.34],'#ffde83');
    triangle([side*.07,2.67,-5.38],[side*.34,2.80,-5.03],[side*.14,2.48,-5.22],'#d98d38');
  }
  // Canvas is curved by its luff, belly and foot. Each panel is actual double-sided geometry.
  function sail(z,top,width,height,yaw,mark=false){
    const at=(u,v,offset=0)=>{
      const half=width*.5*(1+.05*Math.sin(v*Math.PI)-.12*v);
      const x=u*half;
      const belly=.10+.66*Math.sin(Math.PI*v)*(1-.44*u*u)+.19*(1-u*u);
      const zz=-belly+offset;
      return [x*Math.cos(yaw)+zz*Math.sin(yaw),
        top-height*v+.34*u*u*v+.07*u+.075*Math.cos(u*Math.PI*3)*v,
        z+zz*Math.cos(yaw)-x*Math.sin(yaw)];
    };
    windAt=p=>Math.min(1,Math.max(0,(top-p[1])/height))*1.3;
    const fold=([x,y,depth])=>{
      const drop=Math.max(0,top-y),pleat=Math.cos(drop/height*Math.PI*4);
      const yardZ=z-x*Math.tan(yaw);
      return [x,top-.10-drop*.12+.055*pleat,yardZ+(depth-yardZ)*.24+.085*pleat];
    };
    gatherPoint=fold;
    const cream=['#fff0ca','#ffdfad','#ffe9c3','#fff1d3'];
    const red=['#a52d38','#bd3d48','#a72b36','#bd3a44'];
    // The upper sail carries ivory bands; the main course has a crimson centre.
    const inks=mark ? [cream[0],red[1],red[2],red[3],red[1],red[2],red[0],cream[0]]
                    : [red[0],red[1],cream[0],cream[1],red[1],red[2],cream[1],cream[2]];
    for(let i=0;i<8;i++){
      const u=i/4-1,next=(i+1)/4-1;
      for(let j=0;j<4;j++){
        const v=j/4,n=(j+1)/4;
        quad(at(u,v),at(next,v),at(next,n),at(u,n),inks[i]);
      }
      quad(at(u,.89,.008),at(next,.89,.008),at(next,.94,.008),at(u,.94,.008),'#ecb35f');
      quad(at(u,.89,-.008),at(next,.89,-.008),at(next,.94,-.008),at(u,.94,-.008),'#ecb35f');
    }
    if(mark){
      // An eight-point compass rose is painted on both faces of the mainsail.
      for(const offset of [-.065,.065]) for(let k=0;k<16;k++){
        const point=j=>{
          const angle=j*Math.PI/8;
          const radius=j%2 ? .17 : (j%4===0 ? .52 : .34);
          return at(Math.sin(angle)*radius,.48-Math.cos(angle)*radius*.73,offset);
        };
        triangle(at(0,.48,offset),point(k),point(k+1),k%2?'#ffd375':'#fff3cf');
      }
    }
    windAt=()=>0;gatherPoint=p=>p;
    const l=at(-1,0),r=at(1,0);
    beam(l,r,.064,.064,timber);
    for(const u of [-1,1]){
      rope(at(u,0),[0,top+.62,z]);
      const corner=at(u,1);
      gatherPoint=p=>Math.hypot(...p.map((v,i)=>v-corner[i]))<.05?fold(p):p;
      rope(corner,[u*1.43,1.7,z+.82],.014);
      gatherPoint=p=>p;
    }
  }
  const masts=[{z:-2.63,h:7.0,w:4.25,yaw:-.16},{z:.05,h:8.35,w:5.20,yaw:-.26},{z:2.30,h:6.2,w:3.55,yaw:-.36}];
  for(const [i,m] of masts.entries()){
    const {z,h,w,yaw}=m;
    beam([0,1.5,z],[0,h+.72,z],.125,.045,timber);
    for(const side of [-1,1]){
      const high=[0,h-.86,z],a=[side*1.39,1.76,z-.45],b=[side*1.47,1.76,z+.63];
      rope(high,a); rope(high,b);
      const lerp=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t);
      for(let q=1;q<=9;q++){
        const t=q/12;
        rope(lerp(a,high,t),lerp(b,high,t),.012);
      }
    }
    beam([0,h-.98,z],[0,h-.73,z],.18,.32,brown,8);
    beam([0,h-.76,z],[0,h-.72,z],.33,.33,gold,8);
    sail(z-.12,h-2.16,w,i===1?2.65:1.96,yaw,i===1);
    sail(z-.08,h-.55,w*.72,i===1?1.46:1.31,yaw+.04);
    // Swallowtail pennants stream out on a consistent wind.
    const a=[0,h+.68,z],b=[0,h+.13,z],c=[.42,h+.63,z+.62],d=[.42,h+.22,z+.62],e=[.78,h+.61,z+1.32],f=[.78,h+.28,z+1.31],notch=[.55,h+.43,z+.83];
    windAt=p=>2.7*(p[2]-z);
    quad(a,b,d,c,'#114e58');triangle(c,d,notch,'#176777');triangle(c,notch,e,'#176777');triangle(d,f,notch,'#176777');
    windAt=()=>0;
  }
  rope(tip,[0,7.37,-2.63],.025);
  rope([0,7.37,-2.63],[0,8.69,.05],.022);
  rope([0,8.69,.05],[0,6.67,2.30],.022);
  rope([0,6.67,2.3],[0,2.4,4.47],.024);
  // Triangular headsail.
  gatherPoint=([x,y,z])=>[x*.14,3.58+(z+6.54)*.92+(y-3.58-(z+6.54)*.92)*.09,z];
  triangle([0,3.58,-6.54],[0,6.86,-2.98],[.32,3.36,-3.27],'#f0d5a3');
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geom.setAttribute('sailWind',new THREE.Float32BufferAttribute(windWeights,1));
  geom.morphAttributes.position=[new THREE.Float32BufferAttribute(gathered,3)];
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  const mesh=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide,flatShading:true}));
  const tideTime={value:0};
  mesh.material.onBeforeCompile = shader => {
    shader.uniforms.tideTime=tideTime;
    shader.vertexShader='uniform float tideTime; attribute float sailWind;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float breeze = tideTime * 2.8 + position.x * 1.9 + position.y * 1.2;
      transformed.z += sailWind * (0.07 * sin(breeze) + 0.026 * sin(breeze * 1.83));
      transformed.y += sailWind * 0.022 * cos(breeze);
    `);
  };
  const wheel=new THREE.Group();
  wheel.name='Helm wheel';
  wheel.position.set(.26,axleHeight,helmZ+.24);
  wheel.scale.setScalar(1.32);
  const oak=new THREE.MeshStandardMaterial({color:0x955336,flatShading:true});
  const bronze=new THREE.MeshStandardMaterial({color:0xe3af60,metalness:.32,roughness:.52});
  const ivory=new THREE.MeshStandardMaterial({color:0xffebbe});
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.50,.073,6,24),oak);
  wheel.add(rim);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.14,.16,.18,8),bronze);
  hub.rotation.x=Math.PI/2;wheel.add(hub);
  const spoke=new THREE.CylinderGeometry(.043,.055,.64,6);
  const knob=new THREE.SphereGeometry(.085,8,5);
  for(let i=0;i<8;i++){
    const arm=new THREE.Group();arm.rotation.z=i*Math.PI/4;
    const rod=new THREE.Mesh(spoke,bronze);rod.position.y=.34;
    const grip=new THREE.Mesh(knob,i===0?ivory:oak);
    grip.position.y=.69;grip.scale.y=1.35;arm.add(rod,grip);wheel.add(arm);
  }
  ship.userData.update = (seconds,canvasSet=1,steer=0,dt=0) => {
    tideTime.value=seconds;mesh.morphTargetInfluences[0]=1-canvasSet;
    wheel.rotation.z=THREE.MathUtils.damp(wheel.rotation.z,steer*Math.PI*.67,8,dt);
  };
  ship.userData.applyLivery=({id,colors:swaps})=>{
    const attr=geom.attributes.color;
    faceInks.forEach((ink,i)=>{
      const color=shade(swaps[ink]??ink);
      for(let v=i*3;v<i*3+3;v++)attr.setXYZ(v,color.r,color.g,color.b);
    });
    attr.needsUpdate=true;ship.userData.livery=id;
  };
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  ship.add(mesh,wheel);
  return ship;
}
