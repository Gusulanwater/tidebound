// Targets supply a local collision sphere. Gameplay systems can listen for the
// cannon-hit and destroyed events without depending on the visual effects.
export function createShotTargets(T){
 const targets=new Map(),center=new T.Vector3(),scale=new T.Vector3(),delta=new T.Vector3(),offset=new T.Vector3();
 function register(object,{radius,health=100,localCenter=new T.Vector3(),receiveDamage}){
   if(!(Number.isFinite(radius)&&radius>0&&Number.isFinite(health)&&health>0))throw new RangeError('Invalid target radius or health');
   const target={object,radius,health,receiveDamage,localCenter:localCenter.clone()};
   targets.set(object,target);return ()=>{if(targets.get(object)===target)targets.delete(object)};
 }
 function sweep(from,to,ballRadius,source){
   delta.subVectors(to,from);const a=delta.lengthSq();let first=null;
   for(const target of targets.values()){
     if(target.object===source||!target.object.parent)continue;
     target.object.localToWorld(center.copy(target.localCenter));
     target.object.getWorldScale(scale);
     const r=target.radius*Math.max(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z))+ballRadius;
     offset.subVectors(from,center);const b=offset.dot(delta),c=offset.lengthSq()-r*r;
     const discriminant=b*b-a*c;
     if(discriminant<0)continue;
     const fraction=c<=0?0:a>0?(-b-Math.sqrt(discriminant))/a:Infinity;
     if(fraction>=0&&fraction<=1&&(!first||fraction<first.fraction))first={target,fraction};
   }
   return first;
 }
 function damage(target,shot,point){
   if(target.receiveDamage){target.receiveDamage(shot.damage,shot,point);return}
   target.health=Math.max(0,target.health-shot.damage);
   const event={shotId:shot.id,damage:shot.damage,health:target.health,point:point.clone()};
   target.object.dispatchEvent({type:'cannon-hit',...event});
   if(target.health===0){
     targets.delete(target.object);target.object.dispatchEvent({type:'destroyed',...event});target.object.removeFromParent();
   }
 }
 return {register,sweep,damage};
}
