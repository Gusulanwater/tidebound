// Procedural Nordic coastal PBR material library:
// - Unified low-angle Scandinavian morning sky+fjord PMREM environment map
// - Angle-creased smooth normal builder for clean architectural & natural forms
// - Clean matte-mineral painterly grading (no noisy screen-space bump artifacts)
// - Weathered Nordic timber, muted brushed pewter-brass, unbleached linen sails, boreal foliage

/**
 * Generates an HDR-like procedural Nordic misty fjord & sky environment map via PMREMGenerator.
 * Gives brass, wrought iron, wet granite beaches, crystals and satin timber natural cool reflections.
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
          vec3 nadir   = vec3(0.06, 0.14, 0.20);
          vec3 horizon = vec3(0.76, 0.83, 0.86);
          vec3 midSky  = vec3(0.42, 0.56, 0.66);
          vec3 zenith  = vec3(0.19, 0.31, 0.42);

          vec3 col = y < 0.0
            ? mix(horizon, nadir, smoothstep(0.0, -0.45, y))
            : mix(horizon, midSky, smoothstep(0.0, 0.36, y));
          col = mix(col, zenith, smoothstep(0.32, 0.95, y));

          // Unified low-angle pale champagne Nordic sun lobe
          vec3 sunDir = normalize(vec3(-0.62, 0.44, -0.65));
          float sunDot = max(dot(d, sunDir), 0.0);
          col += vec3(2.2, 1.85, 1.35) * pow(sunDot, 20.0);
          col += vec3(5.2, 4.7, 3.8) * smoothstep(0.986, 0.998, sunDot);

          // Cool misty cloud bounce opposite sun
          vec3 bounceDir = normalize(vec3(0.58, 0.24, 0.62));
          col += vec3(0.32, 0.40, 0.46) * pow(max(dot(d, bounceDir), 0.0), 4.0);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    })
  );
  envScene.add(skyDome);

  const renderTarget = pmrem.fromScene(envScene, 0.04);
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
 * Nordic matte-mineral island terrain & architecture PBR material:
 * - Restrained Scandinavian desaturation + cool slate harmony (removes candy plastic colors)
 * - Wet glossy tide band along the shoreline
 * - Subtle stratified basalt cliff banding & grounded height AO
 * - Clean shading with no screen-space dFdx/dFdy pixel shimmer
 */
export function createPaintedWorldMaterial(THREE) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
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
        float brushMacro = mTriNoise(vWorldP, wn, 0.16);
        float brushFine  = mTriNoise(vWorldP + vec3(11.3, 4.7, -8.2), wn, 0.65);
        float strata     = mNoise(vec2(vWorldP.x * 0.14 + vWorldP.z * 0.14, vWorldP.y * 0.95));

        // Nordic editorial color grading: calm down oversaturated vertex colors into cohesive mineral tones
        float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 muted = mix(vec3(lum), diffuseColor.rgb, 0.64);
        diffuseColor.rgb = muted * vec3(0.95, 0.97, 1.01);

        // Soft matte mineral tonal variation (gentle & clean)
        float pigment = (brushMacro - 0.5) * 0.14 + (brushFine - 0.5) * 0.06;
        diffuseColor.rgb *= 0.93 + pigment;

        // Basalt cliff striations & cool vertical face depth
        float cliffMask = 1.0 - smoothstep(0.32, 0.78, abs(wn.y));
        diffuseColor.rgb *= 1.0 - cliffMask * (0.16 * (1.0 - strata));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.84, 0.90, 0.96), cliffMask * 0.34);

        // Wet dark Nordic coastal pebble/rock zone near waterline
        float wetness = (1.0 - smoothstep(0.05, 1.75, vWorldP.y)) * smoothstep(0.12, 0.85, wn.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.56, 0.63, 0.68), wetness * 0.78);

        // Grounded ambient occlusion near waterline & soft cool sky bounce on upper faces
        float baseAO = smoothstep(-0.5, 1.8, vWorldP.y);
        diffuseColor.rgb *= mix(0.76, 1.02, baseAO * 0.70 + clamp(wn.y * 0.5 + 0.5, 0.0, 1.0) * 0.30);
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rGrain = mTriNoise(vWorldP, normalize(vWorldN), 0.55);
        float rWet = (1.0 - smoothstep(0.05, 1.65, vWorldP.y)) * smoothstep(0.12, 0.85, normalize(vWorldN).y);
        roughnessFactor = clamp(roughnessFactor + (rGrain - 0.5) * 0.16 - rWet * 0.58, 0.18, 0.96);
        `
      );
  };

  return mat;
}

/**
 * Weathered Nordic cedar & pine hull/deck timber material:
 * - Subtle stretched wood fibers & plank seams without noisy screen-space bump artifacts
 * - Restrained Scandinavian warmth with damp waterline darkening
 */
export function createPaintedWoodMaterial(THREE) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.04,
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
        // Subtle Nordic driftwood desaturation so hull sits gracefully in cool fjord light
        float wLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(vec3(wLum), diffuseColor.rgb, 0.72);

        vec2 plankCoord = abs(vLocalN.y) > 0.65
          ? vec2(vLocalP.x * 5.2, vLocalP.z * 0.65)
          : vec2(vLocalP.y * 4.8, vLocalP.z * 0.72 + vLocalP.x * 0.72);
        float grain = mFbm(plankCoord * vec2(2.0, 1.3));
        float rings = sin(plankCoord.x * 3.6 + grain * 4.0) * 0.5 + 0.5;
        float plankSeam = smoothstep(0.93, 1.0, abs(fract(plankCoord.x * 0.68) * 2.0 - 1.0));

        diffuseColor.rgb *= 0.87 + 0.14 * rings + (grain - 0.5) * 0.10;
        diffuseColor.rgb *= 1.0 - plankSeam * 0.24;

        float keelWet = 1.0 - smoothstep(-0.3, 0.65, vLocalP.y);
        diffuseColor.rgb *= mix(1.0, 0.64, keelWet);
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float wGrain = mNoise(vec2(vLocalP.y * 5.0 + vLocalP.x * 4.5, vLocalP.z * 1.2));
        float wWet = 1.0 - smoothstep(-0.3, 0.65, vLocalP.y);
        roughnessFactor = clamp(roughnessFactor + (wGrain - 0.5) * 0.20 - wWet * 0.42, 0.22, 0.92);
        `
      );
  };

  return mat;
}

/**
 * Brushed Nordic antique brass material with subtle patina for rails, trims and figurehead accents.
 */
export function createBrassMaterial(THREE) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.74,
    side: THREE.DoubleSide
  });

  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocalP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalP = position;');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLocalP;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float bLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(vec3(bLum), diffuseColor.rgb, 0.68) * vec3(0.96, 0.94, 0.90);
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float patina = mFbm(vLocalP.xz * 3.5 + vLocalP.y * 2.8);
        roughnessFactor = clamp(roughnessFactor + (patina - 0.5) * 0.20, 0.18, 0.56);
        `
      );
  };

  return mat;
}

/**
 * Unbleached Scandinavian sailcloth material with wind billowing, linen weave,
 * stitched panel seams and soft low-sun subsurface translucency.
 */
export function createCanvasSailMaterial(THREE, tideTime) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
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
        float sLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(vec3(sLum), diffuseColor.rgb, 0.66);

        float weaveX = sin(vSailP.x * 46.0) * 0.5 + 0.5;
        float weaveY = sin(vSailP.y * 46.0) * 0.5 + 0.5;
        float clothGrain = mFbm(vSailP.xy * 3.0);
        float panelSeam = smoothstep(0.95, 1.0, abs(fract(vSailP.y * 1.45) * 2.0 - 1.0));

        diffuseColor.rgb *= 0.94 + 0.04 * (weaveX * 0.5 + weaveY * 0.5) + (clothGrain - 0.5) * 0.07;
        diffuseColor.rgb *= 1.0 - panelSeam * 0.13;
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Soft champagne backlit translucency aligned with unified Nordic sun
        vec3 sunDir = normalize(vec3(-0.62, 0.44, -0.65));
        float backLit = pow(clamp(dot(-normalize(vSailWorldN), sunDir) * 0.5 + 0.5, 0.0, 1.0), 2.0);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.18, 0.16, 0.12) * backLit;
        `
      );
  };

  return mat;
}

/**
 * Nordic boreal moss & spruce foliage material (cool silver-sage crown + deep fjord-pine shadow).
 */
export function createFoliageMaterial(THREE, hex) {
  const mat = new THREE.MeshStandardMaterial({
    color: hex,
    roughness: 0.86,
    metalness: 0.01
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
        float dapple = mTriNoise(vLeafPos, ln, 0.82);
        float topSun = smoothstep(-0.25, 0.85, ln.y);
        vec3 coolCrown = diffuseColor.rgb * vec3(1.06, 1.08, 1.02);
        vec3 deepSpruce = diffuseColor.rgb * vec3(0.52, 0.64, 0.72);
        diffuseColor.rgb = mix(deepSpruce, coolCrown, clamp(topSun * 0.74 + dapple * 0.32, 0.0, 1.0));
        `
      );
  };

  return mat;
}

/**
 * Canvas-baked weathered Nordic timber texture (for crates, barrels, cannon carriages, capstan).
 */
export function createWoodPropTexture(THREE, baseHex = '#7c6552', darkHex = '#4b3c31') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const y = (i / 65) * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(232, 224, 212, 0.11)' : 'rgba(28, 22, 18, 0.14)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + Math.sin(i) * 3, size * 0.66, y - Math.cos(i) * 3, size, y);
    ctx.stroke();
  }

  ctx.fillStyle = darkHex;
  for (const y of [0, 32, 64, 96]) {
    ctx.globalAlpha = 0.42;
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

  ctx.fillStyle = '#2d3740';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = (i * 37) % size;
    const y = (i * 53) % size;
    const r = 3 + (i % 7);
    ctx.fillStyle = i % 2 ? 'rgba(200, 218, 228, 0.05)' : 'rgba(10, 14, 20, 0.12)';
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
