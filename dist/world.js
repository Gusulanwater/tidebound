import {createFortSkull} from './fort-skull.js';
import {createSea} from './sea.js';
/** The sea, sky and the sailing destinations. All meshes are drawn locally. */
export function makeWorld(THREE, scene) {
  const islands = [
    { x: -32, z: -38, r: 8.4, name: '珊瑚港' },
    { x: 4, z: -77, r: 8.8, name: '沉船湾' },
    { x: 55, z: 20, r: 8.2, name: '灯塔岬' },
    { x: -71, z: 10, r: 9.2, name: '余烬岛', facility: '皮肤仓库' },
    { x: -4, z: 39, r: 9, name: '鲸骨滩' },
    { x: 45, z: -52, r: 8, name: '星盘屿' },
    { x:-74,z:-66,r:8.3,name:'风笛洲' },
    { x:79,z:-15,r:8.6,name:'盐晶岛' }
  ];
  let seed = 72683;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const range = (a, b) => a + random() * (b - a);
  const tau = Math.PI * 2;
  const vec = (x,y,z) => [x,y,z];
  const plus = (a,b) => a.map((v,i) => v+b[i]);
  const mix = (a,b,f) => a.map((v,i) => v+(b[i]-v)*f);
  const positions = [], colors = [];
  const joints=new Map();
  function recordJoint(name,start,x,y,z,axis){
    joints.set(name,{start,end:positions.length,pivot:new THREE.Vector3(x*2,y*2,z*2),axis});
  }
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
  function flagLine(a,b,sag,pennants) {
    const sample=t=>plus(mix(a,b,t),[0,-sag*4*t*(1-t),0]);
    let prev=a;
    for(let i=1;i<=8;i++){
      const end=sample(i/8);ringPole(prev,end,.039,.039,'#584131',4);prev=end;
    }
    const cloth=['#f6ce61','#ca5143','#2da59c','#fff0bd'];
    for(let i=0;i<pennants;i++){
      const t=(i+.55)/pennants,left=sample(t-.27/pennants),right=sample(t+.27/pennants);
      const tip=plus(sample(t),[.09,-.57,.09]);tri(left,right,tip,cloth[i%cloth.length]);
    }
  }
  function barrel(x,y,z,s) {
    const profile=[[0,.36],[.09,.42],[.53,.48],[1.02,.42],[1.11,.36]];
    profile.slice(1).forEach(([h,r],i)=>{
      const [lh,lr]=profile[i];ringPole([x,y+s*lh,z],[x,y+s*h,z],s*lr,s*r,'#9e6538',9);
    });
    for(const h of [.19,.83])ringPole([x,y+s*h,z],[x,y+s*(h+.095),z],s*.455,s*.462,'#4c5e59',9);
  }
  function treasure(x,y,z,s) {
    block(x,y,z,1.60*s,.65*s,1.0*s,'#8e5031');
    for(const [h,rx,top] of [[.65,1.60,1.5],[.78,1.5,1.12]]) {
      block(x,y+h*s,z,rx*s,.14*s,(h<.7?.95:.71)*s,'#a36234');
    }
    for(const dx of [-.54,.54]){
      block(x+dx*s,y+.045*s,z,.12*s,.64*s,1.04*s,'#dca84e');
      block(x+dx*s,y+.67*s,z,.12*s,.16*s,.98*s,'#f2c061');
      block(x+dx*s,y+.83*s,z,.12*s,.11*s,.71*s,'#f2c061');
    }
    block(x,y+.44*s,z+.51*s,.28*s,.26*s,.065*s,'#ffd572');
  }
  function coral(x,z,s,heading) {
    const p=(a,b,c)=>[x+s*(a*Math.cos(heading)-c*Math.sin(heading)),s*b-.23,z+s*(a*Math.sin(heading)+c*Math.cos(heading))];
    const pink='#eb7668',tip='#ffb484';
    const stem=(a,b,ra,rb,color)=>ringPole(p(...a),p(...b),s*ra,s*rb,color,6);
    stem([0,0,0],[.08,.96,0],.21,.16,pink);
    stem([.08,.9,0],[-.09,1.69,.1],.155,.095,tip);
    stem([.03,.54,0],[-.54,.83,.0],.145,.12,pink);
    stem([-.54,.83,0],[-.62,1.25,.02],.12,.085,tip);
    stem([.07,.9,.0],[.56,1.08,-.15],.145,.12,pink);
    stem([.56,1.08,-.15],[.68,1.53,-.11],.12,.085,tip);
  }
  function hut(x,z) {
    const s=1.75,y=1.4,yaw=-.36;
    const p=(a,b,c)=>[x+s*(a*Math.cos(yaw)-c*Math.sin(yaw)),y+b*s,z+s*(a*Math.sin(yaw)+c*Math.cos(yaw))];
    const timber='#79513b', tile=['#c9543b','#e7734c','#d35f42','#ed8152'];
    block(x,y,z,2.5*s,1.65*s,1.78*s,'#edba7b',yaw);
    for(const dx of [-1.18,1.18])for(const dz of [-.84,.84])
      ringPole(p(dx,-.1,dz),p(dx,1.68,dz),.095,.087,timber,6);
    // Staggered strips of fired clay run the length of each roof slope.
    for(const side of [-1,1]){
      const roof=(u,v)=>p(side*u*1.67,2.84-1.27*u-.14*Math.sin(u*Math.PI),v);
      for(let j=0;j<4;j++)for(let k=0;k<5;k++){
        const u=j/4,next=(j+1)/4+.018,v=-1.13+k*.452;
        quad(roof(u,v),roof(u,v+.45),roof(next,v+.45),roof(next,v),tile[(j*3+k+(side<0?1:0))%4]);
      }
    }
    tri(p(-1.55,1.55,1.07),p(1.55,1.55,1.07),p(0,2.80,1.07),'#c07a4d');
    for(const side of [-1,1])ringPole(p(0,2.82,1.10),p(side*1.68,1.53,1.10),.085,.07,timber,5);
    ringPole(p(0,2.82,-1.15),p(0,2.82,1.16),.12,.12,'#c4593e',7);
    quad(p(-.70,.04,.905),p(.70,.04,.905),p(.70,1.30,.905),p(-.70,1.30,.905),'#365756');
    for(const q of [-1.11,1.11])ringPole(p(q,-.20,1.93),p(q,1.32,1.93),.068,.065,timber,6);
    for(let i=0;i<7;i++){
      const a=-1.17+i*.334,b=a+.334,col=i%2?'#fff0ce':'#36a29a';
      quad(p(a,1.58,.88),p(b,1.58,.88),p(b,1.20,1.97),p(a,1.20,1.97),col);
      quad(p(a,1.20,1.97),p(b,1.20,1.97),p(b,1.07,1.98),p(a,1.07,1.98),col);
      tri(p(a,1.07,1.98),p(b,1.07,1.98),p((a+b)/2,.98,1.98),col);
    }
    const counter=p(0,.1,1.56);
    block(counter[0],counter[1],counter[2],2.05*s,.38*s,.56*s,'#a0693d',yaw);
    ringPole(p(.05,2.65,-.70),p(.05,3.54,-.70),.056,.046,timber,6);
    tri(p(.05,3.52,-.70),p(1.06,3.30,-.56),p(.05,3.08,-.70),'#e5ab40');
  }
  function port(x,z) {
    hut(x+.55,z-.46);
    for(let j=0;j<14;j++)block(x-1.65,.69,z+3.8+j*.46,2.0,.18,.43,j%3?'#b27e49':'#c79153',.035);
    for(let j=0;j<4;j++)for(const side of [-1,1])
      ringPole([x-1.65+side*.97,-.45,z+3.8+j*1.96],[x-1.65+side*.97,1.14,z+3.8+j*1.96],.13,.12,'#795330');
    const left=[x-2.62,4.45,z+7.65],right=[x+3.7,4.68,z+2.0];
    for(const p of [left,right])ringPole([p[0],.70,p[2]],p,.13,.093,'#815635',7);
    const flagsStart=positions.length;
    flagLine(left,right,.76,7);
    recordJoint("珊瑚港",flagsStart,...left,"x");
    const lp=[left[0]-.47,left[1]-.09,left[2]];
    ringPole(left,lp,.082,.077,'#755039',5);
    ringPole(lp,plus(lp,[0,-.34,0]),.035,.035,'#4e4744',5);
    ringPole(plus(lp,[0,-1.0,0]),plus(lp,[0,-.55,0]),.22,.27,'#f6b846',6);
    ringPole(plus(lp,[0,-.54,0]),plus(lp,[0,-.34,0]),.34,.09,'#395e60',6);
    ringPole(plus(lp,[0,-1.08,0]),plus(lp,[0,-1,0]),.17,.26,'#555455',6);
    barrel(x-2.1,.88,z+5.1,1.04);barrel(x-1.48,.88,z+4.25,.81);
    treasure(x-1.41,.88,z+8.65,.70);
    coral(x+4.8,z+5.3,1.34,-.55);coral(x+5.6,z+4.8,.76,.40);
  }
  function lighthouse(x,z) {
    // Two overlapping sandstone terraces carry the stairs and tower.
    const shelf=(cx,y,cz,rx,rz,h)=>{
      const low=flatRing(cx,y,cz,rx,rz,9,.15), lip=flatRing(cx,y+h*.74,cz,rx*.94,rz*.94,9,.15);
      const crown=flatRing(cx-.10,y+h,cz,rx*.87,rz*.87,9,.15);
      join(low,lip,'#698986',.13);join(lip,crown,'#a2a586',.07);
      crown.forEach((p,i)=>tri(p,[cx,y+h+.055,cz],crown[(i+1)%9],'#78a45f',1));
    };
    shelf(x,1.0,z,4.45,3.65,1.6);shelf(x-.56,2.53,z-.54,3.4,2.86,1.42);
    const stair=t=>[x+Math.cos(t*2.58-.39)*(5.0-2.7*t),1.25+t*2.74,z+Math.sin(t*2.58-.39)*(3.95-2.75*t)];
    for(let j=0;j<15;j++){
      const t=j/14,p=stair(t);
      block(p[0],p[1],p[2],1.02,.13,.54,j%3?'#bf915b':'#d2a26c',-(2.58*t-.39));
      if(j%3===0)ringPole([p[0]+.52,p[1]-.16,p[2]],[p[0]+.52,p[1]+.66,p[2]],.075,.065,'#915f38',6);
    }
    const towerStart=positions.length;
    const cx=x-.55,cz=z-.55;
    const tower=(h0,h1,r0,r1,tint,n=10)=>ringPole([cx,h0,cz],[cx,h1,cz],r0,r1,tint,n);
    tower(3.92,4.29,1.59,1.43,'#867c68');
    tower(4.28,6.15,1.39,1.22,'#ffdfaf');
    tower(6.15,7.58,1.22,1.09,'#d65843');
    tower(7.58,9.17,1.09,.98,'#fff0c6');
    tower(9.17,9.64,.99,1.10,'#dc6247');
    for(const [h,r] of [[5.27,1.31],[8.33,1.06]]){
      const center=[cx+r*.50,h,cz+r*.84], front=[cx+r*.55,h,cz+r*.92];
      ringPole(center,front,.29,.29,'#b18c54',9);
      ringPole(front,plus(front,[.023,0,.04]),.205,.205,'#3e666a',9);
    }
    tower(9.64,9.85,1.17,1.55,'#2d6567');tower(9.85,10.04,1.56,1.54,'#376f6b');
    tower(10.04,11.44,.81,.81,'#ffe29a',8);
    for(let i=0;i<8;i++){
      const a=i*tau/8,b=(i+1)*tau/8;
      const at=(ang,r,h)=>[cx+Math.cos(ang)*r,h,cz+Math.sin(ang)*r];
      ringPole(at(a,.92,10.04),at(a,.92,11.46),.065,.058,'#3f5650',6);
      ringPole(at(a,1.43,10.00),at(a,1.43,10.51),.059,.047,'#7b5941',5);
      ringPole(at(a,1.43,10.51),at(b,1.43,10.51),.055,.055,'#af8d50',5);
    }
    tower(11.44,11.62,1.45,1.41,'#266061',8);tower(11.62,12.54,1.41,.26,'#19918d',8);
    tower(12.54,12.76,.27,.12,'#e9b24d',8);tower(12.7,13.53,.064,.044,'#795c3b',6);
    tri([cx,13.51,cz],[cx+1.33,13.26,cz+.15],[cx,12.97,cz],'#e27248');
    // A squat lantern tower keeps its roof visible from the existing anchorage camera.
    for(let i=towerStart+1;i<positions.length;i+=3)positions[i]=3.92+(positions[i]-3.92)*.69;
  }
  function wreck(x,z) {
    const t=(a,b,c)=>[x+a+.20*b,b+.14*a,z+c];
    for(const side of [-1,1]){
      for(let i=0;i<8;i++){
        const a=-3.4+i*.84,b=a+.79,width=q=>.56+1.02*Math.sin((q+3.5)/7*Math.PI);
        const height=range(1.45,2.5);
        for(let k=0;k<3;k++)quad(t(a,.15+k*.41,side*width(a)*(.69+.11*k)),t(b,.15+k*.41,side*width(b)*(.69+.11*k)),t(b,.12+(k+1)*.41,side*width(b)*(.8+.11*k)),t(a,.12+(k+1)*.41,side*width(a)*(.8+.11*k)),k%2?'#98603b':'#6f4c34');
        ringPole(t(a,.25,side*.74*width(a)),t(a+.09,height,side*1.1*width(a)),.13,.079,'#554834',5);
      }
    }
    ringPole(t(-1.3,.25,0),t(-3.35,6.62,.78),.27,.12,'#865d3f');
    ringPole(t(-5.42,4.75,.61),t(-.40,5.27,.6),.16,.12,'#80563a');
    const hems=[3.18,2.86,3.33,2.49,2.84,2.62];
    const panel=(i,top)=>t(-5.21+i*.90,top?4.77+i*.083:hems[i],top?.63:1.04);
    const sailStart=positions.length;
    for(let i=0;i<5;i++){
      const mid=t(-4.79+i*.90,(hems[i]+hems[i+1])*.5-.31,1.08);
      quad(panel(i,true),panel(i+1,true),panel(i+1,false),panel(i,false),i%2?'#ecd09b':'#f5dba7');
      tri(panel(i,false),panel(i+1,false),mid,'#e5c28e');
    }
    recordJoint("沉船湾",sailStart,...t(0,5,.63),"x");
    tri(t(-3.35,6.62,.78),t(-5.07,6.55,.61),t(-3.17,6.04,.75),'#93554b');
  }
  function wreckIsland(x,z) {
    const axis=[.86,0,-.51],depth=[.51,0,.86],base=[x,1.3,z-1.05];
    const p=(a,h,d)=>[base[0]+axis[0]*a+depth[0]*d,h,base[2]+axis[2]*a+depth[2]*d];
    // The ring of individual stone wedges forms an open, backlit silhouette.
    const inner=2.30,outer=4.3,steps=9;
    const arch=(theta,r,d)=>p(Math.cos(theta)*r,3.73+Math.sin(theta)*r*.96,d);
    for(let i=0;i<steps;i++){
      const a=i*Math.PI/steps,b=(i+1)*Math.PI/steps,ro=outer+[.17,-.17,.12,.27,.55,.14,-.11,.08,.18][i];
      const ri=inner+(i===2||i===6?-.32:0),depthCap=1.16+random()*.24;
      const front=[arch(a,ri,depthCap),arch(a,ro,depthCap-.2),arch(b,ro,depthCap-.2),arch(b,ri,depthCap)];
      const back=[arch(a,ri,-1.05),arch(a,ro,-.90),arch(b,ro,-.90),arch(b,ri,-1.05)];
      const tint=['#83928b','#8b9990','#78918f','#9ba697'][i%4];
      quad(...front,tint);quad(...back,tint,.83);
      for(let j=0;j<4;j++)quad(front[j],back[j],back[(j+1)%4],front[(j+1)%4],j===1?'#9fa895':tint,j===3?.69:.91);
    }
    for(const side of [-1,1]){
      const rock=p(side*3.27,.45,0);crag(rock[0],.6,rock[2],2.12,4.12,2.03,'#728b86');
      const tooth=p(side*4.6,.4,-1.04);crag(tooth[0],.67,tooth[2],1.03,4.05,1.25,'#819591');
    }
    wreck(x-1.35,z+5.9);treasure(x+3.27,1.03,z+4.35,.96);
  }
  function emberCrater(x,z) {
    const base=flatRing(x,1.1,z,6,4.6,13,.13);
    const ledge=flatRing(x-.4,3.5,z-.3,4.4,3.4,13,.13);
    const rim=flatRing(x-.9,6.7,z-.65,2.4,1.8,13,.13);
    rim.forEach((p,i)=>p[1]+=.48*Math.sin(i*2.8));
    const pool=flatRing(x-.9,6.18,z-.65,1.55,1.15,13,.13);
    join(base,ledge,'#6e5260');join(ledge,rim,'#473e51');
    join(rim,pool,'#b35645');
    pool.forEach((p,i)=>tri(p,[x-.9,6.14,z-.65],pool[(i+1)%pool.length],'#ffad42'));
    const course=[[x-.9,6.7,z+1.2],[x-.25,5.4,z+2.2],[x-.48,3.58,z+3.14],[x+.72,2.5,z+3.88],[x+.8,1.38,z+4.7]];
    for(let i=1;i<course.length;i++){
      const a=course[i-1],b=course[i];
      quad(plus(a,[-.24,.04,0]),plus(a,[.25,.04,0]),plus(b,[.25,.04,0]),plus(b,[-.24,.04,0]),'#ff9543');
    }
    for(let i=0;i<4;i++)crag(x+3+i*.67,.85,z+2.5-i*.29,.58,1.45-i*.16,.54,'#484558');
  }
  function whaleBones(x,z) {
    // Curved ribs follow the backbone, with a forked fluke at the narrow end.
    for(let i=0;i<8;i++){
      const px=x-4.6+i*1.14,scale=.62+.42*Math.sin(i*Math.PI/8);
      ringPole([px,1.95,z],[px+1.22,1.97,z+.04],.31*scale,.34*scale,'#dcbf86',7);
      for(const side of [-1,1]){
        const points=[[0,0],[1.35,.75],[2.0,2.05],[1.78,3.25],[1.23,3.74]];
        for(let j=1;j<points.length;j++){
          const point=n=>[px-.15*n,1.85+points[n][1]*scale,z+side*points[n][0]*scale];
          ringPole(point(j-1),point(j),(.30-.05*(j-1))*scale,(.30-.055*j)*scale,'#fff1c4',7);
        }
      }
    }
    for(const side of [-1,1])tri([x+4.3,2,z],[x+6,2.9,z+side*1.9],[x+4.8,2.17,z+side*.35],'#dec79c');
    treasure(x-2,1.3,z+3.6,.76);
  }
  function starDome(x,z) {
    const center=[x,4.55,z],radius=2.55;
    ringPole([x,1.32,z],[x,2.24,z],3.7,3.42,'#ad8564',10);
    ringPole([x,2.22,z],[x,4.55,z],3.06,2.8,'#345c77',10);
    ringPole([x,4.36,z],[x,4.58,z],2.88,2.88,'#e7b354',10);
    for(let i=0;i<3;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
      ringPole(plus(center,[0,radius*Math.sin(a),0]),plus(center,[0,radius*Math.sin(b),0]),
        radius*Math.cos(a),Math.max(.05,radius*Math.cos(b)),['#347e88','#3e9697','#60aaa3'][i],12);
    }
    const telescopeStart=positions.length;
    // An oversized brass telescope gives the dome a recognizable silhouette.
    ringPole([x+.1,5.7,z],[x+3.55,8.05,z+.6],.36,.61,'#c79a54',10);
    ringPole([x+3.32,7.9,z+.56],[x+3.64,8.12,z+.63],.7,.7,'#f4cc78',10);
    ringPole([x+3.64,8.12,z+.63],[x+3.68,8.15,z+.64],.51,.51,'#254665',10);
    recordJoint("星盘屿",telescopeStart,x+.1,5.7,z,"y");
    block(x,2.2,z+2.74,.92,1.65,.32,'#263d51');
    for(let i=0;i<4;i++)block(x,1.08+i*.24,z+4.78-i*.43,1.65,.25,.53,'#c1ab86');
  }
  islands.forEach((isle,k)=>{
    const {x,z,r}=isle;islandBase(x,z,r);
    if(k===0)port(x,z);
    if(k===1)wreckIsland(x,z);
    if(k===2)lighthouse(x+.38,z-.76);
    if(isle.facility){
      emberCrater(x-1.7,z-1.5);
      hut(x+2.8,z+2.2);
      for(let j=0;j<11;j++)block(x+3,.75,z+3.4+j*.46,2,.16,.42,'#ae784b');
      barrel(x+4.0,1.02,z+3.7,.68);
      barrel(x+4.8,.96,z+3.1,.55);
    }
    if(k===4)whaleBones(x,z);
    if(k===5)starDome(x,z);
    if(k===6){
      ringPole([x,1,z],[x,6,z],1.75,.96,'#b97c51',9);
      ringPole([x,6,z],[x,7.45,z],1.62,.10,'#678f82',8);
      const bladesStart=positions.length;
      for(let j=0;j<4;j++){
        const a=j*Math.PI/2+.34;
        const blade=(r,w)=>[x+Math.cos(a)*r-Math.sin(a)*w,5.3+Math.sin(a)*r+Math.cos(a)*w,z+1.32];
        quad(blade(.38,0),blade(3.5,0),blade(3.3,.86),blade(1,.62),'#fff0c9');
        ringPole(blade(0,0),blade(3.66,0),.09,.06,'#6d4b35',7);
      }
      recordJoint("风笛洲",bladesStart,x,5.3,z+1.32,"z");
    }
    if(k===7){
      for(const [dx,dz,h,r] of [[0,0,6,1.4],[-1.9,-.8,3.7,.92],[2,.3,4.5,1],[-3,2,2.4,.69],[3,2,2.1,.62]]){
        const low=[x+dx,1.1,z+dz],high=[x+dx*1.17,h,z+dz*1.15];
        ringPole(low,high,r*.78,r,'#77c9ce',6);
        ringPole(high,[high[0]+dx*.22,h+1.6,high[2]],r,.03,'#d0f1dc',6);
      }
    }
    const grove=k===3?[]:k===4?[[-5,-3,4.4]]:k===0?[[-4,-2.0,8.8],[-2.4,-3.7,7],[4.2,-2.6,6.4]]:k===1?[[-4.6,-3.0,6.2],[-5.2,-1.1,4.2]]:[[-4,-1,6.7],[-4.1,.84,4.9]];
    grove.forEach(([dx,dz,h])=>palm(x+dx,1.17,z+dz,h,range(0,tau)));
    const patches=k===0?[[-4.4,.40],[4.6,-1.5],[4.1,1.5]]:k===1?[[-4.7,.1],[4.8,-2.4]]:[[-4,-.6],[.5,-4.2],[-2.8,2.45]];
    for(const [dx,dz] of patches)for(let j=0;j<4;j++){
      const cx=x+dx+range(-.94,.94),cz=z+dz+range(-.8,.8);
      crag(cx,.96,cz,range(.70,1.30),range(.78,1.64),range(.65,1.14),['#508952','#5c9b59','#77a65d','#457f50'][j]);
    }
    for(let j=0;j<4;j++){
      const a=range(0,tau),rr=range(1.02,1.2)*r;
      crag(x+Math.cos(a)*rr,-.32,z+Math.sin(a)*rr*.83,range(.55,1.45),range(.62,1.45),range(.58,1.4),'#77918b');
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
  // Cross the Coral–Beacon and Wreck–Whalebone bearings in chart space.
  const [a,c,b,,d]=islands;
  const ux=b.x-a.x,uz=b.z-a.z,vx=d.x-c.x,vz=d.z-c.z;
  const t=((c.x-a.x)*vz-(c.z-a.z)*vx)/(ux*vz-uz*vx);
  const fort={x:a.x+t*ux,z:a.z+t*uz,r:5.8};
  const fortStart=positions.length/3;
  {
    const {x,z,r}=fort;
    crag(x,-.7,z,r,2.5,r*.84,'#525b59');
    block(x,1.25,z,4.8,2.3,3.2,'#525c60');
    block(x,1.45,z+1.64,1.2,1.65,.12,'#252e31');
    for(const dx of [-2.25,2.25])for(const dz of [-1.4,1.4]){
      const cx=x+dx,cz=z+dz;
      ringPole([cx,1.1,cz],[cx,4.6,cz],.98,.78,'#46535a',8);
      ringPole([cx,4.5,cz],[cx,4.76,cz],.94,.94,'#75807a',8);
      for(let k=0;k<6;k++)block(cx+.75*Math.cos(k*tau/6),4.72,cz+.75*Math.sin(k*tau/6),.32,.43,.32,'#596464');
    }
    // Leave an opening in the stockade facing the water, spanned by a timber lintel.
    const timber=['#614130','#805638','#664c39','#936d49'];
    for(let k=0;k<43;k++){
      const angle=k*tau/43;
      if(Math.abs(angle-Math.PI/2)<.26)continue;
      const px=x+4.75*Math.cos(angle),pz=z+3.62*Math.sin(angle);
      const lean=.15*Math.cos(angle),top=range(2.45,3.38);
      const crown=[px+lean,top,pz+.13*Math.sin(angle)];
      ringPole([px,.35,pz],crown,.3,.25,timber[k%4],6);
      ringPole(crown,[crown[0]+lean,top+.53,crown[2]],.25,.015,'#b39066',6);
    }
    for(const side of [-1,1]){
      ringPole([x+side*1.2,.1,z+3.52],[x+side*1.25,3.85,z+3.52],.32,.29,timber[0]);
      for(const y of [3.25,3.47])ringPole([x+side*1.25,y,z+3.52],[x+side*1.25,y+.12,z+3.52],.32,.32,'#bfa073');
    }
    block(x,3.35,z+3.52,3.35,.42,.55,timber[1]);
    // A braced timber lookout rises above the old stone keep.
    const tx=x-2.8,tz=z-.55;
    for(const sx of [-1,1])for(const sz of [-1,1]){
      ringPole([tx+sx*1.16,1,tz+sz],[tx+sx*.79,7.05,tz+sz*.70],.20,.14,timber[1]);
      ringPole([tx+sx,3,tz+sz*.85],[tx-sx*.82,5.8,tz+sz*.70],.09,.09,timber[3]);
    }
    for(let k=0;k<8;k++)block(tx-1.08+k*.31,5.97,tz,.30,.17,2.16,timber[k%4]);
    for(const side of [-1,1]){
      block(tx,6.86,tz+side*.72,1.85,.12,.14,timber[1]);
      block(tx+side*.81,6.86,tz,.14,.12,1.55,timber[1]);
    }
    for(let k=0;k<9;k++)block(tx,2.15+k*.43,tz+1.02,.60,.10,.12,'#b2956c');
    for(const side of [-1,1])block(tx+side*.32,1.95,tz+1.02,.10,4.15,.12,timber[0]);
    function tornFlag(px,base,pz,length){
      ringPole([px,base,pz],[px,base+2.2,pz],.095,.065,'#554334');
      const at=(u,v)=>[px+length*u,base+2.1-.20*u-v,pz+.23*Math.sin(5*u)];
      for(let k=0;k<6;k++){
        const u=k/6,w=(k+1)/6,ink=k%2?'#764443':'#66363a';
        quad(at(u,0),at(w,0),at(w,.46),at(u,.46),ink);
        tri(at(u,.45),at(w,.45),at(w,.72+.25*(k%2)),ink);
      }
    }
    tornFlag(tx-.8,6.9,tz,2.7);tornFlag(x+2.2,4.7,z+1.4,1.9);
    for(let k=0;k<6;k++){
      const angle=k*tau/6;
      crag(x+Math.cos(angle)*4,-.4,z+Math.sin(angle)*3.4,.62,1.65,.68,'#59656a');
    }
  }
  for(const p of [...islands,fort]){p.x*=2;p.z*=2;p.r*=2}
  let geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.scale(2,2,2);geometry.computeVertexNormals();
  const land=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1,side:THREE.DoubleSide}));
  land.castShadow=true;land.receiveShadow=true;scene.add(land);
  scene.fog=new THREE.Fog(0x9fcbd0,40,216);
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
  land.userData.chartVertexCount=fortStart;
  const shores=[...islands,fort];
  const sea=createSea(THREE,scene,shores);
  const updateSkull=createFortSkull(THREE,scene,fort);
  function update(t,x,z,heading,speed){
    sea.update(t,x,z,heading,speed);updateSkull(t,x,z);
  }
  return {islands,shores,fort,land,joints,update,height:sea.height};
}
