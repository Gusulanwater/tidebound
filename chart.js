import { sectionForIsland, projectForIsland } from './personal.js';

// Stylized illustrated archipelago chart: rasterizes real island terrain over a warm turquoise sea chart.
const bounds = { left: -103, top: -93, width: 206, height: 158 };

function chartPoint(x, z) {
  return [(x / 2 - bounds.left) / bounds.width, (z / 2 - bounds.top) / bounds.height];
}

function position(element, x, z) {
  const [u, v] = chartPoint(x, z);
  element.style.left = u * 100 + '%';
  element.style.top = v * 100 + '%';
}

function drawAtlas(canvas, land, islands, fort) {
  const ctx = canvas.getContext('2d');
  const scale = 10;
  canvas.width = bounds.width * scale;
  canvas.height = bounds.height * scale;
  ctx.setTransform(scale, 0, 0, scale, -bounds.left * scale, -bounds.top * scale);

  // Pale Scandinavian hydrographic mist-slate sea wash
  const wash = ctx.createRadialGradient(0, -16, 10, 0, -16, 138);
  wash.addColorStop(0, '#e3ebee');
  wash.addColorStop(0.58, '#d0dce1');
  wash.addColorStop(1, '#bccbd3');
  ctx.fillStyle = wash;
  ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);

  // Fine architectural latitude/longitude chart lines
  ctx.lineWidth = 0.12;
  ctx.strokeStyle = 'rgba(24, 44, 58, 0.11)';
  for (let x = -100; x <= 100; x += 15) {
    ctx.beginPath();
    ctx.moveTo(x, -93);
    ctx.lineTo(x, 65);
    ctx.stroke();
  }
  for (let z = -90; z <= 60; z += 15) {
    ctx.beginPath();
    ctx.moveTo(-103, z);
    ctx.lineTo(103, z);
    ctx.stroke();
  }

  // Minimalist hydrographic wave hairlines
  let seed = 27;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  ctx.strokeStyle = 'rgba(24, 44, 58, 0.10)';
  ctx.lineWidth = 0.18;
  ctx.lineCap = 'round';
  for (let i = 0; i < 88; i++) {
    const x = -98 + random() * 196;
    const z = -88 + random() * 148;
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.quadraticCurveTo(x + 1.1, z - 0.35, x + 2.2, z);
    ctx.stroke();
  }

  // Rhumb lines radiating from minimalist compass rose
  const cx = -78;
  const cz = 36;
  ctx.strokeStyle = 'rgba(24, 44, 58, 0.09)';
  ctx.lineWidth = 0.12;
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(cx, cz);
    ctx.lineTo(cx + 250 * Math.cos(a), cz + 250 * Math.sin(a));
    ctx.stroke();
  }

  // Delicate bathymetric contour rings around every island
  for (const p of islands) {
    const x = p.x / 2;
    const z = p.z / 2;
    const r = p.r / 2;
    for (const [idx, band] of [1.44, 1.24, 1.08].entries()) {
      ctx.beginPath();
      for (let n = 0; n <= 96; n++) {
        const a = (Math.PI * n) / 48;
        const w = r * band * (1 + 0.045 * Math.sin(5 * a + x) + 0.03 * Math.cos(8 * a + z));
        const px = x + w * Math.cos(a);
        const pz = z + 0.82 * w * Math.sin(a);
        if (n === 0) ctx.moveTo(px, pz);
        else ctx.lineTo(px, pz);
      }
      ctx.fillStyle = idx === 2 ? 'rgba(245, 248, 249, 0.42)' : 'rgba(130, 164, 174, 0.14)';
      ctx.fill();
      ctx.strokeStyle = idx === 2 ? 'rgba(24, 44, 58, 0.24)' : 'rgba(24, 44, 58, 0.13)';
      ctx.lineWidth = idx === 2 ? 0.22 : 0.14;
      ctx.stroke();
    }
  }

  // Refined Nordic compass rose
  ctx.strokeStyle = '#243c4c';
  ctx.lineWidth = 0.22;
  for (const radius of [6.4, 7.2]) {
    ctx.beginPath();
    ctx.arc(cx, cz, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2;
    const r = k % 2 ? 4.8 : 8.6;
    const tip = [cx + r * Math.cos(a), cz + r * Math.sin(a)];
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, cz);
      ctx.lineTo(...tip);
      ctx.lineTo(cx + sign * Math.sin(a) * 1.05, cz - sign * Math.cos(a) * 1.05);
      ctx.closePath();
      ctx.fillStyle = sign < 0 ? (k === 0 ? '#a85a4c' : '#243c4c') : '#f4f7f8';
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#1b303e';
  ctx.font = '600 2.9px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cz - 9.6);
  ctx.fillText('S', cx, cz + 12.2);
  ctx.fillText('W', cx - 11.2, cz + 1.1);
  ctx.fillText('E', cx + 11.2, cz + 1.1);

  // Subtle chart frame & grid labels
  ctx.fillStyle = 'rgba(24, 44, 58, 0.48)';
  ctx.font = '600 2.4px system-ui, sans-serif';
  for (let k = 0; k < 8; k++) ctx.fillText(String.fromCharCode(65 + k), -88 + k * 25, -88.8);
  for (let k = 0; k < 6; k++) ctx.fillText(String(k + 1), -99.6, -77 + 25 * k);
  ctx.strokeStyle = 'rgba(24, 44, 58, 0.28)';
  ctx.lineWidth = 0.28;
  ctx.strokeRect(-101.6, -91.6, 203.2, 155.2);

  // Rasterize actual island meshes from land geometry
  const pos = land.geometry.attributes.position;
  const col = land.geometry.attributes.color;
  const faces = [];
  for (let i = 0; i < (land.userData.chartVertexCount ?? pos.count); i += 3) {
    const x = pos.getX(i) / 2;
    const z = pos.getZ(i) / 2;
    if (x < bounds.left - 5 || x > 108 || z < bounds.top - 5 || z > 70) continue;
    faces.push({ i, height: (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 });
  }
  faces.sort((a, b) => a.height - b.height);
  const srgb = v => Math.round(255 * Math.min(1, v <= 0.00313 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  for (const { i } of faces) {
    ctx.beginPath();
    for (let j = i; j < i + 3; j++) {
      const x = pos.getX(j) / 2;
      const z = (pos.getZ(j) - Math.max(0, pos.getY(j)) * 0.24) / 2;
      if (j === i) ctx.moveTo(x, z);
      else ctx.lineTo(x, z);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgb(' + [col.getX(i), col.getY(i), col.getZ(i)].map(srgb).join(',') + ')';
    ctx.fill();
  }

  // Cute bold skull fort marker at the center crossing
  ctx.save();
  ctx.translate(fort.x / 2, fort.z / 2);
  ctx.fillStyle = '#243540';
  ctx.beginPath();
  ctx.moveTo(-2.6, 0.7);
  ctx.bezierCurveTo(-5.8, -3.7, -2.1, -5.8, 0, -5.7);
  ctx.bezierCurveTo(4.4, -5.7, 5.5, -1.3, 2.7, 0.8);
  ctx.lineTo(2.1, 2.9);
  ctx.lineTo(-2.1, 2.9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7dffab';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 1.5, -1.55, 1.0, 0.82, -side * 0.25, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = '#c8f1f3';
  ctx.beginPath();
  ctx.moveTo(0, -0.8);
  ctx.lineTo(0.55, 0.45);
  ctx.lineTo(-0.55, 0.45);
  ctx.fill();
  for (const x of [-0.75, 0.75]) ctx.fillRect(x, 1.55, 0.32, 1.4);
  ctx.restore();
}

export function makeChart(land, islands, fort) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let painted = false;

  return function mount(host, x, z, heading, visited) {
    if (!painted) {
      drawAtlas(canvas, land, islands, fort);
      painted = true;
    }
    host.prepend(canvas);
    const viewport = host.parentElement;
    const button = viewport.parentElement.querySelector('.chart-tools button');
    button.onclick = () => {
      const zoom = button.getAttribute('aria-pressed') === 'false';
      const u = (viewport.scrollLeft + viewport.clientWidth / 2) / host.clientWidth;
      const v = (viewport.scrollTop + viewport.clientHeight / 2) / host.clientHeight;
      host.style.width = zoom ? '200%' : '100%';
      host.style.height = zoom ? '200%' : '100%';
      viewport.scrollTo(u * host.clientWidth - viewport.clientWidth / 2, v * host.clientHeight - viewport.clientHeight / 2);
      button.setAttribute('aria-pressed', String(zoom));
      button.textContent = zoom ? '1×' : '2×';
      button.setAttribute('aria-label', zoom ? '查看全图' : '放大航海图');
    };

    let drag;
    viewport.onpointerdown = e => {
      if (e.pointerType !== 'mouse' || button.getAttribute('aria-pressed') !== 'true' || e.target.closest('button')) return;
      viewport.setPointerCapture(e.pointerId);
      drag = [e.clientX, e.clientY, viewport.scrollLeft, viewport.scrollTop];
    };
    viewport.onpointermove = e => {
      if (drag) viewport.scrollTo(drag[2] + drag[0] - e.clientX, drag[3] + drag[1] - e.clientY);
    };
    viewport.onlostpointercapture = () => {
      drag = null;
    };

    for (const [i, p] of islands.entries()) {
      const pin = document.createElement('button');
      pin.className = 'island-pin';
      if (visited.has(i)) pin.dataset.visited = 'true';
      pin.dataset.route = i;

      const name = document.createElement('strong');
      name.textContent = (visited.has(i) ? '✓ ' : '') + p.name;
      pin.append(name);

      const section = sectionForIsland(p.name);
      const project = projectForIsland(p.name);
      if (section || project || p.facility) {
        const label = document.createElement('small');
        label.textContent = section?.title ?? (project ? project.title + ' ↗' : p.facility);
        pin.append(label);
        pin.dataset.featured = 'true';
      }
      pin.setAttribute(
        'aria-label',
        '抵达' + p.name + '锚地' + (section ? '，查看' + section.title : project ? '，跳转' + project.title : '')
      );
      position(pin, p.x, p.z);
      host.append(pin);
    }

    const player = document.createElement('span');
    player.className = 'ship-pin';
    player.setAttribute('role', 'img');
    player.setAttribute('aria-label', '船位及航向');
    position(player, x, z);
    player.style.setProperty('--angle', -heading + 'rad');
    host.append(player);
  };
}
