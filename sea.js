// Stylized Caribbean ocean with analytical wave normals, shoreline foam, caustics,
// sun sparkles, scene fog integration and soft painterly wake bubbles.
const swells = [
  [0.19, 0.24, 0.22, 0.92],
  [-0.29, 0.14, 0.13, 0.78],
  [0.42, 0.34, 0.065, 1.24],
  [-0.14, -0.37, 0.055, 1.05]
];

const shaderHeight = swells
  .map(([kx, kz, a, s]) => `${a} * sin(dot(p, vec2(${kx}, ${kz})) + t * ${s})`)
  .join(' + ');

const shaderGradX = swells
  .map(([kx, kz, a, s]) => `${(a * kx).toFixed(5)} * cos(dot(p, vec2(${kx}, ${kz})) + t * ${s})`)
  .join(' + ');

const shaderGradZ = swells
  .map(([kx, kz, a, s]) => `${(a * kz).toFixed(5)} * cos(dot(p, vec2(${kx}, ${kz})) + t * ${s})`)
  .join(' + ');

function createFoamTexture(THREE) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Soft translucent sea-mist streak for subtle Nordic wake disturbance
  const core = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.48);
  core.addColorStop(0.0, 'rgba(235, 244, 246, 0.72)');
  core.addColorStop(0.45, 'rgba(216, 232, 238, 0.42)');
  core.addColorStop(0.76, 'rgba(196, 218, 226, 0.14)');
  core.addColorStop(1.0, 'rgba(196, 218, 226, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSea(THREE, scene, islands) {
  function height(x, z, t) {
    let h = 0;
    for (let i = 0; i < swells.length; i++) {
      const [kx, kz, a, s] = swells[i];
      h += a * Math.sin(kx * x + kz * z + s * t);
    }
    return h;
  }

  const uniforms = {
    time: { value: 0 },
    reefs: { value: islands.map(p => new THREE.Vector3(p.x, p.z, p.r)) },
    vessel: { value: new THREE.Vector4() },
    sunDir: { value: new THREE.Vector3(-0.62, 0.44, -0.65).normalize() },
    fogColor: { value: new THREE.Color(0xc8d6dc) },
    fogNear: { value: 68 },
    fogFar: { value: 255 }
  };

  // Large ocean sheet that snaps in grid steps around the ship so waves stay locked in world space.
  const size = 680;
  const segments = 220;
  const step = size / segments;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const sea = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        uniform float time;
        varying vec3 vWorldPos;
        varying float vWaveH;
        varying float vFogDepth;

        float waveHeight(vec2 p, float t) {
          return ${shaderHeight};
        }

        void main() {
          vec3 pos = (modelMatrix * vec4(position, 1.0)).xyz;
          float h = waveHeight(pos.xz, time);
          pos.y = h;
          vWorldPos = pos;
          vWaveH = h;
          vec4 mvPosition = viewMatrix * vec4(pos, 1.0);
          vFogDepth = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        varying float vWaveH;
        varying float vFogDepth;

        uniform float time;
        uniform vec3 reefs[${islands.length}];
        uniform vec4 vessel;
        uniform vec3 sunDir;
        uniform vec3 fogColor;
        uniform float fogNear;
        uniform float fogFar;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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

        float fbm(vec2 p) {
          return noise(p) * 0.58 + noise(p * 2.07 + vec2(1.7, -2.3)) * 0.29 + noise(p * 4.2 - vec2(0.9, 1.4)) * 0.13;
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float t = time;

          // Smooth analytical swell normal + multi-scale directional wavelets (authentic Sea-of-Thieves surface ripples)
          float dhdx = ${shaderGradX};
          float dhdz = ${shaderGradZ};
          float eps = 0.28;
          vec2 uvA = p * 0.34 + vec2(t * 0.22, -t * 0.15);
          vec2 uvB = p * 0.72 + vec2(-t * 0.26, t * 0.31);
          float h0 = fbm(uvA) * 0.65 + noise(uvB) * 0.35;
          float hx = fbm(uvA + vec2(eps, 0.0)) * 0.65 + noise(uvB + vec2(eps, 0.0)) * 0.35;
          float hz = fbm(uvA + vec2(0.0, eps)) * 0.65 + noise(uvB + vec2(0.0, eps)) * 0.35;
          float n2 = noise(p * 1.15 + vec2(-t * 0.28, t * 0.36));
          vec3 normal = normalize(vec3(
            -dhdx - (hx - h0) * 1.15,
            1.0,
            -dhdz - (hz - h0) * 1.15
          ));

          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float ndotl = clamp(dot(normal, sunDir), 0.0, 1.0);
          float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.4);

          // Nordic fjord steel-slate ocean palette: deep slate troughs, misty jade crests, silver sky Fresnel
          float macroColor = fbm(p * 0.045 + vec2(t * 0.02, -t * 0.015));
          vec3 deepSea   = vec3(0.032, 0.088, 0.135);
          vec3 midSea    = vec3(0.078, 0.185, 0.242);
          vec3 sunCrest  = vec3(0.175, 0.322, 0.372);

          float litBand = smoothstep(0.20, 0.86, ndotl);
          vec3 color = mix(deepSea, midSea, litBand * 0.76 + macroColor * 0.24);
          float crestGlow = smoothstep(0.04, 0.34, vWaveH + (h0 - 0.5) * 0.15) * (0.35 + 0.65 * litBand);
          color = mix(color, sunCrest, crestGlow * 0.52);

          // Crisp Scandinavian silver-mist sky reflection
          vec3 skyTint = vec3(0.68, 0.78, 0.83);
          color = mix(color, skyTint, clamp(fresnel * 0.58, 0.0, 0.52));

          // Island shallow lagoons, stylized caustics, and lively cartoon surf rings
          float shore = 0.0;
          float shallowSand = 0.0;
          float breaker = 0.0;
          float rippleGrain = fbm(p * 0.38 + vec2(t * 0.08, t * 0.05));

          for (int i = 0; i < ${islands.length}; i++) {
            vec2 delta = (p - reefs[i].xy) * vec2(1.0, 1.18);
            float ang = atan(delta.y, delta.x);
            float wobble = 0.65 * sin(ang * 5.0 + float(i)) + 0.38 * cos(ang * 9.0 - t * 0.35) + 0.85 * (rippleGrain - 0.5);
            float edge = length(delta) - reefs[i].z + wobble;

            shore = max(shore, 1.0 - smoothstep(-0.6, 11.5, edge));
            shallowSand = max(shallowSand, 1.0 - smoothstep(-0.4, 3.6, edge));

            // Two staggered stylized white foam waves lapping the beach
            float wave1 = fract(edge * 0.38 + t * 0.26 + 0.14 * rippleGrain);
            float band1 = (1.0 - smoothstep(0.04, 0.14, abs(wave1 - 0.5)))
              * smoothstep(-0.8, 0.3, edge) * (1.0 - smoothstep(1.2, 5.2, edge));
            float beachRim = (1.0 - smoothstep(0.0, 1.15, abs(edge - 0.25))) * smoothstep(0.24, 0.58, rippleGrain);
            breaker = max(breaker, max(band1 * smoothstep(0.22, 0.62, rippleGrain), beachRim * 0.95));
          }

          vec3 lagoonColor = vec3(0.22, 0.42, 0.46);
          vec3 sandGlow    = vec3(0.44, 0.57, 0.57);
          color = mix(color, lagoonColor, shore * 0.74);
          color = mix(color, sandGlow, shallowSand * 0.36);

          // Subtle Nordic shallow-water caustics
          vec2 cWarp = vec2(noise(p * 0.35 + t * 0.11), noise(p * 0.31 - t * 0.09));
          float causticPattern = abs(sin(p.x * 1.15 + cWarp.y * 4.2 + t * 0.32) + cos(p.y * 1.25 + cWarp.x * 4.0 - t * 0.25));
          float caustics = (1.0 - smoothstep(0.02, 0.16, causticPattern)) * shore;
          color += vec3(0.09, 0.12, 0.13) * caustics;

          // Subtle cold sea-spray wisps on tallest crests
          float wispNoise = fbm(p * 0.48 + vec2(t * 0.18, -t * 0.12));
          float openFoam = smoothstep(0.70, 0.84, wispNoise) * smoothstep(0.15, 0.34, vWaveH);
          color = mix(color, vec3(0.84, 0.90, 0.93), openFoam * 0.28);

          // Low Nordic champagne sun glints across ripples
          vec3 halfVec = normalize(sunDir + viewDir);
          float spec = pow(max(dot(normal, halfVec), 0.0), 110.0);
          float sparkle = smoothstep(0.30, 0.76, spec) * smoothstep(0.40, 0.74, n2);
          color += vec3(0.98, 0.92, 0.80) * (spec * 0.48 + sparkle * 0.62);

          // Vessel soft water shadow + refined bow foam collar
          vec2 rel = p - vessel.xy;
          vec2 boat = vec2(
            dot(rel, vec2(cos(vessel.z), -sin(vessel.z))),
            dot(rel, vec2(sin(vessel.z),  cos(vessel.z)))
          );
          float hullShadow = length((boat - vec2(0.18, 0.25)) / vec2(2.35, 5.45));
          color *= 1.0 - 0.38 * (1.0 - smoothstep(0.62, 1.3, hullShadow));

          float bowDist = length(boat / vec2(2.05, 5.05));
          float bowCollar = (1.0 - smoothstep(0.02, 0.15, abs(bowDist - 1.0)))
            * (1.0 - smoothstep(-3.2, 2.2, boat.y))
            * smoothstep(0.18, 0.64, rippleGrain)
            * clamp(0.18 + abs(vessel.w) * 0.13, 0.0, 1.0);

          vec3 foamWhite = vec3(0.88, 0.93, 0.95);
          color = mix(color, foamWhite, clamp(max(bowCollar, breaker * 0.78), 0.0, 1.0) * 0.82);

          // Seamless linear fog matching scene.fog so ocean melts cleanly into the sky horizon
          float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
          color = mix(color, fogColor, fogFactor);

          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    })
  );
  sea.renderOrder = -1;
  scene.add(sea);

  // Soft circular wake bubbles trailing behind the stern
  const foamTex = createFoamTexture(THREE);
  const maxWake = 150;
  const foamMat = new THREE.MeshBasicMaterial({
    map: foamTex,
    color: 0xdbe7ec,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2
  });
  const foam = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), foamMat, maxWake);
  foam.count = 0;
  foam.frustumCulled = false;
  scene.add(foam);

  const strokes = [];
  const stamp = new THREE.Object3D();
  const wakeColor = new THREE.Color();
  let lastEmission = -1;
  let prevX = Infinity;
  let prevZ = Infinity;

  function update(t, x, z, heading, speed) {
    uniforms.time.value = t;
    uniforms.vessel.value.set(x, z, heading, speed);
    if (scene.fog) {
      uniforms.fogColor.value.copy(scene.fog.color);
      uniforms.fogNear.value = scene.fog.near;
      uniforms.fogFar.value = scene.fog.far;
    }

    // Snap sea mesh in exact vertex step increments so wave geometry never swims
    sea.position.set(
      Math.round(x / step) * step,
      0,
      Math.round(z / step) * step
    );

    if (Math.hypot(x - prevX, z - prevZ) > 16) strokes.length = 0;
    prevX = x;
    prevZ = z;

    if (Math.abs(speed) > 1.1 && t - lastEmission > 0.075) {
      lastEmission = t;
      for (const side of [-1, 1]) {
        if (strokes.length >= maxWake) strokes.shift();
        const sideOffset = side * (1.1 + Math.random() * 0.42);
        const aft = speed > 0 ? 3.8 : -4.0;
        strokes.push({
          x: x + sideOffset * Math.cos(heading) + aft * Math.sin(heading),
          z: z - sideOffset * Math.sin(heading) + aft * Math.cos(heading),
          side,
          heading,
          born: t,
          life: 1.7 + Math.random() * 0.75,
          size: 1.05 + Math.random() * 0.85
        });
      }
      // Center frothy stern swirl
      if (strokes.length < maxWake) {
        const aft = speed > 0 ? 4.35 : -4.4;
        strokes.push({
          x: x + aft * Math.sin(heading) + (Math.random() - 0.5) * 0.5,
          z: z + aft * Math.cos(heading) + (Math.random() - 0.5) * 0.5,
          side: 0,
          heading,
          born: t,
          life: 1.2 + Math.random() * 0.5,
          size: 0.9 + Math.random() * 0.55
        });
      }
    }

    for (let i = strokes.length - 1; i >= 0; i--) {
      if (t - strokes[i].born > strokes[i].life) strokes.splice(i, 1);
    }

    foam.count = strokes.length;
    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i];
      const age = t - s.born;
      const f = age / s.life;
      const drift = age * (1.28 + 0.16 * age) * s.side;
      const sx = s.x + Math.cos(s.heading) * drift;
      const sz = s.z - Math.sin(s.heading) * drift;
      const envelope = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * f));
      const scale = s.size * (0.45 + 1.05 * envelope);

      stamp.position.set(sx, height(sx, sz, t) + 0.08, sz);
      stamp.rotation.set(-Math.PI / 2, 0, -s.heading + s.side * 0.35, 'YXZ');
      stamp.scale.set(scale * (s.side === 0 ? 0.85 : 0.56), scale * 1.85, 1);
      stamp.updateMatrix();
      foam.setMatrixAt(i, stamp.matrix);

      // Silvery Nordic sea-mist wake fade
      const fade = 1 - f * f;
      wakeColor.setRGB(0.76 + 0.18 * fade, 0.84 + 0.12 * fade, 0.88 + 0.10 * fade);
      foam.setColorAt(i, wakeColor);
    }
    foam.instanceMatrix.needsUpdate = true;
    if (foam.instanceColor) foam.instanceColor.needsUpdate = true;
  }

  return { height, update };
}
