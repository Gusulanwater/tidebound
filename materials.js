// Procedural stylized PBR material library (Sea of Thieves / Bruno Simon hand-painted look):
// - Real PMREM tropical sky+ocean IBL environment map so metals, wood and wet sand reflect naturally
// - Angle-creased smooth normal builder to eliminate harsh faceted origami polygons
// - Triplanar painterly grain, wood planks, linen weave + sail translucency, wet shoreline sheen

/**
 * Generates an HDR-like procedural tropical sky & ocean environment map via PMREMGenerator.
 * Gives brass, wrought iron, wet beaches, crystals and satin wood genuine environmental reflections.
 */
export function buildEnvironment(THREE, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(40, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float y = d.y;
          vec3 nadir   = vec3(0.06, 0.34, 0.44);
          vec3 horizon = vec3(0.74, 0.94, 0.96);
          vec3 midSky  = vec3(0.32, 0.72, 0.95);
          vec3 zenith  = vec3(0.16, 0.48, 0.85);

          vec3 col = y < 0.0
            ? mix(horizon, nadir, smoothstep(0.0, -0.45, y))
            : mix(horizon, midSky, smoothstep(0.0, 0.38, y));
          col = mix(col, zenith, smoothstep(0.35, 0.95, y));

          // Bright warm HDR sun lobe for crisp specular reflections on brass & water
          vec3 sunDir = normalize(vec3(-0.56, 0.62, -0.46));
          float sunDot = max(dot(d, sunDir), 0.0);
          col += vec3(3.2, 2.5, 1.45) * pow(sunDot, 24.0);
          col += vec3(6.5, 5.8, 4.2) * smoothstep(0.985, 0.998, sunDot);

          // Soft warm bounce cloud lobe opposite sun
          vec3 bounceDir = normalize(vec3(0.55, 0.28, 0.60));
          col += vec3(0.55, 0.46, 0.34) * pow(max(dot(d, bounceDir), 0.0), 4.0);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    })
  );
  envScene.add(skyDome);

  const renderTarget = pmrem.fromScene(envScene, 0.035);
  skyDome.geometry.dispose();
  skyDome.material.dispose();
  pmrem.dispose();
  return renderTarget.texture;
}

/**
 * Computes angle-creased smooth normals for non-indexed triangle soups.
 * Smooths curved hulls, rounded beaches, cylindrical towers and billowing sails
 * while preserving crisp architectural corners (> creaseAngleDeg).
 */
export function computeCreasedNormals(geometry, creaseAngleDeg = 44) {
  const pos = geometry.attributes.position;
  const count = pos.count;
  const triCount = Math.floor(count / 3);
  const cosLimit = Math.cos((creaseAngleDeg * Math.PI) / 180);

  const faceNormals = new Float32Array(triCount * 3);
  const vertToFaces = new Map();

  const quant = v => Math.round(v * 200);
  const keyAt = i => `${quant(pos.getX(i))},${quant(pos.getY(i))},${quant(pos.getZ(i))}`;

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const ax = pos.getX(i0),     ay = pos.getY(i0),     az = pos.getZ(i0);
    const bx = pos.getX(i0 + 1), by = pos.getY(i0 + 1), bz = pos.getZ(i0 + 1);
    const cx = pos.getX(i0 + 2), cy = pos.getY(i0 + 2), cz = pos.getZ(i0 + 2);

    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;

    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    faceNormals[t * 3] = nx;
    faceNormals[t * 3 + 1] = ny;
    faceNormals[t * 3 + 2] = nz;

    for (let k = 0; k < 3; k++) {
      const key = keyAt(i0 + k);
      let list = vertToFaces.get(key);
      if (!list) {
        list = [];
        vertToFaces.set(key, list);
      }
      list.push(t);
    }
  }

  const normals = new Float32Array(count * 3);
  for (let t = 0; t < triCount; t++) {
    const fnx = faceNormals[t * 3];
    const fny = faceNormals[t * 3 + 1];
    const fnz = faceNormals[t * 3 + 2];

    for (let k = 0; k < 3; k++) {
      const idx = t * 3 + k;
      const neighbors = vertToFaces.get(keyAt(idx));
      let sx = 0, sy = 0, sz = 0;
      for (let n = 0; n < neighbors.length; n++) {
        const nt = neighbors[n];
        const nnx = faceNormals[nt * 3];
        const nny = faceNormals[nt * 3 + 1];
        const nnz = faceNormals[nt * 3 + 2];
        if (fnx * nnx + fny * nny + fnz * nnz >= cosLimit) {
          sx += nnx;
          sy += nny;
          sz += nnz;
        }
      }
      const len = Math.hypot(sx, sy, sz) || 1;
      normals[idx * 3] = sx / len;
      normals[idx * 3 + 1] = sy / len;
      normals[idx * 3 + 2] = sz / len;
    }
  }

  geometry.setAttribute('normal', new geometry.attributes.position.constructor(normals, 3));
}

// Reusable GLSL procedural painterly noise helpers
const NOISE_GLSL = `
float mHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float mNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x),
    mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float mFbm(vec2 p) {
  return mNoise(p) * 0.56 + mNoise(p * 2.13 + vec2(3.1, -1.7)) * 0.29 + mNoise(p * 4.4 - vec2(1.4, 2.8)) * 0.15;
}
float mTriNoise(vec3 pos, vec3 nrm, float scale) {
  vec3 w = pow(abs(nrm), vec3(4.0));
  w /= max(w.x + w.y + w.z, 0.001);
  return mFbm(pos.yz * scale) * w.x
       + mFbm(pos.xz * scale) * w.y
       + mFbm(pos.xy * scale) * w.z;
}
`;

/**
 * Hand-painted island terrain & architecture PBR material:
 * - Wet glossy tide band right along the shoreline
 * - Painterly gouache brush variation (breaks up plastic solid triangles)
 * - Rock/sand/grass micro-roughness & subtle height AO
 */
export function createPaintedWorldMaterial(THREE) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.03,
    side: THREE.DoubleSide
  });

  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;\nvarying vec3 vWorldN;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldN = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorldP;\nvarying vec3 vWorldN;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 wn = normalize(vWorldN);
        float brushMacro = mTriNoise(vWorldP, wn, 0.26);
        float brushFine  = mTriNoise(vWorldP + vec3(11.3, 4.7, -8.2), wn, 1.15);
        float strata     = mNoise(vec2(vWorldP.x * 0.18 + vWorldP.z * 0.18, vWorldP.y * 1.35));

        // Detect wet shoreline zone near sea level (y = 0..1.65)
        float wetness = (1.0 - smoothstep(0.1, 1.85, vWorldP.y)) * smoothstep(0.15, 0.85, wn.y);

        // Richer painterly pigment contrast & tactile gouache texture (kills pastel flatness)
        float pigment = (brushMacro - 0.5) * 0.22 + (brushFine - 0.5) * 0.12;
        diffuseColor.rgb *= 0.88 + pigment;

        // Cliff/vertical wall striations & cozy cavity darkening
        float cliffMask = 1.0 - smoothstep(0.35, 0.78, abs(wn.y));
        diffuseColor.rgb *= 1.0 - cliffMask * (0.18 * (1.0 - strata));

        // Wet sand darkens warmly like real sun-kissed Caribbean beaches
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.68, 0.72, 0.69), wetness * 0.72);

        // Grounded ambient occlusion near waterline & warm sunlit richness
        float baseAO = smoothstep(-0.6, 1.6, vWorldP.y);
        diffuseColor.rgb *= mix(0.80, 1.02, baseAO * 0.68 + clamp(wn.y * 0.5 + 0.5, 0.0, 1.0) * 0.32);
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Procedural triplanar micro-bump (sand ripples, chiseled rock, painterly brushwork)
        vec3 bN = normalize(vWorldN);
        float bumpScale = mix(1.45, 0.95, smoothstep(0.4, 0.85, abs(bN.y)));
        float bumpH = mTriNoise(vWorldP, bN, bumpScale) * 0.65 + mTriNoise(vWorldP * 2.4, bN, bumpScale) * 0.35;
        vec3 dPosX = dFdx(vWorldP);
        vec3 dPosY = dFdy(vWorldP);
        vec3 surfGrad = normalize(cross(dPosX, dPosY) + 1e-5);
        float dBx = dFdx(bumpH);
        float dBy = dFdy(bumpH);
        float bumpStrength = mix(0.42, 0.22, smoothstep(0.45, 0.85, abs(bN.y)));
        normal = normalize(normal - (dBx * vec3(1.0, 0.0, 0.0) + dBy * vec3(0.0, 1.0, 0.0)) * bumpStrength * 14.0);
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rGrain = mTriNoise(vWorldP, normalize(vWorldN), 0.75);
        float rWet = (1.0 - smoothstep(0.1, 1.75, vWorldP.y)) * smoothstep(0.15, 0.85, normalize(vWorldN).y);
        roughnessFactor = clamp(roughnessFactor + (rGrain - 0.5) * 0.28 - rWet * 0.62, 0.14, 0.96);
        `
      );
  };

  return mat;
}

/**
 * Hand-painted Sea-of-Thieves carved timber hull & deck material:
 * - Stretched wood grain along the ship's Z axis + plank seams
 * - Subtle wear highlights + realistic satin-varnished roughness modulation
 */
export function createPaintedWoodMaterial(THREE) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.66,
    metalness: 0.06,
    side: THREE.DoubleSide
  });

  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocalP;\nvarying vec3 vLocalN;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLocalP = position;
        vLocalN = normalize(objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLocalP;\nvarying vec3 vLocalN;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Wood fiber grain stretched along the hull length (Z) and mast height (Y)
        vec2 plankCoord = abs(vLocalN.y) > 0.65
          ? vec2(vLocalP.x * 5.2, vLocalP.z * 0.65)
          : vec2(vLocalP.y * 4.8, vLocalP.z * 0.72 + vLocalP.x * 0.72);
        float grain = mFbm(plankCoord * vec2(2.2, 1.4));
        float rings = sin(plankCoord.x * 3.8 + grain * 4.5) * 0.5 + 0.5;
        float plankSeam = smoothstep(0.92, 1.0, abs(fract(plankCoord.x * 0.68) * 2.0 - 1.0));

        // Warm weathered wood variation + crisp seam darkening
        diffuseColor.rgb *= 0.84 + 0.18 * rings + (grain - 0.5) * 0.14;
        diffuseColor.rgb *= 1.0 - plankSeam * 0.28;

        // Subtle sunlit upward sheen & keel waterline darkening
        float keelWet = 1.0 - smoothstep(-0.3, 0.65, vLocalP.y);
        diffuseColor.rgb *= mix(1.0, 0.68, keelWet);
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 wpCoord = abs(vLocalN.y) > 0.65
          ? vec2(vLocalP.x * 5.2, vLocalP.z * 0.65)
          : vec2(vLocalP.y * 4.8, vLocalP.z * 0.72 + vLocalP.x * 0.72);
        float wBump = mFbm(wpCoord * vec2(2.4, 1.5)) - smoothstep(0.92, 1.0, abs(fract(wpCoord.x * 0.68) * 2.0 - 1.0)) * 0.5;
        normal = normalize(normal - vec3(dFdx(wBump), dFdy(wBump), 0.0) * 6.5);
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float wGrain = mNoise(vec2(vLocalP.y * 6.0 + vLocalP.x * 5.0, vLocalP.z * 1.4));
        float wWet = 1.0 - smoothstep(-0.3, 0.65, vLocalP.y);
        roughnessFactor = clamp(roughnessFactor + (wGrain - 0.5) * 0.28 - wWet * 0.42, 0.18, 0.90);
        `
      );
  };

  return mat;
}

/**
 * Brushed pirate brass material with organic roughness patina for rails, trims and figurehead accents.
 */
export function createBrassMaterial(THREE) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.78,
    side: THREE.DoubleSide
  });

  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocalP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalP = position;');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLocalP;\n${NOISE_GLSL}`)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float patina = mFbm(vLocalP.xz * 3.5 + vLocalP.y * 2.8);
        roughnessFactor = clamp(roughnessFactor + (patina - 0.5) * 0.22, 0.14, 0.52);
        `
      );
  };

  return mat;
}

/**
 * Heavy woven sailcloth material with wind vertex billowing, linen cross-hatch texture,
 * stitched panel seams and warm sunlit subsurface translucency.
 */
export function createCanvasSailMaterial(THREE, tideTime) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.80,
    metalness: 0.0,
    side: THREE.DoubleSide
  });

  mat.onBeforeCompile = shader => {
    shader.uniforms.tideTime = tideTime;
    shader.vertexShader =
      'uniform float tideTime;\nattribute float sailWind;\nvarying vec3 vSailP;\nvarying vec3 vSailWorldN;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vSailP = position;
      float breeze = tideTime * 3.1 + position.x * 1.85 + position.y * 1.15;
      transformed.z += sailWind * (0.08 * sin(breeze) + 0.028 * sin(breeze * 1.87));
      transformed.y += sailWind * 0.024 * cos(breeze);
      vSailWorldN = normalize(mat3(modelMatrix) * objectNormal);`
    );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSailP;\nvarying vec3 vSailWorldN;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Woven canvas cross-hatch + subtle cloth crease shading
        float weaveX = sin(vSailP.x * 46.0) * 0.5 + 0.5;
        float weaveY = sin(vSailP.y * 46.0) * 0.5 + 0.5;
        float clothGrain = mFbm(vSailP.xy * 3.2);
        float panelSeam = smoothstep(0.95, 1.0, abs(fract(vSailP.y * 1.45) * 2.0 - 1.0));

        diffuseColor.rgb *= 0.94 + 0.05 * (weaveX * 0.5 + weaveY * 0.5) + (clothGrain - 0.5) * 0.09;
        diffuseColor.rgb *= 1.0 - panelSeam * 0.14;
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Warm backlit subsurface translucency when sun shines behind the sailcloth
        vec3 sunDir = normalize(vec3(-0.56, 0.62, -0.46));
        float backLit = pow(clamp(dot(-normalize(vSailWorldN), sunDir) * 0.5 + 0.5, 0.0, 1.0), 1.8);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.24, 0.18, 0.10) * backLit;
        `
      );
  };

  return mat;
}

/**
 * Stylized sunlit foliage material for round chibi bushes (painterly mottling + warm subsurface rim).
 */
export function createFoliageMaterial(THREE, hex) {
  const mat = new THREE.MeshStandardMaterial({
    color: hex,
    roughness: 0.78,
    metalness: 0.02
  });

  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLeafPos;\nvarying vec3 vLeafN;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLeafPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vLeafN = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLeafPos;\nvarying vec3 vLeafN;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 ln = normalize(vLeafN);
        float dapple = mTriNoise(vLeafPos, ln, 0.95);
        float topSun = smoothstep(-0.25, 0.85, ln.y);
        // Sun-kissed warm yellow-green crown + rich deep emerald underside
        vec3 warmCrown = diffuseColor.rgb * vec3(1.16, 1.12, 0.76);
        vec3 coolUnder = diffuseColor.rgb * vec3(0.56, 0.78, 0.76);
        diffuseColor.rgb = mix(coolUnder, warmCrown, clamp(topSun * 0.75 + dapple * 0.38, 0.0, 1.0));
        `
      );
  };

  return mat;
}

/**
 * Canvas-baked hand-painted wood plank texture (for crates, barrels, cannon carriages, capstan).
 */
export function createWoodPropTexture(THREE, baseHex = '#a8693b', darkHex = '#6c3e20') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Hand-painted wood fibers
  for (let i = 0; i < 65; i++) {
    const y = (i / 65) * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 224, 175, 0.14)' : 'rgba(55, 26, 10, 0.14)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + Math.sin(i) * 3, size * 0.66, y - Math.cos(i) * 3, size, y);
    ctx.stroke();
  }

  // Plank grooves
  ctx.fillStyle = darkHex;
  for (const y of [0, 32, 64, 96]) {
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, y, size, 2.5);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Canvas-baked brushed cast-iron texture (for cannon barrels, iron hoops and harpoons).
 */
export function createIronPropTexture(THREE) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#333b46';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = (i * 37) % size;
    const y = (i * 53) % size;
    const r = 3 + (i % 7);
    ctx.fillStyle = i % 2 ? 'rgba(200, 225, 240, 0.06)' : 'rgba(10, 14, 20, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
