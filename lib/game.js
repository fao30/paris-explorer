// Paris Explorer - FAO Tour
// Plain three.js game module. Used by index.html (CDN import map) and by the Next.js app (npm "three").
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const LANDMARKS = [
  { id: 'eiffel', name: 'Menara Eiffel', x: -120, z: 62, r: 34,
    fact: 'Dibangun 1887-1889 untuk Exposition Universelle 1889, tingginya sekitar 330 m. Setelah gelap, lampunya berkelip 5 menit di setiap awal jam.',
    tip: 'Spot foto terbaik ada di Champ de Mars dan Trocadéro. Tiket naik sebaiknya dipesan jauh hari.' },
  { id: 'arc', name: 'Arc de Triomphe', x: 0, z: -178, r: 30,
    fact: 'Dibangun atas perintah Napoleon setelah kemenangan Austerlitz (1806) dan diresmikan 1836. Di bawahnya ada Makam Prajurit Tak Dikenal.',
    tip: 'Naik ke atapnya untuk melihat 12 avenue yang memancar seperti bintang.' },
  { id: 'champs', name: 'Champs-Élysées', x: 0, z: -110, r: 20,
    fact: 'Avenue sepanjang sekitar 1,9 km dari Arc de Triomphe sampai Place de la Concorde, penuh butik dan kafe.',
    tip: 'Paling cantik saat lampu jalan menyala di sore hari.' },
  { id: 'concorde', name: 'Place de la Concorde', x: 0, z: -44, r: 22,
    fact: 'Obelisk Luxor di tengah alun-alun berusia sekitar 3.000 tahun, hadiah dari Mesir, dan dipasang di sini tahun 1836.',
    tip: 'Dari sini bisa jalan kaki menyusuri Taman Tuileries menuju Louvre.' },
  { id: 'louvre', name: 'Museum Louvre', x: 88, z: -47, r: 26,
    fact: 'Museum seni yang paling banyak dikunjungi di dunia, rumah Mona Lisa. Piramida kacanya karya I. M. Pei, dibuka 1989.',
    tip: 'Museum tutup setiap Selasa. Pesan slot masuk online supaya tidak antre.' },
  { id: 'notredame', name: 'Notre-Dame', x: 160, z: 0, r: 26,
    fact: 'Katedral gotik di Île de la Cité, dibangun abad ke-12 sampai ke-14. Terbakar tahun 2019 dan dibuka kembali Desember 2024.',
    tip: 'Masuk katedral gratis, tapi antrean bisa panjang di siang hari.' },
  { id: 'sacrecoeur', name: 'Sacré-Cœur', x: 90, z: -238, r: 30,
    fact: 'Basilika putih di puncak bukit Montmartre, selesai dibangun 1914. Dari tangganya terlihat hampir seluruh kota Paris.',
    tip: 'Datang menjelang matahari terbenam, lalu jalan ke Place du Tertre yang penuh pelukis.' },
];

const MODES = {
  siang: { top: '#4f9be0', bottom: '#d6ebf7', sun: 2.6, sunColor: '#fff2dc', hemi: 1.0, sunPos: [60, 120, 40], glow: 0, win: 0, pool: 0, pl: 0, exposure: 1.0 },
  senja: { top: '#2b3d78', bottom: '#f4a35e', sun: 1.5, sunColor: '#ffae6b', hemi: 0.55, sunPos: [-140, 35, 60], glow: 0.9, win: 0.55, pool: 0.55, pl: 14, exposure: 1.05 },
  malam: { top: '#060a1c', bottom: '#1c2a55', sun: 0.35, sunColor: '#8ea6ff', hemi: 0.22, sunPos: [80, 140, -60], glow: 1.3, win: 1.0, pool: 1.0, pl: 26, exposure: 1.15 },
};
const MODE_ORDER = ['senja', 'malam', 'siang'];
const MODE_LABEL = { siang: 'Siang', senja: 'Senja', malam: 'Malam' };

// World layout (meters)
const RIVER_Z = 14;
const BRIDGES = [
  { x: -120, w: 16, z1: -16, z2: 16 }, // Pont d'Iéna
  { x: 0, w: 18, z1: -16, z2: 16 },    // Pont de la Concorde
  { x: 70, w: 8, z1: -16, z2: 16 },    // Pont des Arts
  { x: 135, w: 10, z1: -16, z2: -9 },  // ke Île de la Cité
  { x: 182, w: 10, z1: 9, z2: 16 },
];
const ISLAND = { x1: 118, x2: 198, z1: -10.5, z2: 10.5 };
const HILL = { x: 90, z: -238, r: 70, h: 12 };
const MAP = { x1: -300, x2: 300, z1: -300, z2: 200 };

function groundHeight(x, z) {
  const d = Math.hypot(x - HILL.x, z - HILL.z);
  if (d >= HILL.r) return 0;
  return HILL.h * (0.5 + 0.5 * Math.cos(Math.PI * d / HILL.r));
}
function onBridge(x, z) {
  return BRIDGES.some(b => Math.abs(x - b.x) <= b.w / 2 - 0.6 && z >= b.z1 && z <= b.z2);
}
function isWater(x, z) {
  if (Math.abs(z) > RIVER_Z + 0.4) return false;
  if (onBridge(x, z)) return false;
  if (x > ISLAND.x1 + 0.6 && x < ISLAND.x2 - 0.6 && z > ISLAND.z1 + 0.6 && z < ISLAND.z2 - 0.6) return false;
  return true;
}

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const CSS = `
.pg-root{position:absolute;inset:0;overflow:hidden;font-family:"Nunito",system-ui,sans-serif;color:#1b1b22;user-select:none;-webkit-user-select:none;touch-action:none}
.pg-root canvas{display:block}
.pg-top{position:absolute;left:14px;top:14px;display:flex;flex-direction:column;gap:8px;max-width:min(320px,60vw)}
.pg-pill{background:rgba(255,250,240,.92);border-radius:14px;padding:10px 14px;box-shadow:0 6px 20px rgba(0,0,0,.18)}
.pg-title{font-weight:900;font-size:17px;line-height:1.1}
.pg-sub{font-size:13px;color:#5a5560}
.pg-stamps{display:flex;gap:5px;margin-top:7px;flex-wrap:wrap}
.pg-stamp{width:26px;height:26px;border-radius:50%;border:2px dashed #b9a98b;display:grid;place-items:center;font-size:11px;font-weight:900;color:#b9a98b}
.pg-stamp.on{border:2px solid #d9532b;background:#d9532b;color:#fff}
.pg-map{position:absolute;right:14px;top:14px;border-radius:14px;box-shadow:0 6px 20px rgba(0,0,0,.25);border:3px solid rgba(255,250,240,.92);background:#cfc6b4}
.pg-btns{position:absolute;right:14px;bottom:14px;display:flex;gap:8px}
.pg-btn{min-width:44px;height:44px;border:0;border-radius:12px;background:rgba(255,250,240,.94);font:800 14px "Nunito",system-ui;padding:0 14px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.2);color:#1b1b22}
.pg-btn:focus-visible{outline:3px solid #d9532b}
.pg-hint{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);background:rgba(20,20,28,.66);color:#fff;font-size:13px;padding:8px 14px;border-radius:999px;white-space:nowrap;max-width:calc(100vw - 230px);overflow:hidden;text-overflow:ellipsis}
.pg-card{position:absolute;left:14px;bottom:14px;width:min(360px,calc(100vw - 28px));background:rgba(255,250,240,.96);border-radius:18px;padding:16px 18px;box-shadow:0 10px 30px rgba(0,0,0,.28);transform:translateY(130%);transition:transform .35s ease}
.pg-card.show{transform:none}
.pg-card h3{margin:0 0 6px;font-size:22px;font-weight:900;line-height:1.1}
.pg-card p{margin:0 0 8px;font-size:14px;line-height:1.45}
.pg-card .tip{background:#fde7d8;border-radius:10px;padding:8px 10px;font-size:13px;margin:0}
.pg-badge{display:inline-block;background:#d9532b;color:#fff;font-size:12px;font-weight:800;padding:3px 9px;border-radius:999px;margin-bottom:8px}
.pg-toast{position:absolute;left:50%;top:18px;transform:translate(-50%,-160%);background:#d9532b;color:#fff;font-weight:900;padding:10px 18px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.25);transition:transform .35s ease;white-space:nowrap}
.pg-toast.show{transform:translate(-50%,0)}
.pg-load{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(#2b3d78,#f4a35e);color:#fff;z-index:5;text-align:center}
.pg-load b{display:block;font-size:30px;font-weight:900;margin-bottom:6px}
.pg-bar{width:min(320px,70vw);height:10px;border-radius:9px;background:rgba(255,255,255,.3);margin:14px auto 0;overflow:hidden}
.pg-bar i{display:block;height:100%;width:0;background:#fff;transition:width .2s}
.pg-done{position:absolute;inset:0;display:none;place-items:center;background:rgba(10,12,30,.55);z-index:4}
.pg-done.show{display:grid}
.pg-done div{background:#fffaf0;border-radius:20px;padding:24px;max-width:min(420px,90vw);text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.4)}
.pg-done h2{margin:0 0 8px;font-size:28px;font-weight:900;line-height:1.1}
.pg-done a{color:#d9532b;font-weight:800}
.pg-joy{position:absolute;left:28px;bottom:120px;width:120px;height:120px;border-radius:50%;background:rgba(255,255,255,.22);border:2px solid rgba(255,255,255,.5);display:none}
.pg-joy i{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:rgba(255,250,240,.9)}
@media (pointer:coarse){.pg-joy{display:block}.pg-hint{display:none}}
@media (max-width:640px){.pg-map{width:120px;height:100px}.pg-title{font-size:15px}}
@media (prefers-reduced-motion:reduce){.pg-card,.pg-toast{transition:none}}
`;

export function startGame(container, opts = {}) {
  const assetBase = opts.assetBase ?? './';
  const saved = opts.state || {};
  let disposed = false;

  // ---------- DOM / HUD ----------
  if (!document.getElementById('pg-style')) {
    const st = document.createElement('style'); st.id = 'pg-style'; st.textContent = CSS; document.head.appendChild(st);
  }
  const root = document.createElement('div'); root.className = 'pg-root'; container.appendChild(root);
  root.innerHTML = `
    <div class="pg-top"><div class="pg-pill"><div class="pg-title">Paris Explorer</div><div class="pg-sub">Kumpulkan 7 stamp paspor Paris</div><div class="pg-stamps"></div></div></div>
    <canvas class="pg-map" width="170" height="142"></canvas>
    <div class="pg-hint">WASD / panah untuk jalan · Shift lari · drag untuk putar kamera · N ganti waktu</div>
    <div class="pg-btns"><button class="pg-btn" data-a="mode">Senja</button><button class="pg-btn" data-a="run">Lari</button></div>
    <div class="pg-card"><span class="pg-badge">Stamp didapat</span><h3></h3><p class="fact"></p><p class="tip"></p></div>
    <div class="pg-toast"></div>
    <div class="pg-joy"><i></i></div>
    <div class="pg-done"><div><h2>Paspor Paris lengkap!</h2><p>Kamu sudah mengunjungi 7 landmark ikonik Paris. Mau lihat aslinya?</p><p>Rencanakan trip Paris bersama FAO Tour: <a href="https://faotour.com" target="_blank" rel="noopener">faotour.com</a><br>WA +62 812 8862 2361</p><button class="pg-btn" data-a="close">Lanjut jalan-jalan</button></div></div>
    <div class="pg-load"><div><b>Paris Explorer</b>Menyiapkan kota Paris...<div class="pg-bar"><i></i></div></div></div>`;
  const $ = s => root.querySelector(s);
  const stampsEl = $('.pg-stamps');
  let collected = new Set(saved.stamps || []);
  try { (JSON.parse(localStorage.getItem('pg-stamps') || '[]')).forEach(s => collected.add(s)); } catch (e) {}
  function renderStamps() {
    stampsEl.innerHTML = LANDMARKS.map((l, i) => `<div class="pg-stamp ${collected.has(l.id) ? 'on' : ''}" title="${l.name}">${i + 1}</div>`).join('');
  }
  renderStamps();

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  root.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1600);
  scene.fog = new THREE.Fog('#f4a35e', 140, 560);

  // sky dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.7)),1.0); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), skyMat); scene.add(sky);

  const hemi = new THREE.HemisphereLight('#ffffff', '#6b5a45', 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // ---------- materials ----------
  const M = {
    stone: new THREE.MeshStandardMaterial({ color: '#e6dac2', roughness: 0.9 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: '#cbbd9f', roughness: 0.95 }),
    white: new THREE.MeshStandardMaterial({ color: '#f5f2ea', roughness: 0.8 }),
    roof: new THREE.MeshStandardMaterial({ color: '#56637a', roughness: 0.6, metalness: 0.2 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d9b25a', roughness: 0.35, metalness: 0.8 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#6e4b33', roughness: 0.7, metalness: 0.3 }),
    grass: new THREE.MeshStandardMaterial({ color: '#76a052', roughness: 1 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#5b4330', roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }),
    quay: new THREE.MeshStandardMaterial({ color: '#b9ac92', roughness: 1 }),
  };

  // ---------- colliders ----------
  const rects = [], circles = [];
  const addRect = (x1, x2, z1, z2) => rects.push({ x1: Math.min(x1, x2), x2: Math.max(x1, x2), z1: Math.min(z1, z2), z2: Math.max(z1, z2) });
  const addCircle = (x, z, r) => circles.push({ x, z, r });
  function blocked(x, z) {
    const R = 0.45;
    if (x < MAP.x1 + 5 || x > MAP.x2 - 5 || z < MAP.z1 + 5 || z > MAP.z2 - 5) return true;
    if (isWater(x, z)) return true;
    for (const r of rects) if (x > r.x1 - R && x < r.x2 + R && z > r.z1 - R && z < r.z2 + R) return true;
    for (const c of circles) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + R) ** 2) return true; }
    return false;
  }

  // ---------- city blocks ----------
  const zones = [ // keep clear of buildings: rects [x1,x2,z1,z2] and circles
    { r: [-310, 310, -32, 32] },                 // Seine + quays
    { r: [-150, -90, 25, 185] },                 // Champ de Mars + Eiffel
    { r: [-16, 16, -200, -30] },                 // Champs-Élysées
    { c: [0, -178, 46] },                        // Étoile roundabout
    { r: [-34, 64, -72, -24] },                  // Concorde + Tuileries
    { r: [64, 120, -78, -20] },                  // Louvre
    { c: [HILL.x, HILL.z, HILL.r + 6] },         // Montmartre
  ];
  const blocks = [];
  for (let x = -262; x <= 262; x += 40) for (let z = -268; z <= 176; z += 34) {
    const w = 30, d = 24, x1 = x - w / 2, x2 = x + w / 2, z1 = z - d / 2, z2 = z + d / 2;
    const hit = zones.some(zn => zn.r ? (x2 > zn.r[0] && x1 < zn.r[1] && z2 > zn.r[2] && z1 < zn.r[3])
      : Math.hypot(Math.max(x1 - zn.c[0], 0, zn.c[0] - x2), Math.max(z1 - zn.c[1], 0, zn.c[1] - z2)) < zn.c[2]);
    if (!hit) blocks.push({ x, z, w, d });
  }

  // ---------- ground ----------
  const CW = 2048, CH = 1707, toPx = (x, z) => [(x - MAP.x1) / (MAP.x2 - MAP.x1) * CW, (z - MAP.z1) / (MAP.z2 - MAP.z1) * CH];
  const sx = CW / (MAP.x2 - MAP.x1);
  const groundCanvas = document.createElement('canvas'); groundCanvas.width = CW; groundCanvas.height = CH;
  {
    const g = groundCanvas.getContext('2d');
    const R = (x1, x2, z1, z2, col) => { const [a, b] = toPx(x1, z1), [c, d] = toPx(x2, z2); g.fillStyle = col; g.fillRect(a, b, c - a, d - b); };
    const C = (x, z, r, col) => { const [a, b] = toPx(x, z); g.fillStyle = col; g.beginPath(); g.arc(a, b, r * sx, 0, 7); g.fill(); };
    g.fillStyle = '#7d7770'; g.fillRect(0, 0, CW, CH);
    // asphalt noise
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * CW, Math.random() * CH, 2, 2); }
    blocks.forEach(b => R(b.x - b.w / 2 - 2.5, b.x + b.w / 2 + 2.5, b.z - b.d / 2 - 2.5, b.z + b.d / 2 + 2.5, '#d3c9b6'));
    R(-310, 310, -32, -14, '#d8cdb6'); R(-310, 310, 14, 32, '#d8cdb6');   // quays
    R(-310, 310, -32, -29, '#7d7770'); R(-310, 310, 29, 32, '#7d7770');   // quay roads
    R(-150, -90, 25, 185, '#d6c39c'); R(-142, -98, 92, 182, '#7fa857');   // Champ de Mars
    R(-136, -104, 98, 176, '#86b05e');
    C(-120, 62, 30, '#d6c39c');
    R(-14, 14, -200, -30, '#76716b'); R(-16, -11, -200, -30, '#d3c9b6'); R(11, 16, -200, -30, '#d3c9b6');
    C(0, -178, 44, '#76716b'); C(0, -178, 16, '#d8cdb5');
    R(-34, 14, -72, -24, '#dcd1ba'); C(0, -44, 6, '#cdbf9f');
    R(16, 64, -70, -26, '#d9c9a3'); R(20, 60, -66, -50, '#80aa59'); R(20, 60, -46, -30, '#80aa59'); C(40, -48, 5, '#5f8fae');
    R(64, 120, -78, -20, '#d8cdb5');
    C(HILL.x, HILL.z, HILL.r, '#7aa556'); C(HILL.x, HILL.z, 22, '#e2d8c4');
    // river cut-out (alpha 0) + island
    const [rx1, rz1] = toPx(-310, -RIVER_Z), [rx2, rz2] = toPx(310, RIVER_Z); g.clearRect(rx1, rz1, rx2 - rx1, rz2 - rz1);
    R(ISLAND.x1, ISLAND.x2, ISLAND.z1, ISLAND.z2, '#d8cdb5'); C(ISLAND.x2 - 4, 0, 10.5, '#d8cdb5'); R(ISLAND.x1 + 34, ISLAND.x2 - 6, -6, 6, '#e2d8c4');
  }
  const groundTex = new THREE.CanvasTexture(groundCanvas); groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = 8;
  const gGeo = new THREE.PlaneGeometry(MAP.x2 - MAP.x1, MAP.z2 - MAP.z1, 150, 125); gGeo.rotateX(-Math.PI / 2);
  gGeo.translate((MAP.x1 + MAP.x2) / 2, 0, (MAP.z1 + MAP.z2) / 2);
  { const p = gGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i))); gGeo.computeVertexNormals(); }
  const ground = new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95, alphaTest: 0.5 }));
  ground.receiveShadow = true; scene.add(ground);

  // river, quay walls, island walls
  const waterTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#356f8f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { g.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.12})`; g.lineWidth = 1 + Math.random() * 2; const y = Math.random() * h, x = Math.random() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + Math.random() * 40, y); g.stroke(); }
  });
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(40, 2);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(620, RIVER_Z * 2), new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.15, metalness: 0.25, color: '#9cc6dd' }));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.6; scene.add(water);
  const wallGeo = new THREE.BoxGeometry(1, 1, 1);
  const addBox = (mat, x, y, z, w, h, d, shadow = true) => { const m = new THREE.Mesh(wallGeo, mat); m.position.set(x, y, z); m.scale.set(w, h, d); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; };
  addBox(M.quay, 0, -1.3, -RIVER_Z - 0.5, 620, 2.6, 1, false); addBox(M.quay, 0, -1.3, RIVER_Z + 0.5, 620, 2.6, 1, false);
  addBox(M.quay, (ISLAND.x1 + ISLAND.x2) / 2, -1.3, 0, ISLAND.x2 - ISLAND.x1, 2.6, ISLAND.z2 * 2, false);
  // quay parapets
  for (const z of [-RIVER_Z - 0.3, RIVER_Z + 0.3]) {
    let start = -300;
    const cuts = BRIDGES.filter(b => (z < 0 ? b.z1 < -RIVER_Z : b.z2 > RIVER_Z)).map(b => [b.x - b.w / 2, b.x + b.w / 2]).sort((a, b) => a[0] - b[0]);
    for (const [a, b] of [...cuts, [300, 300]]) { if (a > start) addBox(M.stoneDark, (start + a) / 2, 0.45, z, a - start, 0.9, 0.6, false); start = b; }
  }
  // bridges
  BRIDGES.forEach(b => {
    const len = b.z2 - b.z1, cz = (b.z1 + b.z2) / 2;
    addBox(M.stone, b.x, -0.45, cz, b.w, 0.9, len);
    addBox(M.stoneDark, b.x - b.w / 2 + 0.3, 0.5, cz, 0.6, 1, len); addBox(M.stoneDark, b.x + b.w / 2 - 0.3, 0.5, cz, 0.6, 1, len);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(len / 2.6, len / 2.6, b.w - 0.4, 24, 1, true, Math.PI / 2, Math.PI), M.stoneDark);
    if (len > 12) { arch.rotation.z = Math.PI / 2; arch.position.set(b.x, -1.2, cz); arch.scale.set(1, 1, 0.35); scene.add(arch); }
  });

  // ---------- buildings (instanced) ----------
  const facadeTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ecdfc6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9cbae'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 1);
    g.fillStyle = '#cfbf9e'; g.fillRect(0, h - 58, w, 58);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const x = 12 + c * 41, y = 16 + r * 50;
      g.fillStyle = r === 3 ? '#4a3f36' : '#46566b'; g.fillRect(x, y, 22, r === 3 ? 38 : 32);
      g.fillStyle = '#2f2c2c'; if (r === 1) g.fillRect(x - 4, y + 30, 30, 3);
    }
  });
  const facadeGlow = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) if (Math.random() < 0.55) { g.fillStyle = Math.random() < 0.5 ? '#ffcf87' : '#ffb35c'; g.fillRect(12 + c * 41, 16 + r * 50, 22, 32); }
    for (let c = 0; c < 6; c++) if (Math.random() < 0.7) { g.fillStyle = '#ffd59a'; g.fillRect(12 + c * 41, 166, 22, 38); }
  });
  const facadeMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.9, emissiveMap: facadeGlow, emissive: '#ffffff', emissiveIntensity: 0 });
  const roofGeo = new THREE.CylinderGeometry(0.36, 0.5, 1, 4, 1); roofGeo.rotateY(Math.PI / 4); roofGeo.translate(0, 0.5, 0);
  const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, 0.5, 0);
  const parts = [];
  blocks.forEach(b => {
    const split = Math.random() < 0.6, n = split ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const w = b.w / n, cx = b.x - b.w / 2 + w * (i + 0.5), h = 14 + Math.floor(Math.random() * 3) * 3;
      parts.push({ x: cx, z: b.z, w, d: b.d, h, y: groundHeight(cx, b.z) });
    }
    addRect(b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2);
  });
  const walls = new THREE.InstancedMesh(bGeo, facadeMat, parts.length);
  const roofs = new THREE.InstancedMesh(roofGeo, M.roof, parts.length);
  const dummy = new THREE.Object3D();
  parts.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(p.w, p.h, p.d); dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix);
    dummy.position.y = p.y + p.h; dummy.scale.set(p.w / 0.707, 4.5, p.d / 0.707); dummy.updateMatrix(); roofs.setMatrixAt(i, dummy.matrix);
  });
  walls.castShadow = walls.receiveShadow = roofs.castShadow = true; scene.add(walls, roofs);

  // ---------- landmarks ----------
  const latticeTex = canvasTex(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 7;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.lineWidth = 4; for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 64); g.moveTo(w, y); g.lineTo(0, y + 64); g.stroke(); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  latticeTex.wrapS = latticeTex.wrapT = THREE.RepeatWrapping;
  const latticeMat = new THREE.MeshStandardMaterial({ color: '#7a5438', map: latticeTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.35 });
  const sparkPts = [];
  const frustum = (rb, rt, h, y, x, z, rep = 4) => {
    const geo = new THREE.CylinderGeometry(rt, rb, h, 4, 1, true); geo.rotateY(Math.PI / 4);
    const t = latticeTex.clone(); t.needsUpdate = true; t.repeat.set(rep, Math.max(1, Math.round(h / 9)));
    const m = new THREE.Mesh(geo, latticeMat.clone()); m.material.map = t; m.position.set(x, y + h / 2, z); m.castShadow = true; scene.add(m);
    for (let i = 0; i < 70; i++) { const yy = Math.random(), r = rb + (rt - rb) * yy, a = Math.floor(Math.random() * 4) * Math.PI / 2 + (Math.random() - 0.5) * 1.4; sparkPts.push(x + Math.cos(a) * r * 0.72, y + yy * h, z + Math.sin(a) * r * 0.72); }
    return m;
  };
  { // Eiffel
    const ex = -120, ez = 62;
    const up = new THREE.Vector3(0, 1, 0);
    for (const [sxn, szn] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const a = new THREE.Vector3(ex + sxn * 17, 0, ez + szn * 17), b = new THREE.Vector3(ex + sxn * 9.5, 19, ez + szn * 9.5);
      const dir = b.clone().sub(a), len = dir.length();
      const geo = new THREE.CylinderGeometry(2.1, 3.6, len, 4, 1, true); geo.rotateY(Math.PI / 4);
      const t = latticeTex.clone(); t.needsUpdate = true; t.repeat.set(2, 3);
      const leg = new THREE.Mesh(geo, latticeMat.clone()); leg.material.map = t;
      leg.position.copy(a.clone().add(b).multiplyScalar(0.5)); leg.quaternion.setFromUnitVectors(up, dir.normalize()); leg.castShadow = true; scene.add(leg);
      addCircle(ex + sxn * 16, ez + szn * 16, 3.2);
    }
    for (let k = 0; k < 4; k++) { // base arches
      const arc = new THREE.Mesh(new THREE.TorusGeometry(10, 0.7, 6, 24, Math.PI), M.bronze);
      arc.position.set(ex, 6, ez); arc.rotation.y = k * Math.PI / 2; arc.translateZ(14.5); scene.add(arc);
    }
    addBox(M.bronze, ex, 19.2, ez, 27, 1.6, 27); addBox(M.gold, ex, 20.4, ez, 27.4, 0.5, 27.4, false);
    frustum(13.5, 7.5, 18, 20, ex, ez, 3);
    addBox(M.bronze, ex, 38.6, ez, 15, 1.2, 15);
    frustum(7.2, 1.7, 46, 39, ex, ez, 2);
    addBox(M.bronze, ex, 86, ez, 4, 3, 4);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.5, 9, 6), M.bronze); ant.position.set(ex, 92, ez); scene.add(ant);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe8b0' })); beacon.position.set(ex, 97, ez); scene.add(beacon);
  }
  // Eiffel sparkle (night)
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(sparkPts, 3));
  const sparkCol = new Float32Array(sparkPts.length); sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const glowTex = canvasTex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,230,180,.75)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const sparkle = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 2.2, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(sparkle);

  { // Arc de Triomphe
    const ax = 0, az = -178, W = 22, D = 11;
    addBox(M.stone, ax - 7.5, 8.5, az, 7, 17, D);
    addBox(M.stone, ax + 7.5, 8.5, az, 7, 17, D);
    addBox(M.stone, ax, 20.5, az, W, 8, D); addBox(M.stoneDark, ax, 16.2, az, W + 0.6, 0.8, D + 0.6); addBox(M.stoneDark, ax, 24.8, az, W + 0.8, 0.8, D + 0.8);
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, D, 20, 1, true, -Math.PI / 2, Math.PI), M.stoneDark);
    vault.rotation.x = Math.PI / 2; vault.position.set(ax, 13, az); vault.material = M.stoneDark; scene.add(vault);
    addBox(M.stone, ax, 15.5, az, 8, 3, D);
    addRect(ax - 11, ax - 4, az - 5.5, az + 5.5); addRect(ax + 4, ax + 11, az - 5.5, az + 5.5);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb347' })); flame.position.set(ax, 0.5, az); scene.add(flame);
  }
  { // Concorde: obelisk + fountains
    const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.2, 22, 4), new THREE.MeshStandardMaterial({ color: '#d7b98a', roughness: 0.8 }));
    ob.rotation.y = Math.PI / 4; ob.position.set(0, 13.5, -44); ob.castShadow = true; scene.add(ob);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2, 4), M.gold); tip.rotation.y = Math.PI / 4; tip.position.set(0, 25.5, -44); scene.add(tip);
    addBox(M.stoneDark, 0, 1.25, -44, 4, 2.5, 4); addRect(-2.2, 2.2, -46.2, -41.8);
    for (const fx of [-18, 18]) {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.4, 1, 32), M.stoneDark); basin.position.set(fx, 0.5, -44); basin.receiveShadow = true; scene.add(basin);
      const wtr = new THREE.Mesh(new THREE.CircleGeometry(5.5, 32), new THREE.MeshStandardMaterial({ color: '#5d9cc0', roughness: 0.1, metalness: 0.3 })); wtr.rotation.x = -Math.PI / 2; wtr.position.set(fx, 1.02, -44); scene.add(wtr);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1, 4, 12), M.bronze); col.position.set(fx, 3, -44); scene.add(col);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1, 0.8, 16), M.bronze); bowl.position.set(fx, 5.2, -44); scene.add(bowl);
      addCircle(fx, -44, 6.4);
    }
  }
  { // Tuileries pond
    const pond = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshStandardMaterial({ color: '#5d9cc0', roughness: 0.1, metalness: 0.3 })); pond.rotation.x = -Math.PI / 2; pond.position.set(40, 0.05, -48); scene.add(pond);
    addCircle(40, -48, 5);
  }
  { // Louvre: U-shape + pyramid
    const H = 16;
    const wing = (x1, x2, z1, z2) => { const w = x2 - x1, d = z2 - z1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
      const m = new THREE.Mesh(bGeo, facadeMat); m.position.set(cx, 0, cz); m.scale.set(w, H, d); m.castShadow = m.receiveShadow = true; scene.add(m);
      const r = new THREE.Mesh(roofGeo, M.roof); r.position.set(cx, H, cz); r.scale.set(w / 0.707, 5, d / 0.707); r.castShadow = true; scene.add(r);
      addRect(x1, x2, z1, z2); };
    wing(70, 116, -76, -66); wing(70, 116, -28, -18); wing(106, 116, -66, -28);
    const pyrMat = new THREE.MeshPhysicalMaterial({ color: '#bfe3f2', roughness: 0.05, metalness: 0.1, transmission: 0.6, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(11, 13, 4, 1, true), pyrMat); pyr.rotation.y = Math.PI / 4; pyr.position.set(88, 6.5, -47); scene.add(pyr);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ConeGeometry(11, 13, 4, 6)), new THREE.LineBasicMaterial({ color: '#3c4a52' }));
    edges.rotation.y = Math.PI / 4; edges.position.copy(pyr.position); scene.add(edges);
    addRect(80.5, 95.5, -54.5, -39.5);
  }
  { // Notre-Dame
    const nx = 160, nz = 0;
    addBox(M.stone, nx + 6, 9, nz, 30, 18, 12);
    const roofShape = new THREE.Shape(); roofShape.moveTo(-6.4, 0); roofShape.lineTo(0, 8); roofShape.lineTo(6.4, 0); roofShape.lineTo(-6.4, 0);
    const rg = new THREE.ExtrudeGeometry(roofShape, { depth: 30, bevelEnabled: false }); rg.rotateY(Math.PI / 2);
    const rf = new THREE.Mesh(rg, M.roof); rf.position.set(nx - 9, 18, nz); rf.castShadow = true; scene.add(rf);
    addBox(M.stone, nx - 12, 12, nz, 6, 24, 14);
    addBox(M.stone, nx - 12, 26, nz - 4.5, 6, 6, 5); addBox(M.stone, nx - 12, 26, nz + 4.5, 6, 6, 5);
    addBox(M.stoneDark, nx - 12, 29.3, nz - 4.5, 6.4, 0.6, 5.4); addBox(M.stoneDark, nx - 12, 29.3, nz + 4.5, 6.4, 0.6, 5.4);
    const rose = new THREE.Mesh(new THREE.CircleGeometry(3, 24), new THREE.MeshStandardMaterial({ color: '#3d4d8c', emissive: '#6a5acd', emissiveIntensity: 0.2 }));
    rose.rotation.y = -Math.PI / 2; rose.position.set(nx - 15.05, 17, nz); scene.add(rose);
    for (const dz of [-2.5, 0, 2.5]) { const door = new THREE.Mesh(new THREE.PlaneGeometry(2, 5), new THREE.MeshStandardMaterial({ color: '#3a2c22' })); door.rotation.y = -Math.PI / 2; door.position.set(nx - 15.05, 2.5, nz + dz * 1.6); scene.add(door); }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4, 20, 8), M.roof); spire.position.set(nx + 10, 34, nz); scene.add(spire);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) addBox(M.stoneDark, nx - 4 + i * 6, 7, nz + s * 7.5, 1.2, 14, 3);
    addRect(nx - 15, nx + 21, nz - 9, nz + 9);
  }
  { // Sacré-Cœur on the hill
    const sx0 = HILL.x, sz0 = HILL.z, y0 = HILL.h;
    addBox(M.white, sx0, y0 + 7, sz0, 26, 14, 30);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 8, 24), M.white); drum.position.set(sx0, y0 + 18, sz0 - 2); drum.castShadow = true; scene.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.white); dome.scale.y = 1.5; dome.position.set(sx0, y0 + 22, sz0 - 2); dome.castShadow = true; scene.add(dome);
    const lan = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3, 12), M.white); lan.position.set(sx0, y0 + 32.5, sz0 - 2); scene.add(lan);
    const cross = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3, 8), M.gold); cross.position.set(sx0, y0 + 35.5, sz0 - 2); scene.add(cross);
    for (const [dx, dz] of [[-9, 10], [9, 10], [-9, -12], [9, -12]]) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.white); d.scale.y = 1.4; d.position.set(sx0 + dx, y0 + 14, sz0 + dz); scene.add(d);
    }
    addBox(M.white, sx0, y0 + 14, sz0 - 18, 6, 28, 6);
    addRect(sx0 - 13, sx0 + 13, sz0 - 21, sz0 + 15);
  }

  // ---------- trees ----------
  const trees = [];
  const addTree = (x, z) => { if (!isWater(x, z)) { trees.push([x, z]); addCircle(x, z, 0.55); } };
  for (let x = -290; x <= 290; x += 13) for (const z of [-24, 24]) if (!BRIDGES.some(b => Math.abs(x - b.x) < b.w / 2 + 3)) addTree(x, z);
  for (let z = -160; z <= -58; z += 11) for (const x of [-13.5, 13.5]) addTree(x, z);
  for (let z = 100; z <= 176; z += 10) for (const x of [-146, -94]) addTree(x, z);
  for (let x = 22; x <= 60; x += 8) for (const z of [-68, -28]) addTree(x, z);
  for (let a = 0; a < 18; a++) { const r = HILL.r - 10 - (a % 3) * 9, an = a / 18 * Math.PI * 2; addTree(HILL.x + Math.cos(an) * r, HILL.z + Math.sin(an) * r + 20); }
  {
    const trunkM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 6).translate(0, 1.5, 0), M.trunk, trees.length);
    const crownGeo = new THREE.IcosahedronGeometry(1, 1); crownGeo.translate(0, 1, 0);
    const crownM = new THREE.InstancedMesh(crownGeo, M.leaf, trees.length);
    const col = new THREE.Color();
    trees.forEach(([x, z], i) => {
      const y = groundHeight(x, z), s = 2.2 + Math.random() * 0.8;
      dummy.position.set(x, y, z); dummy.rotation.set(0, Math.random() * 6, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); trunkM.setMatrixAt(i, dummy.matrix);
      dummy.position.y = y + 2.4; dummy.scale.set(s, s * 1.15, s); dummy.updateMatrix(); crownM.setMatrixAt(i, dummy.matrix);
      crownM.setColorAt(i, col.setHSL(0.24 + Math.random() * 0.06, 0.45, 0.32 + Math.random() * 0.1));
    });
    trunkM.castShadow = crownM.castShadow = true; scene.add(trunkM, crownM);
  }

  // ---------- lamp + bench placements ----------
  const lamps = [], benches = []; // [x, z, rotY]
  for (let x = -288; x <= 288; x += 22) for (const z of [-17.5, 17.5]) {
    if (BRIDGES.some(b => Math.abs(x - b.x) < b.w / 2 + 2)) continue;
    lamps.push([x, z, z < 0 ? Math.PI / 2 : -Math.PI / 2]);
    const bx = x + 11; if (!BRIDGES.some(b => Math.abs(bx - b.x) < b.w / 2 + 3) && bx < 290) benches.push([bx, z < 0 ? -16.4 : 16.4, z < 0 ? 0 : Math.PI]);
  }
  for (let z = -165; z <= -55; z += 16) { lamps.push([-11.6, z, 0], [11.6, z, Math.PI]); }
  for (let z = -158; z <= -62; z += 32) benches.push([-14.5, z + 8, Math.PI / 2], [14.5, z + 8, -Math.PI / 2]);
  for (let z = 104; z <= 176; z += 18) { lamps.push([-140, z, 0], [-100, z, Math.PI]); benches.push([-138.5, z + 9, Math.PI / 2], [-101.5, z + 9, -Math.PI / 2]); }
  for (let a = 0; a < 10; a++) { const an = a / 10 * Math.PI * 2; lamps.push([Math.cos(an) * 30, -178 + Math.sin(an) * 30, -an]); }
  for (const [x, z] of [[-26, -60], [-26, -28], [10, -60], [10, -28]]) lamps.push([x, z, 0]);
  for (let x = 24; x <= 56; x += 16) { lamps.push([x, -38.5, 0]); benches.push([x + 8, -46, Math.PI / 2]); benches.push([x + 8, -58, Math.PI / 2]); }
  for (const [x, z, r] of [[76, -60, 0], [76, -34, 0], [100, -60, Math.PI], [100, -34, Math.PI]]) lamps.push([x, z, r]);
  for (const x of [128, 146, 186]) { lamps.push([x, -8, Math.PI / 2], [x, 8, -Math.PI / 2]); }
  benches.push([140, -7.8, 0], [140, 7.8, Math.PI], [190, 0, -Math.PI / 2]);
  for (let a = 0; a < 8; a++) { const an = a / 8 * Math.PI * 2; const x = HILL.x + Math.cos(an) * 26, z = HILL.z + Math.sin(an) * 26 + 6; lamps.push([x, z, -an]); if (a % 2) benches.push([HILL.x + Math.cos(an + 0.2) * 24, HILL.z + Math.sin(an + 0.2) * 24 + 6, -an - Math.PI / 2]); }
  lamps.forEach(([x, z]) => addCircle(x, z, 0.35));
  benches.forEach(([x, z]) => addCircle(x, z, 0.95));

  // glow points + light pools + real point lights near player
  const LAMP_S = 2.25, BENCH_S = 0.95, HERO_S = 0.9;
  const headLocal = new THREE.Vector3(-0.2 * LAMP_S, 1.56 * LAMP_S, 0);
  const glowPos = [], lampHeads = [];
  lamps.forEach(([x, z, r]) => {
    const v = headLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), r); const y = groundHeight(x, z);
    glowPos.push(x + v.x, y + v.y, z + v.z); lampHeads.push(new THREE.Vector3(x + v.x, y + v.y, z + v.z));
  });
  const glowGeo = new THREE.BufferGeometry(); glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  const glowMat = new THREE.PointsMaterial({ size: 3.2, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffd9a0', opacity: 0 });
  scene.add(new THREE.Points(glowGeo, glowMat));
  const poolTex = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,200,130,.85)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: true });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), poolMat, lampHeads.length);
  lampHeads.forEach((h, i) => { dummy.position.set(h.x, groundHeight(h.x, h.z) + 0.04, h.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pools.setMatrixAt(i, dummy.matrix); });
  scene.add(pools);
  const pLights = Array.from({ length: 6 }, () => { const l = new THREE.PointLight('#ffc27a', 0, 16, 1.6); scene.add(l); return l; });

  // ---------- boat ----------
  const boat = new THREE.Group();
  { const hull = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 4.2), new THREE.MeshStandardMaterial({ color: '#f2f2f2' })); hull.position.y = 0.2; boat.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(16.05, 0.35, 4.25), new THREE.MeshStandardMaterial({ color: '#1f4e8c' })); stripe.position.y = -0.2; boat.add(stripe);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(11, 1.6, 3.6), new THREE.MeshPhysicalMaterial({ color: '#9fd0e8', roughness: 0.1, transparent: true, opacity: 0.6 })); cabin.position.set(-0.5, 1.7, 0); boat.add(cabin);
    const top = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.15, 3.7), new THREE.MeshStandardMaterial({ color: '#1f4e8c' })); top.position.set(-0.5, 2.55, 0); boat.add(top);
    boat.traverse(o => { if (o.isMesh) o.castShadow = true; });
    boat.position.set(-200, -1.5, 6); scene.add(boat); }
  let boatDir = 1;

  // ---------- labels ----------
  const labels = LANDMARKS.map(l => {
    const tex = canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = 'rgba(255,250,240,.93)'; const r = 40; g.beginPath(); g.roundRect(8, 16, w - 16, h - 32, r); g.fill();
      g.fillStyle = '#d9532b'; g.beginPath(); g.arc(58, h / 2, 26, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = '900 30px Nunito, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(LANDMARKS.indexOf(l) + 1), 58, h / 2 + 1);
      g.fillStyle = '#1b1b22'; g.font = '900 40px Nunito, system-ui'; g.textAlign = 'left'; g.fillText(l.name, 98, h / 2 + 2);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false })); s.renderOrder = 10;
    const hy = { eiffel: 104, arc: 31, champs: 9, concorde: 31, louvre: 26, notredame: 44, sacrecoeur: 52 }[l.id];
    s.position.set(l.x, hy, l.z); s.userData.base = 1; scene.add(s); return s;
  });

  // ---------- hero + props (GLB) ----------
  const hero = new THREE.Group(); scene.add(hero);
  const heroPos = new THREE.Vector3(...(saved.pos || [-120, 0, 150]));
  let heading = saved.heading ?? Math.PI;
  hero.position.copy(heroPos);
  const shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
  scene.add(shadowBlob);
  let heroMesh = null;

  const loadBar = $('.pg-bar i');
  const sizes = { 'explorer.glb': 1824224, 'lamp.glb': 534264, 'bench.glb': 1933948 }, got = {};
  const progress = () => { const t = Object.values(sizes).reduce((a, b) => a + b, 0), g = Object.values(got).reduce((a, b) => a + b, 0); loadBar.style.width = Math.min(100, g / t * 100) + '%'; };
  const loader = new GLTFLoader();
  const load = name => new Promise((res, rej) => loader.load(assetBase + name, res, e => { got[name] = e.loaded; progress(); }, rej));
  function firstMesh(gltf) { let m = null; gltf.scene.traverse(o => { if (o.isMesh && !m) m = o; }); return m; }
  Promise.all([load('explorer.glb'), load('lamp.glb'), load('bench.glb')]).then(([h, l, b]) => {
    if (disposed) return;
    heroMesh = firstMesh(h);
    heroMesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    heroMesh.castShadow = true; heroMesh.scale.setScalar(HERO_S); hero.add(heroMesh);
    const inst = (gltf, list, s) => {
      const src = firstMesh(gltf); const im = new THREE.InstancedMesh(src.geometry, src.material, list.length);
      list.forEach(([x, z, r], i) => { dummy.position.set(x, groundHeight(x, z), z); dummy.rotation.set(0, r, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
      im.castShadow = true; im.receiveShadow = true; scene.add(im); return im;
    };
    const lampIM = inst(l, lamps, LAMP_S); lampIM.material.envMapIntensity = 1;
    inst(b, benches, BENCH_S);
    $('.pg-load').remove();
  }).catch(err => { $('.pg-load div').innerHTML = '<b>Gagal memuat</b>' + String(err?.message || err); });

  // ---------- mode ----------
  let mode = saved.mode || 'senja';
  function applyMode(m) {
    mode = m; const c = MODES[m];
    skyMat.uniforms.top.value.set(c.top); skyMat.uniforms.bottom.value.set(c.bottom); scene.fog.color.set(c.bottom);
    sun.intensity = c.sun; sun.color.set(c.sunColor); hemi.intensity = c.hemi;
    hemi.color.set(m === 'malam' ? '#7d8fd6' : '#ffffff'); hemi.groundColor.set(m === 'siang' ? '#8a7a5f' : '#3b2f2a');
    glowMat.opacity = c.glow; facadeMat.emissiveIntensity = c.win; poolMat.opacity = c.pool * 0.7;
    pLights.forEach(p => p.intensity = c.pl);
    renderer.toneMappingExposure = c.exposure;
    sparkle.visible = m === 'malam';
    $('[data-a=mode]').textContent = MODE_LABEL[m];
  }
  applyMode(mode);

  // ---------- input ----------
  const keys = {};
  let runToggle = false;
  const onKey = (e, down) => {
    const k = e.key.toLowerCase(); keys[k] = down;
    if (down && k === 'n') applyMode(MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % 3]);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  };
  const kd = e => onKey(e, true), ku = e => onKey(e, false);
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  root.querySelector('.pg-btns').addEventListener('click', e => {
    const a = e.target.dataset.a;
    if (a === 'mode') applyMode(MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % 3]);
    if (a === 'run') { runToggle = !runToggle; e.target.style.background = runToggle ? '#d9532b' : ''; e.target.style.color = runToggle ? '#fff' : ''; }
  });
  $('.pg-done button').addEventListener('click', () => $('.pg-done').classList.remove('show'));

  let camYaw = heading + Math.PI, camPitch = 0.32, camDist = 9;
  const joy = { id: null, x: 0, y: 0 }, drag = { id: null, x: 0, y: 0 };
  const joyEl = $('.pg-joy'), joyKnob = $('.pg-joy i');
  const cvs = renderer.domElement;
  cvs.addEventListener('pointerdown', e => {
    const jr = joyEl.getBoundingClientRect();
    if (e.pointerType === 'touch' && joy.id === null && e.clientX < jr.right + 40 && e.clientY > jr.top - 40) { joy.id = e.pointerId; joy.cx = jr.left + jr.width / 2; joy.cy = jr.top + jr.height / 2; }
    else if (drag.id === null) { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; }
    cvs.setPointerCapture(e.pointerId);
  });
  cvs.addEventListener('pointermove', e => {
    if (e.pointerId === joy.id) { let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const l = Math.hypot(dx, dy), m = 50; if (l > m) { dx *= m / l; dy *= m / l; } joy.x = dx / m; joy.y = dy / m; joyKnob.style.transform = `translate(${dx}px,${dy}px)`; }
    else if (e.pointerId === drag.id) { camYaw -= (e.clientX - drag.x) * 0.006; camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - drag.y) * 0.004, -0.75, 1.2); drag.x = e.clientX; drag.y = e.clientY; }
  });
  const up = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; joyKnob.style.transform = ''; } if (e.pointerId === drag.id) drag.id = null; };
  cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
  cvs.addEventListener('wheel', e => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.01, 4, 30); e.preventDefault(); }, { passive: false });

  // ---------- minimap ----------
  const mapCvs = $('.pg-map'), mctx = mapCvs.getContext('2d');
  const mapBase = document.createElement('canvas'); mapBase.width = 340; mapBase.height = 284;
  { const g = mapBase.getContext('2d'); g.fillStyle = '#5d9cc0'; g.fillRect(0, 0, 340, 284); g.drawImage(groundCanvas, 0, 0, 340, 284);
    g.fillStyle = '#a99c84'; parts.forEach(p => { const [a, b] = toPx(p.x - p.w / 2, p.z - p.d / 2); g.fillRect(a / CW * 340, b / CH * 284, p.w * sx / CW * 340, p.d * sx / CW * 340); }); }
  function drawMap() {
    const W = mapCvs.width, H = mapCvs.height; mctx.clearRect(0, 0, W, H);
    mctx.drawImage(mapBase, 0, 0, W, H);
    const P = (x, z) => [(x - MAP.x1) / (MAP.x2 - MAP.x1) * W, (z - MAP.z1) / (MAP.z2 - MAP.z1) * H];
    LANDMARKS.forEach((l, i) => { const [a, b] = P(l.x, l.z); mctx.fillStyle = collected.has(l.id) ? '#d9532b' : '#fffaf0'; mctx.strokeStyle = '#1b1b22'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(a, b, 5.5, 0, 7); mctx.fill(); mctx.stroke();
      mctx.fillStyle = collected.has(l.id) ? '#fff' : '#1b1b22'; mctx.font = '800 8px system-ui'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText(i + 1, a, b + 0.5); });
    const [px, pz] = P(hero.position.x, hero.position.z);
    mctx.save(); mctx.translate(px, pz); mctx.rotate(-heading + Math.PI); mctx.fillStyle = '#1f6feb'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5;
    mctx.beginPath(); mctx.moveTo(0, -7); mctx.lineTo(5, 5); mctx.lineTo(0, 2.5); mctx.lineTo(-5, 5); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
  }

  // ---------- landmark proximity ----------
  const card = $('.pg-card'), toast = $('.pg-toast');
  let nearId = null, toastT = 0;
  function checkLandmarks() {
    let near = null;
    for (const l of LANDMARKS) if (Math.hypot(hero.position.x - l.x, hero.position.z - l.z) < l.r) { near = l; break; }
    if ((near?.id ?? null) !== nearId) {
      nearId = near?.id ?? null;
      if (near) {
        const isNew = !collected.has(near.id);
        card.querySelector('h3').textContent = near.name; card.querySelector('.fact').textContent = near.fact; card.querySelector('.tip').textContent = 'Tips FAO: ' + near.tip;
        card.querySelector('.pg-badge').textContent = isNew ? 'Stamp didapat' : 'Sudah dikunjungi';
        card.classList.add('show');
        if (isNew) {
          collected.add(near.id); renderStamps(); try { localStorage.setItem('pg-stamps', JSON.stringify([...collected])); } catch (e) {}
          toast.textContent = `Stamp ${collected.size}/7: ${near.name}`; toast.classList.add('show'); toastT = 2.8;
          if (collected.size === LANDMARKS.length) setTimeout(() => $('.pg-done').classList.add('show'), 1600);
        }
      } else card.classList.remove('show');
    }
  }

  // ---------- state for hot reload ----------
  window.claude?.hot?.snapshot?.(() => ({ stamps: [...collected], pos: hero.position.toArray(), heading, mode }));

  // ---------- loop ----------
  function resize() { const w = root.clientWidth, h = root.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(root); resize();
  const clock = new THREE.Clock();
  let walkT = 0, speedNow = 0, sparkT = 0, lightT = 0, mapT = 0;
  const camPos = new THREE.Vector3(), camTarget = new THREE.Vector3(), lookTarget = new THREE.Vector3();
  let raf = 0;
  function tick() {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;

    // movement relative to camera
    let ix = 0, iz = 0;
    if (keys.w || keys.arrowup) iz += 1; if (keys.s || keys.arrowdown) iz -= 1;
    if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
    ix += joy.x; iz -= joy.y;
    const mag = Math.min(1, Math.hypot(ix, iz));
    const run = keys.shift || runToggle || Math.hypot(joy.x, joy.y) > 0.95;
    const target = mag > 0.05 ? (run ? 11 : 5.2) * mag : 0;
    speedNow += (target - speedNow) * Math.min(1, dt * 8);
    if (mag > 0.05) {
      const fwdYaw = camYaw + Math.PI; // camera looks toward hero
      const want = fwdYaw - Math.atan2(ix, iz); // A = kiri, D = kanan (relatif ke kamera)
      let d = want - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * Math.min(1, dt * 10);
    }
    if (speedNow > 0.01) {
      const vx = Math.sin(heading) * speedNow * dt, vz = Math.cos(heading) * speedNow * dt;
      const p = hero.position;
      if (!blocked(p.x + vx, p.z + vz)) { p.x += vx; p.z += vz; }
      else if (!blocked(p.x + vx, p.z)) p.x += vx;
      else if (!blocked(p.x, p.z + vz)) p.z += vz;
    }
    const gy = groundHeight(hero.position.x, hero.position.z);
    walkT += dt * speedNow * 1.6;
    const bob = Math.abs(Math.sin(walkT)) * Math.min(1, speedNow / 5) * 0.12;
    hero.position.y = gy + bob;
    hero.rotation.set(0, heading, 0);
    if (heroMesh) { heroMesh.rotation.z = Math.sin(walkT) * 0.06 * Math.min(1, speedNow / 5); heroMesh.rotation.x = Math.min(speedNow / 11, 1) * 0.12; heroMesh.scale.set(HERO_S, HERO_S * (1 - bob * 0.25), HERO_S); }
    shadowBlob.position.set(hero.position.x, gy + 0.03, hero.position.z);

    // camera follow (auto settle behind hero while moving)
    if (drag.id === null && speedNow > 0.5) { let d = (heading + Math.PI) - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * dt * 1.2; }
    camTarget.set(hero.position.x, gy + 1.6, hero.position.z);
    // pitch di bawah 0.05 = kamera turun dekat tanah lalu mendongak ke atas
    const pp = Math.max(camPitch, 0.05);
    camPos.set(camTarget.x + Math.sin(camYaw) * Math.cos(pp) * camDist, camTarget.y + Math.sin(pp) * camDist, camTarget.z + Math.cos(camYaw) * Math.cos(pp) * camDist);
    lookTarget.copy(camTarget); lookTarget.y += Math.max(0, 0.05 - camPitch) * camDist * 2.6;
    camPos.y = Math.max(camPos.y, groundHeight(camPos.x, camPos.z) + 0.6);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 8)); camera.lookAt(lookTarget);

    // sun follows player for crisp shadows
    const sp = MODES[mode].sunPos; sun.position.set(hero.position.x + sp[0] * 0.6, sp[1], hero.position.z + sp[2] * 0.6); sun.target.position.copy(hero.position);
    sky.position.copy(camera.position);

    // world animation
    waterTex.offset.x = t * 0.01;
    boat.position.x += boatDir * dt * 4; boat.position.y = -1.5 + Math.sin(t * 1.5) * 0.06;
    if (boat.position.x > 260 || boat.position.x < -260) { boatDir *= -1; boat.rotation.y = boatDir > 0 ? 0 : Math.PI; boat.position.z = boatDir > 0 ? 6 : -6; }
    if (sparkle.visible && (sparkT -= dt) < 0) { sparkT = 0.08; for (let i = 0; i < sparkCol.length; i++) sparkCol[i] = Math.random() < 0.18 ? 1 : 0; sparkGeo.attributes.color.needsUpdate = true; }
    if ((lightT -= dt) < 0 && MODES[mode].pl > 0) {
      lightT = 0.4; const hp = hero.position;
      const near = lampHeads.map(h => [h, (h.x - hp.x) ** 2 + (h.z - hp.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, pLights.length);
      near.forEach(([h], i) => pLights[i].position.copy(h).y -= 0.4);
    }
    labels.forEach(s => { const d = s.position.distanceTo(camera.position); const k = THREE.MathUtils.clamp(d * 0.045, 2.5, 22); s.scale.set(k * 4, k, 1); });
    checkLandmarks();
    if (toastT > 0 && (toastT -= dt) <= 0) toast.classList.remove('show');
    if ((mapT -= dt) < 0) { mapT = 0.1; drawMap(); }
    renderer.render(scene, camera);
  }
  tick();

  return {
    dispose() {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect();
      removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      renderer.dispose(); root.remove();
    },
  };
}
