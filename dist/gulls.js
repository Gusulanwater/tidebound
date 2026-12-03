// Two gulls circle each landmark. Wings are hinged at the body so their tips dip in flight.
export function createGulls(THREE, scene, islands) {
  const white=new THREE.MeshStandardMaterial({color:0xfff0c9,flatShading:true,side:THREE.DoubleSide});
  const ink=new THREE.MeshStandardMaterial({color:0x35515a,side:THREE.DoubleSide});
  const beak=new THREE.MeshStandardMaterial({color:0xe6a443});
  const body=new THREE.SphereGeometry(1,7,4);
  function wing(side) {
    const geometry=new THREE.BufferGeometry();
    const points=[[0,0,0],[.5,.19,-.05],[.42,.12,.28],[.96,.16,.30]];
    const vertices=[0,1,2,1,3,2].flatMap(i=>[points[i][0]*side,points[i][1],points[i][2]]);
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.addGroup(0,3,0);geometry.addGroup(3,3,1);geometry.computeVertexNormals();
    return geometry;
  }
  const wings=[wing(-1),wing(1)];
  const flock=islands.flatMap((island,k)=>[0,1].map(i=>{
    const bird=new THREE.Group(),torso=new THREE.Mesh(body,white),bill=new THREE.Mesh(body,beak);
    torso.scale.set(.13,.12,.34);bill.scale.set(.065,.05,.15);bill.position.set(0,.035,-.29);
    const pair=wings.map(g=>new THREE.Mesh(g,[white,ink]));
    bird.add(torso,bill,...pair);scene.add(bird);
    return {bird,pair,island,phase:k*2.7+i*1.3,radius:island.r*(.74+i*.23),altitude:island.r*(.72+i*.2)};
  }));
  return time=>{
    for(const {bird,pair,island,phase,radius,altitude} of flock){
      const a=time*.19+phase,bank=.16*Math.sin(a);
      bird.position.set(island.x+Math.cos(a)*radius,altitude+Math.sin(a*2)*.46,island.z+Math.sin(a)*radius*.8);
      bird.rotation.set(0,Math.atan2(Math.sin(a),-Math.cos(a)*.8),bank,'YXZ');
      const flap=.06+Math.sin(time*6+phase)*.24*Math.max(0,Math.sin(time*.78+phase));
      pair[0].rotation.z=-flap;pair[1].rotation.z=flap;
    }
  };
}
