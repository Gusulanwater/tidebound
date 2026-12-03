// All dimensions are in model space. Forward is -Z, with the keel below the waterline.
export function makeShip(THREE) {
  const ship = new THREE.Group();
  ship.name = 'The Sunward';
  const positions = [], colors = [];
  const palette = new Map();
  const shade = color => {
    if (!palette.has(color)) palette.set(color, new THREE.Color(color));
    return palette.get(color);
  };
  function triangle(a, b, c, ink) {
    positions.push(...a, ...b, ...c);
    const { r, g, b: blue } = shade(ink);
    for (let i = 0; i < 3; i++) colors.push(r, g, blue);
  }
  function quad(a, b, c, d, ink) {
    triangle(a,b,c,ink);
    triangle(a,c,d,ink);
  }
  const brown = '#54362b', timber = '#875237', dark = '#382e29', gold = '#d89b49';
  const teal = '#206463', line = '#564637';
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
    [-5.35,.045,2.24],[-4.6,.78,1.86],[-3.65,1.38,1.63],[-2,1.70,1.55],
    [.35,1.79,1.54],[2.2,1.72,1.72],[3.6,1.55,2.08],[4.48,1.36,2.27]
  ];
  const ring = (s,side,width,height) => [side*s[1]*width,height,s[0]];
  const deckInk=['#ab7046','#aa6b43','#b67b50','#a96e45'];
  for(let i=0;i<sections.length-1;i++){
    const a=sections[i],b=sections[i+1];
    const bands = s => [[.12,-.85],[.58,-.5],[.92,.13],[1,.59],[1.025,.70],[1,.79],[1.01,s[2]-.33],[1.015,s[2]-.20],[1.015,s[2]-.12],[1.01,s[2]]];
    const stripInk=['#4d3a30','#5d392c','#77482f','#b27b47','#624636','#70452d',teal,gold,'#69412d'];
    for(const side of [-1,1]){
      for(let j=0;j<stripInk.length;j++){
        const aa=bands(a),bb=bands(b);
        quad(ring(a,side,...aa[j]),ring(b,side,...bb[j]),ring(b,side,...bb[j+1]),ring(a,side,...aa[j+1]),stripInk[j]);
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
  const sternBands=[[-.7,.45],[.12,1.24],[.72,1.36],[1.27,1.39],[2.12,1.38],[2.27,1.35]];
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
  // Aft deck wheel, capstan and two suspended stern lamps.
  beam([0,2.20,3.55],[0,2.78,3.55],.085,.07,brown);
  for(let j=0;j<10;j++){
    const a=j*Math.PI/5,b=(j+1)*Math.PI/5;
    const rim=t=>[.32*Math.cos(t),2.77+.32*Math.sin(t),3.57];
    beam(rim(a),rim(b),.038,.038,brown);
    beam([0,2.77,3.57],[.42*Math.cos(a),2.77+.42*Math.sin(a),3.57],.026,.026,gold);
  }
  for(const side of [-1,1]){
    const x=side*1.25;
    beam([x,2.26,4.36],[x,2.93,4.36],.044,.035,dark);
    beam([x,2.85,4.36],[x,2.85,4.66],.04,.03,dark);
    beam([x,2.49,4.63],[x,2.72,4.63],.115,.13,'#ffcb75',5);
    beam([x,2.72,4.63],[x,2.84,4.63],.17,.045,dark,5);
    beam([x,2.45,4.63],[x,2.49,4.63],.085,.15,dark,5);
    // Port and starboard gun ports.
    for(const z of [-2.7,-1.65,-.55,.55,1.55]){
      const x=side*(Math.abs(z)>2?1.62:1.76);
      box(x,1.02,z,.12,.32,.37,'#49382d');
      beam([x,1.04,z],[x+side*.26,1.05,z],.113,.09,'#3c4241');
    }
  }
  const foot=[0,2.02,-4.62],tip=[0,3.55,-6.8];
  beam(foot,tip,.115,.045,timber);
  // Canvas is curved by its luff, belly and foot. Each panel is actual double-sided geometry.
  function sail(z,top,width,height,yaw,mark=false){
    const at=(u,v,offset=0)=>{
      const half=width*.5*(1-.08*v);
      const x=u*half;
      const belly=(.07+.43*Math.sin(Math.PI*v))*(1-u*u);
      const zz=-belly+offset;
      return [x*Math.cos(yaw)+zz*Math.sin(yaw),
        top-height*v+.19*u*u*v+.07*u,
        z+zz*Math.cos(yaw)-x*Math.sin(yaw)];
    };
    const inks=['#f4dcab','#ffe9ba','#f4dfb2','#f9e1ae','#ffedc6','#f3ddae'];
    for(let i=0;i<8;i++){
      const u=i/4-1,next=(i+1)/4-1;
      for(let j=0;j<4;j++){
        const v=j/4,n=(j+1)/4;
        quad(at(u,v),at(next,v),at(next,n),at(u,n),inks[(i+Math.floor(j/3))%inks.length]);
      }
      quad(at(u,.89,.008),at(next,.89,.008),at(next,.94,.008),at(u,.94,.008),'#be955e');
      quad(at(u,.89,-.008),at(next,.89,-.008),at(next,.94,-.008),at(u,.94,-.008),'#be955e');
    }
    if(mark){
      // An eight-point compass rose is painted on both faces of the mainsail.
      for(const offset of [-.022,.022]) for(let k=0;k<16;k++){
        const point=j=>{
          const angle=j*Math.PI/8;
          const radius=j%2 ? .105 : (j%4===0 ? .35 : .23);
          return at(Math.sin(angle)*radius,.48-Math.cos(angle)*radius*.73,offset);
        };
        triangle(at(0,.48,offset),point(k),point(k+1),k%2?'#9f683a':'#b68447');
      }
    }
    const l=at(-1,0),r=at(1,0);
    beam(l,r,.064,.064,timber);
    for(const u of [-1,1]){
      rope(at(u,0),[0,top+.62,z]);
      rope(at(u,1),[u*1.43,1.7,z+.82],.014);
    }
  }
  const masts=[{z:-2.63,h:7.0,w:3.9,yaw:-.16},{z:.05,h:8.35,w:4.9,yaw:-.26},{z:2.30,h:6.2,w:3.25,yaw:-.36}];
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
    quad(a,b,d,c,'#aa4638');triangle(c,d,notch,'#b64f3c');triangle(c,notch,e,'#a34135');triangle(d,f,notch,'#a34135');
  }
  rope(tip,[0,7.37,-2.63],.025);
  rope([0,7.37,-2.63],[0,8.69,.05],.022);
  rope([0,8.69,.05],[0,6.67,2.30],.022);
  rope([0,6.67,2.3],[0,2.4,4.47],.024);
  // Triangular headsail.
  triangle([0,3.58,-6.54],[0,6.86,-2.98],[.32,3.36,-3.27],'#f0d5a3');
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  const mesh=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide,flatShading:true}));
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  ship.add(mesh);
  return ship;
}
