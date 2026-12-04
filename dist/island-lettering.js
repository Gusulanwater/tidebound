import {Vector3, MathUtils} from './vendor/three.module.js';

export function createIslandLettering(islands,host,dock,indicator){
  const labels=[];
  for(const [index,island] of islands.entries()){


    const element=document.createElement('button');
    element.className='island-lettering';
    element.hidden=true;
    element.onclick=dock;
    const title=document.createElement('span');
    title.textContent=island.name;
    const cue=document.createElement('span');
    cue.className='dock-cue';
    cue.textContent='靠岸探索';
    element.setAttribute('aria-label','靠岸探索 · '+island.name);
    const hint=document.createElement('kbd');
    hint.textContent='E';
    element.append(title,cue,hint);
    host.append(element);
    labels.push({index,island,element,hint,title,cue,entered:null});
  }
  const point=new Vector3(),origin=new Vector3(),destination=new Vector3();
  const needle=indicator.querySelector('i'),name=indicator.querySelector('span');
  let tracked=null;
  function updateBearing(camera,x,z,width,height,paused){
    if(paused||!width||!height){indicator.hidden=true;return}
    const shore=p=>Math.hypot(p.x-x,p.z-z)-p.r;
    let closest=tracked&&shore(tracked)<32?tracked:null;
    for(const p of islands){
      const distance=shore(p);
      if(distance<28&&(!closest||distance+1.5<shore(closest)))closest=p;
    }
    tracked=closest;indicator.hidden=!tracked;
    if(!tracked)return;
    origin.set(x,0,z).project(camera);
    // Project a short step toward the island: the bearing stays valid offscreen and behind the camera.
    const dx=tracked.x-x,dz=tracked.z-z,length=Math.hypot(dx,dz)||1;
    destination.set(x+dx/length,0,z+dz/length).project(camera);
    const angle=Math.atan2((destination.x-origin.x)*width,(destination.y-origin.y)*height);
    const reach=Math.min(width,height)*.18;
    const px=(1+origin.x)*width*.5+Math.sin(angle)*reach;
    const py=(1-origin.y)*height*.5-Math.cos(angle)*reach;
    indicator.style.left=MathUtils.clamp(px,48,width-48)+'px';
    indicator.style.top=MathUtils.clamp(py,58,height-44)+'px';
    needle.style.transform='rotate('+angle+'rad)';
    if(name.textContent!==tracked.name)name.textContent=tracked.name;
  }
  return (camera,x,z,near,paused)=>{
    const width=host.clientWidth,height=host.clientHeight;
    updateBearing(camera,x,z,width,height,paused);
    const now=performance.now();
    for(const label of labels){
      const {index,island,element,hint,title,cue}=label;
      const shore=Math.hypot(x-island.x,z-island.z)-island.r;
      if(shore>32)label.entered=null;
      point.set(island.x,4.8,island.z+island.r*.42).project(camera);
      const inView=!paused&&Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1;
      if(inView&&shore<25&&label.entered===null)label.entered=now;
      const age=label.entered===null?Infinity:now-label.entered;
      const arriving=age<3400;
      const canDock=index===near;
      element.hidden=!inView||(!arriving&&!canDock);
      element.disabled=!canDock;
      if(element.hidden)continue;
      const strength=1-MathUtils.smoothstep(shore,12,36);
      title.hidden=!arriving;
      title.style.opacity=String(1-MathUtils.smoothstep(age,2600,3400));
      cue.hidden=arriving||!canDock;
      element.style.left=(point.x+1)*50+'%';
      element.style.top=(1-point.y)*50+'%';
      element.style.opacity=String(strength);
      element.style.setProperty('--script-size',MathUtils.clamp(Math.min(width,height)*.054,24,42)*(.78+.22*strength)+'px');
      hint.hidden=index!==near;
    }
  };
}
