// Chibi sea gulls lazily circling each island in the sunlit sky.
export function createGulls(THREE, scene, islands) {
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide });
  const ink = new THREE.MeshStandardMaterial({ color: 0x2d4e5e, roughness: 0.65, side: THREE.DoubleSide });
  const beak = new THREE.MeshStandardMaterial({ color: 0xffa63b, roughness: 0.45 });
  const body = new THREE.SphereGeometry(1, 10, 8);

  function wing(side) {
    const geometry = new THREE.BufferGeometry();
    const points = [
      [0, 0, 0],
      [0.54, 0.21, -0.05],
      [0.44, 0.13, 0.30],
      [1.02, 0.17, 0.32]
    ];
    const vertices = [0, 1, 2, 1, 3, 2].flatMap(i => [points[i][0] * side, points[i][1], points[i][2]]);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.addGroup(0, 3, 0);
    geometry.addGroup(3, 3, 1);
    geometry.computeVertexNormals();
    return geometry;
  }

  const wings = [wing(-1), wing(1)];
  const flock = islands.flatMap((island, k) =>
    [0, 1].map(i => {
      const bird = new THREE.Group();
      const torso = new THREE.Mesh(body, white);
      const bill = new THREE.Mesh(body, beak);
      torso.scale.set(0.16, 0.15, 0.38);
      bill.scale.set(0.075, 0.055, 0.16);
      bill.position.set(0, 0.035, -0.32);
      const pair = wings.map(g => new THREE.Mesh(g, [white, ink]));
      bird.add(torso, bill, ...pair);
      scene.add(bird);
      return {
        bird,
        pair,
        island,
        phase: k * 2.7 + i * 1.3,
        radius: island.r * (0.76 + i * 0.24),
        altitude: island.r * (0.75 + i * 0.22)
      };
    })
  );

  return time => {
    for (const { bird, pair, island, phase, radius, altitude } of flock) {
      const a = time * 0.20 + phase;
      const bank = 0.18 * Math.sin(a);
      bird.position.set(
        island.x + Math.cos(a) * radius,
        altitude + Math.sin(a * 2) * 0.52,
        island.z + Math.sin(a) * radius * 0.8
      );
      bird.rotation.set(0, Math.atan2(Math.sin(a), -Math.cos(a) * 0.8), bank, 'YXZ');
      const flap = 0.08 + Math.sin(time * 6.2 + phase) * 0.26 * Math.max(0, Math.sin(time * 0.82 + phase));
      pair[0].rotation.z = -flap;
      pair[1].rotation.z = flap;
    }
  };
}
