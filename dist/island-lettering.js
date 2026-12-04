import { Vector3, MathUtils } from './vendor/three.module.js';
import { sectionForIsland, projectForIsland } from './personal.js';

// Clean floating island nameplates, playful dock prompt pill and gentle nearby compass pointer.
export function createIslandLettering(islands, host, dock, indicator) {
  const labels = [];

  for (const [index, island] of islands.entries()) {
    const element = document.createElement('button');
    element.className = 'island-lettering';
    element.type = 'button';
    element.hidden = true;
    element.onclick = dock;

    const title = document.createElement('span');
    title.className = 'island-title';
    title.textContent = island.name;

    const section = sectionForIsland(island.name);
    const project = projectForIsland(island.name);
    const tagText = section?.title ?? (project ? project.title + ' ↗' : island.facility ?? '');
    let badge = null;
    if (tagText) {
      badge = document.createElement('em');
      badge.className = 'island-badge';
      badge.textContent = tagText;
    }

    const cue = document.createElement('span');
    cue.className = 'dock-cue';
    cue.innerHTML = project?.url ? '跳转访问 <kbd>E</kbd>' : '靠岸探索 <kbd>E</kbd>';

    element.setAttribute('aria-label', (project?.url ? '跳转访问 · ' : '靠岸探索 · ') + island.name);
    if (badge) element.append(badge);
    element.append(title, cue);
    host.append(element);

    labels.push({ index, island, element, title, cue, badge });
  }

  const point = new Vector3();
  const origin = new Vector3();
  const destination = new Vector3();
  const needle = indicator.querySelector('i');
  const name = indicator.querySelector('span');
  let tracked = null;

  function updateBearing(camera, x, z, width, height, paused, near) {
    if (paused || !width || !height || near >= 0) {
      indicator.hidden = true;
      return;
    }
    const shore = p => Math.hypot(p.x - x, p.z - z) - p.r;
    let closest = tracked && shore(tracked) < 42 ? tracked : null;
    for (const p of islands) {
      const distance = shore(p);
      if (distance < 38 && (!closest || distance + 1.5 < shore(closest))) closest = p;
    }
    tracked = closest;
    indicator.hidden = !tracked;
    if (!tracked) return;

    // Hide pointer if the tracked island's own nameplate is already comfortably inside the viewport
    point.set(tracked.x, 5.5, tracked.z).project(camera);
    if (Math.abs(point.x) < 0.82 && Math.abs(point.y) < 0.78 && Math.abs(point.z) < 1) {
      indicator.hidden = true;
      return;
    }

    origin.set(x, 0, z).project(camera);
    const dx = tracked.x - x;
    const dz = tracked.z - z;
    const length = Math.hypot(dx, dz) || 1;
    destination.set(x + dx / length, 0, z + dz / length).project(camera);
    const angle = Math.atan2((destination.x - origin.x) * width, (destination.y - origin.y) * height);
    const reach = Math.min(width, height) * 0.22;
    const px = (1 + origin.x) * width * 0.5 + Math.sin(angle) * reach;
    const py = (1 - origin.y) * height * 0.5 - Math.cos(angle) * reach;

    indicator.style.left = MathUtils.clamp(px, 64, width - 64) + 'px';
    indicator.style.top = MathUtils.clamp(py, 78, height - 88) + 'px';
    needle.style.transform = 'rotate(' + angle + 'rad)';
    if (name.textContent !== tracked.name) name.textContent = tracked.name;
  }

  return (camera, x, z, near, paused) => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    updateBearing(camera, x, z, width, height, paused, near);

    for (const label of labels) {
      const { index, island, element, cue } = label;
      const shore = Math.hypot(x - island.x, z - island.z) - island.r;
      point.set(island.x, 7.2, island.z + island.r * 0.35).project(camera);
      const inView = !paused && Math.abs(point.x) < 0.98 && Math.abs(point.y) < 0.96 && Math.abs(point.z) < 1;
      const canDock = index === near;
      const visible = inView && (canDock || shore < 46);

      element.hidden = !visible;
      element.disabled = !canDock;
      element.dataset.dock = canDock ? 'true' : 'false';
      if (!visible) continue;

      const strength = canDock ? 1 : 1 - MathUtils.smoothstep(shore, 10, 46);
      cue.hidden = !canDock;
      const sx = MathUtils.clamp((point.x + 1) * 0.5 * width, 96, width - 96);
      const sy = MathUtils.clamp((1 - point.y) * 0.5 * height, 148, height - 105);
      element.style.left = sx + 'px';
      element.style.top = sy + 'px';
      element.style.opacity = String(0.35 + 0.65 * strength);
      element.style.setProperty(
        '--script-size',
        MathUtils.clamp(Math.min(width, height) * 0.044, 22, 34) * (0.82 + 0.18 * strength) + 'px'
      );
    }
  };
}
