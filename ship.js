import {
  computeCreasedNormals,
  createBrassMaterial,
  createCanvasSailMaterial,
  createPaintedWoodMaterial
} from './materials.js';

// Chibi Sea-of-Thieves style three-masted toy galleon ("The Sunward").
// Forward is -Z, waterline is y=0, deck around y=1.66 to align capstan, cannons and harpoons.
export function makeShip(THREE) {
  const ship = new THREE.Group();
  ship.name = 'The Sunward';

  const palette = new Map();
  const shade = color => {
    if (!palette.has(color)) palette.set(color, new THREE.Color(color));
    return palette.get(color);
  };

  function createLayer(withMorph = false) {
    return {
      positions: [],
      colors: [],
      windWeights: [],
      gathered: [],
      faceInks: [],
      withMorph
    };
  }

  const woodLayer = createLayer(false);
  const brassLayer = createLayer(false);
  const sailLayer = createLayer(true);

  let windAt = () => 0;
  let gatherPoint = p => p;
  const up = new THREE.Vector3(0, 1, 0);
  const identity = new THREE.Quaternion();

  function addTri(layer, a, b, c, ink) {
    layer.faceInks.push(ink);
    layer.positions.push(...a, ...b, ...c);
    if (layer.withMorph) {
      layer.gathered.push(...gatherPoint(a), ...gatherPoint(b), ...gatherPoint(c));
      layer.windWeights.push(windAt(a), windAt(b), windAt(c));
    }
    const col = shade(ink);
    for (let i = 0; i < 3; i++) layer.colors.push(col.r, col.g, col.b);
  }

  function addQuad(layer, a, b, c, d, ink) {
    addTri(layer, a, b, c, ink);
    addTri(layer, a, c, d, ink);
  }

  function addPrimitive(layer, geometry, position, rotation, ink) {
    geometry.applyQuaternion(rotation);
    geometry.translate(...position);
    const attribute = geometry.getAttribute('position');
    const index = geometry.getIndex();
    const point = i => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)];
    const count = index?.count ?? attribute.count;
    for (let i = 0; i < count; i += 3) {
      const i0 = index ? index.getX(i) : i;
      const i1 = index ? index.getX(i + 1) : i + 1;
      const i2 = index ? index.getX(i + 2) : i + 2;
      addTri(layer, point(i0), point(i1), point(i2), ink);
    }
    geometry.dispose();
  }

  function beam(layer, a, b, base, top, ink, sides = 10) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const dir = end.clone().sub(start);
    const len = dir.length();
    if (len < 1e-4) return;
    const geometry = new THREE.CylinderGeometry(top, base, len, sides);
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
    addPrimitive(layer, geometry, start.lerp(end, 0.5).toArray(), rotation, ink);
  }

  function box(layer, x, y, z, w, h, d, ink) {
    addPrimitive(layer, new THREE.BoxGeometry(w, h, d), [x, y, z], identity, ink);
  }

  function rope(a, b, r = 0.022) {
    beam(woodLayer, a, b, r, r, '#5a3f32', 5);
  }

  // Warm chibi pirate palette (keeps livery key tokens #187677, #ffbd5e, #a52d38..#bd3a44)
  const brown = '#5d3a2c';
  const timber = '#8f5536';
  const dark = '#3b2e2c';
  const gold = '#ffbd5e';
  const brass = '#f3b754';
  const teal = '#187677';

  // Plumper, cuter cartoon hull cross-sections with lifted bow and chunky stern
  const sections = [
    [-5.45, 0.06, 2.34],
    [-4.65, 1.04, 1.98],
    [-3.65, 1.66, 1.76],
    [-2.0,  2.06, 1.68],
    [0.35,  2.14, 1.66],
    [2.2,   2.04, 1.80],
    [3.6,   1.78, 2.12],
    [4.52,  1.56, 2.32]
  ];

  const ring = (s, side, width, height) => [side * s[1] * width, height, s[0]];
  const deckInk = ['#c68652', '#be7d4a', '#cf905a', '#c1804d'];

  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i];
    const b = sections[i + 1];
    const bands = s => [
      [0.14, -0.88],
      [0.64, -0.48],
      [0.95, 0.16],
      [1.02, 0.62],
      [1.055, 0.74],
      [1.02, 0.85],
      [1.02, s[2] - 0.34],
      [1.035, s[2] - 0.19],
      [1.035, s[2] - 0.10],
      [1.015, s[2] + 0.02]
    ];
    const stripInk = [
      '#463136',
      '#7f4631',
      i % 2 ? '#b8683e' : '#ad5e37',
      gold,
      '#6d3d2f',
      i % 2 ? '#985035' : '#a75839',
      teal,
      gold,
      '#6b3c2c'
    ];
    const stripLayer = [
      woodLayer, woodLayer, woodLayer, brassLayer, woodLayer, woodLayer, woodLayer, brassLayer, woodLayer
    ];

    for (const side of [-1, 1]) {
      const aa = bands(a);
      const bb = bands(b);
      for (let j = 0; j < stripInk.length; j++) {
        addQuad(
          stripLayer[j],
          ring(a, side, ...aa[j]),
          ring(b, side, ...bb[j]),
          ring(b, side, ...bb[j + 1]),
          ring(a, side, ...aa[j + 1]),
          stripInk[j]
        );
      }
      // Chunky gold rail + wooden balusters
      beam(brassLayer, ring(a, side, 1.01, a[2] + 0.21), ring(b, side, 1.01, b[2] + 0.21), 0.058, 0.058, gold, 8);
      beam(woodLayer, ring(a, side, 1.01, a[2]), ring(a, side, 1.01, a[2] + 0.21), 0.05, 0.05, brown, 6);
    }

    // Warm sunlit deck planks
    for (let j = 0; j < 8; j++) {
      const p = (s, n) => [(n / 4 - 1) * s[1], s[2] - 0.04, s[0]];
      addQuad(woodLayer, p(a, j), p(a, j + 1), p(b, j + 1), p(b, j), deckInk[(i + j) % 4]);
    }
  }

  // Squared-off cute transom
  const stern = sections.at(-1);
  const sternBands = [
    [-0.72, 0.48],
    [0.14, 1.44],
    [0.74, 1.56],
    [1.30, 1.58],
    [2.16, 1.56],
    [2.32, 1.54]
  ];
  for (let i = 0; i < sternBands.length - 1; i++) {
    const [y, w] = sternBands[i];
    const [h, v] = sternBands[i + 1];
    addQuad(woodLayer, [-w, y, stern[0]], [w, y, stern[0]], [v, h, stern[0]], [-v, h, stern[0]], i === 3 ? teal : brown);
  }

  // Separate glowing amber glass group (windows + stern lanterns)
  const glowGroup = new THREE.Group();
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffa732,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.05
  });
  function glowBox(x, y, z, w, h, d) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glowMat);
    m.position.set(x, y, z);
    glowGroup.add(m);
  }

  // Stern gallery brass frames + warm glowing glass panes
  for (const x of [-0.98, -0.49, 0, 0.49, 0.98]) {
    box(brassLayer, x, 1.72, 4.55, 0.40, 0.54, 0.09, brass);
    glowBox(x, 1.72, 4.60, 0.30, 0.40, 0.04);
    box(woodLayer, x, 1.72, 4.62, 0.036, 0.42, 0.025, brown);
    box(woodLayer, x, 1.76, 4.62, 0.32, 0.038, 0.025, brown);
  }
  for (const y of [1.26, 2.13, 2.38]) {
    box(brassLayer, 0, y, 4.56, 2.94, 0.12, 0.20, brass);
  }

  // Raised chibi captain's cabin with rounded teal tiled roof & glowing amber windows
  box(woodLayer, 0, 2.66, 3.98, 2.48, 1.02, 1.20, '#22656d');
  for (const x of [-0.84, -0.28, 0.28, 0.84]) {
    box(woodLayer, x, 2.68, 4.60, 0.48, 0.72, 0.12, '#5c3c31');
    glowBox(x, 2.68, 4.67, 0.35, 0.54, 0.05);
    box(woodLayer, x, 2.73, 4.70, 0.36, 0.044, 0.028, '#8d5636');
    box(woodLayer, x, 2.68, 4.70, 0.044, 0.55, 0.028, '#8d5636');
  }

  // Curved shingled roof with shiny brass fascia trim
  for (let j = 0; j < 8; j++) {
    const xa = -1.58 + j * 0.395;
    const xb = xa + 0.395;
    const roof = (x, z) => [x, 3.08 + 0.44 * Math.cos((x / 1.58) * (Math.PI / 2)), z];
    const roofCol = ['#266d78', '#2e8490', '#3896a3'][j % 3];
    addQuad(woodLayer, roof(xa, 3.24), roof(xb, 3.24), roof(xb, 4.86), roof(xa, 4.86), roofCol);
    beam(brassLayer, roof(xa, 4.88), roof(xb, 4.88), 0.085, 0.085, brass, 8);
    beam(brassLayer, roof(xa, 3.23), roof(xb, 3.23), 0.07, 0.07, brass, 8);
  }

  // Cabin side porthole windows
  for (const side of [-1, 1]) {
    const x = side * 1.25;
    box(brassLayer, x, 2.68, 3.98, 0.08, 0.64, 0.70, brass);
    glowBox(x + side * 0.045, 2.68, 3.98, 0.05, 0.46, 0.52);
    box(woodLayer, x + side * 0.08, 2.68, 3.98, 0.04, 0.48, 0.055, timber);
  }

  // Cute stern hanging brass lanterns with real glow + warm point light
  for (const side of [-1, 1]) {
    const x = side * 1.62;
    beam(woodLayer, [x, 2.30, 4.38], [x, 3.02, 4.38], 0.05, 0.04, dark, 6);
    beam(woodLayer, [x, 2.94, 4.38], [x, 2.94, 4.70], 0.045, 0.038, dark, 6);
    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.28, 8), glowMat);
    lanternGlass.position.set(x, 2.66, 4.68);
    glowGroup.add(lanternGlass);
    beam(brassLayer, [x, 2.80, 4.68], [x, 2.94, 4.68], 0.19, 0.045, brass, 8);
    beam(brassLayer, [x, 2.48, 4.68], [x, 2.53, 4.68], 0.09, 0.16, brass, 8);
  }

  const sternLight = new THREE.PointLight(0xffb858, 2.0, 9.5, 1.8);
  sternLight.position.set(0, 2.95, 5.15);
  glowGroup.add(sternLight);

  // Helm pedestal between mainmast and mizzen
  const helmZ = 0.56;
  const axleHeight = 2.87;
  box(woodLayer, 0.26, 1.76, helmZ, 0.58, 0.20, 0.58, brown);
  beam(woodLayer, [0.26, 1.78, helmZ], [0.26, axleHeight + 0.04, helmZ], 0.19, 0.14, timber, 10);
  beam(brassLayer, [0.26, axleHeight, helmZ], [0.26, axleHeight, helmZ + 0.24], 0.12, 0.12, brass, 10);

  // Chunky bowsprit + adorable golden Chibi Seahorse figurehead (smooth spheres)
  const foot = [0, 2.04, -4.64];
  const tip = [0, 3.68, -6.92];
  beam(woodLayer, foot, tip, 0.14, 0.055, timber, 10);
  beam(brassLayer, [0, 2.66, -5.52], [0, 2.75, -5.65], 0.13, 0.13, brass, 10);

  const figurehead = new THREE.Group();
  const goldSculpt = new THREE.MeshStandardMaterial({ color: 0xffc65c, metalness: 0.76, roughness: 0.26 });
  const bellySculpt = new THREE.MeshStandardMaterial({ color: 0xffeaa6, metalness: 0.58, roughness: 0.34 });
  const eyeDark = new THREE.MeshStandardMaterial({ color: 0x241d29, roughness: 0.2 });
  const eyeSpark = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const unitSphere = new THREE.SphereGeometry(1, 14, 10);

  function sculptBlob(x, y, z, rx, ry, rz, mat) {
    const m = new THREE.Mesh(unitSphere, mat);
    m.position.set(x, y, z);
    m.scale.set(rx, ry, rz);
    m.castShadow = true;
    figurehead.add(m);
  }
  sculptBlob(0, 2.08, -5.24, 0.25, 0.52, 0.46, goldSculpt); // chest
  sculptBlob(0, 2.46, -5.44, 0.20, 0.28, 0.24, bellySculpt); // belly highlight
  sculptBlob(0, 2.86, -5.66, 0.30, 0.32, 0.35, goldSculpt); // cute round head
  sculptBlob(0, 2.74, -6.02, 0.16, 0.14, 0.26, goldSculpt); // snout
  sculptBlob(0, 3.16, -5.50, 0.11, 0.18, 0.16, bellySculpt); // crown crest
  for (const side of [-1, 1]) {
    sculptBlob(side * 0.23, 2.94, -5.78, 0.075, 0.085, 0.07, eyeDark);
    sculptBlob(side * 0.275, 2.97, -5.82, 0.025, 0.025, 0.025, eyeSpark);
    sculptBlob(side * 0.26, 2.66, -5.30, 0.14, 0.22, 0.08, bellySculpt); // cute little ear/fin
  }

  // Billowing smooth cartoon sails with higher tessellation and lively pirate stripes
  function sail(z, top, width, height, yaw, mark = false) {
    const at = (u, v, offset = 0) => {
      const half = width * 0.5 * (1 + 0.08 * Math.sin(v * Math.PI) - 0.10 * v);
      const x = u * half;
      const belly = 0.14 + 0.78 * Math.sin(Math.PI * v) * (1 - 0.40 * u * u) + 0.22 * (1 - u * u);
      const zz = -belly + offset;
      return [
        x * Math.cos(yaw) + zz * Math.sin(yaw),
        top - height * v + 0.36 * u * u * v + 0.05 * u + 0.06 * Math.cos(u * Math.PI * 3) * v,
        z + zz * Math.cos(yaw) - x * Math.sin(yaw)
      ];
    };

    windAt = p => Math.min(1, Math.max(0, (top - p[1]) / height)) * 1.35;
    const fold = ([x, y, depth]) => {
      const drop = Math.max(0, top - y);
      const pleat = Math.cos((drop / height) * Math.PI * 4);
      const yardZ = z - x * Math.tan(yaw);
      return [x, top - 0.10 - drop * 0.12 + 0.06 * pleat, yardZ + (depth - yardZ) * 0.24 + 0.09 * pleat];
    };
    gatherPoint = fold;

    const cream = ['#fff5dc', '#ffebc5', '#fff1d0', '#fff7e4'];
    const red = ['#a52d38', '#bd3d48', '#a72b36', '#bd3a44'];
    const inks = mark
      ? [cream[0], red[1], red[2], red[3], red[1], red[2], red[0], cream[0]]
      : [red[0], red[1], cream[0], cream[1], red[1], red[2], cream[1], cream[2]];

    const vSteps = 6;
    for (let i = 0; i < 8; i++) {
      const u = i / 4 - 1;
      const next = (i + 1) / 4 - 1;
      for (let j = 0; j < vSteps; j++) {
        const v = j / vSteps;
        const n = (j + 1) / vSteps;
        addQuad(sailLayer, at(u, v), at(next, v), at(next, n), at(u, n), inks[i]);
      }
      // Golden hem trim on both sides
      addQuad(sailLayer, at(u, 0.90, 0.012), at(next, 0.90, 0.012), at(next, 0.955, 0.012), at(u, 0.955, 0.012), '#f2bc60');
      addQuad(sailLayer, at(u, 0.90, -0.012), at(next, 0.90, -0.012), at(next, 0.955, -0.012), at(u, 0.955, -0.012), '#f2bc60');
    }

    if (mark) {
      // Crisp golden compass rose emblem painted on both faces of the mainsail
      for (const offset of [-0.075, 0.075]) {
        for (let k = 0; k < 16; k++) {
          const point = j => {
            const angle = (j * Math.PI) / 8;
            const radius = j % 2 ? 0.17 : (j % 4 === 0 ? 0.54 : 0.35);
            return at(Math.sin(angle) * radius, 0.48 - Math.cos(angle) * radius * 0.72, offset);
          };
          addTri(sailLayer, at(0, 0.48, offset), point(k), point(k + 1), k % 2 ? '#ffd470' : '#fff7dc');
        }
      }
    }

    windAt = () => 0;
    gatherPoint = p => p;
    const l = at(-1, 0);
    const r = at(1, 0);
    beam(woodLayer, l, r, 0.075, 0.075, timber, 8);
    // Brass yardarm end caps
    const dirL = new THREE.Vector3(...l).sub(new THREE.Vector3(...r)).normalize();
    beam(brassLayer, l, [l[0] + dirL.x * 0.18, l[1] + dirL.y * 0.18, l[2] + dirL.z * 0.18], 0.08, 0.04, brass, 8);
    beam(brassLayer, r, [r[0] - dirL.x * 0.18, r[1] - dirL.y * 0.18, r[2] - dirL.z * 0.18], 0.08, 0.04, brass, 8);

    for (const u of [-1, 1]) {
      rope(at(u, 0), [0, top + 0.64, z]);
      const corner = at(u, 1);
      gatherPoint = p => (Math.hypot(...p.map((v, i) => v - corner[i])) < 0.05 ? fold(p) : p);
      rope(corner, [u * 1.46, 1.72, z + 0.82], 0.016);
      gatherPoint = p => p;
    }
  }

  // Three masts with cute crow's nests, shrouds, billowing sails and streaming pennants
  const masts = [
    { z: -2.63, h: 7.05, w: 4.35, yaw: -0.16 },
    { z: 0.05,  h: 8.45, w: 5.35, yaw: -0.25 },
    { z: 2.30,  h: 6.25, w: 3.65, yaw: -0.35 }
  ];

  for (const [i, m] of masts.entries()) {
    const { z, h, w, yaw } = m;
    beam(woodLayer, [0, 1.5, z], [0, h + 0.78, z], 0.145, 0.055, timber, 10);
    for (const side of [-1, 1]) {
      const high = [0, h - 0.86, z];
      const a = [side * 1.42, 1.78, z - 0.45];
      const b = [side * 1.50, 1.78, z + 0.63];
      rope(high, a);
      rope(high, b);
      const lerp = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);
      for (let q = 1; q <= 9; q++) {
        const t = q / 12;
        rope(lerp(a, high, t), lerp(b, high, t), 0.014);
      }
    }
    // Chunky crow's nest basket with brass rim
    beam(woodLayer, [0, h - 1.02, z], [0, h - 0.72, z], 0.22, 0.37, brown, 10);
    beam(brassLayer, [0, h - 0.76, z], [0, h - 0.70, z], 0.39, 0.39, gold, 10);

    sail(z - 0.12, h - 2.15, w, i === 1 ? 2.70 : 2.00, yaw, i === 1);
    sail(z - 0.08, h - 0.54, w * 0.72, i === 1 ? 1.48 : 1.32, yaw + 0.04);

    // Lively swallowtail pennants on sailLayer so they flutter in the breeze
    const a = [0, h + 0.74, z];
    const b = [0, h + 0.16, z];
    const c = [0.46, h + 0.68, z + 0.68];
    const d = [0.46, h + 0.24, z + 0.68];
    const e = [0.88, h + 0.66, z + 1.44];
    const f = [0.88, h + 0.30, z + 1.42];
    const notch = [0.60, h + 0.47, z + 0.90];
    windAt = p => 2.9 * (p[2] - z);
    addQuad(sailLayer, a, b, d, c, i === 1 ? '#bd3d48' : teal);
    addTri(sailLayer, c, d, notch, i === 1 ? '#a52d38' : teal);
    addTri(sailLayer, c, notch, e, i === 1 ? '#a52d38' : teal);
    addTri(sailLayer, d, f, notch, i === 1 ? '#a52d38' : teal);
    windAt = () => 0;
  }

  // Forestay & backstays
  rope(tip, [0, 7.42, -2.63], 0.026);
  rope([0, 7.42, -2.63], [0, 8.78, 0.05], 0.024);
  rope([0, 8.78, 0.05], [0, 6.72, 2.30], 0.024);
  rope([0, 6.72, 2.30], [0, 2.45, 4.48], 0.025);

  // Cute curved triangular jib (headsail)
  gatherPoint = ([x, y, z]) => [x * 0.14, 3.68 + (z + 6.66) * 0.92 + (y - 3.68 - (z + 6.66) * 0.92) * 0.09, z];
  windAt = p => Math.max(0, 1 - Math.abs(p[1] - 4.8) / 2.2) * 0.9;
  addTri(sailLayer, [0, 3.68, -6.66], [0, 6.95, -2.98], [0.36, 3.42, -3.28], '#fff0cb');
  windAt = () => 0;
  gatherPoint = p => p;

  function buildMesh(layer, material, creaseDeg = 46) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(layer.positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(layer.colors, 3));
    if (layer.withMorph) {
      geom.setAttribute('sailWind', new THREE.Float32BufferAttribute(layer.windWeights, 1));
      geom.morphAttributes.position = [new THREE.Float32BufferAttribute(layer.gathered, 3)];
    }
    computeCreasedNormals(geom, creaseDeg);
    geom.computeBoundingSphere();
    const mesh = new THREE.Mesh(geom, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { mesh, geom, layer };
  }

  const woodObj = buildMesh(woodLayer, createPaintedWoodMaterial(THREE), 46);
  const brassObj = buildMesh(brassLayer, createBrassMaterial(THREE), 50);

  const tideTime = { value: 0 };
  const sailObj = buildMesh(sailLayer, createCanvasSailMaterial(THREE, tideTime), 68);

  // Cute chunky brass-and-oak helm wheel
  const wheel = new THREE.Group();
  wheel.name = 'Helm wheel';
  wheel.position.set(0.26, axleHeight, helmZ + 0.25);
  wheel.scale.setScalar(1.32);
  const oak = new THREE.MeshStandardMaterial({ color: 0x9b5535, roughness: 0.72 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0xf4bc59, metalness: 0.62, roughness: 0.32 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xfff3d1, roughness: 0.45 });

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.076, 10, 28), oak);
  wheel.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.19, 12), bronze);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  const spoke = new THREE.CylinderGeometry(0.044, 0.056, 0.64, 8);
  const knob = new THREE.SphereGeometry(0.09, 10, 8);
  for (let i = 0; i < 8; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 4;
    const rod = new THREE.Mesh(spoke, bronze);
    rod.position.y = 0.34;
    const grip = new THREE.Mesh(knob, i === 0 ? ivory : oak);
    grip.position.y = 0.69;
    grip.scale.y = 1.32;
    arm.add(rod, grip);
    wheel.add(arm);
  }

  const allColoredLayers = [woodObj, brassObj, sailObj];

  ship.userData.update = (seconds, canvasSet = 1, steer = 0, dt = 0) => {
    tideTime.value = seconds;
    sailObj.mesh.morphTargetInfluences[0] = 1 - canvasSet;
    wheel.rotation.z = THREE.MathUtils.damp(wheel.rotation.z, steer * Math.PI * 0.67, 8, dt);
    // Warm subtle breathing lantern glow
    const flicker = 1 + 0.12 * Math.sin(seconds * 5.2) + 0.06 * Math.sin(seconds * 11.7);
    glowMat.emissiveIntensity = 1.45 * flicker;
    sternLight.intensity = 2.0 * flicker;
  };

  ship.userData.applyLivery = ({ id, colors: swaps }) => {
    for (const { geom, layer } of allColoredLayers) {
      const attr = geom.attributes.color;
      layer.faceInks.forEach((ink, i) => {
        const col = shade(swaps[ink] ?? ink);
        for (let v = i * 3; v < i * 3 + 3; v++) attr.setXYZ(v, col.r, col.g, col.b);
      });
      attr.needsUpdate = true;
    }
    ship.userData.livery = id;
  };

  ship.add(woodObj.mesh, brassObj.mesh, sailObj.mesh, figurehead, glowGroup, wheel);
  return ship;
}
