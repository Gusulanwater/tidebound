// Smooth dockside camera showcase + stylized 3D arrival particles (no jarring CSS overlays).
export function createArrival(THREE, scene, world) {
  const position = world.land.geometry.attributes.position;
  const normals = world.land.geometry.attributes.normal;
  const vec = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const eye = new THREE.Vector3();

  const landmarkHeights = {
    '珊瑚港': 5.5,
    '沉船湾': 6.5,
    '灯塔岬': 11,
    '余烬岛': 8,
    '鲸骨滩': 5.5,
    '星盘屿': 9.5,
    '风笛洲': 8.5,
    '盐晶岛': 7.5
  };

  let shot = null;
  let active = null;

  const motions = {
    '珊瑚港': p => 0.24 * Math.sin(p * 16) * Math.sin(Math.PI * p),
    '沉船湾': p => 0.52 * Math.sin(p * 10) * Math.sin(Math.PI * p),
    '星盘屿': p => 1.35 * Math.sin(Math.PI * p),
    '风笛洲': p => Math.PI * 2 * p * p * (3 - 2 * p)
  };

  function pose(state, angle) {
    const { joint, rest, restNormals } = state;
    axis.set(0, 0, 0);
    axis[joint.axis] = 1;
    for (let k = 0; k < rest.length; k += 3) {
      vec.fromArray(rest, k).sub(joint.pivot).applyAxisAngle(axis, angle).add(joint.pivot).toArray(position.array, joint.start + k);
      vec.fromArray(restNormals, k).applyAxisAngle(axis, angle).toArray(normals.array, joint.start + k);
    }
    for (const attribute of [position, normals]) {
      attribute.addUpdateRange(joint.start, rest.length);
      attribute.needsUpdate = true;
    }
  }

  function start(island, finish, camera, focus, reduced) {
    cancel();
    shot = {
      center: new THREE.Vector3(island.x, landmarkHeights[island.name] ?? 6, island.z),
      fromEye: camera.position.clone(),
      fromAim: focus.clone(),
      reduced
    };
    const joint = world.joints.get(island.name);
    const group = new THREE.Group();
    group.position.set(island.x, 0, island.z);
    const s = { island, joint, group, start: performance.now(), finish, parts: [] };
    if (joint) {
      s.rest = position.array.slice(joint.start, joint.end);
      s.restNormals = normals.array.slice(joint.start, joint.end);
    }

    function add(geometry, color, additive = true) {
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geometry, material);
      group.add(mesh);
      s.parts.push(mesh);
      return mesh;
    }

    // Playful, soft glowing 3D arrival sparkles tailored per island
    switch (island.name) {
      case '星盘屿':
        for (let j = 0; j < 26; j++) {
          add(new THREE.SphereGeometry(0.18 + (j % 3) * 0.08, 8, 6), j % 2 ? '#ffe999' : '#8bf2ff');
        }
        break;
      case '灯塔岬':
        for (let j = 0; j < 14; j++) {
          add(new THREE.SphereGeometry(0.22 + (j % 3) * 0.07, 8, 6), '#fff1a8');
        }
        break;
      case '余烬岛':
        for (let j = 0; j < 28; j++) {
          add(new THREE.SphereGeometry(0.15 + (j % 4) * 0.06, 8, 6), j % 3 ? '#ffba52' : '#ff6b3d');
        }
        break;
      case '鲸骨滩':
        for (let j = 0; j < 18; j++) {
          add(new THREE.SphereGeometry(0.16 + (j % 3) * 0.06, 8, 6), j % 2 ? '#aefcf0' : '#ffffff');
        }
        break;
      case '盐晶岛':
        for (let j = 0; j < 22; j++) {
          add(new THREE.OctahedronGeometry(0.26 + (j % 3) * 0.08), j % 2 ? '#d8ffff' : '#6ee8f2');
        }
        break;
      default:
        for (let j = 0; j < 16; j++) {
          add(new THREE.SphereGeometry(0.15 + (j % 3) * 0.05, 8, 6), j % 2 ? '#ffe99b' : '#ffffff');
        }
        break;
    }

    scene.add(group);
    active = s;
  }

  function clearEffects() {
    if (!active) return;
    if (active.joint) pose(active, 0);
    scene.remove(active.group);
    for (const mesh of active.parts) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    active = null;
  }

  function cancel() {
    clearEffects();
    shot = null;
  }

  function frame(now, camera, focus) {
    if (!shot) return;
    const s = active;
    const elapsed = s ? Math.max(0, now - s.start) : Infinity;
    const settle = shot.reduced ? 0 : 780;
    const travel = settle ? THREE.MathUtils.smoothstep(elapsed, 0, settle) : 1;

    const range = Math.min(92, Math.max(46, 36 / camera.aspect));
    eye.set(0.24 * range, 0.56 * range, 0.78 * range).add(shot.center);
    camera.position.lerpVectors(shot.fromEye, eye, travel);
    aim.lerpVectors(shot.fromAim, shot.center, travel);
    camera.lookAt(aim);

    if (!s) return;
    const { island } = s;
    const p = THREE.MathUtils.clamp((elapsed - settle) / (shot.reduced ? 350 : 1350), 0, 1);
    const wave = Math.sin(Math.PI * p);

    if (p >= (shot.reduced ? 1 : 0.78) && s.finish) {
      const open = s.finish;
      s.finish = null;
      open();
    }
    if (p === 1) {
      clearEffects();
      return;
    }
    if (shot.reduced) {
      s.group.visible = false;
      return;
    }

    if (s.joint) pose(s, motions[island.name](p));

    s.parts.forEach((mesh, j) => {
      const angle = j * 2.39996 + p * 2.2;
      switch (island.name) {
        case '星盘屿': {
          const r = 4.5 + (j % 5) * 1.4;
          mesh.position.set(Math.cos(angle) * r, 8.5 + (j % 6) * 1.3 + wave * 3.0, Math.sin(angle) * r);
          mesh.scale.setScalar(wave * (0.65 + 0.5 * Math.sin(p * 12 + j)));
          mesh.material.opacity = wave * 0.9;
          break;
        }
        case '余烬岛': {
          const t = (p * 1.35 + j / 28) % 1;
          mesh.position.set(-5.2 + Math.cos(angle) * t * 5.2, 12.2 + t * 11, -4.3 + Math.sin(angle) * t * 5.2);
          mesh.scale.setScalar(1 - t * 0.6);
          mesh.material.opacity = wave * (1 - t);
          break;
        }
        case '盐晶岛': {
          const r = 2.6 + (j % 6) * 1.1;
          mesh.position.set(Math.cos(angle) * r, 4.5 + (j % 6) * 1.2 + wave * 2.4, Math.sin(angle) * r);
          mesh.rotation.y = p * 5 + j;
          mesh.scale.set(0.7, 1.8, 0.7).multiplyScalar(wave * (0.7 + 0.4 * Math.sin(10 * p + j)));
          mesh.material.opacity = wave * 0.85;
          break;
        }
        default: {
          const r = 4 + (j % 5) * 1.6;
          const t = (p + j / s.parts.length) % 1;
          mesh.position.set(Math.cos(angle) * r, 3.2 + t * 9.5, Math.sin(angle) * r);
          mesh.scale.setScalar(wave * (1 - t * 0.4));
          mesh.material.opacity = wave * (1 - t) * 0.8;
          break;
        }
      }
    });
  }

  return {
    start,
    cancel,
    frame,
    get locked() {
      return shot !== null;
    },
    get playing() {
      return Boolean(active?.finish);
    }
  };
}
