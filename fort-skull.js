// Sea-of-Thieves iconic Skull Fort cloud beacon: soft billowing cumulus silhouette
// with glowing eyes that turn stormy crimson when the ship sails near.
export function createFortSkull(T, scene, fort) {
  const ivory = new T.Color(0xfffaf0);
  const storm = new T.Color(0x2a2c38);
  const green = new T.Color(0x5dff9b);
  const red = new T.Color(0xff4238);

  const uniforms = {
    time: { value: 0 },
    cloud: { value: ivory.clone() },
    shadowTint: { value: new T.Color(0x7caac2) },
    eye: { value: green.clone() }
  };

  const dayShadow = new T.Color(0x7aaec4);
  const stormShadow = new T.Color(0x131520);

  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    toneMapped: true,
    vertexShader: `
      varying vec2 p;
      void main() {
        p = (uv - 0.5) * vec2(14.0, 11.5);
        vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        center.xy += position.xy;
        gl_Position = projectionMatrix * center;
      }
    `,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      uniform vec3 cloud;
      uniform vec3 shadowTint;
      uniform vec3 eye;

      float hash(vec2 q) {
        return fract(sin(dot(q, vec2(37.1, 127.7))) * 43758.5453);
      }

      float noise(vec2 q) {
        vec2 i = floor(q);
        vec2 f = fract(q);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float billow(vec2 q, vec2 center, vec2 radii) {
        return (1.0 - length((q - center) / radii)) * min(radii.x, radii.y);
      }

      void main() {
        vec2 wind = vec2(time * 0.20, time * 0.04);
        float vapor = noise(p * 1.45 - wind) * 0.60
                    + noise(p * 3.4 - wind * 1.5) * 0.28
                    + noise(p * 7.2 - wind * 2.1) * 0.12;
        vec2 q = p + vec2(vapor - 0.5, noise(p * 1.25 - wind) - 0.5) * 0.55;
        vec2 side = vec2(abs(q.x), q.y);

        // Chibi rounded cumulus skull silhouette
        float body = billow(q, vec2(0.0, 0.72), vec2(3.55, 2.55));
        body = max(body, billow(q, vec2(-0.55, 2.25), vec2(1.85, 1.45)));
        body = max(body, billow(side, vec2(1.92, 1.62), vec2(1.58, 1.38)));
        body = max(body, billow(side, vec2(2.96, 0.45), vec2(1.12, 1.15)));
        body = max(body, billow(side, vec2(2.15, -0.95), vec2(1.22, 0.96)));
        body = max(body, billow(q, vec2(0.0, -1.52), vec2(2.10, 1.04)));
        body = max(body, billow(side, vec2(1.12, -2.18), vec2(0.72, 0.86)));
        body = max(body, billow(q, vec2(0.0, -2.32), vec2(0.68, 0.88)));

        float rim = body + (vapor - 0.5) * 0.72;
        float mist = smoothstep(-0.95, 0.28, rim);
        float alpha = mist * mix(0.38, 0.92, smoothstep(-0.35, 0.52, rim));
        if (alpha < 0.01) discard;

        // Soft top-lit cumulus volume shading
        float topLit = smoothstep(-2.4, 2.9, q.y) * 0.65 + vapor * 0.35;
        vec3 color = mix(shadowTint, cloud, clamp(0.35 + topLit * 0.75, 0.0, 1.0));

        // Soft cartoon eye sockets & nose
        vec2 socket = side - vec2(1.42, -0.10);
        socket.y -= socket.x * 0.16;
        float hollow = length(socket / vec2(0.96, 0.82));
        color = mix(color, shadowTint * 0.18, 0.92 * (1.0 - smoothstep(0.58, 1.18, hollow)));

        float nose = length((q - vec2(0.0, -1.12)) / vec2(0.35, 0.48));
        color = mix(color, shadowTint * 0.22, 0.85 * (1.0 - smoothstep(0.38, 1.0, nose)));

        // Glowing pirate eyes with soft halo
        float lamp = length(socket / vec2(0.58, 0.68));
        float pulse = 0.88 + 0.12 * sin(time * 2.6);
        color += eye * pulse * (0.48 * exp(-1.6 * lamp * lamp) + 0.95 * exp(-7.5 * lamp * lamp));

        gl_FragColor = vec4(color, alpha * 0.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const head = new T.Mesh(new T.PlaneGeometry(14, 11.5), material);
  head.name = 'Fort sentinel';
  head.renderOrder = 3;
  scene.add(head);

  return (time, x, z) => {
    const distance = Math.hypot(x - fort.x, z - fort.z);
    const near = 1 - T.MathUtils.smoothstep(distance, fort.r + 14, fort.r + 56);
    uniforms.cloud.value.lerpColors(ivory, storm, near);
    uniforms.shadowTint.value.lerpColors(dayShadow, stormShadow, near);
    uniforms.eye.value.lerpColors(green, red, near);
    uniforms.time.value = time;
    head.position.set(fort.x, 22.0 + 0.55 * Math.sin(time * 0.85), fort.z - 1.2);
  };
}
