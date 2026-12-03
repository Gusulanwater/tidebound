import {sectionForIsland} from './personal.js';
// North is -Z in both the sailing scene and the chart. Rasterize the actual island
// mesh once, retaining the coastlines, piers and buildings at their world positions.
const bounds={left:-103,top:-93,width:206,height:158};
function chartPoint(x,z){
  return [(x/2-bounds.left)/bounds.width,(z/2-bounds.top)/bounds.height];
}
function position(element,x,z){
  const [u,v]=chartPoint(x,z);
  element.style.left=u*100+'%';element.style.top=v*100+'%';
}
function drawAtlas(canvas,land,islands,fort){
  const ctx=canvas.getContext('2d'), scale=10;
  canvas.width=bounds.width*scale;canvas.height=bounds.height*scale;
  ctx.setTransform(scale,0,0,scale,-bounds.left*scale,-bounds.top*scale);
  const wash=ctx.createRadialGradient(0,-18,4,0,-18,128);
  wash.addColorStop(0,'#eee5c4');wash.addColorStop(.73,'#e7d8ae');wash.addColorStop(1,'#c5ac7c');
  ctx.fillStyle=wash;ctx.fillRect(bounds.left,bounds.top,bounds.width,bounds.height);
  ctx.lineWidth=.13;ctx.strokeStyle='#927a4635';
  for(let x=-100;x<=100;x+=10){ctx.beginPath();ctx.moveTo(x,-93);ctx.lineTo(x,65);ctx.stroke()}
  for(let z=-90;z<=60;z+=10){ctx.beginPath();ctx.moveTo(-103,z);ctx.lineTo(103,z);ctx.stroke()}
  let seed=27;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  ctx.strokeStyle='#9b916166';ctx.lineWidth=.23;
  for(let i=0;i<300;i++){
    const x=-103+random()*206,z=-93+random()*158;
    ctx.beginPath();ctx.moveTo(x,z);ctx.bezierCurveTo(x+.6,z+.3,x+1,z+.25,x+1.7,z-.1);ctx.stroke();
  }
  // Compass bearings and shallow-water contours, drawn beneath the relief.
  const cx=-78,cz=34;
  ctx.strokeStyle='#91734145';ctx.lineWidth=.15;
  for(let k=0;k<32;k++){
    const a=k*Math.PI/16;ctx.beginPath();ctx.moveTo(cx,cz);
    ctx.lineTo(cx+250*Math.cos(a),cz+250*Math.sin(a));ctx.stroke();
  }
  for(const p of islands){
    const x=p.x/2,z=p.z/2,r=p.r/2;
    for(const band of [1.38,1.23,1.1]){
      ctx.beginPath();
      for(let n=0;n<=96;n++){
        const a=Math.PI*n/48,w=r*band*(1+.05*Math.sin(5*a+x)+.035*Math.cos(8*a+z));
        const px=x+w*Math.cos(a),pz=z+.82*w*Math.sin(a);
        if(n===0)ctx.moveTo(px,pz);else ctx.lineTo(px,pz);
      }
      ctx.fillStyle='#82afa526';ctx.fill();ctx.strokeStyle='#557e7768';ctx.stroke();
    }
  }
  ctx.strokeStyle='#655739';ctx.lineWidth=.26;
  for(const radius of [6.6,7.1]){
    ctx.beginPath();ctx.arc(cx,cz,radius,0,Math.PI*2);ctx.stroke();
  }
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4-Math.PI/2,r=k%2?4.7:8.5;
    const tip=[cx+r*Math.cos(a),cz+r*Math.sin(a)];
    for(const sign of [-1,1]){
      ctx.beginPath();ctx.moveTo(cx,cz);ctx.lineTo(...tip);
      ctx.lineTo(cx+sign*Math.sin(a),cz-sign*Math.cos(a));ctx.closePath();
      ctx.fillStyle=sign<0?'#4a5045':'#f4e7b9';ctx.fill();ctx.stroke();
    }
  }
  ctx.fillStyle='#504d39';ctx.font='bold 3px Georgia';ctx.textAlign='center';
  ctx.fillText('N',cx,cz-9.3);ctx.fillText('S',cx,cz+12);ctx.fillText('W',cx-11,cz+1);ctx.fillText('E',cx+11,cz+1);
  for(let k=0;k<8;k++)ctx.fillText(String.fromCharCode(65+k),-88+k*25,-89);
  for(let k=0;k<6;k++)ctx.fillText(String(k+1),-100,-78+25*k);
  ctx.strokeRect(-101.8,-91.8,203.6,155.6);
  const pos=land.geometry.attributes.position,col=land.geometry.attributes.color;
  const faces=[];
  for(let i=0;i<(land.userData.chartVertexCount??pos.count);i+=3){
    const x=pos.getX(i)/2,z=pos.getZ(i)/2;
    if(x<bounds.left-5||x>108||z<bounds.top-5||z>70)continue;
    faces.push({i,height:(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3});
  }
  faces.sort((a,b)=>a.height-b.height);
  const srgb=v=>Math.round(255*Math.min(1,v<=.00313?12.92*v:1.055*v**(1/2.4)-.055));
  for(const {i} of faces){
    ctx.beginPath();
    for(let j=i;j<i+3;j++){
      const x=pos.getX(j)/2,z=(pos.getZ(j)-Math.max(0,pos.getY(j))*.24)/2;
      if(j===i)ctx.moveTo(x,z);else ctx.lineTo(x,z);
    }
    ctx.closePath();ctx.fillStyle='rgb('+[col.getX(i),col.getY(i),col.getZ(i)].map(srgb).join(',')+')';ctx.fill();
  }
  // A single monochrome skull replaces the fortress silhouette on the chart.
  ctx.save();ctx.translate(fort.x/2,fort.z/2);
  ctx.fillStyle='#343738';ctx.beginPath();
  ctx.moveTo(-2.6,.7);ctx.bezierCurveTo(-6,-3.7,-2.1,-6,0,-5.8);
  ctx.bezierCurveTo(4.5,-5.8,5.6,-1.3,2.7,.8);
  ctx.lineTo(2.1,2.9);ctx.lineTo(-2.1,2.9);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a6a7a0';
  for(const side of [-1,1]){
    ctx.beginPath();ctx.ellipse(side*1.55,-1.55,1.05,.85,-side*.3,0,2*Math.PI);ctx.fill();
  }
  ctx.beginPath();ctx.moveTo(0,-.9);ctx.lineTo(.6,.4);ctx.lineTo(-.6,.4);ctx.fill();
  for(const x of [-.75,.75])ctx.fillRect(x,1.6,.3,1.4);
  ctx.restore();
}
export function makeChart(land,islands,fort){
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  let painted=false;
  return function mount(host,x,z,heading,visited){
    if(!painted){drawAtlas(canvas,land,islands,fort);painted=true}
    host.prepend(canvas);
    const viewport=host.parentElement,button=viewport.parentElement.querySelector('.chart-tools button');
    button.onclick=()=>{
      const zoom=button.getAttribute('aria-pressed')==='false';
      const u=(viewport.scrollLeft+viewport.clientWidth/2)/host.clientWidth;
      const v=(viewport.scrollTop+viewport.clientHeight/2)/host.clientHeight;
      host.style.width=zoom?'200%':'100%';host.style.height=zoom?'200%':'100%';
      viewport.scrollTo(u*host.clientWidth-viewport.clientWidth/2,v*host.clientHeight-viewport.clientHeight/2);
      button.setAttribute('aria-pressed',String(zoom));button.textContent=zoom?'1×':'2×';
      button.setAttribute('aria-label',zoom?'查看全图':'放大航海图');
    };
    let drag;
    viewport.onpointerdown=e=>{
      if(e.pointerType!=='mouse'||button.getAttribute('aria-pressed')!=='true'||e.target.closest('button'))return;
      viewport.setPointerCapture(e.pointerId);
      drag=[e.clientX,e.clientY,viewport.scrollLeft,viewport.scrollTop];
    };
    viewport.onpointermove=e=>{if(drag)viewport.scrollTo(drag[2]+drag[0]-e.clientX,drag[3]+drag[1]-e.clientY)};
    viewport.onlostpointercapture=()=>{drag=null};
    for(const [i,p] of islands.entries()){
      const pin=document.createElement('button');pin.className='island-pin';pin.dataset.route=i;
      pin.textContent=(visited.has(i)?'✓ ':'')+p.name;
      const section=sectionForIsland(p.name);
      if(section||p.facility){
        const label=document.createElement('small');label.textContent=section?.title??p.facility;
        pin.append(label);
      }
      pin.setAttribute('aria-label','抵达'+p.name+'锚地'+(section?'，查看'+section.title:''));
      position(pin,p.x,p.z);host.append(pin);
    }
    const player=document.createElement('span');player.className='ship-pin';
    player.setAttribute('role','img');player.setAttribute('aria-label','船位及航向');
    position(player,x,z);player.style.setProperty('--angle',-heading+'rad');host.append(player);
  };
}
