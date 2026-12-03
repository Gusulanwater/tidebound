import {Vector3, MathUtils} from './vendor/three.module.js';
import {sectionForIsland} from './personal.js';

export function createIslandLettering(islands,host,dock){
  const labels=[];
  for(const [index,island] of islands.entries()){
    const section=sectionForIsland(island.name);

    const element=document.createElement('button');
    element.className='island-lettering';
    element.hidden=true;
    element.onclick=dock;
    const title=document.createElement('span');
    title.textContent=section?.title??island.facility??island.name;
    const hint=document.createElement('kbd');
    hint.textContent='E';
    element.append(title,hint);
    host.append(element);
    labels.push({index,island,element,hint,section});
  }
  const point=new Vector3();
  return (camera,x,z,near,paused)=>{
    const width=host.clientWidth,height=host.clientHeight;
    for(const {index,island,element,hint,section} of labels){
      const distance=Math.hypot(x-island.x,z-island.z);
      const strength=1-MathUtils.smoothstep(distance,island.r+12,island.r+36);
      // Anchor over the front half of the island so its title stays near the shoreline.
      point.set(island.x,4.8,island.z+island.r*.42).project(camera);
      const visible=(section||island.facility||index===near)&&!paused&&strength>.01&&Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1;
      element.hidden=!visible;
      element.disabled=index!==near;
      if(!visible)continue;
      element.style.left=(point.x+1)*50+'%';
      element.style.top=(1-point.y)*50+'%';
      element.style.opacity=String(strength);
      element.style.setProperty('--script-size',MathUtils.clamp(Math.min(width,height)*.054,24,42)*(.78+.22*strength)+'px');
      hint.hidden=index!==near;
    }
  };
}
