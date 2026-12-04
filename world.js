import { createFortSkull } from './fort-skull.js';
import { createSea } from './sea.js';
import {
  computeCreasedNormals,
  createFoliageMaterial,
  createPaintedWorldMaterial
} from './materials.js';

/** Stylized Q-version Caribbean archipelago, sky dome, emissive landmarks and sea. */
export function makeWorld(THREE, scene) {
  const islands = [
    { x: -32, z: -38, r: 8.4, name: '珊瑚港' },
    { x: 4,   z: -77, r: 8.8, name: '沉船湾' },
    { x: 55,  z: 20,  r: 8.2, name: '灯塔岬' },
    { x: -71, z: 10,  r: 9.2, name: '余烬岛', facility: '皮肤仓库' },
    { x: -4,  z: 39,  r: 9.0, name: '鲸骨滩' },
    { x: 45,  z: -52, r: 8.0, name: '星盘屿' },
    { x: -74, z: -66, r: 8.3, name: '风笛洲' },
    { x: 79,  z: -15, r: 8.6, name: '盐晶岛' }
  ];

  let seed = 72683;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const range = (a, b) => a + random() * (b - a);
  const tau = Math.PI * 2;
  const plus = (a, b) => a.map((v, i) => v + b[i]);
  const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);

  const positions = [];
  const colors = [];
  const joints = new Map();

  // Separate scene-space FX / emissive / foliage accents (world scale is 2x local coordinates)
  const accents = new THREE.Group();
  const glowMaterials = [];
  const crystalMaterials = [];
  let beaconBeam = null;

  function recordJoint(name, start, x, y, z, axis) {
    joints.set(name, { start, end: positions.length, pivot: new THREE.Vector3(x * 2, y * 2, z * 2), axis });
  }

  function tri(a, b, c, tint, shade = 1) {
    positions.push(...a, ...b, ...c);
    const col = new THREE.Color(tint).multiplyScalar(shade);
    for (let i = 0; i < 3; i++) colors.push(col.r, col.g, col.b);
  }

  function quad(a, b, c, d, tint, shade = 1) {
    tri(a, b, c, tint, shade);
    tri(a, c, d, tint, shade);
  }

  function join(bottom, top, tint, variation = 0.05) {
    bottom.forEach((v, i) => {
      const j = (i + 1) % bottom.length;
      quad(v, top[i], top[j], bottom[j], tint, range(1 - variation, 1 + variation));
    });
  }

  function flatRing(x, y, z, rx, rz, n, spin = 0) {
    return Array.from({ length: n }, (_, i) => [
      x + Math.cos(spin + (tau * i) / n) * rx,
      y,
      z + Math.sin(spin + (tau * i) / n) * rz
    ]);
  }

  function ringPole(a, b, ra, rb, tint, n = 9) {
    const av = new THREE.Vector3(...a);
    const bv = new THREE.Vector3(...b);
    const axis = bv.clone().sub(av).normalize();
    const u = new THREE.Vector3()
      .crossVectors(axis, Math.abs(axis.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0))
      .normalize();
    const v = new THREE.Vector3().crossVectors(u, axis).normalize();
    const ring = (p, r) =>
      Array.from({ length: n }, (_, i) =>
        p.clone()
          .addScaledVector(u, r * Math.cos((i * tau) / n))
          .addScaledVector(v, r * Math.sin((i * tau) / n))
          .toArray()
      );
    const low = ring(av, ra);
    const high = ring(bv, rb);
    join(low, high, tint, 0.04);
    high.forEach((p, i) => tri(p, b, high[(i + 1) % n], tint));
  }

  function block(x, y, z, w, h, d, tint, yaw = 0) {
    const local = (a, b, c) => [
      x + a * Math.cos(yaw) - c * Math.sin(yaw),
      y + b,
      z + a * Math.sin(yaw) + c * Math.cos(yaw)
    ];
    const corners = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2]
    ];
    const low = corners.map(([a, c]) => local(a, 0, c));
    const high = corners.map(([a, c]) => local(a, h, c));
    join(low, high, tint, 0.03);
    quad(high[3], high[2], high[1], high[0], tint);
  }

  // Soft chunky cartoon boulders instead of jagged dark spikes
  function crag(x, y, z, rx, h, rz, tint, tilt = 0.16) {
    const n = Math.floor(range(6, 9));
    const a = range(0, tau);
    const radial = Array.from({ length: n }, () => range(0.82, 1.14));
    let last;
    for (const [height, scale, off] of [
      [0, 0.86, 0],
      [0.32, 1.0, 0.04],
      [0.78, 0.78, 0.12],
      [1, 0.42, 0.18]
    ]) {
      const ring = radial.map((r, i) => [
        x + rx * (Math.cos(a + (tau * i) / n) * r * scale + off * tilt),
        y + h * height + range(0, 0.04 * h),
        z + rz * Math.sin(a + (tau * i) / n) * r * scale
      ]);
      if (last) join(last, ring, tint, 0.08);
      last = ring;
    }
    last.forEach((p, i) => tri(p, [x + tilt * rx * 0.18, y + h * 1.06, z], last[(i + 1) % n], tint, 1.08));
  }

  // Cute round chibi puff-bushes (smooth spheres with sunlit painterly foliage shader!)
  const bushGeo = new THREE.SphereGeometry(1, 16, 12);
  const bushMats = [0x46b35d, 0x5bc666, 0x77d260, 0x37a05d].map(hex => createFoliageMaterial(THREE, hex));
  const coconutGeo = new THREE.SphereGeometry(0.32, 8, 6);
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x6b4328, roughness: 0.75 });

  function addBush(lx, ly, lz, radius, matIndex) {
    const m = new THREE.Mesh(bushGeo, bushMats[matIndex % bushMats.length]);
    m.position.set(lx * 2, (ly + radius * 0.55) * 2, lz * 2);
    m.scale.set(radius * 2.1, radius * 1.65, radius * 1.95);
    m.castShadow = true;
    m.receiveShadow = true;
    accents.add(m);
  }

  function palm(x, y, z, h, a) {
    const lean = h * range(0.22, 0.42);
    const point = t => [x + Math.cos(a) * lean * t * t, y + h * t, z + Math.sin(a) * lean * t * t];
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const s = (i + 1) / 7;
      ringPole(point(t), point(s), h * (0.048 - 0.019 * t), h * (0.043 - 0.019 * s), i % 2 ? '#a97442' : '#be8a54', 8);
    }
    const head = point(1);
    // Cute cluster of 3 coconuts tucked beneath the fronds
    for (let c = 0; c < 3; c++) {
      const ca = a + (c * tau) / 3;
      const nut = new THREE.Mesh(coconutGeo, coconutMat);
      nut.position.set((head[0] + Math.cos(ca) * 0.24) * 2, (head[1] - 0.22) * 2, (head[2] + Math.sin(ca) * 0.24) * 2);
      nut.castShadow = true;
      accents.add(nut);
    }

    for (let f = 0; f < 10; f++) {
      const angle = (f * tau) / 10 + range(-0.12, 0.12);
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      const length = h * range(0.52, 0.84);
      const lift = h * range(0.14, 0.28);
      const droop = h * range(0.14, 0.30);
      const color = ['#2ab573', '#49c25b', '#7ad156', '#3ac26d', '#22a66e'][f % 5];
      const at = (t, side) => {
        const width = Math.pow(Math.sin(Math.PI * t), 0.7) * length * 0.17 * side;
        return [
          head[0] + dx * length * t - dz * width,
          head[1] + Math.sin(Math.PI * t) * lift - droop * t * t - Math.abs(width) * 0.35,
          head[2] + dz * length * t + dx * width
        ];
      };
      for (let j = 0; j < 6; j++) {
        const t = j / 6;
        const s = (j + 1) / 6;
        for (const side of [-1, 1]) {
          const notch = j === 2 || j === 4 ? 0.58 : 0.98;
          quad(at(t, 0), at(s, 0), at(s, side * notch), at(t, side), color, side < 0 ? 0.90 : 1.08);
        }
      }
    }
  }

  function islandBase(cx, cz, r) {
    const n = 28;
    const spin = range(0, 1);
    const rad = Array.from({ length: n }, () => range(0.91, 1.11));
    const ring = (s, y) =>
      rad.map((v, i) => [
        cx + Math.cos(spin + (tau * i) / n) * r * v * s,
        y + range(-0.04, 0.04),
        cz + Math.sin(spin + (tau * i) / n) * r * v * s * 0.82
      ]);
    const reef = ring(1.07, -0.28);
    const beach = ring(1.0, 0.28);
    const sand = ring(0.80, 1.08);
    const grass = ring(0.70, 1.44);
    const middle = ring(0.36, 1.74);

    // Bright sunny Caribbean cream sand & fresh spring grass
    join(reef, beach, '#f3d997', 0.03);
    join(beach, sand, '#ffe6a3', 0.03);
    join(sand, grass, '#a8d465', 0.04);
    join(grass, middle, '#6ac460', 0.05);
    middle.forEach((p, i) => tri(p, [cx, 1.78, cz], middle[(i + 1) % n], '#5fba5a', range(0.97, 1.04)));
  }

  function flagLine(a, b, sag, pennants) {
    const sample = t => plus(mix(a, b, t), [0, -sag * 4 * t * (1 - t), 0]);
    let prev = a;
    for (let i = 1; i <= 8; i++) {
      const end = sample(i / 8);
      ringPole(prev, end, 0.042, 0.042, '#5e4332', 4);
      prev = end;
    }
    const cloth = ['#ffd15c', '#ee5c4e', '#2ec4b6', '#fff4cf'];
    for (let i = 0; i < pennants; i++) {
      const t = (i + 0.55) / pennants;
      const left = sample(t - 0.28 / pennants);
      const right = sample(t + 0.28 / pennants);
      const tip = plus(sample(t), [0.09, -0.62, 0.09]);
      tri(left, right, tip, cloth[i % cloth.length]);
    }
  }

  function barrel(x, y, z, s) {
    const profile = [
      [0, 0.37],
      [0.10, 0.44],
      [0.53, 0.50],
      [1.00, 0.44],
      [1.11, 0.37]
    ];
    profile.slice(1).forEach(([h, r], i) => {
      const [lh, lr] = profile[i];
      ringPole([x, y + s * lh, z], [x, y + s * h, z], s * lr, s * r, '#b5723f', 10);
    });
    for (const h of [0.19, 0.83]) {
      ringPole([x, y + s * h, z], [x, y + s * (h + 0.10), z], s * 0.47, s * 0.475, '#4c605c', 10);
    }
  }

  function treasure(x, y, z, s) {
    block(x, y, z, 1.62 * s, 0.66 * s, 1.02 * s, '#9c5634');
    for (const [h, rx] of [
      [0.65, 1.62],
      [0.78, 1.52]
    ]) {
      block(x, y + h * s, z, rx * s, 0.15 * s, (h < 0.7 ? 0.96 : 0.72) * s, '#b66c3a');
    }
    for (const dx of [-0.54, 0.54]) {
      block(x + dx * s, y + 0.045 * s, z, 0.13 * s, 0.64 * s, 1.05 * s, '#f2b94e');
      block(x + dx * s, y + 0.67 * s, z, 0.13 * s, 0.16 * s, 0.99 * s, '#ffd068');
      block(x + dx * s, y + 0.83 * s, z, 0.13 * s, 0.11 * s, 0.72 * s, '#ffd068');
    }
    block(x, y + 0.44 * s, z + 0.52 * s, 0.30 * s, 0.28 * s, 0.07 * s, '#ffe07c');
  }

  function coral(x, z, s, heading) {
    const p = (a, b, c) => [
      x + s * (a * Math.cos(heading) - c * Math.sin(heading)),
      s * b - 0.22,
      z + s * (a * Math.sin(heading) + c * Math.cos(heading))
    ];
    const pink = '#ff746c';
    const tip = '#ffba8a';
    const stem = (a, b, ra, rb, color) => ringPole(p(...a), p(...b), s * ra, s * rb, color, 8);
    stem([0, 0, 0], [0.08, 0.96, 0], 0.23, 0.17, pink);
    stem([0.08, 0.9, 0], [-0.09, 1.69, 0.1], 0.16, 0.10, tip);
    stem([0.03, 0.54, 0], [-0.54, 0.83, 0.0], 0.15, 0.125, pink);
    stem([-0.54, 0.83, 0], [-0.62, 1.25, 0.02], 0.125, 0.09, tip);
    stem([0.07, 0.9, 0.0], [0.56, 1.08, -0.15], 0.15, 0.125, pink);
    stem([0.56, 1.08, -0.15], [0.68, 1.53, -0.11], 0.125, 0.09, tip);
  }

  function addGlowingOrb(lx, ly, lz, radius, hex, emissiveHex, intensity = 1.6, addLight = false) {
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: emissiveHex,
      emissiveIntensity: intensity,
      roughness: 0.2
    });
    glowMaterials.push({ mat, base: intensity, phase: random() * 6.28 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 2, 12, 10), mat);
    mesh.position.set(lx * 2, ly * 2, lz * 2);
    accents.add(mesh);
    if (addLight) {
      const pt = new THREE.PointLight(emissiveHex, 2.2, 16, 1.6);
      pt.position.copy(mesh.position);
      accents.add(pt);
    }
    return mesh;
  }

  function hut(x, z) {
    const s = 1.75;
    const y = 1.4;
    const yaw = -0.36;
    const p = (a, b, c) => [
      x + s * (a * Math.cos(yaw) - c * Math.sin(yaw)),
      y + b * s,
      z + s * (a * Math.sin(yaw) + c * Math.cos(yaw))
    ];
    const timber = '#845438';
    const tile = ['#e25c42', '#f27c52', '#e96848', '#f58b5c'];
    block(x, y, z, 2.52 * s, 1.66 * s, 1.80 * s, '#fff0cc', yaw);
    for (const dx of [-1.18, 1.18]) {
      for (const dz of [-0.84, 0.84]) {
        ringPole(p(dx, -0.1, dz), p(dx, 1.68, dz), 0.10, 0.092, timber, 7);
      }
    }
    for (const side of [-1, 1]) {
      const roof = (u, v) => p(side * u * 1.70, 2.86 - 1.28 * u - 0.14 * Math.sin(u * Math.PI), v);
      for (let j = 0; j < 4; j++) {
        for (let k = 0; k < 5; k++) {
          const u = j / 4;
          const next = (j + 1) / 4 + 0.018;
          const v = -1.14 + k * 0.456;
          quad(roof(u, v), roof(u, v + 0.455), roof(next, v + 0.455), roof(next, v), tile[(j * 3 + k + (side < 0 ? 1 : 0)) % 4]);
        }
      }
    }
    tri(p(-1.55, 1.55, 1.08), p(1.55, 1.55, 1.08), p(0, 2.82, 1.08), '#df985e');
    for (const side of [-1, 1]) ringPole(p(0, 2.84, 1.11), p(side * 1.70, 1.53, 1.11), 0.09, 0.075, timber, 6);
    ringPole(p(0, 2.84, -1.16), p(0, 2.84, 1.18), 0.13, 0.13, '#d95a3d', 8);
    // Warm tavern doorway glow
    quad(p(-0.70, 0.04, 0.91), p(0.70, 0.04, 0.91), p(0.70, 1.30, 0.91), p(-0.70, 1.30, 0.91), '#31575b');
    for (const q of [-1.11, 1.11]) ringPole(p(q, -0.20, 1.93), p(q, 1.32, 1.93), 0.072, 0.068, timber, 6);
    // Bright turquoise & cream striped awning
    for (let i = 0; i < 7; i++) {
      const a = -1.17 + i * 0.334;
      const b = a + 0.334;
      const col = i % 2 ? '#fff6dc' : '#2eb5ab';
      quad(p(a, 1.58, 0.88), p(b, 1.58, 0.88), p(b, 1.20, 1.97), p(a, 1.20, 1.97), col);
      quad(p(a, 1.20, 1.97), p(b, 1.20, 1.97), p(b, 1.07, 1.98), p(a, 1.07, 1.98), col);
      tri(p(a, 1.07, 1.98), p(b, 1.07, 1.98), p((a + b) / 2, 0.98, 1.98), col);
    }
    const counter = p(0, 0.1, 1.56);
    block(counter[0], counter[1], counter[2], 2.05 * s, 0.38 * s, 0.56 * s, '#b47642', yaw);
    ringPole(p(0.05, 2.65, -0.70), p(0.05, 3.58, -0.70), 0.058, 0.048, timber, 6);
    tri(p(0.05, 3.55, -0.70), p(1.10, 3.32, -0.56), p(0.05, 3.08, -0.70), '#ffbe44');
  }

  function port(x, z) {
    hut(x + 0.55, z - 0.46);
    for (let j = 0; j < 14; j++) {
      block(x - 1.65, 0.69, z + 3.8 + j * 0.46, 2.04, 0.19, 0.43, j % 3 ? '#c2884f' : '#d69c5d', 0.035);
    }
    for (let j = 0; j < 4; j++) {
      for (const side of [-1, 1]) {
        ringPole([x - 1.65 + side * 0.97, -0.45, z + 3.8 + j * 1.96], [x - 1.65 + side * 0.97, 1.16, z + 3.8 + j * 1.96], 0.135, 0.125, '#825732');
      }
    }
    const left = [x - 2.62, 4.45, z + 7.65];
    const right = [x + 3.7, 4.68, z + 2.0];
    for (const p of [left, right]) ringPole([p[0], 0.70, p[2]], p, 0.135, 0.095, '#8b5c37', 8);
    const flagsStart = positions.length;
    flagLine(left, right, 0.76, 7);
    recordJoint('珊瑚港', flagsStart, ...left, 'x');

    // Warm glowing dockside hanging lantern
    const lp = [left[0] - 0.47, left[1] - 0.09, left[2]];
    ringPole(left, lp, 0.082, 0.077, '#755039', 6);
    ringPole(lp, plus(lp, [0, -0.34, 0]), 0.036, 0.036, '#4e4744', 6);
    ringPole(plus(lp, [0, -0.54, 0]), plus(lp, [0, -0.34, 0]), 0.35, 0.09, '#395e60', 8);
    ringPole(plus(lp, [0, -1.08, 0]), plus(lp, [0, -1.0, 0]), 0.17, 0.27, '#555455', 8);
    addGlowingOrb(lp[0], lp[1] - 0.77, lp[2], 0.26, 0xffe49c, 0xffae34, 1.85, true);

    barrel(x - 2.1, 0.88, z + 5.1, 1.04);
    barrel(x - 1.48, 0.88, z + 4.25, 0.81);
    treasure(x - 1.41, 0.88, z + 8.65, 0.72);
    coral(x + 4.8, z + 5.3, 1.38, -0.55);
    coral(x + 5.6, z + 4.8, 0.80, 0.40);
  }

  function createVolumetricBeam() {
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        color: { value: new THREE.Color(0xffe594) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 color;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          // Soft fade along beam length and smooth edge falloff
          float along = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.75);
          float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.35);
          float alpha = along * edge * 0.42;
          gl_FragColor = vec4(color, alpha);
        }
      `
    });

    const group = new THREE.Group();
    for (const dir of [-1, 1]) {
      const cone = new THREE.ConeGeometry(4.2, 26, 24, 1, true);
      cone.rotateZ(dir * Math.PI * 0.5);
      cone.translate(dir * 13, 0, 0);
      group.add(new THREE.Mesh(cone, beamMat));
    }
    return group;
  }

  function lighthouse(x, z) {
    const shelf = (cx, y, cz, rx, rz, h) => {
      const low = flatRing(cx, y, cz, rx, rz, 12, 0.15);
      const lip = flatRing(cx, y + h * 0.74, cz, rx * 0.94, rz * 0.94, 12, 0.15);
      const crown = flatRing(cx - 0.10, y + h, cz, rx * 0.87, rz * 0.87, 12, 0.15);
      join(low, lip, '#7c9f9e', 0.07);
      join(lip, crown, '#c5be96', 0.04);
      crown.forEach((p, i) => tri(p, [cx, y + h + 0.06, cz], crown[(i + 1) % 12], '#6bc464', 1));
    };
    shelf(x, 1.0, z, 4.45, 3.65, 1.6);
    shelf(x - 0.56, 2.53, z - 0.54, 3.4, 2.86, 1.42);

    const stair = t => [
      x + Math.cos(t * 2.58 - 0.39) * (5.0 - 2.7 * t),
      1.25 + t * 2.74,
      z + Math.sin(t * 2.58 - 0.39) * (3.95 - 2.75 * t)
    ];
    for (let j = 0; j < 15; j++) {
      const t = j / 14;
      const p = stair(t);
      block(p[0], p[1], p[2], 1.04, 0.14, 0.55, j % 3 ? '#cf9b62' : '#e2ae74', -(2.58 * t - 0.39));
      if (j % 3 === 0) ringPole([p[0] + 0.52, p[1] - 0.16, p[2]], [p[0] + 0.52, p[1] + 0.68, p[2]], 0.078, 0.068, '#97633b', 6);
    }

    const towerStart = positions.length;
    const cx = x - 0.55;
    const cz = z - 0.55;
    const tower = (h0, h1, r0, r1, tint, n = 14) => ringPole([cx, h0, cz], [cx, h1, cz], r0, r1, tint, n);

    tower(3.92, 4.29, 1.62, 1.45, '#9b8f78');
    tower(4.28, 6.15, 1.41, 1.24, '#fff2d2');
    tower(6.15, 7.58, 1.24, 1.11, '#e85b48');
    tower(7.58, 9.17, 1.11, 1.00, '#fff7e0');
    tower(9.17, 9.64, 1.01, 1.12, '#ee634d');

    for (const [h, r] of [
      [5.27, 1.33],
      [8.33, 1.08]
    ]) {
      const center = [cx + r * 0.50, h, cz + r * 0.84];
      const front = [cx + r * 0.55, h, cz + r * 0.92];
      ringPole(center, front, 0.30, 0.30, '#e3b059', 10);
      ringPole(front, plus(front, [0.023, 0, 0.04]), 0.21, 0.21, '#315e69', 10);
    }

    tower(9.64, 9.85, 1.19, 1.58, '#286d71');
    tower(9.85, 10.04, 1.59, 1.56, '#337d7a');
    tower(10.04, 11.44, 0.82, 0.82, '#fff0b2', 12);

    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      const b = ((i + 1) * tau) / 8;
      const at = (ang, r, h) => [cx + Math.cos(ang) * r, h, cz + Math.sin(ang) * r];
      ringPole(at(a, 0.94, 10.04), at(a, 0.94, 11.46), 0.068, 0.06, '#3e5754', 6);
      ringPole(at(a, 1.45, 10.00), at(a, 1.45, 10.52), 0.06, 0.048, '#835d42', 6);
      ringPole(at(a, 1.45, 10.52), at(b, 1.45, 10.52), 0.056, 0.056, '#e5b557', 6);
    }

    tower(11.44, 11.62, 1.48, 1.44, '#246669', 12);
    tower(11.62, 12.56, 1.44, 0.26, '#1fa59f', 12);
    tower(12.56, 12.78, 0.28, 0.12, '#ffc655', 10);
    tower(12.72, 13.56, 0.066, 0.045, '#7c5d3c', 6);
    tri([cx, 13.54, cz], [cx + 1.38, 13.28, cz + 0.15], [cx, 12.98, cz], '#f06e48');

    // Squat chibi proportion matching anchorage camera
    for (let i = towerStart + 1; i < positions.length; i += 3) {
      positions[i] = 3.92 + (positions[i] - 3.92) * 0.69;
    }

    // Real glowing beacon core + continuously sweeping soft volumetric light beams
    const lampLocalY = 3.92 + (10.74 - 3.92) * 0.69;
    addGlowingOrb(cx, lampLocalY, cz, 0.85, 0xfff5c0, 0xffd268, 2.2, true);
    beaconBeam = createVolumetricBeam();
    beaconBeam.position.set(cx * 2, lampLocalY * 2, cz * 2);
    accents.add(beaconBeam);
  }

  function wreck(x, z) {
    const t = (a, b, c) => [x + a + 0.20 * b, b + 0.14 * a, z + c];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const a = -3.4 + i * 0.84;
        const b = a + 0.79;
        const width = q => 0.56 + 1.02 * Math.sin(((q + 3.5) / 7) * Math.PI);
        const height = range(1.45, 2.5);
        for (let k = 0; k < 3; k++) {
          quad(
            t(a, 0.15 + k * 0.41, side * width(a) * (0.69 + 0.11 * k)),
            t(b, 0.15 + k * 0.41, side * width(b) * (0.69 + 0.11 * k)),
            t(b, 0.12 + (k + 1) * 0.41, side * width(b) * (0.8 + 0.11 * k)),
            t(a, 0.12 + (k + 1) * 0.41, side * width(a) * (0.8 + 0.11 * k)),
            k % 2 ? '#a96b42' : '#7d5438'
          );
        }
        ringPole(t(a, 0.25, side * 0.74 * width(a)), t(a + 0.09, height, side * 1.1 * width(a)), 0.135, 0.08, '#624d36', 6);
      }
    }
    ringPole(t(-1.3, 0.25, 0), t(-3.35, 6.62, 0.78), 0.27, 0.12, '#916342');
    ringPole(t(-5.42, 4.75, 0.61), t(-0.40, 5.27, 0.6), 0.16, 0.12, '#8b5c3d');
    const hems = [3.18, 2.86, 3.33, 2.49, 2.84, 2.62];
    const panel = (i, top) => t(-5.21 + i * 0.90, top ? 4.77 + i * 0.083 : hems[i], top ? 0.63 : 1.04);
    const sailStart = positions.length;
    for (let i = 0; i < 5; i++) {
      const mid = t(-4.79 + i * 0.90, (hems[i] + hems[i + 1]) * 0.5 - 0.31, 1.08);
      quad(panel(i, true), panel(i + 1, true), panel(i + 1, false), panel(i, false), i % 2 ? '#f5dca8' : '#fff0c8');
      tri(panel(i, false), panel(i + 1, false), mid, '#ebd09a');
    }
    recordJoint('沉船湾', sailStart, ...t(0, 5, 0.63), 'x');
    tri(t(-3.35, 6.62, 0.78), t(-5.07, 6.55, 0.61), t(-3.17, 6.04, 0.75), '#c4584c');
  }

  function wreckIsland(x, z) {
    const axis = [0.86, 0, -0.51];
    const depth = [0.51, 0, 0.86];
    const base = [x, 1.3, z - 1.05];
    const p = (a, h, d) => [base[0] + axis[0] * a + depth[0] * d, h, base[2] + axis[2] * a + depth[2] * d];

    const inner = 2.30;
    const outer = 4.3;
    const steps = 10;
    const arch = (theta, r, d) => p(Math.cos(theta) * r, 3.73 + Math.sin(theta) * r * 0.96, d);
    for (let i = 0; i < steps; i++) {
      const a = (i * Math.PI) / steps;
      const b = ((i + 1) * Math.PI) / steps;
      const ro = outer + [0.16, -0.14, 0.12, 0.24, 0.44, 0.22, -0.10, 0.08, 0.16, 0.05][i];
      const ri = inner + (i === 2 || i === 7 ? -0.25 : 0);
      const depthCap = 1.18 + random() * 0.22;
      const front = [arch(a, ri, depthCap), arch(a, ro, depthCap - 0.18), arch(b, ro, depthCap - 0.18), arch(b, ri, depthCap)];
      const back = [arch(a, ri, -1.05), arch(a, ro, -0.90), arch(b, ro, -0.90), arch(b, ri, -1.05)];
      const tint = ['#93a6a1', '#9eb0a7', '#89a3a1', '#b0bab0'][i % 4];
      quad(...front, tint);
      quad(...back, tint, 0.86);
      for (let j = 0; j < 4; j++) {
        quad(front[j], back[j], back[(j + 1) % 4], front[(j + 1) % 4], j === 1 ? '#b2bca8' : tint, j === 3 ? 0.74 : 0.94);
      }
    }
    for (const side of [-1, 1]) {
      const rock = p(side * 3.27, 0.45, 0);
      crag(rock[0], 0.6, rock[2], 2.12, 4.12, 2.03, '#829c97');
      const tooth = p(side * 4.6, 0.4, -1.04);
      crag(tooth[0], 0.67, tooth[2], 1.03, 4.05, 1.25, '#91a8a4');
    }
    wreck(x - 1.35, z + 5.9);
    treasure(x + 3.27, 1.03, z + 4.35, 0.96);
  }

  function emberCrater(x, z) {
    const base = flatRing(x, 1.1, z, 6.0, 4.6, 14, 0.13);
    const ledge = flatRing(x - 0.4, 3.5, z - 0.3, 4.4, 3.4, 14, 0.13);
    const rim = flatRing(x - 0.9, 6.7, z - 0.65, 2.4, 1.8, 14, 0.13);
    rim.forEach((p, i) => {
      p[1] += 0.45 * Math.sin(i * 2.8);
    });
    const pool = flatRing(x - 0.9, 6.18, z - 0.65, 1.55, 1.15, 14, 0.13);

    join(base, ledge, '#6b5369', 0.05);
    join(ledge, rim, '#4b3f5b', 0.05);
    join(rim, pool, '#c95c44', 0.04);
    pool.forEach((p, i) => tri(p, [x - 0.9, 6.14, z - 0.65], pool[(i + 1) % pool.length], '#ffb845'));

    // Glowing magma pool disk + emissive lava river cascade
    const lavaMat = new THREE.MeshStandardMaterial({
      color: 0xffb847,
      emissive: 0xff5a1f,
      emissiveIntensity: 1.9,
      roughness: 0.3
    });
    glowMaterials.push({ mat: lavaMat, base: 1.9, phase: 1.2 });

    const magmaPool = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.1, 0.45, 16), lavaMat);
    magmaPool.position.set((x - 0.9) * 2, 6.22 * 2, (z - 0.65) * 2);
    magmaPool.scale.set(1.0, 1.0, 0.74);
    accents.add(magmaPool);

    const lavaLight = new THREE.PointLight(0xff6b2c, 3.4, 24, 1.5);
    lavaLight.position.set((x - 0.9) * 2, 7.6 * 2, (z - 0.65) * 2);
    accents.add(lavaLight);

    const course = [
      [x - 0.9, 6.7, z + 1.2],
      [x - 0.25, 5.4, z + 2.2],
      [x - 0.48, 3.58, z + 3.14],
      [x + 0.72, 2.5, z + 3.88],
      [x + 0.8, 1.38, z + 4.7]
    ];
    for (let i = 1; i < course.length; i++) {
      const a = course[i - 1];
      const b = course[i];
      quad(plus(a, [-0.26, 0.05, 0]), plus(a, [0.27, 0.05, 0]), plus(b, [0.27, 0.05, 0]), plus(b, [-0.26, 0.05, 0]), '#ff9c3b');
      // Glowing lava bead along the stream
      const mid = mix(a, b, 0.5);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2;
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, Math.max(0.2, len - 0.4), 4, 8), lavaMat);
      seg.position.set(mid[0] * 2, (mid[1] + 0.09) * 2, mid[2] * 2);
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      accents.add(seg);
    }

    for (let i = 0; i < 4; i++) {
      crag(x + 3 + i * 0.67, 0.85, z + 2.5 - i * 0.29, 0.60, 1.45 - i * 0.16, 0.56, '#504b63');
    }
  }

  function whaleBones(x, z) {
    for (let i = 0; i < 8; i++) {
      const px = x - 4.6 + i * 1.14;
      const scale = 0.64 + 0.42 * Math.sin((i * Math.PI) / 8);
      ringPole([px, 1.95, z], [px + 1.22, 1.97, z + 0.04], 0.32 * scale, 0.35 * scale, '#e9d3a3', 9);
      for (const side of [-1, 1]) {
        const points = [
          [0, 0],
          [1.35, 0.75],
          [2.0, 2.05],
          [1.78, 3.25],
          [1.23, 3.74]
        ];
        for (let j = 1; j < points.length; j++) {
          const point = n => [px - 0.15 * n, 1.85 + points[n][1] * scale, z + side * points[n][0] * scale];
          ringPole(point(j - 1), point(j), (0.31 - 0.05 * (j - 1)) * scale, (0.31 - 0.055 * j) * scale, '#fff7dc', 9);
        }
      }
    }
    for (const side of [-1, 1]) {
      tri([x + 4.3, 2, z], [x + 6, 2.9, z + side * 1.9], [x + 4.8, 2.17, z + side * 0.35], '#ecdab2');
    }
    treasure(x - 2, 1.3, z + 3.6, 0.78);
  }

  function starDome(x, z) {
    const center = [x, 4.55, z];
    const radius = 2.58;
    ringPole([x, 1.32, z], [x, 2.24, z], 3.75, 3.46, '#c79a6f', 14);
    ringPole([x, 2.22, z], [x, 4.55, z], 3.10, 2.84, '#2d6282', 14);
    ringPole([x, 4.36, z], [x, 4.60, z], 2.94, 2.94, '#f5c056', 14);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 8;
      const b = ((i + 1) * Math.PI) / 8;
      ringPole(
        plus(center, [0, radius * Math.sin(a), 0]),
        plus(center, [0, radius * Math.sin(b), 0]),
        radius * Math.cos(a),
        Math.max(0.06, radius * Math.cos(b)),
        ['#2c8894', '#39a3a6', '#56bab4', '#7ed0c6'][i],
        16
      );
    }
    const telescopeStart = positions.length;
    ringPole([x + 0.1, 5.7, z], [x + 3.55, 8.05, z + 0.6], 0.38, 0.64, '#dfa84c', 12);
    ringPole([x + 3.32, 7.9, z + 0.56], [x + 3.66, 8.14, z + 0.64], 0.74, 0.74, '#ffda78', 12);
    ringPole([x + 3.66, 8.14, z + 0.64], [x + 3.70, 8.17, z + 0.65], 0.54, 0.54, '#2b5d85', 12);
    recordJoint('星盘屿', telescopeStart, x + 0.1, 5.7, z, 'y');

    block(x, 2.2, z + 2.74, 0.94, 1.66, 0.34, '#24455d');
    // Glowing celestial doorway lantern
    addGlowingOrb(x, 3.35, z + 2.95, 0.25, 0x9ef6ff, 0x4ad4ff, 1.5, false);
    for (let i = 0; i < 4; i++) {
      block(x, 1.08 + i * 0.24, z + 4.78 - i * 0.43, 1.68, 0.25, 0.54, '#d8c298');
    }
  }

  function saltCrystals(x, z) {
    const specs = [
      [0, 0, 6.2, 1.45],
      [-1.9, -0.8, 3.8, 0.95],
      [2.0, 0.3, 4.6, 1.05],
      [-3.0, 2.0, 2.5, 0.72],
      [3.0, 2.0, 2.2, 0.65]
    ];
    for (const [idx, [dx, dz, h, r]] of specs.entries()) {
      const low = [x + dx, 1.1, z + dz];
      const high = [x + dx * 1.17, h, z + dz * 1.15];
      ringPole(low, high, r * 0.78, r, '#75dde2', 6);
      ringPole(high, [high[0] + dx * 0.22, h + 1.65, high[2]], r, 0.04, '#dffef7', 6);

      // Translucent shimmering crystal shell overlaid in world space
      const cMat = new THREE.MeshStandardMaterial({
        color: idx % 2 ? 0x9ef6f8 : 0x6ce3eb,
        emissive: 0x2ec7dc,
        emissiveIntensity: 0.72,
        roughness: 0.15,
        metalness: 0.12,
        transparent: true,
        opacity: 0.58
      });
      crystalMaterials.push({ mat: cMat, phase: idx * 1.1 });

      const baseV = new THREE.Vector3(low[0] * 2, low[1] * 2, low[2] * 2);
      const tipV = new THREE.Vector3((high[0] + dx * 0.22) * 2, (h + 1.65) * 2, (high[2]) * 2);
      const dir = tipV.clone().sub(baseV);
      const len = dir.length();
      const crystalMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, r * 1.95, len, 6), cMat);
      crystalMesh.position.copy(baseV).lerp(tipV, 0.5);
      crystalMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      accents.add(crystalMesh);
    }
  }

  islands.forEach((isle, k) => {
    const { x, z, r } = isle;
    islandBase(x, z, r);
    if (k === 0) port(x, z);
    if (k === 1) wreckIsland(x, z);
    if (k === 2) lighthouse(x + 0.38, z - 0.76);
    if (isle.facility) {
      emberCrater(x - 1.7, z - 1.5);
      hut(x + 2.8, z + 2.2);
      for (let j = 0; j < 11; j++) block(x + 3, 0.75, z + 3.4 + j * 0.46, 2.02, 0.17, 0.42, '#c08752');
      barrel(x + 4.0, 1.02, z + 3.7, 0.68);
      barrel(x + 4.8, 0.96, z + 3.1, 0.55);
    }
    if (k === 4) whaleBones(x, z);
    if (k === 5) starDome(x, z);
    if (k === 6) {
      ringPole([x, 1, z], [x, 6, z], 1.80, 0.98, '#cc8c5b', 12);
      ringPole([x, 6, z], [x, 7.55, z], 1.68, 0.10, '#4ca398', 12);
      const bladesStart = positions.length;
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2 + 0.34;
        const blade = (rr, w) => [x + Math.cos(a) * rr - Math.sin(a) * w, 5.3 + Math.sin(a) * rr + Math.cos(a) * w, z + 1.35];
        quad(blade(0.38, 0), blade(3.55, 0), blade(3.35, 0.90), blade(1.0, 0.65), '#fff6d6');
        ringPole(blade(0, 0), blade(3.70, 0), 0.095, 0.065, '#7c5338', 8);
      }
      recordJoint('风笛洲', bladesStart, x, 5.3, z + 1.35, 'z');
    }
    if (k === 7) saltCrystals(x, z);

    const grove =
      k === 3
        ? []
        : k === 4
          ? [[-5, -3, 4.4]]
          : k === 0
            ? [[-4, -2.0, 8.8], [-2.4, -3.7, 7.0], [4.2, -2.6, 6.4]]
            : k === 1
              ? [[-4.6, -3.0, 6.2], [-5.2, -1.1, 4.2]]
              : [[-4, -1, 6.7], [-4.1, 0.84, 4.9]];
    grove.forEach(([dx, dz, h]) => palm(x + dx, 1.20, z + dz, h, range(0, tau)));

    // Cute rounded cartoon puff-bushes instead of spiky green rocks
    const patches =
      k === 0
        ? [[-4.4, 0.40], [4.6, -1.5], [4.1, 1.5]]
        : k === 1
          ? [[-4.7, 0.1], [4.8, -2.4]]
          : [[-4, -0.6], [0.5, -4.2], [-2.8, 2.45]];
    for (const [dx, dz] of patches) {
      for (let j = 0; j < 3; j++) {
        const cx = x + dx + range(-0.85, 0.85);
        const cz = z + dz + range(-0.75, 0.75);
        addBush(cx, 1.05, cz, range(0.55, 0.92), j + k);
      }
    }

    // Coastal boulders
    for (let j = 0; j < 4; j++) {
      const a = range(0, tau);
      const rr = range(1.02, 1.18) * r;
      crag(x + Math.cos(a) * rr, -0.30, z + Math.sin(a) * rr * 0.83, range(0.55, 1.35), range(0.55, 1.25), range(0.58, 1.30), '#89a8a4');
    }
  });

  // Horizon sea-stacks framing the archipelago softly in the distance
  for (let k = 0; k < 20; k++) {
    const a = ((k + range(-0.24, 0.24)) * tau) / 20;
    const r = range(145, 228);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    for (let j = 0; j < Math.floor(range(3, 6)); j++) {
      const rx = range(3.2, 8.2);
      const h = range(4.5, 14.5) * (j === 0 ? 1.35 : 1);
      crag(x + range(-12, 12), -0.9, z + range(-7, 7), rx, h, rx * 0.78, ['#73aeb8', '#7fb5bc', '#79adb4'][j % 3]);
    }
  }

  // Central Skull Fort at the intersection of Coral-Beacon & Wreck-Whalebone bearings
  const [a, c, b, , d] = islands;
  const ux = b.x - a.x;
  const uz = b.z - a.z;
  const vx = d.x - c.x;
  const vz = d.z - c.z;
  const tCross = ((c.x - a.x) * vz - (c.z - a.z) * vx) / (ux * vz - uz * vx);
  const fort = { x: a.x + tCross * ux, z: a.z + tCross * uz, r: 5.8 };
  const fortStart = positions.length / 3;
  {
    const { x, z, r } = fort;
    crag(x, -0.7, z, r, 2.5, r * 0.84, '#5a6868');
    block(x, 1.25, z, 4.8, 2.3, 3.2, '#5a666c');
    block(x, 1.45, z + 1.64, 1.2, 1.65, 0.12, '#252f34');
    for (const dx of [-2.25, 2.25]) {
      for (const dz of [-1.4, 1.4]) {
        const cx = x + dx;
        const cz = z + dz;
        ringPole([cx, 1.1, cz], [cx, 4.6, cz], 0.98, 0.78, '#4e5d66', 10);
        ringPole([cx, 4.5, cz], [cx, 4.76, cz], 0.94, 0.94, '#7d8a85', 10);
        for (let k = 0; k < 6; k++) {
          block(cx + 0.75 * Math.cos((k * tau) / 6), 4.72, cz + 0.75 * Math.sin((k * tau) / 6), 0.32, 0.43, 0.32, '#626f70');
        }
      }
    }
    const timber = ['#6b4733', '#8b5d3d', '#73533d', '#9e754f'];
    for (let k = 0; k < 43; k++) {
      const angle = (k * tau) / 43;
      if (Math.abs(angle - Math.PI / 2) < 0.26) continue;
      const px = x + 4.75 * Math.cos(angle);
      const pz = z + 3.62 * Math.sin(angle);
      const lean = 0.15 * Math.cos(angle);
      const top = range(2.45, 3.38);
      const crown = [px + lean, top, pz + 0.13 * Math.sin(angle)];
      ringPole([px, 0.35, pz], crown, 0.30, 0.25, timber[k % 4], 7);
      ringPole(crown, [crown[0] + lean, top + 0.53, crown[2]], 0.25, 0.015, '#c29c6f', 7);
    }
    for (const side of [-1, 1]) {
      ringPole([x + side * 1.2, 0.1, z + 3.52], [x + side * 1.25, 3.85, z + 3.52], 0.32, 0.29, timber[0]);
      for (const y of [3.25, 3.47]) {
        ringPole([x + side * 1.25, y, z + 3.52], [x + side * 1.25, y + 0.12, z + 3.52], 0.32, 0.32, '#cca97a');
      }
    }
    block(x, 3.35, z + 3.52, 3.35, 0.42, 0.55, timber[1]);
    // Fort braziers glowing warm green-gold at the gate
    addGlowingOrb(x - 1.25, 4.15, z + 3.52, 0.26, 0xa8ffbe, 0x44ff85, 1.5, false);
    addGlowingOrb(x + 1.25, 4.15, z + 3.52, 0.26, 0xa8ffbe, 0x44ff85, 1.5, false);

    const tx = x - 2.8;
    const tz = z - 0.55;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        ringPole([tx + sx * 1.16, 1, tz + sz], [tx + sx * 0.79, 7.05, tz + sz * 0.70], 0.20, 0.14, timber[1]);
        ringPole([tx + sx, 3, tz + sz * 0.85], [tx - sx * 0.82, 5.8, tz + sz * 0.70], 0.09, 0.09, timber[3]);
      }
    }
    for (let k = 0; k < 8; k++) block(tx - 1.08 + k * 0.31, 5.97, tz, 0.30, 0.17, 2.16, timber[k % 4]);
    for (const side of [-1, 1]) {
      block(tx, 6.86, tz + side * 0.72, 1.85, 0.12, 0.14, timber[1]);
      block(tx + side * 0.81, 6.86, tz, 0.14, 0.12, 1.55, timber[1]);
    }
    for (let k = 0; k < 9; k++) block(tx, 2.15 + k * 0.43, tz + 1.02, 0.60, 0.10, 0.12, '#be9f74');
    for (const side of [-1, 1]) block(tx + side * 0.32, 1.95, tz + 1.02, 0.10, 4.15, 0.12, timber[0]);

    function tornFlag(px, baseY, pz, length) {
      ringPole([px, baseY, pz], [px, baseY + 2.2, pz], 0.095, 0.065, '#5b4636');
      const at = (u, v) => [px + length * u, baseY + 2.1 - 0.20 * u - v, pz + 0.23 * Math.sin(5 * u)];
      for (let k = 0; k < 6; k++) {
        const u = k / 6;
        const w = (k + 1) / 6;
        const ink = k % 2 ? '#984747' : '#7d393d';
        quad(at(u, 0), at(w, 0), at(w, 0.46), at(u, 0.46), ink);
        tri(at(u, 0.45), at(w, 0.45), at(w, 0.72 + 0.25 * (k % 2)), ink);
      }
    }
    tornFlag(tx - 0.8, 6.9, tz, 2.7);
    tornFlag(x + 2.2, 4.7, z + 1.4, 1.9);

    for (let k = 0; k < 6; k++) {
      const angle = (k * tau) / 6;
      crag(x + Math.cos(angle) * 4, -0.4, z + Math.sin(angle) * 3.4, 0.62, 1.65, 0.68, '#65757c');
    }
  }

  for (const p of [...islands, fort]) {
    p.x *= 2;
    p.z *= 2;
    p.r *= 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.scale(2, 2, 2);
  computeCreasedNormals(geometry, 42);

  // Hand-painted triplanar PBR terrain & architecture with wet shoreline sheen
  const land = new THREE.Mesh(geometry, createPaintedWorldMaterial(THREE));
  land.castShadow = true;
  land.receiveShadow = true;
  land.userData.chartVertexCount = fortStart;
  scene.add(land);
  scene.add(accents);

  // Unified bright turquoise-mist horizon matching sky dome & ocean fog
  const horizonHex = 0x9ee3f0;
  scene.fog = new THREE.Fog(horizonHex, 72, 270);
  scene.background = new THREE.Color(horizonHex);

  const skyUniforms = {
    time: { value: 0 },
    horizonColor: { value: new THREE.Color(horizonHex) }
  };

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(480, 40, 24),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vRay;
        void main() {
          vRay = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vRay;
        uniform float time;
        uniform vec3 horizonColor;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float cloud(vec2 p) {
          return noise(p) * 0.52 + noise(p * 2.05) * 0.28 + noise(p * 4.15) * 0.13 + noise(p * 8.2) * 0.07;
        }

        void main() {
          vec3 d = normalize(vRay);
          float y = max(d.y, 0.0);

          // Luminous Ghibli / Sea-of-Thieves tropical afternoon sky
          vec3 midSky = vec3(0.24, 0.67, 0.89);
          vec3 zenith = vec3(0.10, 0.44, 0.78);
          vec3 color = mix(horizonColor, midSky, smoothstep(0.0, 0.34, y));
          color = mix(color, zenith, smoothstep(0.32, 0.95, y));

          // Soft fluffy cumulus clouds slowly drifting across the dome
          vec2 p = d.xz / (y + 0.16) * 1.35 + vec2(3.1 + time * 0.012, -3.8 - time * 0.006);
          float mass = cloud(p * 0.72);
          float edge = smoothstep(0.49, 0.58, mass) * smoothstep(0.02, 0.16, y);
          float lit = smoothstep(0.45, 0.66, cloud(p * 0.72 + vec2(-0.07, 0.11)));
          vec3 cloudShadow = vec3(0.76, 0.88, 0.94);
          vec3 cloudBright = vec3(1.0, 0.985, 0.93);
          vec3 cloudColor = mix(cloudShadow, cloudBright, lit);
          color = mix(color, cloudColor, edge * 0.92);

          // Warm golden sun disc + atmospheric glow
          vec3 sunDir = normalize(vec3(-0.56, 0.48, -0.52));
          float sunDot = max(dot(d, sunDir), 0.0);
          color += vec3(0.95, 0.72, 0.36) * pow(sunDot, 10.0) * 0.32;
          color += vec3(1.0, 0.96, 0.82) * smoothstep(0.996, 0.9992, sunDot) * 0.95;

          // Keep horizon band perfectly matched to scene.fog
          color = mix(horizonColor, color, smoothstep(0.0, 0.075, y));

          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    })
  );
  sky.renderOrder = -20;
  scene.add(sky);

  const shores = [...islands, fort];
  const sea = createSea(THREE, scene, shores);
  const updateSkull = createFortSkull(THREE, scene, fort);

  function update(t, x, z, heading, speed) {
    skyUniforms.time.value = t;
    sky.position.set(x, 0, z);
    sea.update(t, x, z, heading, speed);
    updateSkull(t, x, z);

    if (beaconBeam) {
      beaconBeam.rotation.y = t * 0.42;
    }
    for (const item of glowMaterials) {
      item.mat.emissiveIntensity = item.base * (0.90 + 0.14 * Math.sin(t * 2.8 + item.phase));
    }
    for (const item of crystalMaterials) {
      item.mat.emissiveIntensity = 0.58 + 0.28 * Math.sin(t * 1.9 + item.phase);
    }
  }

  return { islands, shores, fort, land, joints, update, height: sea.height };
}
