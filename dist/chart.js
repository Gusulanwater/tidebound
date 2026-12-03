import {sectionForIsland} from './personal.js';
// North is -Z in both the sailing scene and the chart. Rasterize the actual island
// mesh once, retaining the coastlines, piers and buildings at their world positions.
const bounds={left:-103,top:-93,width:206,height:158};
function chartPoint(x,z){
  return [(x-bounds.left)/bounds.width,(z-bounds.top)/bounds.height];
}
function position(element,x,z){
  const [u,v]=chartPoint(x,z);
  element.style.left=u*100+'%';element.style.top=v*100+'%';
}
function drawAtlas(canvas,land){
  const ctx=canvas.getContext('2d'), scale=5;
  canvas.width=bounds.width*scale;canvas.height=bounds.height*scale;
  ctx.setTransform(scale,0,0,scale,-bounds.left*scale,-bounds.top*scale);
  ctx.fillStyle='#82b6ab';ctx.fillRect(bounds.left,bounds.top,bounds.width,bounds.height);
  ctx.lineWidth=.13;ctx.strokeStyle='#447f794a';
  for(let x=-100;x<=100;x+=10){ctx.beginPath();ctx.moveTo(x,-93);ctx.lineTo(x,65);ctx.stroke()}
  for(let z=-90;z<=60;z+=10){ctx.beginPath();ctx.moveTo(-103,z);ctx.lineTo(103,z);ctx.stroke()}
  let seed=27;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  ctx.strokeStyle='#e1e8cf85';ctx.lineWidth=.23;
  for(let i=0;i<300;i++){
    const x=-103+random()*206,z=-93+random()*158;
    ctx.beginPath();ctx.moveTo(x,z);ctx.bezierCurveTo(x+.6,z+.3,x+1,z+.25,x+1.7,z-.1);ctx.stroke();
  }
  const pos=land.geometry.attributes.position,col=land.geometry.attributes.color;
  const faces=[];
  for(let i=0;i<pos.count;i+=3){
    const x=pos.getX(i),z=pos.getZ(i);
    if(x<bounds.left-5||x>108||z<bounds.top-5||z>70)continue;
    faces.push({i,height:(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3});
  }
  faces.sort((a,b)=>a.height-b.height);
  const srgb=v=>Math.round(255*Math.min(1,v<=.00313?12.92*v:1.055*v**(1/2.4)-.055));
  for(const {i} of faces){
    ctx.beginPath();
    for(let j=i;j<i+3;j++){
      const x=pos.getX(j),z=pos.getZ(j)-Math.max(0,pos.getY(j))*.24;
      if(j===i)ctx.moveTo(x,z);else ctx.lineTo(x,z);
    }
    ctx.closePath();ctx.fillStyle='rgb('+[col.getX(i),col.getY(i),col.getZ(i)].map(srgb).join(',')+')';ctx.fill();
  }
}
export function makeChart(land,islands){
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  let painted=false;
  return function mount(host,x,z,heading,visited){
    if(!painted){drawAtlas(canvas,land);painted=true}
    host.prepend(canvas);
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
