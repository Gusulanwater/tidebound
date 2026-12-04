import { createArrival } from './island-arrival.js';
import { setupMusic } from './music.js';
import { createSalvage } from './salvage.js';
import { anchorAudio } from './anchor-audio.js';
import { makeAnchor } from './anchor.js';
import { liveries } from './liveries.js';
import { makeBroadside } from './broadside.js';
import { createIslandLettering } from './island-lettering.js';
import { sections, portfolioProjects, sectionForIsland, projectForIsland } from './personal.js';
import { makeChart } from './chart.js';
import * as THREE from './vendor/three.module.js';
import { createGulls } from './gulls.js';
import { makeShip } from './ship.js';
import { makeWorld } from './world.js';
import { buildEnvironment } from './materials.js';

const byId = id => document.getElementById(id);
const dialog = byId('sheet');
const page = byId('page');
const scene = new THREE.Scene();

// Crisp Nordic coastal lighting rig (unified low-angle champagne sun + cool slate hemisphere + fjord rim)
const sunOffset = new THREE.Vector3(-48, 34, -50);
const sunLight = new THREE.DirectionalLight(0xffe9c8, 2.15);
sunLight.position.copy(sunOffset);
sunLight.castShadow = true;
Object.assign(sunLight.shadow.camera, {
  left: -52,
  right: 52,
  top: 52,
  bottom: -52,
  near: 4,
  far: 185
});
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.radius = 2.8;
sunLight.shadow.normalBias = 0.045;
sunLight.shadow.bias = -0.00025;

const rimLight = new THREE.DirectionalLight(0x9ec0d4, 0.34);
rimLight.position.set(32, 18, 38);

const hemiLight = new THREE.HemisphereLight(0xc5dae6, 0x1a2f3e, 0.52);
scene.add(sunLight, sunLight.target, rimLight, hemiLight);

const world = makeWorld(THREE, scene);
const islands = world.islands;
const updateGulls = createGulls(THREE, scene, islands);
const ship = makeShip(THREE);
scene.add(ship);

const broadside = makeBroadside(THREE, scene, ship, world);
const bindMusicPlayer = setupMusic(byId('tidebound-audio'));
const deckAudio = anchorAudio();
window.addEventListener('keydown', () => deckAudio.arm(), { capture: true });
window.addEventListener('pointerdown', () => deckAudio.arm(), { capture: true });

const anchor = makeAnchor(THREE, ship, broadside.splash, world.height, byId('anchor-status'), deckAudio);

const maxSailingSpeed = 14;
const sailTravelSeconds = 1;
let sailSet = 0;
let sailTarget = 0;

function stopShip() {
  sailTarget = 0;
  sailSet = 0;
  speed = 0;
}

function setSailCommand(code) {
  if (code === 'KeyW' || code === 'ArrowUp') sailTarget = 1;
  if (code === 'KeyS' || code === 'ArrowDown') sailTarget = 0;
}

const tales = [
  ['CORAL HARBOR', '珊瑚与旧码头', '潮水把碎珊瑚留在木桩之间。每天早晨，守港人沿着浅滩走一圈，重新标出昨夜移动的沙脊。', '航路笔记', '港口外缘的浅色水带是沙洲。沿深青色水面绕行，能看到码头的另一侧。'],
  ['WRECK BAY', '最后一片船帆', '半截龙骨在退潮时露出海面。湾里的渔人用旧船板修补木栈道，木头上还留着上一艘船的名字。', '打捞记录', '湾底的残骸挡住了外海的浪，曾是修补帆索的临时锚地。'],
  ['BEACON CAPE', '守灯人的夜班', '岬角最先迎来海风。天色一暗，守灯人便合上塔门，让灯光越过礁石，替归船标出最后一段航路。', '灯塔日志', '从岬角回望，可以把群岛的海岸线连成一张完整的航图。'],
  ['CINDER ISLE', '尚有余温的山口', '一道橙红的熔岩从豁开的山口蜿蜒下来。鞋底踩过黑色浮石时，能听见轻轻的碎裂声。', '船匠的记号', '从珊瑚港向西南航行，先看见暗紫色山脊，再看见岩壁上的火线。'],
  ['WHALEBONE SHOAL', '白骨拱廊', '一列鲸肋从沙中探出，像一艘倒扣的船。退潮后，肋骨之间就成了一条遮阳的小路。', '拾潮笔记', '灯塔岬以西的南部浅滩藏着一只旧木箱，铜边已被海风磨亮。'],
  ['ASTROLABE CAY', '守星人的铜镜', '青铜镜筒探出蓝绿色的圆顶。天文学家曾从这里测量星高，把偏航的船带回群岛。', '观星手记', '从沉船湾驶向东南，绕过浅礁，就能看见山顶望远镜的金色边缘。'],
  ['PIPER SHOAL', '风里的帆翼', '磨坊用退役商船的帆布做翼。风经过礁沟时，这些布翼就像一支展开的船队。', '船长笔记', '珊瑚港往西北航行，西北浅洲上的四翼磨坊就是风笛洲。'],
  ['SALTGLASS ISLE', '盐光', '淡青色的晶簇从礁石上长出来。旧日盐工把最亮的一支留给从沉船湾归来的船员认路。', '航路笔记', '从灯塔岬沿东北航线驶过浅滩，盐晶岛在东部海湾等你。']
];

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.environment = buildEnvironment(THREE, renderer);
  scene.environmentIntensity = 0.36;
  byId('world').append(renderer.domElement);
} catch {
  byId('world').style.background = 'linear-gradient(#c8d6dc, #6c8ca1 48%, #1d3948)';
}

const camera = new THREE.PerspectiveCamera(26, 1, 0.15, 760);

let saved = {};
try {
  saved = JSON.parse(localStorage.getItem('tidebound-v1') || '{}') || {};
} catch {}

let visit = new Set((Array.isArray(saved.visit) ? saved.visit : []).filter(i => Number.isInteger(i) && islands[i]));
let target = islands[saved.target] ? Number(saved.target) : 0;
const validList = value => (Array.isArray(value) ? value : []);
const fired = new Set(validList(saved.fired).filter(side => side === 1 || side === -1));
const earned = new Set(validList(saved.earned).filter(id => liveries.some(s => s.achievement && s.id === id)));
if (visit.size === islands.length) earned.add('atlas');
if (fired.size === 2) earned.add('twin');

let equipped = liveries.find(s => s.id === saved.equipped && (!s.achievement || earned.has(s.id))) ?? liveries[0];
ship.userData.applyLivery(equipped);

const spawn = islands[0];
let x = spawn.x + 26;
let z = spawn.z + 30;
let heading = 0.12;
let speed = 0;
let last = 0;
let time = 0;
let drag = null;
let steerBank = 0;
let speedPitch = 0;

const focus = new THREE.Vector3(x, 2, z);
const desired = new THREE.Vector3();
const offset = new THREE.Vector3();
const pan = new THREE.Vector2();
const cameraLead = new THREE.Vector2();
let zoom = 1;
let range = innerWidth / innerHeight < 0.95 ? 72 : 60;
let introRange = range * 1.45;
let cameraSpeedBlend = 0;
const keys = new Set();

const stock = Object.fromEntries(
  ['木料', '帆布', '星砂弹'].map(k => [k, Number.isSafeInteger(saved.stock?.[k]) && saved.stock[k] >= 0 ? saved.stock[k] : 0])
);
const maxHull = 100;
const repairAmount = 25;
let hull = Number.isFinite(saved.hull) && saved.hull > 0 ? Math.min(maxHull, saved.hull) : maxHull;
let sankAt = null;
let lastShore = null;
let hullHitAt = -Infinity;
let hitPitch = 0;
let hitRoll = 0;

const bar = byId('hull-bar');
const barPoint = new THREE.Vector3();

function damageHull(amount) {
  if (sankAt !== null || !Number.isFinite(amount) || amount <= 0) return;
  hull = Math.max(0, hull - amount);
  save();
  if (hull > 0) return;
  sankAt = performance.now();
  keys.clear();
  syncKeyCaps();
  stopShip();
  anchor.reset();
  broadside.cancel();
  salvage.cancel();
  if (dialog.open) dialog.close();
  byId('seascape').inert = true;
  notify('船体沉没 · 即将重新起航');
  window.setTimeout(() => location.reload(), 3200);
}

broadside.registerTarget(ship, { radius: 2.5, localCenter: new THREE.Vector3(0, 1, 0), receiveDamage: damageHull });
ship.addEventListener('cannon-hit', event => damageHull(event.damage));

function drawHealth() {
  bar.hidden = hull === maxHull || dialog.open;
  if (bar.hidden) return;
  let bottom = -Infinity;
  for (const zz of [-5.4, 4.85]) {
    for (const xx of [-1.9, 1.9]) {
      ship.localToWorld(barPoint.set(xx, -0.65, zz)).project(camera);
      bottom = Math.max(bottom, (1 - barPoint.y) * 50);
    }
  }
  barPoint.copy(ship.position).project(camera);
  bar.style.left = (barPoint.x + 1) * 50 + '%';
  bar.style.top = bottom + '%';
  bar.firstElementChild.style.transform = 'scaleX(' + hull / maxHull + ')';
  bar.setAttribute('aria-valuenow', String(hull));
}

const blastDrift = new THREE.Vector2();
function rockHull(now, nx, nz, amplitude) {
  hullHitAt = now;
  hitPitch = amplitude * (nx * Math.sin(heading) + nz * Math.cos(heading));
  hitRoll = -amplitude * (nx * Math.cos(heading) - nz * Math.sin(heading));
}

function applyBlast(center, radius) {
  const dx = x - center.x;
  const dz = z - center.z;
  const d = Math.hypot(dx, dz);
  broadside.splash(center, 1.8);
  deckAudio.explosion(1 / (1 + d / 22));
  if (d >= radius || sankAt !== null) return;
  const nx = d ? dx / d : Math.sin(heading);
  const nz = d ? dz / d : Math.cos(heading);
  rockHull(performance.now(), nx, nz, 0.42 * (1 - d / radius));
  const impulse = 54 * (1 / Math.max(1, d) - 1 / radius);
  blastDrift.x += impulse * nx;
  blastDrift.y += impulse * nz;
  const contactRadius = 2.5;
  const falloff = 1 - Math.max(0, d - contactRadius) / (radius - contactRadius);
  damageHull(Math.ceil(maxHull * 0.2 * falloff));
}

const salvage = createSalvage(
  THREE,
  scene,
  ship,
  world,
  name => {
    const item = Object.keys(stock)[Math.floor(Math.random() * 3)];
    const count = item === '星砂弹' ? 4 : 1 + Math.floor(Math.random() * 4);
    stock[item] += count;
    save();
    notify(name + '已上船 · ' + item + ' +' + count);
  },
  applyBlast
);

broadside.loadAmmo = () => {
  if (stock['星砂弹'] < 4) return false;
  stock['星砂弹'] -= 4;
  save();
  return true;
};

function save() {
  try {
    localStorage.setItem(
      'tidebound-v1',
      JSON.stringify({
        target,
        visit: [...visit],
        fired: [...fired],
        earned: [...earned],
        equipped: equipped.id,
        stock,
        hull
      })
    );
  } catch {}
}
if (saved.hull === 0) save();

const distance = i => Math.hypot(x - islands[i].x, z - islands[i].z);
function nearby() {
  return islands.findIndex((p, i) => distance(i) <= p.r + 10);
}

function show(html, detail = false) {
  if (arrival.playing) arrival.cancel();
  if (!detail) dialog.querySelector('.page-location')?.remove();
  anchor.release();
  broadside.cancel();
  page.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  keys.clear();
  syncKeyCaps();
}

const arrival = createArrival(THREE, scene, world);
const updateLettering = createIslandLettering(islands, byId('island-labels'), dock, byId('island-bearing'));
const mountChart = makeChart(world.land, islands, world.fort);

function chart() {
  show(
    '<section class="chart-sheet" aria-label="群岛航海图">' +
      '<div class="chart-scroll" tabindex="0" aria-label="航海图视窗"><div class="atlas"></div></div>' +
      '<h2>群岛航海图</h2>' +
      '<div class="chart-tools"><span>▲ 当前船位</span><button type="button" aria-label="放大航海图" aria-pressed="false">2×</button></div>' +
    '</section>'
  );
  mountChart(page.querySelector('.atlas'), x, z, heading, visit);
}

let noticeTimer;
function award(id) {
  if (earned.has(id)) return;
  earned.add(id);
  const skin = liveries.find(s => s.id === id);
  notify('成就解锁 · ' + skin.achievement + '（「' + skin.name + '」）');
}

function notify(text) {
  const notice = byId('reward-notice');
  notice.textContent = text;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.hidden = true;
  }, 3600);
}

ship.addEventListener('broadside-fired', ({ side }) => {
  if (fired.has(side)) return;
  fired.add(side);
  if (fired.size === 2) award('twin');
  save();
});

function collection(warehouse = false) {
  const warehouseIndex = islands.findIndex(p => p.facility);
  show(
    '<div class="eyebrow">' + (warehouse ? '余烬岛 · 船匠工坊' : 'TIDEBOUND') + '</div>' +
      '<h2>' + (warehouse ? '皮肤仓库' : '航海成就') + '</h2>' +
      '<div class="liveries"></div>' +
      '<div class="collection-links"></div>'
  );
  const list = page.querySelector('.liveries');
  for (const skin of liveries) {
    if (!warehouse && !skin.achievement) continue;
    const unlocked = !skin.achievement || earned.has(skin.id);
    const row = document.createElement('section');
    row.className = 'livery-row';
    const info = document.createElement('div');
    const title = document.createElement('strong');
    const description = document.createElement('small');
    title.textContent = warehouse ? skin.name : skin.achievement;
    const progress = skin.id === 'twin' ? fired.size + '/2' : visit.size + '/' + islands.length;
    description.textContent = skin.achievement
      ? (warehouse ? skin.achievement + ' · ' : '') + skin.requirement + (unlocked ? ' · 已达成' : ' · ' + progress)
      : '船厂经典原装涂装';
    info.append(title, description);
    row.style.setProperty('--swatch', skin.swatch);
    row.append(info);
    if (warehouse) {
      const button = document.createElement('button');
      button.className = 'brass';
      button.disabled = !unlocked || skin === equipped;
      button.textContent = !unlocked ? '未解锁' : skin === equipped ? '使用中' : '换上';
      button.onclick = () => {
        equipped = skin;
        ship.userData.applyLivery(skin);
        save();
        collection(true);
      };
      row.append(button);
    } else {
      const reward = document.createElement('span');
      reward.textContent = '奖励 · ' + skin.name;
      row.append(reward);
    }
    list.append(row);
  }
  const links = page.querySelector('.collection-links');
  if (warehouse) {
    links.innerHTML = '<button class="menu-guide">岛屿日志</button><button class="action" data-leave>返回甲板</button>';
    links.firstElementChild.onclick = () => islandLog(warehouseIndex);
  } else {
    links.innerHTML = '<button class="menu-guide" data-options>返回菜单</button><button class="action">前往皮肤仓库</button>';
    links.lastElementChild.onclick = chart;
  }
}

function dock() {
  const i = nearby();
  if (i < 0 || arrival.playing || sankAt !== null) return;
  stopShip();
  keys.clear();
  syncKeyCaps();
  broadside.cancel();
  visit.add(i);
  if (visit.size === islands.length) award('atlas');
  save();

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finish = () => {
    openDockPage(i);
    if (dialog.open && !reduced) {
      dialog.querySelector('article').animate(
        [
          { opacity: 0, transform: 'translateY(10px) scale(.98)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ],
        { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' }
      );
    }
  };
  if (renderer) arrival.start(islands[i], finish, camera, focus, reduced);
  else finish();
}

function openDockPage(i) {
  if (islands[i].facility) {
    collection(true);
    return;
  }
  const project = projectForIsland(islands[i].name);
  if (project?.url) {
    window.location.assign(project.url);
    return;
  }
  const section = sectionForIsland(islands[i].name);
  if (section) openSection(section, i);
  else islandLog(i);
}

function addPageBar(index, names, openPage) {
  let barEl = dialog.querySelector('.page-location');
  if (!barEl) {
    barEl = document.createElement('nav');
    barEl.className = 'page-location';
    barEl.setAttribute('aria-label', '详情翻页');
    barEl.innerHTML = '<button type="button"></button><span aria-live="polite"></span><button type="button"></button>';
    dialog.append(barEl);
  }
  barEl.querySelector('span').textContent = index + 1 + ' / ' + names.length;
  const buttons = barEl.querySelectorAll('button');
  for (const [side, button] of buttons.entries()) {
    const next = index + (side === 0 ? -1 : 1);
    const name = names[next];
    button.disabled = !name;
    button.textContent = name ? (side === 0 ? '‹ ' + name : name + ' ›') : '';
    button.setAttribute('aria-label', (side === 0 ? '上一页' : '下一页') + (name ? '，' + name : ''));
    button.onclick = name ? () => openPage(next) : null;
  }
}

function openSection(section, islandIndex) {
  if (section.url) {
    window.location.assign(section.url);
    return;
  }
  const fromIsland = islandIndex !== undefined;
  show('<div class="eyebrow"></div><h2 tabindex="-1"></h2><p class="personal-copy"></p><div class="portfolio-list" hidden></div><div class="section-actions"></div>', true);
  page.querySelector('.eyebrow').textContent = section.island;
  page.querySelector('h2').textContent = section.title;
  page.querySelector('.personal-copy').textContent = section.text;

  if (section.id === 'work' && portfolioProjects.length) {
    const list = page.querySelector('.portfolio-list');
    list.hidden = false;
    for (const project of portfolioProjects) {
      const card = document.createElement('section');
      card.className = 'portfolio-card';

      const info = document.createElement('div');
      info.className = 'portfolio-info';

      const head = document.createElement('div');
      head.className = 'portfolio-head';
      const titleEl = document.createElement('strong');
      titleEl.textContent = project.title;
      const islandBadge = document.createElement('span');
      islandBadge.className = 'portfolio-island';
      islandBadge.textContent = project.island;
      head.append(titleEl, islandBadge);

      const summaryEl = document.createElement('small');
      summaryEl.textContent = project.summary;

      const urlEl = document.createElement('code');
      urlEl.className = 'portfolio-url';
      urlEl.textContent = project.url;

      info.append(head, summaryEl, urlEl);

      const controls = document.createElement('div');
      controls.className = 'portfolio-actions';

      const targetIndex = islands.findIndex(item => item.name === project.island);
      if (targetIndex >= 0) {
        const sailBtn = document.createElement('button');
        sailBtn.type = 'button';
        sailBtn.className = 'menu-guide portfolio-sail';
        sailBtn.dataset.route = String(targetIndex);
        sailBtn.textContent = '航行至岛';
        controls.append(sailBtn);
      }

      if (project.url) {
        const link = document.createElement('a');
        link.className = 'brass portfolio-link';
        link.href = project.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = '打开站点 ↗';
        controls.append(link);
      }

      card.append(info, controls);
      list.append(card);
    }
  }

  const actions = page.querySelector('.section-actions');
  if (fromIsland) {
    actions.innerHTML = '<button class="menu-guide">查看岛屿日志</button><button class="action" data-leave>返回甲板</button>';
    actions.firstElementChild.onclick = () => islandLog(islandIndex);
  } else {
    actions.innerHTML = '<button class="menu-guide" data-options>返回菜单</button><button class="action" data-leave>继续航行</button>';
  }
  addPageBar(
    sections.indexOf(section),
    sections.map(item => item.title),
    next => openSection(sections[next])
  );
  page.querySelector('h2').focus();
}

function islandLog(i) {
  const t = tales[i];
  show(
    '<div class="eyebrow">' + t[0] + '</div>' +
      '<h2>' + islands[i].name + '</h2>' +
      '<h3>' + t[1] + '</h3><p>' + t[2] + '</p>' +
      '<h3>' + t[3] + '</h3><p>' + t[4] + '</p>' +
      '<div class="section-actions"><button class="action" data-leave>返回甲板</button></div>',
    true
  );
  addPageBar(
    i,
    islands.map(item => item.name),
    islandLog
  );
  const headingEl = page.querySelector('h2');
  headingEl.tabIndex = -1;
  headingEl.focus();
}

function guide() {
  show(
    '<div class="eyebrow">SAILING GUIDE</div>' +
      '<h2>掌舵与探索指南</h2>' +
      '<p><strong>扬帆与操舵：</strong>轻按 <b>W</b> 扬满帆全速启航，按 <b>S</b> 收帆停船；用 <b>A / D</b> 控制船舵转向，右键按住拖动环视海面，滚轮缩放视角。</p>' +
      '<p><strong>急停甩尾抛锚：</strong>按 <b>Space</b> 迅速落锚，转舵时抛锚可帅气甩尾急转；长按 <b>Space</b> 三秒收锚再次出发。</p>' +
      '<p><strong>钩枪打捞与四炮齐射：</strong>鼠标对准海面漂流箱/木桶点左键发射钩枪回收物资（小心红底骷髅炸药桶！）；在船身左右海面按住左键瞄准抛物线，松开即可四炮齐射。</p>' +
      '<p><strong>登岛与快捷海图：</strong>按 <b>M</b> 打开手绘航海图，点击任意岛屿可瞬间航行至锚地；靠近岛屿时按 <b>E</b> 或点击岛名即可靠岸阅读。</p>' +
      '<div class="section-actions"><button class="menu-guide" data-options>返回菜单</button><button class="action" data-leave>回到海上</button></div>'
  );
}

function openHold() {
  const cards = Object.entries(stock)
    .map(([k, v]) => '<div class="cargo-card"><small>' + k + '</small><strong>' + v + '</strong></div>')
    .join('');
  show(
    '<div class="eyebrow">CARGO HOLD</div>' +
      '<h2>船舱物资</h2>' +
      '<div class="cargo-grid">' + cards + '</div>' +
      '<p>星砂弹满 4 枚时，下次侧舷齐射自动装填双倍威力星砂炮弹。</p>' +
      '<p id="repair-info"></p>' +
      '<div class="section-actions"><button class="action" id="repair">消耗 1 木料修复船体</button><button class="menu-guide" data-options>返回菜单</button></div>'
  );
  byId('repair-info').textContent = '当前船体耐久 ' + hull + ' / ' + maxHull + ' · 每份木料修复 ' + repairAmount + ' 点';
  const repair = byId('repair');
  repair.disabled = stock['木料'] < 1 || hull === maxHull || sankAt !== null;
  repair.onclick = () => {
    if (stock['木料'] < 1 || hull >= maxHull || sankAt !== null) return;
    stock['木料']--;
    hull = Math.min(maxHull, hull + repairAmount);
    save();
    openHold();
  };
}

function options() {
  show(
    '<div class="eyebrow">TIDEBOUND · 船长日志</div>' +
      '<h2>导航与菜单</h2>' +
      '<nav class="option-list" aria-label="个人网站栏目"></nav>' +
      '<div id="music-player" role="group" aria-label="背景音乐">' +
        '<span><small>背景配乐</small><strong id="music-track"></strong></span>' +
        '<button type="button" data-prev aria-label="上一首" title="上一首">‹</button>' +
        '<button type="button" id="tidebound-toggle"></button>' +
        '<button type="button" data-next aria-label="下一首" title="下一首">›</button>' +
        '<input type="range" min="0" max="100" step="1" data-volume aria-label="背景音乐音量">' +
        '<button type="button" data-mute aria-label="静音">静音</button>' +
      '</div>' +
      '<span id="tidebound-status" role="status"></span>' +
      '<div class="section-actions"><button class="action" data-leave>回到甲板</button></div>'
  );
  bindMusicPlayer(byId('music-player'));
  const list = page.querySelector('.option-list');
  for (const section of sections) {
    const item = document.createElement('button');
    item.textContent = section.title;
    item.onclick = () => openSection(section);
    list.append(item);
  }
  const achievements = document.createElement('button');
  achievements.textContent = '航海成就';
  achievements.onclick = () => collection();
  list.append(achievements);

  const cargo = document.createElement('button');
  cargo.textContent = '船舱物资';
  cargo.onclick = openHold;
  list.append(cargo);

  const guideBtn = document.createElement('button');
  guideBtn.textContent = '掌舵指南';
  guideBtn.onclick = guide;
  list.append(guideBtn);

  list.firstElementChild?.focus();
}

const introVeil = byId('intro-veil');
let introDismissed = !introVeil;
function dismissIntro() {
  if (introDismissed) return;
  introDismissed = true;
  introVeil?.classList.add('dismissed');
  introVeil?.setAttribute('aria-hidden', 'true');
}

function openPortfolio() {
  dismissIntro();
  const work = sections.find(s => s.id === 'work');
  if (work) openSection(work);
}

byId('hero-sail')?.addEventListener('click', dismissIntro);
byId('hero-work')?.addEventListener('click', openPortfolio);
byId('quick-work')?.addEventListener('click', openPortfolio);
byId('options').onclick = () => {
  dismissIntro();
  options();
};
byId('map').onclick = () => {
  dismissIntro();
  chart();
};
byId('close').onclick = () => dialog.close();

page.onclick = e => {
  if (e.target.closest('[data-options]')) {
    options();
    return;
  }
  if (e.target.closest('[data-guide]')) {
    guide();
    return;
  }
  const route = e.target.closest('[data-route]');
  if (route) {
    target = Number(route.dataset.route);
    const port = islands[target];
    x = port.x + port.r + 5;
    z = port.z;
    heading = Math.PI / 2;
    blastDrift.set(0, 0);
    salvage.cancel();
    anchor.reset();
    stopShip();
    pan.set(0, 0);
    focus.set(x, 2, z);
    save();
    dialog.close();
    if (!renderer) dock();
  } else if (e.target.closest('[data-leave]')) {
    dialog.close();
  }
};

dialog.addEventListener('close', () => {
  if (!dialog.open && !arrival.playing) arrival.cancel();
});
dialog.onclick = e => {
  if (e.target === dialog) dialog.close();
};

// Tactile Bruno-Simon keycap sync
const keyCapMap = new Map();
for (const kbd of document.querySelectorAll('.controls-dock kbd[data-key]')) {
  keyCapMap.set(kbd.dataset.key, kbd);
}
const keyAliases = {
  ArrowUp: 'KeyW',
  ArrowDown: 'KeyS',
  ArrowLeft: 'KeyA',
  ArrowRight: 'KeyD'
};
function syncKeyCaps() {
  for (const [code, el] of keyCapMap.entries()) {
    const active =
      keys.has(code) ||
      (code === 'KeyW' && keys.has('ArrowUp')) ||
      (code === 'KeyS' && keys.has('ArrowDown')) ||
      (code === 'KeyA' && keys.has('ArrowLeft')) ||
      (code === 'KeyD' && keys.has('ArrowRight'));
    el.classList.toggle('pressed', active);
  }
}

const controlsDock = byId('first-sail');
let sailHintQuieted = false;
function quietHintSoon() {
  if (sailHintQuieted || !controlsDock) return;
  sailHintQuieted = true;
  setTimeout(() => controlsDock.classList.add('quiet'), 4500);
}

const drive = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

window.addEventListener('keydown', e => {
  if (sankAt !== null) return;
  if (e.code === 'Escape') {
    e.preventDefault();
    if (!e.repeat) {
      if (!introDismissed) dismissIntro();
      else if (dialog.open) dialog.close();
      else options();
    }
    return;
  }
  if (arrival.playing) return;
  if (dialog.open) {
    if (e.code === 'KeyM' && !e.repeat) {
      if (page.querySelector('.atlas')) dialog.close();
      else chart();
    }
    return;
  }
  if (e.code === 'Space' && !(e.target instanceof HTMLElement && e.target.closest('button,a,input'))) {
    e.preventDefault();
    if (!introDismissed) {
      dismissIntro();
      return;
    }
    keys.add('Space');
    syncKeyCaps();
    if (!e.repeat) anchor.press(performance.now(), speed, steering());
    return;
  }
  if (drive.includes(e.code)) {
    e.preventDefault();
    dismissIntro();
    quietHintSoon();
    if (!e.repeat && anchor.locked() && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
      notify('请先长按空格升锚！');
    }
    keys.add(e.code);
    syncKeyCaps();
    if (!e.repeat) setSailCommand(e.code);
  }
  if (!e.repeat) {
    if (e.code === 'KeyM') {
      dismissIntro();
      chart();
    }
    if (e.code === 'KeyE') {
      if (!introDismissed) {
        dismissIntro();
        return;
      }
      const cap = keyCapMap.get('KeyE');
      if (cap) {
        cap.classList.add('pressed');
        setTimeout(() => cap.classList.remove('pressed'), 180);
      }
      dock();
    }
  }
});

window.addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'Space') anchor.release();
  const alias = keyAliases[e.code];
  if (alias) keys.delete(alias);
  syncKeyCaps();
});

function interruptControls() {
  keys.clear();
  syncKeyCaps();
  anchor.release();
}
window.addEventListener('blur', interruptControls);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) interruptControls();
});

function steering() {
  return Number(keys.has('KeyA') || keys.has('ArrowLeft')) - Number(keys.has('KeyD') || keys.has('ArrowRight'));
}

const canvas = renderer?.domElement;
if (canvas) {
  let active = null;
  let touchStart = null;
  let hookGesture = false;

  function endTouch() {
    if (!touchStart) return;
    touchStart = null;
    for (const code of ['KeyA', 'KeyD', 'KeyW', 'KeyS']) keys.delete(code);
    syncKeyCaps();
  }

  canvas.oncontextmenu = e => e.preventDefault();
  const islandRay = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function pointsAtDock(e) {
    const i = nearby();
    if (i < 0) return false;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2);
    islandRay.setFromCamera(pointer, camera);
    const hit = islandRay.intersectObject(world.land, false)[0];
    const port = islands[i];
    return !!hit && Math.hypot(hit.point.x - port.x, hit.point.z - port.z) < port.r * 1.12;
  }

  let dockPress = null;
  canvas.onpointerdown = e => {
    if (active !== null || arrival.playing) return;
    active = e.pointerId;
    canvas.setPointerCapture(active);
    if (e.button === 0) {
      const hitTarget = salvage.pick(e, canvas, camera);
      if (hitTarget) {
        hookGesture = true;
        broadside.cancel();
        const msg = salvage.cast(hitTarget);
        if (msg) notify(msg);
        return;
      }
    }
    if (e.button === 0 && pointsAtDock(e)) {
      dockPress = { x: e.clientX, y: e.clientY };
      return;
    }
    if (e.pointerType === 'touch') {
      touchStart = { x: e.clientX, y: e.clientY };
      quietHintSoon();
      return;
    }
    if (e.button === 0) {
      broadside.locate(e, canvas);
      broadside.press();
    } else {
      drag = { x: e.clientX, y: e.clientY };
    }
  };

  canvas.onpointermove = e => {
    if (active !== null && e.pointerId !== active) return;
    if (hookGesture || dockPress) return;
    if (e.pointerType !== 'touch' && active === null) {
      canvas.style.cursor = salvage.pick(e, canvas, camera) ? 'crosshair' : '';
    }
    if (touchStart) {
      const dx = e.clientX - touchStart.x;
      const dy = e.clientY - touchStart.y;
      for (const [code, on] of [
        ['KeyA', dx < -12],
        ['KeyD', dx > 12],
        ['KeyW', dy < -12],
        ['KeyS', dy > 12]
      ]) {
        if (on) {
          if (!keys.has(code) && anchor.locked() && (code === 'KeyA' || code === 'KeyD')) notify('请先长按空格升锚！');
          keys.add(code);
          setSailCommand(code);
        } else {
          keys.delete(code);
        }
      }
      syncKeyCaps();
      return;
    }
    if (!drag) {
      if (e.pointerType !== 'touch') broadside.locate(e, canvas);
      return;
    }
    const dx = (e.clientX - drag.x) * 0.06;
    const dy = (e.clientY - drag.y) * 0.08;
    pan.x = THREE.MathUtils.clamp(pan.x - dx, -14, 14);
    pan.y = THREE.MathUtils.clamp(pan.y - dy, -14, 14);
    drag = { x: e.clientX, y: e.clientY };
  };

  canvas.onpointerup = e => {
    if (active !== e.pointerId) return;
    if (dockPress) {
      const click = Math.hypot(e.clientX - dockPress.x, e.clientY - dockPress.y) < 9;
      dockPress = null;
      active = null;
      if (click) dock();
      return;
    }
    if (hookGesture) {
      hookGesture = false;
      active = null;
      return;
    }
    if (touchStart) {
      endTouch();
      active = null;
      return;
    }
    if (!drag && !dialog.open) {
      broadside.locate(e, canvas);
      broadside.release(camera);
    }
    active = null;
    drag = null;
  };

  canvas.onlostpointercapture = () => {
    dockPress = null;
    hookGesture = false;
    endTouch();
    if (active !== null) broadside.cancel();
    active = null;
    drag = null;
  };
  canvas.onpointerleave = () => broadside.leave();
  window.addEventListener('blur', () => broadside.cancel());
  canvas.onwheel = e => {
    e.preventDefault();
    if (arrival.locked) return;
    zoom = THREE.MathUtils.clamp(zoom + Math.sign(e.deltaY) * 0.08, 0.72, 1.4);
  };
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer?.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer?.setSize(innerWidth, innerHeight);
}
resize();
window.addEventListener('resize', resize);

let introStarted = false;
function startIntro() {
  introStarted = true;
  byId('seascape').classList.add('ready');
}

function tick(now) {
  const elapsed = last ? (now - last) / 1000 : 0;
  const dt = Math.min(elapsed, 0.05);
  last = now;
  time += dt;

  let turn = 0;
  const steerInput = dialog.open || arrival.playing || sankAt !== null ? 0 : steering();

  if (!dialog.open && !arrival.playing && sankAt === null) {
    const brake = anchor.step(now, dt);
    turn = steerInput * 1.24;
    const delta = sailTarget - sailSet;
    sailSet += Math.sign(delta) * Math.min(Math.abs(delta), elapsed / sailTravelSeconds);
    const sailSpeed = maxSailingSpeed * sailSet;
    speed = brake.locked ? brake.speed : Math.min(sailSpeed, speed + maxSailingSpeed * elapsed);

    const oldX = x;
    const oldZ = z;
    heading += brake.locked ? brake.yaw : turn * dt;

    const decay = Math.exp(-2.4 * dt);
    const driftStep = (1 - decay) / 2.4;
    x = THREE.MathUtils.clamp(x + blastDrift.x * driftStep - Math.sin(heading) * speed * dt, -194, 194);
    z = THREE.MathUtils.clamp(z + blastDrift.y * driftStep - Math.cos(heading) * speed * dt, -174, 116);
    blastDrift.multiplyScalar(decay);

    let touching = null;
    for (const island of world.shores) {
      const dx = x - island.x;
      const dz = z - island.z;
      const d = Math.hypot(dx, dz);
      const edge = island.r + 3;
      if (d < edge + 0.25 && lastShore === island) touching = island;
      if (d >= edge || d < 0.001) continue;
      touching = island;
      const approach = dt > 0 ? ((oldX - x) * dx + (oldZ - z) * dz) / (d * dt) : 0;
      x = island.x + (dx / d) * edge;
      z = island.z + (dz / d) * edge;
      if (island !== lastShore && approach > 0) {
        const hard = approach > 4;
        rockHull(now, dx / d, dz / d, hard ? 0.23 : 0.085);
        deckAudio.shoreImpact(hard);
        damageHull(maxHull * (hard ? 0.1 : 0.05));
      }
    }
    lastShore = touching;
    if (dt > 0 && speed > 0 && Math.hypot(x - oldX, z - oldZ) < speed * dt * 0.08) stopShip();
  }

  // Playful chibi ship wave buoyancy + turn banking + bow lift under speed
  const foreX = Math.sin(heading);
  const foreZ = Math.cos(heading);
  const pitch = (world.height(x + 3 * foreX, z + 3 * foreZ, time) - world.height(x - 3 * foreX, z - 3 * foreZ, time)) / 6;
  const roll = (world.height(x + 1.6 * foreZ, z - 1.6 * foreX, time) - world.height(x - 1.6 * foreZ, z + 1.6 * foreX, time)) / 3.2;

  const targetBank = -steerInput * (0.04 + 0.11 * (speed / maxSailingSpeed));
  steerBank = THREE.MathUtils.damp(steerBank, targetBank, 5.5, dt);
  speedPitch = THREE.MathUtils.damp(speedPitch, 0.045 * (speed / maxSailingSpeed), 4, dt);

  ship.position.set(x, world.height(x, z, time), z);
  const hitAge = (now - hullHitAt) / 1000;
  const rock = hitAge < 1 ? Math.sin(hitAge * 25) * Math.exp(-hitAge * 5.8) : 0;
  ship.rotation.set(-pitch * 0.8 + speedPitch + hitPitch * rock, heading, roll * 0.78 + steerBank + hitRoll * rock, 'YXZ');

  if (sankAt !== null) {
    const u = THREE.MathUtils.clamp((now - sankAt) / 3000, 0, 1);
    ship.position.y -= 13 * u * u;
    ship.rotation.z += u * 0.9;
    ship.rotation.x += u * 0.33;
  }

  ship.userData.update(time, sailSet, steerInput, dt);
  anchor.draw(time);
  updateGulls(time);

  // Texel-snapped sun shadow frustum follows ship without shadow-edge shimmering
  const shadowTexel = 104 / 2048;
  const sx = Math.round(x / shadowTexel) * shadowTexel;
  const sz = Math.round(z / shadowTexel) * shadowTexel;
  sunLight.position.set(sx + sunOffset.x, sunOffset.y, sz + sunOffset.z);
  sunLight.target.position.set(sx, 0, sz);
  if (!drag) pan.multiplyScalar(Math.exp(-dt * 2.2));

  // Smooth zoom-in intro once hero veil is dismissed
  const baseRange = (camera.aspect < 0.95 ? 70 : 58) * zoom;
  const targetRange = introDismissed ? baseRange : baseRange * 1.24;
  introRange = THREE.MathUtils.damp(introRange, targetRange, 2.8, dt);
  range = introRange;

  offset.setFromSphericalCoords(range, Math.PI * 0.31, 0);
  const speedBlend = THREE.MathUtils.smoothstep(speed / maxSailingSpeed, 0, 1);
  cameraSpeedBlend = THREE.MathUtils.damp(cameraSpeedBlend, speedBlend, 6.5, dt);
  offset.y += 22 * zoom * cameraSpeedBlend;
  offset.multiplyScalar(1 + 0.88 * cameraSpeedBlend);

  const leadScale = zoom * speedBlend;
  const leadDamping = speedBlend > 0.5 ? 3 : 1.65;
  cameraLead.x = THREE.MathUtils.damp(cameraLead.x, -foreX * 8 * leadScale, leadDamping, dt);
  cameraLead.y = THREE.MathUtils.damp(cameraLead.y, -(7 + foreZ * 5) * leadScale, leadDamping, dt);
  desired.set(x + pan.x + cameraLead.x, 2, z + pan.y + cameraLead.y);
  focus.lerp(desired, 1 - Math.exp(-dt * 6));

  const viewDistance = offset.length();
  scene.fog.near = Math.max(12, viewDistance + 18);
  scene.fog.far = viewDistance + 220;

  camera.position.copy(focus).add(offset);
  camera.lookAt(focus);
  if (sankAt !== null) arrival.cancel();
  arrival.frame(now, camera, focus);

  camera.updateMatrixWorld();
  broadside.tick(camera, time, dt);
  salvage.tick(time, dialog.open || sankAt !== null ? 0 : dt);
  world.update(time, x, z, heading, speed);
  renderer?.render(scene, camera);

  drawHealth();
  const deg = ((Math.round((-heading * 180) / Math.PI) % 360) + 360) % 360;
  byId('bearing').value = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8] + ' · ' + String(deg).padStart(3, '0') + '°';

  const near = nearby();
  updateLettering(camera, x, z, near, !introDismissed || arrival.playing || dialog.open || sankAt !== null || !renderer);

  if (!introStarted) startIntro();
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
if (!renderer) chart();
