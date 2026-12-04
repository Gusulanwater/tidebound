// Chibi stylized cannon smoke puffs, cartoon splash droplets and soft expanding water rings.
function createRippleTexture(T) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, size * 0.28, cx, cx, size * 0.5);
  g.addColorStop(0.0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, 'rgba(232,255,252,0.85)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.95)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function cannonEffects(T, scene) {
  const capacity = 600;
  const particles = [];
  const mat = new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0.0 });
  const cloud = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), mat, capacity);
  cloud.name = 'Broadside bursts';
  cloud.frustumCulled = false;
  cloud.count = 0;
  scene.add(cloud);

  const stamp = new T.Object3D();
  const color = new T.Color();
  const rippleTex = createRippleTexture(T);
  const ringGeo = new T.PlaneGeometry(2, 2);
  const rings = [];

  function puff(origin, velocity, size, life, tint, kind, stretch = 1) {
    if (particles.length >= capacity) particles.shift();
    particles.push({ p: origin.clone(), v: velocity, size, life, tint, kind, stretch, age: 0 });
  }

  function muzzle(origin, dir) {
    for (let i = 0; i < 6; i++) {
      const v = dir.clone().multiplyScalar(2.2 + i * 0.9);
      const pos = origin.clone().addScaledVector(dir, 0.16 + i * 0.20);
      puff(pos, v, 0.52 - i * 0.05, 0.14 + Math.random() * 0.07, i < 3 ? 0xfff0a3 : 0xff9b3d, 'flash');
    }
    for (let i = 0; i < 9; i++) {
      const v = dir.clone().multiplyScalar(1.5 + Math.random() * 2.4);
      v.y += 1.2 + Math.random() * 1.8;
      v.x += (Math.random() - 0.5) * 1.1;
      v.z += (Math.random() - 0.5) * 1.1;
      puff(origin, v, 0.42 + Math.random() * 0.34, 0.75 + Math.random() * 0.45, i % 2 ? 0xfffaf0 : 0xe4efee, 'smoke');
    }
  }

  function splash(pos, scale = 1) {
    const ringMat = new T.MeshBasicMaterial({
      map: rippleTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(pos);
    ring.position.y += 0.1;
    scene.add(ring);
    rings.push({ ring, age: 0, scale });

    const count = Math.round(16 * scale);
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count + Math.random() * 0.25;
      const r = 1.0 + Math.random() * 2.6;
      puff(
        pos,
        new T.Vector3(Math.sin(a) * r, 3.6 + Math.random() * 4.0, Math.cos(a) * r).multiplyScalar(scale),
        (0.16 + Math.random() * 0.22) * scale,
        (0.48 + Math.random() * 0.28) * Math.sqrt(scale),
        i % 3 ? 0xd9fcf9 : 0xffffff,
        'drop',
        1.55
      );
    }
  }

  function impact(pos) {
    for (let i = 0; i < 10; i++) {
      puff(
        pos,
        new T.Vector3((Math.random() - 0.5) * 4.4, 1.6 + Math.random() * 4.2, (Math.random() - 0.5) * 4.4),
        0.22 + Math.random() * 0.14,
        0.50,
        i % 2 ? 0xffe4a8 : 0xf4b66c,
        'chip'
      );
    }
  }

  function tick(dt, time, height) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const f = particles[i];
      f.age += dt;
      if (f.age >= f.life) {
        particles.splice(i, 1);
        continue;
      }
      if (f.kind === 'drop' || f.kind === 'chip') f.v.y -= 13.5 * dt;
      if (f.kind === 'smoke') f.v.multiplyScalar(Math.exp(-2.2 * dt));
      f.p.addScaledVector(f.v, dt);
    }

    cloud.count = particles.length;
    particles.forEach((f, i) => {
      const u = f.age / f.life;
      const scale =
        f.kind === 'smoke'
          ? f.size * (0.65 + u * 2.1) * Math.sin(Math.PI * Math.min(1, 0.15 + 0.85 * u))
          : f.size * (1 - u * 0.85);
      stamp.position.copy(f.p);
      stamp.scale.set(scale, scale * f.stretch, scale);
      stamp.updateMatrix();
      cloud.setMatrixAt(i, stamp.matrix);
      cloud.setColorAt(i, color.setHex(f.tint));
    });
    cloud.instanceMatrix.needsUpdate = true;
    if (cloud.instanceColor) cloud.instanceColor.needsUpdate = true;

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.age += dt;
      const u = r.age / 0.72;
      r.ring.scale.setScalar((0.6 + u * 3.8) * r.scale);
      r.ring.material.opacity = Math.max(0, (1 - u) * 0.92);
      const pos = r.ring.position;
      pos.y = height(pos.x, pos.z, time) + 0.11;
      if (u >= 1) {
        scene.remove(r.ring);
        r.ring.material.dispose();
        rings.splice(i, 1);
      }
    }
  }

  return { muzzle, splash, impact, tick };
}

export function cannonAudio() {
  let ctx, noise, output;
  function arm() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      ctx = new Audio();
      output = ctx.createDynamicsCompressor();
      output.connect(ctx.destination);
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.65), ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function salvo() {
    if (ctx?.state !== 'running') return;
    for (let i = 0; i < 4; i++) {
      const start = ctx.currentTime + i * 0.018;
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.frequency.setValueAtTime(108 + i * 6, start);
      tone.frequency.exponentialRampToValueAtTime(39, start + 0.31);
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.46);
      tone.connect(gain).connect(output);
      tone.start(start);
      tone.stop(start + 0.47);

      const burst = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      burst.buffer = noise;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, start);
      filter.frequency.exponentialRampToValueAtTime(230, start + 0.48);
      env.gain.setValueAtTime(0.26, start);
      env.gain.exponentialRampToValueAtTime(0.001, start + 0.57);
      burst.connect(filter).connect(env).connect(output);
      burst.start(start);
      burst.stop(start + 0.58);
    }
  }

  return { arm, salvo };
}
