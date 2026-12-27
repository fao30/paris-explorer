// Paris Explorer - FAO Tour
// Setiap tempat wisata adalah zona jalan-jalan radius 1 km dengan denah asli dari OpenStreetMap (skala 1:1).
// Pindah antar tempat wisata lewat menu Teleport.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ZONES, CITIES, ZONE_RADIUS, LANDMARK_MODELS, toLocal } from './zones.mjs';
const cityOf = z => CITIES.find(c => c.id === (z?.city || 'paris')) || CITIES[0];
const cityZones = z => ZONES.filter(q => (q.city || 'paris') === cityOf(z).id);

const MODES = {
  siang: { top: '#4f9be0', bottom: '#d6ebf7', sun: 2.6, sunColor: '#fff2dc', hemi: 1.0, sunPos: [80, 160, 50], glow: 0, win: 0, pool: 0, pl: 0, exposure: 1.0, fog: [350, 2400] },
  senja: { top: '#2b3d78', bottom: '#f4a35e', sun: 1.5, sunColor: '#ffae6b', hemi: 0.55, sunPos: [-160, 45, 70], glow: 0.9, win: 0.55, pool: 0.55, pl: 14, exposure: 1.05, fog: [250, 1900] },
  malam: { top: '#060a1c', bottom: '#1c2a55', sun: 0.35, sunColor: '#8ea6ff', hemi: 0.22, sunPos: [90, 160, -70], glow: 1.3, win: 1.0, pool: 1.0, pl: 26, exposure: 1.15, fog: [160, 1300] },
};
const MODE_ORDER = ['senja', 'malam', 'siang'];
const MODE_LABEL = { siang: 'Siang', senja: 'Senja', malam: 'Malam' };
const LABEL_Y = { eiffel: 345, arc: 60, champs: 14, concorde: 32, louvre: 36, notredame: 82, sacrecoeur: 130, redsquare: 48 };
const LAMP_S = 2.25, BENCH_S = 0.95, HERO_S = 0.9;

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function pointInRing(x, y, r) {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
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
.pg-btn.hot{background:#d9532b;color:#fff}
.pg-btn:focus-visible{outline:3px solid #d9532b}
.pg-hint{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);background:rgba(20,20,28,.66);color:#fff;font-size:13px;padding:8px 14px;border-radius:999px;white-space:nowrap;max-width:calc(100vw - 330px);overflow:hidden;text-overflow:ellipsis}
.pg-attr{position:absolute;left:6px;bottom:2px;font-size:10px;color:rgba(255,255,255,.85);text-shadow:0 1px 2px #000}
.pg-attr a{color:inherit}
.pg-card{position:absolute;left:14px;bottom:20px;width:min(360px,calc(100vw - 28px));background:rgba(255,250,240,.96);border-radius:18px;padding:16px 18px;box-shadow:0 10px 30px rgba(0,0,0,.28);transform:translateY(130%);transition:transform .35s ease}
.pg-card.show{transform:none}
.pg-card h3{margin:0 0 6px;font-size:22px;font-weight:900;line-height:1.1}
.pg-card p{margin:0 0 8px;font-size:14px;line-height:1.45}
.pg-card .tip{background:#fde7d8;border-radius:10px;padding:8px 10px;font-size:13px;margin:0}
.pg-badge{display:inline-block;background:#d9532b;color:#fff;font-size:12px;font-weight:800;padding:3px 9px;border-radius:999px;margin-bottom:8px}
.pg-toast{position:absolute;left:50%;top:18px;transform:translate(-50%,-160%);background:#d9532b;color:#fff;font-weight:900;padding:10px 18px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.25);transition:transform .35s ease;white-space:nowrap}
.pg-toast.show{transform:translate(-50%,0)}
.pg-sig{position:absolute;left:50%;bottom:62px;transform:translateX(-50%);display:none;align-items:center;gap:8px;background:rgba(20,20,28,.78);color:#fff;font-weight:800;font-size:14px;padding:8px 14px;border-radius:999px;white-space:nowrap}
.pg-sig.show{display:flex}
.pg-sig i{width:14px;height:14px;border-radius:50%;background:#ff2a1a;box-shadow:0 0 10px #ff2a1a}
.pg-sig.go i{background:#36ff6a;box-shadow:0 0 10px #36ff6a}
.pg-cop{position:absolute;left:50%;top:22%;transform:translateX(-50%);width:min(380px,90vw);background:#fffaf0;border-radius:18px;padding:16px 18px;box-shadow:0 14px 40px rgba(0,0,0,.35);display:none;border-top:6px solid #1d2a52}
.pg-cop.show{display:block}
.pg-cop b{display:block;font-size:18px;font-weight:900;color:#1d2a52;margin-bottom:4px}
.pg-cop p{margin:0;font-size:14px;line-height:1.45}
.pg-load{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(#2b3d78,#f4a35e);color:#fff;z-index:6;text-align:center;padding:20px}
.pg-load b{display:block;font-size:30px;font-weight:900;margin-bottom:6px}
.pg-load.hide{display:none}
.pg-bar{width:min(320px,70vw);height:10px;border-radius:9px;background:rgba(255,255,255,.3);margin:14px auto 0;overflow:hidden}
.pg-bar i{display:block;height:100%;width:0;background:#fff;transition:width .2s}
.pg-tp{position:absolute;inset:0;display:none;place-items:center;background:rgba(10,12,30,.5);z-index:5}
.pg-tp.show{display:grid}
.pg-tp>div{background:#fffaf0;border-radius:20px;padding:20px;width:min(440px,92vw);box-shadow:0 20px 50px rgba(0,0,0,.4)}
.pg-tp h2{margin:0 0 4px;font-size:24px;font-weight:900}
.pg-tp p{margin:0 0 12px;font-size:14px;color:#5a5560}
.pg-tp ul{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:8px}
.pg-tp li button{width:100%;min-height:48px;display:flex;align-items:center;gap:12px;border:2px solid #eadfca;background:#fff;border-radius:14px;padding:8px 12px;font:800 15px "Nunito",system-ui;cursor:pointer;text-align:left;color:#1b1b22}
.pg-tp li button:hover,.pg-tp li button:focus-visible{border-color:#d9532b;outline:none}
.pg-tp li button.cur{background:#fde7d8;border-color:#d9532b}
.pg-tp .n{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:#eadfca;font-size:13px;flex:none}
.pg-tp .on .n{background:#d9532b;color:#fff}
.pg-tp .s{margin-left:auto;font-size:12px;color:#8a8090;font-weight:700}
.pg-tp li.city{font-weight:900;font-size:13px;color:#8a8090;margin:6px 0 -2px}
.pg-tp ul{max-height:min(60vh,520px);overflow-y:auto}
.pg-done{position:absolute;inset:0;display:none;place-items:center;background:rgba(10,12,30,.55);z-index:4}
.pg-done.show{display:grid}
.pg-done>div{background:#fffaf0;border-radius:20px;padding:24px;max-width:min(420px,90vw);text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.4)}
.pg-done h2{margin:0 0 8px;font-size:28px;font-weight:900;line-height:1.1}
.pg-done a{color:#d9532b;font-weight:800}
.pg-joy{position:absolute;left:28px;bottom:120px;width:120px;height:120px;border-radius:50%;background:rgba(255,255,255,.22);border:2px solid rgba(255,255,255,.5);display:none}
.pg-joy i{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:rgba(255,250,240,.9)}
@media (pointer:coarse){.pg-joy{display:block}.pg-hint{display:none}}
@media (max-width:640px){.pg-map{width:120px;height:120px}.pg-title{font-size:15px}.pg-btn{padding:0 10px}}
@media (prefers-reduced-motion:reduce){.pg-card,.pg-toast{transition:none}}
`;

export function startGame(container, opts = {}) {
  const assetBase = opts.assetBase ?? '/models/';
  const dataBase = opts.dataBase ?? '/zones/';
  let disposed = false;

  // ---------- HUD ----------
  if (!document.getElementById('pg-style')) { const st = document.createElement('style'); st.id = 'pg-style'; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement('div'); root.className = 'pg-root'; container.appendChild(root);
  root.innerHTML = `
    <div class="pg-top"><div class="pg-pill"><div class="pg-title">Paris Explorer</div><div class="pg-sub">Kumpulkan 7 stamp paspor Paris</div><div class="pg-stamps"></div></div></div>
    <canvas class="pg-map" width="160" height="160"></canvas>
    <div class="pg-hint">WASD jalan · Shift lari · drag putar kamera · T teleport · N ganti waktu</div>
    <div class="pg-btns"><button class="pg-btn hot" data-a="tp">Teleport</button><button class="pg-btn" data-a="mode">Senja</button><button class="pg-btn" data-a="run">Lari</button></div>
    <div class="pg-attr">Peta © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></div>
    <div class="pg-card"><span class="pg-badge">Stamp didapat</span><h3></h3><p class="fact"></p><p class="tip"></p></div>
    <div class="pg-toast"></div>
    <div class="pg-sig"><i></i><span></span></div>
    <div class="pg-cop"><b>Polisi</b><p></p></div>
    <div class="pg-joy"><i></i></div>
    <div class="pg-tp"><div><h2>Teleport</h2><p>Pilih kota dan tempat wisata. Di setiap tempat kamu bisa jalan-jalan sejauh 1 km.</p><ul></ul><button class="pg-btn" data-a="tpclose">Tutup</button></div></div>
    <div class="pg-done"><div><h2>Paspor Paris lengkap!</h2><p>Kamu sudah mengunjungi 7 landmark ikonik Paris. Mau lihat aslinya?</p><p>Rencanakan trip Paris bersama FAO Tour: <a href="https://faotour.com" target="_blank" rel="noopener">faotour.com</a><br>WA +62 812 8862 2361</p><button class="pg-btn" data-a="close">Lanjut jalan-jalan</button></div></div>
    <div class="pg-load"><div><b>Paris Explorer</b><span class="msg">Menyiapkan kota Paris...</span><div class="pg-bar"><i></i></div></div></div>`;
  const $ = s => root.querySelector(s);
  const loadEl = $('.pg-load'), loadMsg = $('.pg-load .msg'), loadBar = $('.pg-bar i');
  const setLoad = (msg, pct) => { loadEl.classList.remove('hide'); if (msg) loadMsg.textContent = msg; if (pct != null) loadBar.style.width = pct + '%'; };

  let collected = new Set();
  try { JSON.parse(localStorage.getItem('pg-stamps') || '[]').forEach(s => collected.add(s)); } catch (e) {}
  const renderStamps = () => { const zs = cityZones(zone); $('.pg-title').textContent = `${cityOf(zone).name} Explorer`; $('.pg-sub').textContent = `Kumpulkan ${zs.length} stamp paspor ${cityOf(zone).name}`; $('.pg-stamps').innerHTML = zs.map((z, i) => `<div class="pg-stamp ${collected.has(z.id) ? 'on' : ''}" title="${z.name}">${i + 1}</div>`).join(''); };

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  root.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 5000);
  scene.fog = new THREE.Fog('#f4a35e', 250, 1900);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.7)),1.0); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6b5a45', 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 600 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  // ---------- shared materials / textures ----------
  const M = {
    stone: new THREE.MeshStandardMaterial({ color: '#e6dac2', roughness: 0.9 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: '#cbbd9f', roughness: 0.95 }),
    white: new THREE.MeshStandardMaterial({ color: '#f5f2ea', roughness: 0.8 }),
    roof: new THREE.MeshStandardMaterial({ color: '#5f6a7c', roughness: 0.65, metalness: 0.2 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d9b25a', roughness: 0.35, metalness: 0.8 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#6e4b33', roughness: 0.7, metalness: 0.3 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#5b4330', roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }),
    water: new THREE.MeshStandardMaterial({ color: '#5d9cc0', roughness: 0.1, metalness: 0.3 }),
  };
  const facadeTex = canvasTex(256, 256, (g, w, h) => { // 6 jendela x 7 lantai, satu ubin = 24 m x 22.4 m
    g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e6e1d8'; for (let y = 0; y < h; y += 9) g.fillRect(0, y, w, 1);
    const rowH = h / 7;
    g.fillStyle = '#ddd8cf'; g.fillRect(0, h - rowH, w, rowH);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) {
      const x = 10 + c * 41.5, y = r * rowH + 7;
      if (r === 6) { g.fillStyle = '#3f372f'; g.fillRect(x, y - 2, 24, rowH - 8); continue; }
      g.fillStyle = '#46566b'; g.fillRect(x, y, 22, rowH - 13);
      if (r === 4 || r === 1) { g.fillStyle = '#2b2828'; g.fillRect(x - 5, y + rowH - 14, 32, 3); }
    }
  });
  facadeTex.wrapS = facadeTex.wrapT = THREE.RepeatWrapping; facadeTex.repeat.set(1 / 24, 1 / 22.4);
  const facadeGlow = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const rowH = h / 7;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) {
      const lit = r === 6 ? Math.random() < 0.8 : Math.random() < 0.45;
      if (!lit) continue; g.fillStyle = Math.random() < 0.5 ? '#ffcf87' : '#ffb35c';
      const x = 10 + c * 41.5, y = r * rowH + 7; g.fillRect(x, y, r === 6 ? 24 : 22, rowH - 13);
    }
  });
  facadeGlow.wrapS = facadeGlow.wrapT = THREE.RepeatWrapping; facadeGlow.repeat.copy(facadeTex.repeat);
  const facadeMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.9, emissiveMap: facadeGlow, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true });
  const plainWallMat = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = '#e2e2e2'; g.fillRect(0, y, w, 1); for (let x = (y / 8) % 2 * 8; x < w; x += 16) g.fillRect(x, y, 1, 8); } }) });
  plainWallMat.map.wrapS = plainWallMat.map.wrapT = THREE.RepeatWrapping; plainWallMat.map.repeat.set(1 / 4, 1 / 4);
  const roofMatV = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.3, vertexColors: true, side: THREE.DoubleSide });
  const waterTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#356f8f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { g.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.12})`; g.lineWidth = 1 + Math.random() * 2; const y = Math.random() * h, x = Math.random() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + Math.random() * 40, y); g.stroke(); }
  });
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(160, 160);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.15, metalness: 0.25, color: '#9cc6dd' }));
  water.rotation.x = -Math.PI / 2; water.position.y = -0.9; water.receiveShadow = true; scene.add(water);
  const farGround = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a89f8e', roughness: 1 }));
  farGround.position.y = -1.2; scene.add(farGround);
  const glowTex = canvasTex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,230,180,.75)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const poolTex = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,200,130,.85)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const glowMat = new THREE.PointsMaterial({ size: 3.2, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffd9a0', opacity: 0 });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const sparkMat = new THREE.PointsMaterial({ size: 4, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const latticeTex = canvasTex(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(3, 3, w - 6, h - 6);
    g.lineWidth = 4; for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 64); g.moveTo(w, y); g.lineTo(0, y + 64); g.stroke(); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  latticeTex.wrapS = latticeTex.wrapT = THREE.RepeatWrapping;
  const pLights = Array.from({ length: 6 }, () => { const l = new THREE.PointLight('#ffc27a', 0, 18, 1.6); scene.add(l); return l; });

  // ---------- vegetasi: tekstur daun, kulit pohon, rumput (semua digambar prosedural) ----------
  const rnd = (a, b) => a + Math.random() * (b - a);
  const wind = { value: 0 };
  const leafTex = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = rnd(14, w - 14), y = rnd(14, h - 14), d = Math.hypot(x - w / 2, y - h / 2) / (w / 2);
      if (d > 0.95 || (d > 0.75 && Math.random() < 0.6)) continue;
      g.save(); g.translate(x, y); g.rotate(rnd(0, 6.28));
      g.fillStyle = `hsl(${rnd(78, 108)},${rnd(38, 58)}%,${rnd(20, 40)}%)`;
      g.beginPath(); g.ellipse(0, 0, rnd(8, 13), rnd(4, 7), 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke();
      g.restore();
    }
  });
  const barkTex = canvasTex(128, 256, (g, w, h) => { // kulit pohon platanus: belang krem, hijau keabuan, cokelat
    g.fillStyle = '#8d8672'; g.fillRect(0, 0, w, h);
    const cols = ['#b9b193', '#6f6a56', '#a59f83', '#7d7a5f', '#c4bc9e'];
    for (let i = 0; i < 90; i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(6, 22), rnd(8, 30), rnd(0, 3), 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(40,35,25,.25)'; g.lineWidth = rnd(1, 2); const x = rnd(0, w); g.beginPath(); g.moveTo(x, rnd(0, h)); g.lineTo(x + rnd(-4, 4), rnd(0, h)); g.stroke(); }
  });
  barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping;
  const grassDetail = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#4c7a2c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `hsla(${rnd(70, 105)},${rnd(30, 55)}%,${rnd(18, 42)}%,.5)`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(2, 9), 0, 7); g.fill(); }
    for (let i = 0; i < 16000; i++) {
      const x = rnd(0, w), y = rnd(0, h), l = rnd(3, 9), a = rnd(-0.5, 0.5);
      g.strokeStyle = `hsl(${rnd(72, 108)},${rnd(35, 65)}%,${rnd(22, 52)}%)`; g.lineWidth = rnd(0.6, 1.4);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke();
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = `hsla(${rnd(45, 60)},40%,45%,.12)`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(10, 30), 0, 7); g.fill(); }
  });
  grassDetail.wrapS = grassDetail.wrapT = THREE.RepeatWrapping;
  const paveDetail = canvasTex(256, 256, (g, w, h) => { // rata-rata abu 50%, dipakai sebagai pengali x2
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 128 + rnd(-22, 22) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
    g.strokeStyle = 'rgba(70,70,70,.35)'; g.lineWidth = 1.5; for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  }, false);
  paveDetail.wrapS = paveDetail.wrapT = THREE.RepeatWrapping;
  const cobbleDetail = canvasTex(256, 256, (g, w, h) => { // batu paving kecil (setts), rata-rata abu 50%
    g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, w, h);
    const sz = 16;
    for (let y = 0; y < h; y += sz) for (let x = -(y / sz % 2) * sz / 2; x < w; x += sz) {
      const v = 125 + rnd(-28, 28) | 0; g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.roundRect(x + 1.5, y + 1.5, sz - 3 + rnd(-1, 1), sz - 3 + rnd(-1, 1), 4); g.fill();
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 3, y + 3, sz - 8, 2);
    }
  }, false);
  cobbleDetail.wrapS = cobbleDetail.wrapT = THREE.RepeatWrapping;
  const bladeTex = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const x = rnd(6, w - 6), top = rnd(10, 60), bend = rnd(-14, 14);
      const gr = g.createLinearGradient(0, h, 0, top); gr.addColorStop(0, '#2f4f1c'); gr.addColorStop(1, `hsl(${rnd(75, 100)},${rnd(40, 60)}%,${rnd(38, 55)}%)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - 2.2, h); g.quadraticCurveTo(x + bend * 0.4, (h + top) / 2, x + bend, top); g.quadraticCurveTo(x + bend * 0.4 + 1, (h + top) / 2, x + 2.2, h); g.fill();
    }
  });
  const swayShader = (amount, from) => sh => {
    sh.uniforms.uTime = wind;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 ipos = instanceMatrix[3];
      float hh = max(position.y - ${from.toFixed(2)}, 0.0);
      float ph = ipos.x * 0.13 + ipos.z * 0.17;
      transformed.x += sin(uTime * 1.7 + ph + position.y * 0.6) * ${amount.toFixed(3)} * hh;
      transformed.z += cos(uTime * 1.3 + ph * 1.3) * ${(amount * 0.8).toFixed(3)} * hh;`);
  };
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true });
  { // daun bergoyang + daun yang terlalu dekat kamera disembunyikan supaya pandangan tidak tertutup
    const sway = swayShader(0.018, 3.5);
    leafMat.onBeforeCompile = sh => {
      sway(sh);
      sh.vertexShader = 'varying vec3 vLeafW;\n' + sh.vertexShader.replace('#include <project_vertex>', 'vLeafW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>');
      sh.fragmentShader = 'varying vec3 vLeafW;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', 'if (distance(vLeafW, cameraPosition) < 7.0) discard;\n#include <alphatest_fragment>');
    };
  }
  const leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.42 });
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.95 });
  const bladeMat = new THREE.MeshStandardMaterial({ map: bladeTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
  bladeMat.onBeforeCompile = swayShader(0.22, 0.05);

  // tiga jenis pohon (platanus besar, kastanye bulat, pohon muda)
  function makeTree(o) {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(o.tr * 0.65, o.tr, o.th, 9, 4); trunk.translate(0, o.th / 2, 0);
    const tp = trunk.attributes.position; for (let i = 0; i < tp.count; i++) { const k = 1 + (Math.random() - 0.5) * 0.12; tp.setX(i, tp.getX(i) * k); tp.setZ(i, tp.getZ(i) * k); }
    trunk.attributes.uv.array.forEach((v, i, a) => { if (i % 2) a[i] = v * o.th / 2; }); trunk.computeVertexNormals(); parts.push(trunk);
    for (let i = 0; i < o.branches; i++) {
      const len = o.ry * rnd(1.0, 1.5), b = new THREE.CylinderGeometry(o.tr * 0.18, o.tr * 0.42, len, 6); b.translate(0, len / 2, 0);
      b.rotateZ(rnd(0.45, 0.85)); b.rotateY(i / o.branches * 6.28 + rnd(0, 0.8)); b.translate(0, o.th * rnd(0.8, 0.95), 0); parts.push(b);
    }
    const cards = [], c = new THREE.Vector3(0, o.cy, 0), v = new THREE.Vector3();
    for (let i = 0; i < o.cards; i++) {
      const q = new THREE.PlaneGeometry(o.cs * rnd(0.8, 1.2), o.cs * rnd(0.8, 1.2));
      q.rotateX(rnd(0, 6.28)); q.rotateY(rnd(0, 6.28)); q.rotateZ(rnd(0, 6.28));
      const th = rnd(0, 6.28), ph = Math.acos(rnd(-0.85, 1)), r = Math.cbrt(rnd(0.25, 1));
      v.set(Math.sin(ph) * Math.cos(th) * o.rx * r, Math.cos(ph) * o.ry * r, Math.sin(ph) * Math.sin(th) * o.rx * r);
      q.translate(c.x + v.x, c.y + v.y, c.z + v.z);
      const dir = v.clone().normalize(), n = q.attributes.normal, colA = new Float32Array(n.count * 3);
      const shade = 0.62 + 0.38 * r * (0.7 + 0.3 * (v.y / o.ry + 1) / 2);
      for (let k = 0; k < n.count; k++) { n.setXYZ(k, dir.x, dir.y, dir.z); colA[k * 3] = colA[k * 3 + 1] = colA[k * 3 + 2] = shade; }
      q.setAttribute('color', new THREE.BufferAttribute(colA, 3)); cards.push(q);
    }
    return { trunk: mergeGeometries(parts), leaves: mergeGeometries(cards) };
  }
  const TREE_TYPES = [
    makeTree({ th: 5.2, tr: 0.34, branches: 5, cy: 9.2, rx: 4.6, ry: 3.9, cards: 70, cs: 3.0 }),
    makeTree({ th: 3.6, tr: 0.3, branches: 4, cy: 6.6, rx: 3.6, ry: 3.4, cards: 58, cs: 2.6 }),
    makeTree({ th: 2.6, tr: 0.18, branches: 3, cy: 4.4, rx: 2.1, ry: 2.3, cards: 34, cs: 1.9 }),
  ];
  const bladeGeo = (() => { const ps = []; for (let i = 0; i < 3; i++) { const q = new THREE.PlaneGeometry(0.9, 0.5); q.translate(0, 0.25, 0); q.rotateY(i * Math.PI / 3); const n = q.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0); ps.push(q); } return mergeGeometries(ps); })();
  const GRASS_N = 18000;
  const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, GRASS_N); grassMesh.count = 0; grassMesh.frustumCulled = false; grassMesh.receiveShadow = true; scene.add(grassMesh);
  let grassMask = null, grassMaskN = 1024, grassAt = null;

  // ---------- lampu penyeberangan & polisi ----------
  const SIG = { red: new THREE.Color('#ff2a1a'), redOff: new THREE.Color('#2a0806'), grn: new THREE.Color('#33ff66'), grnOff: new THREE.Color('#06200d') };
  const sigPoleGeo = (() => {
    const pole = new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8).translate(0, 1.6, 0);
    const head = new THREE.BoxGeometry(0.34, 0.82, 0.26).translate(0, 2.68, 0);
    const visor1 = new THREE.BoxGeometry(0.3, 0.04, 0.16).translate(0, 3.02, 0.2), visor2 = visor1.clone().translate(0, -0.36, 0);
    return mergeGeometries([pole, head, visor1, visor2].map(g => g.index ? g.toNonIndexed() : g));
  })();
  const sigPoleMat = new THREE.MeshStandardMaterial({ color: '#2a3a2f', roughness: 0.6, metalness: 0.4 });
  const sigLampGeo = new THREE.CircleGeometry(0.12, 18);
  const zebraTex = canvasTex(64, 256, (g, w, h) => { // cat putih jalan, sedikit aus
    g.fillStyle = '#f6f6f1'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const v = 200 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v - 6},${Math.random() * 0.6})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(120,118,112,.35)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 1 + Math.random() * 3, Math.random() * 3, 0, 7); g.fill(); }
  });
  const zebraGeo = new THREE.PlaneGeometry(4, 0.55).rotateX(-Math.PI / 2);
  const zebraMat = new THREE.MeshStandardMaterial({ map: zebraTex, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const sigLampMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, side: THREE.DoubleSide });
  const police = new THREE.Group(), copLimb = {};
  {
    const navy = new THREE.MeshStandardMaterial({ color: '#1d2a52', roughness: 0.7 }), skin = new THREE.MeshStandardMaterial({ color: '#e5b48c', roughness: 0.8 });
    const black = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.5 }), white = new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.6 }), red = new THREE.MeshStandardMaterial({ color: '#b5222a', roughness: 0.6 });
    const B = (w, h, d, mat, x, y, z, parent = police) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    for (const side of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(side * 0.11, 0.86, 0); police.add(leg);
      B(0.17, 0.78, 0.2, navy, 0, -0.42, 0, leg); B(0.18, 0.1, 0.3, black, 0, -0.82, 0.04, leg);
      const arm = new THREE.Group(); arm.position.set(side * 0.31, 1.46, 0); police.add(arm);
      B(0.13, 0.6, 0.15, navy, 0, -0.3, 0, arm); B(0.1, 0.1, 0.1, skin, 0, -0.63, 0, arm);
      copLimb[side < 0 ? 'legL' : 'legR'] = leg; copLimb[side < 0 ? 'armL' : 'armR'] = arm;
    }
    B(0.48, 0.66, 0.27, navy, 0, 1.2, 0); B(0.5, 0.07, 0.29, black, 0, 0.92, 0); B(0.5, 0.05, 0.28, white, 0, 1.36, 0);
    B(0.12, 0.08, 0.02, red, 0.12, 1.42, 0.14);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), skin); head.position.y = 1.7; police.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.13, 16), navy); cap.position.y = 1.85; police.add(cap);
    B(0.2, 0.025, 0.12, black, 0, 1.79, 0.13);
    police.visible = false; scene.add(police);
  }
  const cop = { state: 'idle', t: 0, count: 0, reason: '' };
  let wasOnRoad = false, crossOK = null, frozen = false;
  const lastSafe = new THREE.Vector3();

  function regrowGrass() {
    if (!grassMask || !zone) { grassMesh.count = 0; return; }
    const hp = hero.position, R = 40, d = new THREE.Object3D(); let n = 0;
    for (let tries = 0; tries < GRASS_N * 4 && n < GRASS_N; tries++) {
      const a = Math.random() * 6.283, r = R * Math.sqrt(Math.random());
      if (r > 26 && Math.random() < (r - 26) / 14) continue;
      const x = hp.x + Math.cos(a) * r, z = hp.z + Math.sin(a) * r;
      const px = Math.floor((x + S) / (2 * S) * grassMaskN), pz = Math.floor((z + S) / (2 * S) * grassMaskN);
      if (px < 0 || pz < 0 || px >= grassMaskN || pz >= grassMaskN || !grassMask[pz * grassMaskN + px]) continue;
      const s = rnd(0.7, 1.35);
      d.position.set(x, groundHeight(x, z) + 0.01, z); d.rotation.set(0, Math.random() * 6.28, 0); d.scale.set(s, s * rnd(0.45, 0.8), s); d.updateMatrix();
      grassMesh.setMatrixAt(n++, d.matrix);
    }
    grassMesh.count = n; grassMesh.instanceMatrix.needsUpdate = true; grassAt = hp.clone();
  }

  // ---------- rig otomatis untuk karakter (model Meshy belum punya tulang) ----------
  // Tulang: pinggul, dada, paha, betis, lengan atas, lengan bawah. Bobot tiap titik dihitung dari posisinya di badan.
  function autoRig(srcMesh) {
    const geo = srcMesh.geometry.clone(), pos = geo.attributes.position, n = pos.count;
    const sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
    const B = { root: 0, hips: 1, chest: 2, thighL: 3, shinL: 4, thighR: 5, shinR: 6, armL: 7, foreL: 8, armR: 9, foreR: 10 };
    const idx = new Uint16Array(n * 4), wts = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), L = x >= 0, w = [];
      if (y < 0.52 && Math.abs(x) < 0.33 && z > -0.17) {
        const legW = sm((0.52 - y) / 0.12) * sm(Math.abs(x) / 0.05), shinW = sm((0.31 - y) / 0.09);
        w.push([B.hips, 1 - legW], [L ? B.thighL : B.thighR, legW * (1 - shinW)], [L ? B.shinL : B.shinR, legW * shinW]);
      } else if (Math.abs(x) > 0.235 && y > 0.6 && y < 1.15 && z > -0.17) {
        const armW = sm((Math.abs(x) - 0.235) / 0.04) * sm((1.15 - y) / 0.06), foreW = sm((0.94 - y) / 0.09);
        w.push([B.chest, 1 - armW], [L ? B.armL : B.armR, armW * (1 - foreW)], [L ? B.foreL : B.foreR, armW * foreW]);
      } else { const c = sm((y - 0.58) / 0.14); w.push([B.hips, 1 - c], [B.chest, c]); }
      let sum = 0; w.forEach(v => sum += v[1]);
      w.forEach((v, k) => { idx[i * 4 + k] = v[0]; wts[i * 4 + k] = v[1] / (sum || 1); });
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wts, 4));
    const bone = (name, x, y, z, parent) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent?.add(b); return b; };
    const root = bone('root', 0, 0, 0), hips = bone('hips', 0, 0.5, 0, root), chest = bone('chest', 0, 0.15, 0, hips);
    const thighL = bone('thighL', 0.11, -0.03, 0, hips), shinL = bone('shinL', 0, -0.22, 0, thighL);
    const thighR = bone('thighR', -0.11, -0.03, 0, hips), shinR = bone('shinR', 0, -0.22, 0, thighR);
    const armL = bone('armL', 0.28, 0.43, 0, chest), foreL = bone('foreL', 0.03, -0.2, 0, armL);
    const armR = bone('armR', -0.28, 0.43, 0, chest), foreR = bone('foreR', -0.03, -0.2, 0, armR);
    const bones = [root, hips, chest, thighL, shinL, thighR, shinR, armL, foreL, armR, foreR];
    const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
    mesh.add(root); mesh.bind(new THREE.Skeleton(bones));
    mesh.castShadow = true; mesh.frustumCulled = false;
    return { mesh, bones: { hips, chest, thighL, shinL, thighR, shinR, armL, foreL, armR, foreR } };
  }
  function animateRig(r, phase, k, t) { // k: 0 diam, 1 jalan, ~2 lari
    const amp = Math.min(1, k) * (0.55 + 0.25 * Math.max(0, k - 1)), s = Math.sin(phase);
    r.thighL.rotation.x = -s * amp; r.thighR.rotation.x = s * amp;
    r.shinL.rotation.x = Math.max(0, s) * amp * 1.3; r.shinR.rotation.x = Math.max(0, -s) * amp * 1.3;
    r.armL.rotation.x = s * amp * 0.9; r.armR.rotation.x = -s * amp * 0.9;
    r.foreL.rotation.x = -0.25 * amp - Math.max(0, -s) * 0.3 * amp; r.foreR.rotation.x = -0.25 * amp - Math.max(0, s) * 0.3 * amp;
    r.armL.rotation.z = 0.06; r.armR.rotation.z = -0.06;
    r.chest.rotation.y = s * 0.12 * amp; r.hips.rotation.y = -s * 0.06 * amp;
    r.chest.rotation.x = 0.04 * Math.max(0, k - 1);
    if (k < 0.05) { const b = Math.sin(t * 2) * 0.015; r.chest.rotation.x = b; r.armL.rotation.z = 0.06 + b; r.armR.rotation.z = -0.06 - b; }
  }

  // ---------- hero ----------
  const hero = new THREE.Group(); scene.add(hero);
  const shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
  scene.add(shadowBlob);
  let heroMesh = null, heading = 0, rig = null;
  const assets = {};

  // ---------- zone state ----------
  let zone = null, zoneData = null, zoneGroup = null, S = 1150, mask = null, MASK = 2048, groundHeight = () => 0;
  let lampList = [], benchList = [], lampMesh = null, benchMesh = null, lampHeads = [], sparkle = null, sparkGeo = null, sparkCol = null;
  let mapBase = null, nearId = null, edgeT = 0;
  let carRoads = [], crossings = [], signals = [], roadMask = null, sigPoleM = null, sigRedM = null, sigGrnM = null, nightMats = [];

  function disposeZone() {
    if (!zoneGroup) return;
    zoneGroup.traverse(o => {
      if (o.userData.shared) return;
      o.geometry?.dispose?.();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      ms.forEach(m => { if (m.userData?.zone) { m.map?.dispose?.(); m.dispose(); } });
    });
    scene.remove(zoneGroup); zoneGroup = null;
  }

  // ---------- landmark models (dibuat di titik 0, lalu diskalakan ke ukuran asli) ----------
  function addBox(g, mat, x, y, z, w, h, d, shadow = true) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m; }
  function frustum(g, rb, rt, h, y, rep, sparks) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, 4, 1, true); geo.rotateY(Math.PI / 4);
    const t = latticeTex.clone(); t.needsUpdate = true; t.repeat.set(rep, Math.max(1, Math.round(h / 9)));
    const mat = new THREE.MeshStandardMaterial({ color: '#7a5438', map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.35 }); mat.userData.zone = true;
    const m = new THREE.Mesh(geo, mat); m.position.y = y + h / 2; m.castShadow = true; g.add(m);
    for (let i = 0; i < 90; i++) { const yy = Math.random(), r = rb + (rt - rb) * yy, a = Math.floor(Math.random() * 4) * Math.PI / 2 + (Math.random() - 0.5) * 1.4; sparks.push(Math.cos(a) * r * 0.72, y + yy * h, Math.sin(a) * r * 0.72); }
  }
  const MODEL = {
    eiffel(g) { // footprint ~40 m, tinggi ~97 -> skala 3.2
      const sparks = [], up = new THREE.Vector3(0, 1, 0);
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = new THREE.Vector3(sx * 17, 0, sz * 17), b = new THREE.Vector3(sx * 9.5, 19, sz * 9.5), dir = b.clone().sub(a), len = dir.length();
        const geo = new THREE.CylinderGeometry(2.1, 3.6, len, 4, 1, true); geo.rotateY(Math.PI / 4);
        const t = latticeTex.clone(); t.needsUpdate = true; t.repeat.set(2, 3);
        const mat = new THREE.MeshStandardMaterial({ color: '#7a5438', map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.35 }); mat.userData.zone = true;
        const leg = new THREE.Mesh(geo, mat); leg.position.copy(a.clone().add(b).multiplyScalar(0.5)); leg.quaternion.setFromUnitVectors(up, dir.normalize()); leg.castShadow = true; g.add(leg);
      }
      for (let k = 0; k < 4; k++) { const arc = new THREE.Mesh(new THREE.TorusGeometry(10, 0.7, 6, 24, Math.PI), M.bronze); arc.position.set(0, 6, 0); arc.rotation.y = k * Math.PI / 2; arc.translateZ(14.5); g.add(arc); }
      addBox(g, M.bronze, 0, 19.2, 0, 27, 1.6, 27); addBox(g, M.gold, 0, 20.4, 0, 27.4, 0.5, 27.4, false);
      frustum(g, 13.5, 7.5, 18, 20, 3, sparks); addBox(g, M.bronze, 0, 38.6, 0, 15, 1.2, 15);
      frustum(g, 7.2, 1.7, 46, 39, 2, sparks); addBox(g, M.bronze, 0, 86, 0, 4, 3, 4);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.5, 9, 6), M.bronze); ant.position.y = 92; g.add(ant);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe8b0' })); beacon.position.y = 97; g.add(beacon);
      return { sparks, colliders: [[16, 16, 3.4], [16, -16, 3.4], [-16, 16, 3.4], [-16, -16, 3.4]].map(([x, z, r]) => ({ c: [x, z, r] })) };
    },
    arc(g) { // 22 x 25 x 11 -> skala 2.05 (asli 45 x 50 x 22 m)
      addBox(g, M.stone, -7.5, 8.5, 0, 7, 17, 11); addBox(g, M.stone, 7.5, 8.5, 0, 7, 17, 11);
      addBox(g, M.stone, 0, 20.5, 0, 22, 8, 11); addBox(g, M.stoneDark, 0, 16.2, 0, 22.6, 0.8, 11.6); addBox(g, M.stoneDark, 0, 24.8, 0, 22.8, 0.8, 11.8);
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 11, 20, 1, true, -Math.PI / 2, Math.PI), M.stoneDark); vault.rotation.x = Math.PI / 2; vault.position.y = 13; g.add(vault);
      addBox(g, M.stone, 0, 15.5, 0, 8, 3, 11);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb347' })); flame.position.y = 0.3; g.add(flame);
      return { colliders: [{ r: [-11, -4, -5.5, 5.5] }, { r: [4, 11, -5.5, 5.5] }] };
    },
    concorde(g) { // obelisk 23 m + 2 air mancur di utara dan selatan
      const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.2, 20, 4), new THREE.MeshStandardMaterial({ color: '#d7b98a', roughness: 0.8 }));
      ob.material.userData.zone = true; ob.rotation.y = Math.PI / 4; ob.position.y = 13.5; ob.castShadow = true; g.add(ob);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2, 4), M.gold); tip.rotation.y = Math.PI / 4; tip.position.y = 24.5; g.add(tip);
      addBox(g, M.stoneDark, 0, 1.75, 0, 4.5, 3.5, 4.5);
      for (const fz of [-58, 58]) {
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(12, 12.5, 1.1, 40), M.stoneDark); basin.position.set(0, 0.55, fz); basin.receiveShadow = true; g.add(basin);
        const wtr = new THREE.Mesh(new THREE.CircleGeometry(11.4, 40), M.water); wtr.rotation.x = -Math.PI / 2; wtr.position.set(0, 1.12, fz); g.add(wtr);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 6, 12), M.bronze); col.position.set(0, 4, fz); g.add(col);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(4, 1.6, 1.2, 20), M.bronze); bowl.position.set(0, 7.4, fz); g.add(bowl);
        const bowl2 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 0.8, 0.9, 16), M.bronze); bowl2.position.set(0, 9.6, fz); g.add(bowl2);
      }
      return { colliders: [{ r: [-2.4, 2.4, -2.4, 2.4] }, { c: [0, -58, 12.6] }, { c: [0, 58, 12.6] }] };
    },
    pyramid(g) { // dasar 35 m, tinggi 21.6 m
      const mat = new THREE.MeshPhysicalMaterial({ color: '#bfe3f2', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.5, side: THREE.DoubleSide }); mat.userData.zone = true;
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(24.7, 21.6, 4, 1, true), mat); pyr.rotation.y = Math.PI / 4; pyr.position.y = 10.8; g.add(pyr);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ConeGeometry(24.7, 21.6, 4, 8)), new THREE.LineBasicMaterial({ color: '#3c4a52' }));
      edges.material.userData.zone = true; edges.rotation.y = Math.PI / 4; edges.position.y = 10.8; g.add(edges);
      for (const [x, z] of [[0, 44], [44, 0], [0, -44]]) { const p = new THREE.Mesh(new THREE.ConeGeometry(5.5, 5, 4, 1, true), mat); p.rotation.y = Math.PI / 4; p.position.set(x, 2.5, z); g.add(p); }
      for (const [x, z] of [[-32, 30], [32, 30], [-32, -30], [32, -30]]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(24, 18).rotateX(-Math.PI / 2), M.water); w.position.set(x, 0.35, z); g.add(w); }
      return { colliders: [{ r: [-17.5, 17.5, -17.5, 17.5] }] };
    },
    notredame(g) { // panjang 128 m, tinggi menara 69 m (model 36 m -> skala xz 3.5, y 2.3)
      const o = -3;
      addBox(g, M.stone, 6 + o, 9, 0, 30, 18, 12);
      const roofShape = new THREE.Shape(); roofShape.moveTo(-6.4, 0); roofShape.lineTo(0, 8); roofShape.lineTo(6.4, 0); roofShape.lineTo(-6.4, 0);
      const rg = new THREE.ExtrudeGeometry(roofShape, { depth: 30, bevelEnabled: false }); rg.rotateY(Math.PI / 2);
      const rf = new THREE.Mesh(rg, M.roof); rf.position.set(-9 + o, 18, 0); rf.castShadow = true; g.add(rf);
      addBox(g, M.stone, -12 + o, 12, 0, 6, 24, 14);
      addBox(g, M.stone, -12 + o, 26, -4.5, 6, 6, 5); addBox(g, M.stone, -12 + o, 26, 4.5, 6, 6, 5);
      addBox(g, M.stoneDark, -12 + o, 29.3, -4.5, 6.4, 0.6, 5.4); addBox(g, M.stoneDark, -12 + o, 29.3, 4.5, 6.4, 0.6, 5.4);
      const roseMat = new THREE.MeshStandardMaterial({ color: '#3d4d8c', emissive: '#6a5acd', emissiveIntensity: 0.2 }); roseMat.userData.zone = true;
      const rose = new THREE.Mesh(new THREE.CircleGeometry(3, 24), roseMat); rose.rotation.y = -Math.PI / 2; rose.position.set(-15.05 + o, 17, 0); g.add(rose);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.2, 18, 8), M.roof); spire.position.set(10 + o, 33, 0); g.add(spire);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) addBox(g, M.stoneDark, -4 + o + i * 6, 7, s * 7.5, 1.2, 14, 3);
      return { colliders: [{ r: [-15 + o, 21 + o, -9, 9] }] };
    },
    sacrecoeur(g) { // tinggi kubah ~83 m (skala 2.2)
      addBox(g, M.white, 0, 7, 0, 26, 14, 30);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 8, 24), M.white); drum.position.set(0, 18, -2); drum.castShadow = true; g.add(drum);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.white); dome.scale.y = 1.5; dome.position.set(0, 22, -2); dome.castShadow = true; g.add(dome);
      const lan = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3, 12), M.white); lan.position.set(0, 32.5, -2); g.add(lan);
      const cross = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3, 8), M.gold); cross.position.set(0, 35.5, -2); g.add(cross);
      for (const [dx, dz] of [[-9, 10], [9, 10], [-9, -12], [9, -12]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.white); d.scale.y = 1.4; d.position.set(dx, 14, dz); g.add(d); }
      addBox(g, M.white, 0, 14, -18, 6, 28, 6);
      return { colliders: [{ r: [-13, 13, -21, 15] }] };
    },
  };
  // GUM dan Mausoleum Lenin (Moskow): fasad digambar di kanvas, lampu malamnya ikut mode waktu
  const zoneMat = (o) => { const m = new THREE.MeshStandardMaterial(o); m.userData.zone = true; return m; };
  function gumBay(night) { // satu ruas fasad GUM: lebar 12 m, tinggi 16 m
    return canvasTex(256, 342, (g, w, h) => {
      const cream = '#efe0c0', trim = '#d9c7a0', dark = night ? '#000' : '#3b3a40', glow = '#ffcf8a';
      g.fillStyle = night ? '#000' : cream; g.fillRect(0, 0, w, h);
      const arch = (x, y, ww, hh, fill) => { g.beginPath(); g.moveTo(x, y + hh); g.lineTo(x, y + ww / 2); g.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); g.lineTo(x + ww, y + hh); g.closePath(); g.fillStyle = fill; g.fill(); };
      const dots = (x0, y0, x1, y1, n) => { if (!night) return; g.fillStyle = '#fff3d6'; for (let i = 0; i <= n; i++) { const t = i / n; g.beginPath(); g.arc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 2.2, 0, 7); g.fill(); } };
      const archDots = (x, y, ww) => { if (!night) return; g.fillStyle = '#fff3d6'; for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; g.beginPath(); g.arc(x + ww / 2 + Math.cos(a) * (ww / 2 + 5), y + ww / 2 + Math.sin(a) * (ww / 2 + 5), 2.2, 0, 7); g.fill(); } };
      if (!night) { g.fillStyle = trim; [0, 112, 230, h - 12].forEach(y => g.fillRect(0, y, w, 9)); g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h); }
      dots(0, 4, w, 4, 16); dots(0, 116, w, 116, 16); dots(0, 234, w, 234, 16);
      arch(28, 22, 58, 80, night ? '#000' : dark); arch(99, 22, 58, 80, night ? '#000' : dark); arch(170, 22, 58, 80, night ? '#000' : dark);
      [28, 99, 170].forEach(x => archDots(x, 22, 58));
      arch(46, 134, 64, 88, night ? '#000' : dark); arch(146, 134, 64, 88, night ? '#000' : dark); [46, 146].forEach(x => archDots(x, 134, 64));
      arch(36, 246, 184, 92, night ? glow : '#4a4238'); if (!night) { g.fillStyle = 'rgba(255,207,138,.35)'; g.fillRect(60, 300, 136, 36); }
      archDots(36, 246, 184);
    });
  }
  function signTex(text, bg, fg, w = 512, h = 160) { return canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `900 ${h * 0.62}px "Nunito", system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); }); }

  // gaya Rusia bata merah (Museum Sejarah, Gerbang Kebangkitan): UV dinding dalam meter agar jendela tidak melar
  function wuvBox(w, h, d, x, y, z, tw = 4, th = 4.5) {
    const geo = new THREE.BoxGeometry(w, h, d), p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) + x, Y = p.getY(i) + y, Z = p.getZ(i) + z, nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      if (Math.abs(ny) > 0.5) uv.setXY(i, X / tw, Z / tw); else if (Math.abs(nx) > 0.5) uv.setXY(i, Z * Math.sign(nx) / tw, Y / th); else uv.setXY(i, -X * Math.sign(nz) / tw, Y / th);
    }
    geo.translate(0, 0, 0); return geo;
  }
  function hipRoof(w, d, h, top) { const geo = new THREE.CylinderGeometry(top, 1, 1, 4, 1); geo.rotateY(Math.PI / 4); geo.scale(w / Math.SQRT2, h, d / Math.SQRT2); return geo; }
  let RU = null; const makeRU = () => { // dibuat per zona: material zona dibuang saat pindah zona
  return (() => {    const RED = '#a9372c', WHITE = '#efe8dc';
    const bricks = (c, w, h) => { c.fillStyle = RED; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.07)'; for (let y = 0; y < h; y += 6) { c.fillRect(0, y, w, 1); for (let x = (y / 6) % 2 * 6; x < w; x += 12) c.fillRect(x, y, 1, 6); } };
    const winT = (night) => canvasTex(128, 144, (c, w, h) => {
      if (night) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); } else { bricks(c, w, h); c.fillStyle = WHITE; c.fillRect(0, h - 12, w, 8); c.fillRect(0, 0, w, 3); }
      const arch = (x, y, ww, hh) => { c.beginPath(); c.moveTo(x, y + hh); c.lineTo(x, y + ww / 2); c.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); c.lineTo(x + ww, y + hh); c.closePath(); c.fill(); };
      if (!night) { c.fillStyle = WHITE; arch(38, 22, 52, 98); c.beginPath(); c.moveTo(34, 26); c.lineTo(64, 6); c.lineTo(94, 26); c.closePath(); c.fill(); }
      c.fillStyle = night ? '#ffd9a0' : '#2b2e36'; arch(45, 30, 38, 84);
      if (!night) { c.fillStyle = WHITE; c.fillRect(62, 32, 4, 82); c.fillRect(45, 70, 38, 3); c.fillRect(40, 114, 48, 5); }
    });
    const plainT = canvasTex(128, 144, (c, w, h) => { bricks(c, w, h); c.fillStyle = WHITE; c.fillRect(0, h - 12, w, 8); c.fillRect(0, 0, w, 3); c.lineWidth = 4; c.strokeStyle = WHITE; c.beginPath(); for (let x = 0; x <= w; x += 32) { c.lineTo(x, 56); c.lineTo(x + 16, 40); } c.stroke(); c.fillStyle = '#2b2e36'; c.fillRect(56, 76, 16, 34); c.fillStyle = WHITE; c.fillRect(52, 72, 24, 4); });
    const ribs = (base, line) => { const t = canvasTex(64, 64, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = line; c.fillRect(0, 0, 5, h); for (let y = 8; y < h; y += 16) c.fillRect(0, y, w, 2); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 3); return t; };
    const rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const win = zoneMat({ map: rep(winT(false)), emissiveMap: rep(winT(true)), emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.85 }); win.userData.nightK = 0.9; nightMats.push(win);
    const gable = canvasTex(256, 210, (c, w, h) => { // gevel bertingkat berbentuk kokoshnik, latar transparan
      c.clearRect(0, 0, w, h); c.fillStyle = RED;
      c.beginPath(); c.moveTo(0, h); c.lineTo(0, 120); c.quadraticCurveTo(64, 60, 128, 8); c.quadraticCurveTo(192, 60, 256, 120); c.lineTo(w, h); c.closePath(); c.fill();
      c.strokeStyle = WHITE; c.lineWidth = 7; c.beginPath(); c.moveTo(4, 124); c.quadraticCurveTo(64, 64, 128, 14); c.quadraticCurveTo(192, 64, 252, 124); c.stroke();
      c.lineWidth = 5; for (const [x, y, r] of [[60, 150, 34], [196, 150, 34], [128, 108, 40]]) { c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.stroke(); c.fillStyle = '#2b2e36'; c.beginPath(); c.moveTo(x - r * 0.45, y + 50); c.lineTo(x - r * 0.45, y); c.arc(x, y, r * 0.45, Math.PI, 0); c.lineTo(x + r * 0.45, y + 50); c.fill(); }
      c.fillStyle = WHITE; for (let x = 10; x < w; x += 22) { c.beginPath(); c.moveTo(x, h - 4); c.lineTo(x + 11, h - 18); c.lineTo(x + 22, h - 4); c.fill(); }
    });
    const portal = canvasTex(128, 172, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = WHITE; c.beginPath(); c.moveTo(0, h); c.lineTo(0, 64); c.arc(64, 64, 64, Math.PI, 0); c.lineTo(w, h); c.fill(); c.fillStyle = '#3a2418'; c.beginPath(); c.moveTo(18, h); c.lineTo(18, 70); c.arc(64, 70, 46, Math.PI, 0); c.lineTo(110, h); c.fill(); c.fillStyle = '#5b3a26'; c.fillRect(62, 60, 4, h - 60); });
    const crest = canvasTex(128, 56, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = WHITE; c.lineWidth = 3; c.strokeRect(2, 40, w - 4, 10); for (let x = 6; x < w; x += 12) { c.beginPath(); c.moveTo(x, 40); c.lineTo(x, 8); c.stroke(); c.beginPath(); c.arc(x, 8, 3, 0, 7); c.stroke(); } });
    const stars = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#1f4fa8'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2c84b'; for (let y = 6; y < h; y += 14) for (let x = (y / 14 % 2) * 8 + 4; x < w; x += 16) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); } });
    return {
      win, plain: zoneMat({ map: rep(plainT), roughness: 0.85 }), solid: zoneMat({ color: RED, roughness: 0.85 }), white: zoneMat({ color: WHITE, roughness: 0.7 }),
      roof: zoneMat({ color: '#b8bcbf', roughness: 0.45, metalness: 0.45 }),
      tentRed: zoneMat({ map: ribs(RED, WHITE), roughness: 0.7 }), tentWhite: zoneMat({ map: ribs('#d9dcdc', '#b8bcbf'), roughness: 0.5, metalness: 0.3 }), tentGreen: zoneMat({ map: ribs('#2f7a52', '#e9efe9'), roughness: 0.6 }),
      gable: zoneMat({ map: gable, transparent: true, alphaTest: 0.5, roughness: 0.85 }), portal: zoneMat({ map: portal, transparent: true, alphaTest: 0.5, roughness: 0.7 }),
      crest: zoneMat({ map: crest, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }), blue: zoneMat({ map: stars, roughness: 0.4, metalness: 0.3 }),
    };
  })(); };
  Object.assign(MODEL, {
    gum(g) { // fasad menghadap +z ke Lapangan Merah, panjang ~250 m
      const L = 250, D = 100, H = 16;
      const cream = zoneMat({ color: '#efe0c0', roughness: 0.85 }), roof = zoneMat({ color: '#5d6b66', roughness: 0.6, metalness: 0.2 }), spireM = zoneMat({ color: '#3d4a45', roughness: 0.5, metalness: 0.3 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(L, H, D), cream); body.position.y = H / 2; body.castShadow = body.receiveShadow = true; g.add(body);
      const top = new THREE.Mesh(new THREE.BoxGeometry(L - 2, 0.6, D - 2), roof); top.position.y = H + 0.3; g.add(top);
      const bay = gumBay(false), bayN = gumBay(true); bay.wrapS = bayN.wrapS = THREE.RepeatWrapping; bay.repeat.set(L / 12, 1); bayN.repeat.copy(bay.repeat);
      const frontM = zoneMat({ map: bay, emissiveMap: bayN, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.8 }); frontM.userData.nightK = 1.6; nightMats.push(frontM);
      const front = new THREE.Mesh(new THREE.PlaneGeometry(L, H), frontM); front.position.set(0, H / 2, D / 2 + 0.06); g.add(front);
      const sideBay = bay.clone(); sideBay.needsUpdate = true; sideBay.repeat.set(D / 12, 1);
      for (const s of [-1, 1]) { const sm = new THREE.Mesh(new THREE.PlaneGeometry(D, H), zoneMat({ map: sideBay, roughness: 0.8 })); sm.rotation.y = s * Math.PI / 2; sm.position.set(s * (L / 2 + 0.06), H / 2, 0); g.add(sm); }
      // paviliun tengah dengan gerbang lengkung, dua menara runcing, papan ГУМ
      const PW = 42, PH = 25;
      const pav = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, 6), cream); pav.position.set(0, PH / 2, D / 2 + 3); pav.castShadow = true; g.add(pav);
      const pavTex = canvasTex(512, 305, (c, w, h) => {
        c.fillStyle = '#efe0c0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9c7a0'; [0, 90, 170].forEach(y => c.fillRect(0, y, w, 8));
        c.fillStyle = '#3b3a40'; for (let i = 0; i < 7; i++) { const x = 40 + i * 64; c.beginPath(); c.moveTo(x, 70); c.lineTo(x, 28); c.arc(x + 16, 28, 16, Math.PI, 0); c.lineTo(x + 32, 70); c.fill(); }
        for (let i = 0; i < 5; i++) { const x = 70 + i * 82; c.beginPath(); c.moveTo(x, 158); c.lineTo(x, 118); c.arc(x + 20, 118, 20, Math.PI, 0); c.lineTo(x + 40, 158); c.fill(); }
        c.fillStyle = '#d9c7a0'; c.beginPath(); c.moveTo(130, h); c.lineTo(130, 250); c.arc(256, 250, 126, Math.PI, 0); c.lineTo(382, h); c.fill();
        c.fillStyle = '#5a3d25'; c.beginPath(); c.moveTo(146, h); c.lineTo(146, 252); c.arc(256, 252, 110, Math.PI, 0); c.lineTo(366, h); c.fill();
        c.fillStyle = 'rgba(255,200,120,.55)'; c.fillRect(176, 240, 160, h - 240);
      });
      const pavN = canvasTex(512, 305, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff3d6'; [4, 94, 174].forEach(y => { for (let x = 6; x < w; x += 16) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); } }); for (let i = 0; i <= 24; i++) { const a = Math.PI + i / 24 * Math.PI; c.beginPath(); c.arc(256 + Math.cos(a) * 132, 250 + Math.sin(a) * 132, 3, 0, 7); c.fill(); } c.fillStyle = '#ffcf8a'; c.fillRect(176, 240, 160, h - 240); });
      const pavM = zoneMat({ map: pavTex, emissiveMap: pavN, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.8 }); pavM.userData.nightK = 1.8; nightMats.push(pavM);
      const pf = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), pavM); pf.position.set(0, PH / 2, D / 2 + 6.06); g.add(pf);
      for (const s of [-1, 1]) {
        const tw = new THREE.Mesh(new THREE.BoxGeometry(6.5, 9, 6.5), cream); tw.position.set(s * 17, PH + 4.5, D / 2 + 3); tw.castShadow = true; g.add(tw);
        const sp = new THREE.Mesh(new THREE.ConeGeometry(4.8, 15, 4), spireM); sp.rotation.y = Math.PI / 4; sp.position.set(s * 17, PH + 9 + 7.5, D / 2 + 3); sp.castShadow = true; g.add(sp);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.35, 3, 6), M.gold); tip.position.set(s * 17, PH + 9 + 16, D / 2 + 3); g.add(tip);
        for (const e of [-1, 1]) { const turret = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6, 4), spireM); turret.rotation.y = Math.PI / 4; turret.position.set(e * (L / 2 - 3), H + 3, D / 2 - 3); if (s > 0) g.add(turret); }
      }
      const signM = zoneMat({ map: signTex('ГУМ', '#2b2b30', '#f5f0e6'), emissiveMap: signTex('ГУМ', '#000', '#ffffff'), emissive: '#ffffff', emissiveIntensity: 0 }); signM.userData.nightK = 2.2; nightMats.push(signM);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.6), signM); sign.position.set(0, PH + 3, D / 2 + 6.2); g.add(sign);
      const roofP = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 13, 6, 4), spireM); roofP.rotation.y = Math.PI / 4; roofP.position.set(0, PH + 3, D / 2); roofP.scale.z = 0.5; g.add(roofP);
      return { colliders: [{ r: [-L / 2, L / 2, -D / 2, D / 2 + 6] }] };
    },
    lenin(g) { // piramida bertingkat granit merah + pita hitam, menghadap +z ke lapangan
      const red = zoneMat({ color: '#8b3a2d', roughness: 0.45, metalness: 0.1 }), dred = zoneMat({ color: '#5e2620', roughness: 0.4 }), black = zoneMat({ color: '#1c1c1f', roughness: 0.35, metalness: 0.2 }), gray = zoneMat({ color: '#8f8a84', roughness: 0.8 });
      const tier = (w, d, y0, y1, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, d), mat); m.position.y = (y0 + y1) / 2; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      tier(27, 23, 0, 1.0, dred); tier(25, 20, 1.0, 3.4, red); tier(22.5, 18, 3.4, 5.0, black);
      tier(20, 15.5, 5.0, 6.3, red); tier(17, 13, 6.3, 7.5, red); tier(14, 10.5, 7.5, 8.7, red); tier(11, 8, 8.7, 9.8, dred);
      for (const x of [-3, -1, 1, 3]) for (const z of [-2.2, 2.2]) { const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.5), black); col.position.set(x, 10.7, z); g.add(col); }
      tier(9.5, 6.5, 11.6, 12.3, red);
      const signM = zoneMat({ map: signTex('ЛЕНИН', '#1c1c1f', '#a4262a', 512, 110) });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.2), signM); sign.position.set(0, 4.2, 9.03); g.add(sign);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3), zoneMat({ color: '#2a1d18', roughness: 0.6 })); door.position.set(0, 2.5, 10.03); g.add(door);
      for (const s of [-1, 1]) { // tribun samping dan cemara biru
        const trib = new THREE.Mesh(new THREE.BoxGeometry(34, 2.4, 9), gray); trib.position.set(s * 31, 1.2, -4); trib.receiveShadow = true; g.add(trib);
        for (const x of [16, 22, 28, 36, 44]) { const fir = new THREE.Mesh(new THREE.ConeGeometry(1.5, 6, 8), zoneMat({ color: '#2f4f45', roughness: 0.9 })); fir.position.set(s * x, 3.0, 3.5); fir.castShadow = true; g.add(fir); }
      }
      return { colliders: [{ r: [-13.5, 13.5, -11.5, 11.5] }, { r: [-48, -14, -8.5, 0.5] }, { r: [14, 48, -8.5, 0.5] }] };
    },
    zhukov(g) { // patung berkuda Marsekal Zhukov di Lapangan Manezhnaya: alas granit merah, kuda dan penunggang perunggu, menghadap +z
      const bronze = zoneMat({ color: '#4a3a28', roughness: 0.45, metalness: 0.6 }), granite = zoneMat({ color: '#6b2f2a', roughness: 0.35, metalness: 0.1 }), gray = zoneMat({ color: '#8d8a86', roughness: 0.8 });
      const add = (geo, mat, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.x = rx; o.rotation.z = rz; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      add(new THREE.BoxGeometry(9, 0.5, 11), gray, 0, 0.25, 0); add(new THREE.BoxGeometry(7.4, 0.5, 9.4), gray, 0, 0.75, 0);
      add(new THREE.BoxGeometry(3.6, 3.6, 6.4), granite, 0, 2.8, 0); add(new THREE.BoxGeometry(4.0, 0.4, 6.8), granite, 0, 4.8, 0);
      const plaque = add(new THREE.PlaneGeometry(2.2, 0.9), zoneMat({ map: signTex('ЖУКОВ', '#6b2f2a', '#d9b45a', 512, 200), roughness: 0.4, metalness: 0.4 }), 0, 3.2, 3.21); plaque.castShadow = false;
      const B = 5.0; // dasar patung
      const body = add(new THREE.SphereGeometry(1, 16, 12), bronze, 0, B + 1.85, 0); body.scale.set(0.62, 0.68, 1.45);
      const neck = add(new THREE.CylinderGeometry(0.32, 0.5, 1.4, 10), bronze, 0, B + 2.6, 1.45, 0.75);
      const head = add(new THREE.BoxGeometry(0.42, 0.5, 1.05), bronze, 0, B + 3.15, 2.05, 0.55);
      for (const a of [-1, 1]) add(new THREE.ConeGeometry(0.08, 0.3, 5), bronze, a * 0.13, B + 3.55, 1.75);
      const leg = (x, z, rx, len = 1.6) => { const l = add(new THREE.CylinderGeometry(0.11, 0.15, len, 8), bronze, x, 0, z, rx); l.geometry.translate(0, -len / 2, 0); l.position.y = B + 1.45; return l; };
      leg(-0.32, 0.95, 0); leg(0.32, 0.95, -1.1, 1.3); leg(-0.32, -1.0, 0.15); leg(0.32, -1.0, -0.12);
      const tail = add(new THREE.ConeGeometry(0.18, 1.3, 8), bronze, 0, B + 1.5, -1.55, -0.35);
      // penunggang: kaki, badan bermantel, kepala bertopi, lengan kanan terangkat ke depan
      for (const a of [-1, 1]) add(new THREE.CylinderGeometry(0.13, 0.11, 1.0, 8), bronze, a * 0.6, B + 2.0, 0.15, 0.4, a * 0.25);
      add(new THREE.CylinderGeometry(0.34, 0.46, 1.15, 10), bronze, 0, B + 3.15, 0, -0.05);
      add(new THREE.ConeGeometry(0.62, 0.9, 12, 1, true), bronze, 0, B + 2.55, -0.05);
      add(new THREE.SphereGeometry(0.22, 12, 10), bronze, 0, B + 4.0, 0.03); add(new THREE.CylinderGeometry(0.27, 0.24, 0.12, 12), bronze, 0, B + 4.2, 0.06);
      const arm = add(new THREE.CylinderGeometry(0.09, 0.1, 0.9, 8), bronze, 0.42, B + 3.55, 0.35, 1.15, -0.3); arm.geometry.translate(0, 0, 0);
      add(new THREE.CylinderGeometry(0.09, 0.1, 0.7, 8), bronze, -0.42, B + 3.1, 0.3, 0.9, 0.2);
      return { colliders: [{ r: [-4.5, 4.5, -5.5, 5.5] }] };
    },
    histmuseum(g) { // Museum Sejarah Negara: bata merah, list putih, menara tenda; fasad dua menara menghadap +z ke lapangan
      RU = makeRU();
      const W = 58, F = 58.5;
      const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      const box = (mat, w, h, d, x, y, z) => add(wuvBox(w, h, d, x, y, z), mat, x, y, z);
      const tower = (x, z, w, h, o) => { // batang persegi + list + segi delapan bertingkat + tenda + puncak emas
        box(o.wall || RU.win, w, h, w, x, h / 2, z);
        add(new THREE.BoxGeometry(w + 0.7, 0.6, w + 0.7), RU.white, x, h, z);
        if (o.pin) for (const a of [-1, 1]) for (const b of [-1, 1]) add(new THREE.ConeGeometry(0.55, 3.2, 6), RU.tentRed, x + a * (w / 2 - 0.4), h + 1.9, z + b * (w / 2 - 0.4));
        let y = h + 0.3;
        for (const [r, th] of o.tiers) { add(new THREE.CylinderGeometry(r, r, th, 8), RU.plain, x, y + th / 2, z); y += th; add(new THREE.CylinderGeometry(r + 0.25, r + 0.25, 0.35, 8), RU.white, x, y, z); }
        add(new THREE.ConeGeometry(o.tent[0], o.tent[1], 8), o.tentMat, x, y + o.tent[1] / 2, z); y += o.tent[1];
        add(new THREE.SphereGeometry(o.ball || 0.45, 10, 8), M.gold, x, y + 0.2, z); add(new THREE.ConeGeometry(0.22, 2.2, 6), M.gold, x, y + 1.5, z);
      };
      // badan utama, bagian depan yang lebih rendah, atap limas perak
      box(RU.win, W, 22, 108, 0, 11, F - 9 - 54);
      add(hipRoof(W, 108, 7, 0.16), RU.roof, 0, 22 + 3.5, F - 9 - 54);
      box(RU.win, W, 13, 9, 0, 6.5, F - 4.5); add(new THREE.BoxGeometry(W + 0.6, 0.6, 9.6), RU.white, 0, 13, F - 4.5);
      // aula tengah di antara dua menara besar, atap limas dengan jeruji putih di bubungan
      box(RU.win, 18, 26, 30, 0, 13, F - 22); add(new THREE.BoxGeometry(18.6, 0.6, 30.6), RU.white, 0, 26, F - 22);
      add(hipRoof(18, 30, 8, 0.12), RU.roof, 0, 30, F - 22);
      const crest = add(new THREE.PlaneGeometry(3.6, 1.6), RU.crest, 0, 34.6, F - 22); crest.rotation.y = Math.PI / 2; crest.scale.x = 4;
      // blok tengah dengan gevel bertingkat (kokoshnik) dan pintu masuk
      box(RU.win, 11, 24, 11, 0, 12, F - 4.5 + 1); add(hipRoof(11, 11, 5, 0.1), RU.roof, 0, 26.5, F - 3.5);
      const gab = add(new THREE.PlaneGeometry(11, 9), RU.gable, 0, 23.5 + 4.5 - 4.5, F + 2.03); gab.position.y = 22.5; gab.castShadow = false;
      add(new THREE.PlaneGeometry(5.2, 7), RU.portal, 0, 3.5, F + 2.04).castShadow = false;
      // dua menara besar (47 m), dua menara luar beratap putih, menara belakang
      for (const s of [-1, 1]) {
        tower(s * 13, F - 4, 8, 27, { pin: true, tiers: [[3.4, 4], [2.8, 3.4]], tent: [2.6, 9.5], tentMat: RU.tentRed, ball: 0.55 });
        tower(s * 21.5, F - 3, 6, 20, { tiers: [[2.7, 2.4]], tent: [2.8, 4.6], tentMat: RU.tentWhite });
        tower(s * 20, -F + 5, 7, 26, { pin: true, tiers: [[3, 3]], tent: [2.6, 5.5], tentMat: RU.tentRed });
        add(new THREE.BoxGeometry(3.2, 2.4, 3.2), RU.plain, s * 6.5, 14.2, F - 1.6); add(new THREE.ConeGeometry(1.9, 5, 8), RU.tentWhite, s * 6.5, 17.9, F - 1.6);
        add(new THREE.ConeGeometry(1.5, 4, 8), RU.tentWhite, s * 26.5, 15, F - 3); add(new THREE.ConeGeometry(0.15, 1.3, 6), M.gold, s * 26.5, 17.6, F - 3);
      }
      return { colliders: [{ r: [-W / 2, W / 2, -F, F + 2.3] }] };
    },
    voskgate(g) { // Gerbang Kebangkitan: dua lorong lengkung yang bisa dilewati, dua menara tenda hijau, Kapel Iverskaya di depan
      RU = makeRU();
      const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      const box = (mat, w, h, d, x, y, z) => add(wuvBox(w, h, d, x, y, z), mat, x, y, z);
      const H = 13, D = 10, PW = 4.6, PX = 4.6; // tinggi gerbang, tebal, lebar lorong, posisi lorong
      box(RU.plain, 2 * (PX - PW / 2), H, D, 0, H / 2, 0); // pilar tengah
      for (const s of [-1, 1]) {
        box(RU.plain, 5.1, H, D, s * (PX + PW / 2 + 2.55), H / 2, 0); // pilar luar
        const sh = new THREE.Shape(); sh.moveTo(-PW / 2, H); sh.lineTo(PW / 2, H); sh.lineTo(PW / 2, 5.6); sh.absarc(0, 5.6, PW / 2, 0, Math.PI, false); sh.lineTo(-PW / 2, H);
        const lg = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }); lg.translate(0, 0, -D / 2);
        add(lg, RU.solid, s * PX, 0, 0);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(PW / 2 + 0.2, 0.22, 6, 20, Math.PI), RU.white); rim.position.set(s * PX, 5.6, D / 2 + 0.05); g.add(rim);
        const rim2 = rim.clone(); rim2.position.z = -D / 2 - 0.05; g.add(rim2);
        // menara di atas tiap lorong
        const x = s * PX; box(RU.plain, 5, 4, 5, x, H + 2, 0); add(new THREE.BoxGeometry(5.6, 0.5, 5.6), RU.white, x, H + 4, 0);
        for (const a of [-1, 1]) for (const b of [-1, 1]) add(new THREE.ConeGeometry(0.4, 2.2, 6), RU.tentGreen, x + a * 2.1, H + 5.3, b * 2.1);
        add(new THREE.CylinderGeometry(2.2, 2.2, 2.6, 8), RU.plain, x, H + 5.5, 0); add(new THREE.CylinderGeometry(2.45, 2.45, 0.35, 8), RU.white, x, H + 6.8, 0);
        add(new THREE.ConeGeometry(2.3, 5.6, 8), RU.tentGreen, x, H + 9.8, 0);
        add(new THREE.SphereGeometry(0.45, 10, 8), M.gold, x, H + 12.8, 0); add(new THREE.ConeGeometry(0.2, 1.8, 6), M.gold, x, H + 13.9, 0);
      }
      add(new THREE.BoxGeometry(24.8, 0.6, D + 0.6), RU.white, 0, H, 0); add(hipRoof(24, D, 2, 0.3), RU.roof, 0, H + 1.3, 0);
      // Kapel Iverskaya di sisi luar (menghadap Lapangan Manezhnaya / -z): merah-putih, kubah biru bertabur bintang emas, malaikat emas di puncak
      const cz = -(D / 2 + 2.2);
      box(RU.plain, 3.8, 4.4, 3.8, 0, 2.2, cz); add(new THREE.BoxGeometry(4.3, 0.4, 4.3), RU.white, 0, 4.4, cz);
      for (const a of [-1, 1]) for (const b of [-1, 1]) add(new THREE.CylinderGeometry(0.18, 0.18, 4.4, 8), RU.white, a * 1.95, 2.2, cz + b * 1.95);
      add(new THREE.CylinderGeometry(1, 1, 1.2, 12), RU.white, 0, 5.2, cz);
      const dome = add(new THREE.SphereGeometry(1.3, 16, 12), RU.blue, 0, 6.6, cz); dome.scale.y = 1.25;
      add(new THREE.ConeGeometry(0.5, 1.4, 12), RU.blue, 0, 8.2, cz);
      add(new THREE.SphereGeometry(0.22, 8, 6), M.gold, 0, 9.0, cz); // malaikat: badan, kepala, sayap
      add(new THREE.ConeGeometry(0.28, 0.9, 8), M.gold, 0, 9.5, cz); add(new THREE.SphereGeometry(0.13, 8, 6), M.gold, 0, 10.05, cz);
      for (const a of [-1, 1]) { const w = add(new THREE.BoxGeometry(0.5, 0.06, 0.25), M.gold, a * 0.32, 9.75, cz); w.rotation.z = a * 0.5; }
      const door = add(new THREE.PlaneGeometry(1.6, 2.6), RU.portal, 0, 1.3, cz - 1.92); door.rotation.y = Math.PI; door.castShadow = false;
      return { colliders: [{ r: [-12.7, -PX - PW / 2, -D / 2, D / 2] }, { r: [-PX + PW / 2, PX - PW / 2, -D / 2 - 4.1, D / 2] }, { r: [PX + PW / 2, 12.7, -D / 2, D / 2] }] };
    },
  });
  const MODEL_TF = { // rotasi (radian) dan skala ke ukuran asli
    eiffel: { rot: 0.82, s: [3.2, 3.4, 3.2] },
    arc: { rot: 1.125, s: [2.05, 2.05, 2.05] },
    concorde: { rot: 0, s: [1, 1, 1] },
    pyramid: { rot: 1.125, s: [1, 1, 1] },
    notredame: { rot: -0.384, s: [3.5, 2.3, 3.5] },
    sacrecoeur: { rot: 0, s: [2.2, 2.2, 2.2] },
    gum: { rot: -0.67, s: [1, 1, 1] },
    lenin: { rot: 2.47, s: [1, 1, 1] },
    histmuseum: { rot: 0.82, s: [1, 1, 1] },
    voskgate: { rot: 0.75, s: [1, 1, 1] },
    zhukov: { rot: 3.96, s: [1, 1, 1] },
  };

  // ---------- road grid for orienting lamps and benches ----------
  function buildSegGrid(roads) { // jalan mobil: titik terdekat, arah jalan dan lebarnya
    const grid = new Map(), C = 25;
    for (const [, w, g] of roads) for (let i = 0; i + 3 < g.length; i += 2) {
      const x1 = g[i], z1 = g[i + 1], x2 = g[i + 2], z2 = g[i + 3];
      const cx0 = Math.floor(Math.min(x1, x2) / C), cx1 = Math.floor(Math.max(x1, x2) / C), cz0 = Math.floor(Math.min(z1, z2) / C), cz1 = Math.floor(Math.max(z1, z2) / C);
      if ((cx1 - cx0 + 1) * (cz1 - cz0 + 1) > 64) continue;
      for (let a = cx0; a <= cx1; a++) for (let b = cz0; b <= cz1; b++) { const k = a * 100000 + b; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(x1, z1, x2, z2, w); }
    }
    return (x, z, maxD) => {
      let best = null, bd = maxD * maxD; const ca = Math.floor(x / C), cb = Math.floor(z / C);
      for (let a = ca - 1; a <= ca + 1; a++) for (let b = cb - 1; b <= cb + 1; b++) {
        const l = grid.get(a * 100000 + b); if (!l) continue;
        for (let i = 0; i < l.length; i += 5) {
          const x1 = l[i], z1 = l[i + 1], dx = l[i + 2] - x1, dz = l[i + 3] - z1, L = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / L)), qx = x1 + t * dx, qz = z1 + t * dz, d = (qx - x) ** 2 + (qz - z) ** 2;
          if (d < bd) { bd = d; const n = Math.sqrt(L); best = { x: qx, z: qz, dx: dx / n, dz: dz / n, w: l[i + 4] }; }
        }
      }
      return best;
    };
  }
  function buildRoadGrid(roads) {
    const grid = new Map(), C = 25;
    for (const [, , g] of roads) for (let i = 0; i + 3 < g.length; i += 2) {
      const x1 = g[i], z1 = g[i + 1], x2 = g[i + 2], z2 = g[i + 3];
      const cx0 = Math.floor(Math.min(x1, x2) / C), cx1 = Math.floor(Math.max(x1, x2) / C), cz0 = Math.floor(Math.min(z1, z2) / C), cz1 = Math.floor(Math.max(z1, z2) / C);
      if ((cx1 - cx0 + 1) * (cz1 - cz0 + 1) > 64) continue;
      for (let a = cx0; a <= cx1; a++) for (let b = cz0; b <= cz1; b++) { const k = a * 100000 + b; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(x1, z1, x2, z2); }
    }
    return (x, z) => {
      let best = null, bd = 1e9; const ca = Math.floor(x / C), cb = Math.floor(z / C);
      for (let a = ca - 1; a <= ca + 1; a++) for (let b = cb - 1; b <= cb + 1; b++) {
        const l = grid.get(a * 100000 + b); if (!l) continue;
        for (let i = 0; i < l.length; i += 4) {
          const x1 = l[i], z1 = l[i + 1], dx = l[i + 2] - x1, dz = l[i + 3] - z1, L = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / L)), qx = x1 + t * dx, qz = z1 + t * dz, d = (qx - x) ** 2 + (qz - z) ** 2;
          if (d < bd) { bd = d; best = [qx, qz]; }
        }
      }
      return best;
    };
  }

  // ---------- build a zone ----------
  function buildZone(z, data) {
    disposeZone();
    zone = z; zoneData = data; S = data.R; nightMats = [];
    water.scale.set(2 * S / 4000, 2 * S / 4000, 1); waterTex.repeat.set(160 * S / 2000, 160 * S / 2000);
    zoneGroup = new THREE.Group(); scene.add(zoneGroup);
    const hill = z.id === 'sacrecoeur';
    groundHeight = hill ? (x, y) => { const d = Math.hypot(x, y - 10); return d > 480 ? 0 : 42 * (0.5 + 0.5 * Math.cos(Math.PI * d / 480)); } : () => 0;

    const models = LANDMARK_MODELS.map(m => ({ ...m, p: toLocal(m.lat, m.lon, z.lat, z.lon) })).filter(m => Math.hypot(m.p[0], m.p[1]) < S + 400);

    // --- ground canvas ---
    const GC = 3072, f = GC / (2 * S), P = (x, y) => [(x + S) * f, (y + S) * f];
    const gc = document.createElement('canvas'); gc.width = gc.height = GC; const g = gc.getContext('2d');
    const path = (ctx, rings, k) => { ctx.beginPath(); for (const r of rings) { for (let i = 0; i < r.length; i += 2) { const X = (r[i] + S) * k, Y = (r[i + 1] + S) * k; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.closePath(); } };
    const line = (ctx, r, k) => { ctx.beginPath(); for (let i = 0; i < r.length; i += 2) { const X = (r[i] + S) * k, Y = (r[i + 1] + S) * k; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } };
    g.fillStyle = cityOf(z).style.base; g.fillRect(0, 0, GC, GC);
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g.fillRect(Math.random() * GC, Math.random() * GC, 2, 2); }
    g.fillStyle = '#79a454'; data.parks.forEach(rs => { path(g, rs, f); g.fill('evenodd'); });
    g.fillStyle = cityOf(z).style.plaza; data.plazas.forEach(rs => { path(g, rs, f); g.fill('evenodd'); });
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const kind of [1, 2, 0]) for (const [k, w, r] of data.roads) {
      if (k !== kind) continue;
      g.strokeStyle = k === 0 ? '#75716b' : k === 2 ? '#bcb2a2' : '#c8bb9f'; g.lineWidth = Math.max(1, w * f); line(g, r, f); g.stroke();
    }
    // area pejalan kaki (lapangan) menutup jalan di bawahnya, lalu trotoar di atasnya
    const cst = cityOf(z).style;
    g.fillStyle = cst.ped; (data.peds || []).forEach(rs => { path(g, rs, f); g.fill('evenodd'); });
    g.lineCap = 'butt';
    g.strokeStyle = '#6a655f'; for (const [k, w, r] of data.roads) if (k === 3) { g.lineWidth = Math.max(1, (w + 0.5) * f); line(g, r, f); g.stroke(); }
    g.strokeStyle = cst.sidewalk; for (const [k, w, r] of data.roads) if (k === 3) { g.lineWidth = Math.max(1, w * f); line(g, r, f); g.stroke(); }
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.setLineDash([3 * f, 5 * f]);
    for (const [k, w, r] of data.roads) if (k === 0 && w >= 10) { g.lineWidth = Math.max(1, 0.25 * f); line(g, r, f); g.stroke(); }
    g.setLineDash([]);
    // penyeberangan dari OSM, dirapatkan ke jalan terdekat
    carRoads = data.roads.filter(r => r[0] === 0);
    const nearestCar = buildSegGrid(carRoads);
    crossings = [];
    const CRS = data.crossings || [];
    for (let i = 0; i < CRS.length; i += 3) {
      const q = nearestCar(CRS[i], CRS[i + 1], 8); if (!q) continue;
      const h = (Math.imul(Math.floor(q.x / 45), 73856093) ^ Math.imul(Math.floor(q.z / 45), 19349663)) >>> 0;
      crossings.push({ x: q.x, z: q.z, dx: q.dx, dz: q.dz, w: q.w, sig: CRS[i + 2] === 1, off: h % 30, green: null });
    }
    // garis zebra 3D: batang putih 4 m searah jalan, lebar 55 cm, jarak 50 cm, melintang sepanjang lebar jalan
    {
      const stripes = [];
      for (const c of crossings) for (let k = -c.w / 2 + 0.6; k <= c.w / 2 - 0.5; k += 1.05) stripes.push(c.x - c.dz * k, c.z + c.dx * k, Math.atan2(-c.dz, c.dx));
      if (stripes.length) {
        const zm = new THREE.InstancedMesh(zebraGeo, zebraMat, stripes.length / 3), d = new THREE.Object3D();
        for (let i = 0; i < stripes.length; i += 3) { const x = stripes[i], z = stripes[i + 1]; d.position.set(x, groundHeight(x, z) + 0.03, z); d.rotation.set(0, stripes[i + 2], 0); d.updateMatrix(); zm.setMatrixAt(i / 3, d.matrix); }
        zm.receiveShadow = true; zm.userData.shared = true; zoneGroup.add(zm);
      }
    }
    g.globalCompositeOperation = 'destination-out';
    data.water.forEach(rs => { path(g, rs, f); g.fill('evenodd'); });
    g.globalCompositeOperation = 'source-over';
    for (const [w, r] of data.bridges) { g.strokeStyle = '#b9ac95'; g.lineWidth = w * f; g.lineCap = 'butt'; line(g, r, f); g.stroke(); if (w > 9) { g.strokeStyle = '#75716b'; g.lineWidth = (w - 6) * f; line(g, r, f); g.stroke(); } }
    g.fillStyle = '#9c917c'; data.buildings.forEach(b => { if (b[0] < 2) { path(g, [b[7]], f); g.fill(); } });
    const groundTex = new THREE.CanvasTexture(gc); groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = 8;
    const gGeo = new THREE.PlaneGeometry(2 * S, 2 * S, hill ? 180 : 1, hill ? 180 : 1); gGeo.rotateX(-Math.PI / 2);
    if (hill) { const p = gGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i))); gGeo.computeVertexNormals(); }
    const gMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95, alphaTest: 0.5 }); gMat.userData.zone = true;
    gMat.onBeforeCompile = sh => {
      sh.uniforms.grassD = { value: grassDetail }; sh.uniforms.paveD = { value: paveDetail }; sh.uniforms.cobD = { value: cobbleDetail };
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = 'uniform sampler2D grassD; uniform sampler2D paveD; uniform sampler2D cobD; varying vec3 vWP;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float green = smoothstep(0.03, 0.11, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
        vec3 gd = texture2D(grassD, vWP.xz / 5.0).rgb;
        vec3 gd2 = texture2D(grassD, vWP.xz / 41.0 + 0.37).rgb;
        vec3 grass = gd * (0.7 + 0.6 * gd2) * 1.05;
        vec3 pv = texture2D(paveD, vWP.xz / 3.2).rgb * 2.0;
        float brick = smoothstep(0.1, 0.17, diffuseColor.r - max(diffuseColor.g, diffuseColor.b));
        vec3 cb = texture2D(cobD, vWP.xz / 1.6).rgb * 2.0;
        diffuseColor.rgb = mix(mix(diffuseColor.rgb * pv, diffuseColor.rgb * cb, brick), grass, green);`);
    };
    const ground = new THREE.Mesh(gGeo, gMat); ground.receiveShadow = true; zoneGroup.add(ground);
    // ring batas 1 km
    const ringM = new THREE.Mesh(new THREE.RingGeometry(ZONE_RADIUS - 1.5, ZONE_RADIUS, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d9532b', transparent: true, opacity: 0.55, depthWrite: false }));
    ringM.material.userData.zone = true; ringM.position.y = 0.08; zoneGroup.add(ringM);

    // --- collision mask ---
    const mc = document.createElement('canvas'); mc.width = mc.height = MASK; const m = mc.getContext('2d'), mf = MASK / (2 * S);
    m.fillStyle = '#fff'; m.fillRect(0, 0, MASK, MASK);
    m.fillStyle = '#000'; data.water.forEach(rs => { path(m, rs, mf); m.fill('evenodd'); });
    m.strokeStyle = '#fff'; m.lineCap = 'butt'; for (const [w, r] of data.bridges) { m.lineWidth = Math.max(2, (w - 1) * mf); line(m, r, mf); m.stroke(); }
    m.fillStyle = '#000'; data.buildings.forEach(b => { if (b[0] < 2.5) { path(m, [b[7]], mf); m.fill(); } });

    // --- landmark models ---
    let sparks = [];
    for (const md of models) {
      const grp = new THREE.Group(), res = MODEL[md.id](grp), tf = MODEL_TF[md.id];
      grp.position.set(md.p[0], groundHeight(md.p[0], md.p[1]), md.p[1]); grp.rotation.y = tf.rot; grp.scale.set(...tf.s);
      zoneGroup.add(grp); grp.updateMatrixWorld(true);
      const tp = (x, y) => new THREE.Vector3(x, 0, y).applyMatrix4(grp.matrixWorld);
      m.fillStyle = '#000';
      for (const c of res.colliders) {
        if (c.c) { const v = tp(c.c[0], c.c[1]); m.beginPath(); m.arc((v.x + S) * mf, (v.z + S) * mf, c.c[2] * tf.s[0] * mf, 0, 7); m.fill(); }
        else { const [x0, x1, y0, y1] = c.r, q = [tp(x0, y0), tp(x1, y0), tp(x1, y1), tp(x0, y1)]; m.beginPath(); q.forEach((v, i) => i ? m.lineTo((v.x + S) * mf, (v.z + S) * mf) : m.moveTo((v.x + S) * mf, (v.z + S) * mf)); m.closePath(); m.fill(); }
      }
      if (res.sparks) for (let i = 0; i < res.sparks.length; i += 3) { const v = new THREE.Vector3(res.sparks[i], res.sparks[i + 1], res.sparks[i + 2]).applyMatrix4(grp.matrixWorld); sparks.push(v.x, v.y, v.z); }
    }
    if (sparks.length) {
      sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(sparks, 3));
      sparkCol = new Float32Array(sparks.length); sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
      sparkle = new THREE.Points(sparkGeo, sparkMat); sparkle.userData.shared = false; sparkle.visible = mode === 'malam'; zoneGroup.add(sparkle);
    } else { sparkle = null; sparkGeo = null; }

    // --- buildings: dinding berjendela, dinding polos, atap (datar, limas, kubah, kubah bawang) ---
    const wallsWin = [], wallsPlain = [], roofs = [];
    const sub = (geo, grp, col) => {
      const o = new THREE.BufferGeometry();
      for (const n of ['position', 'normal', 'uv']) { const a = geo.attributes[n]; o.setAttribute(n, new THREE.BufferAttribute(a.array.slice(grp.start * a.itemSize, (grp.start + grp.count) * a.itemSize), a.itemSize)); }
      return paint(o, col);
    };
    const paint = (g, col) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
    const cityStyle = cityOf(z).style, wc = new THREE.Color(), rc = new THREE.Color(), tmpC = new THREE.Color();
    const parseCol = (str, fb, out) => { out.set(fb); if (str) { tmpC.setRGB(-1, -1, -1); try { tmpC.setStyle(String(str).trim(), THREE.SRGBColorSpace); } catch (e) {} if (tmpC.r >= 0) out.copy(tmpC); } return out; };
    for (const b of data.buildings) {
      const [minH, wallTop, rShape, rH, wCol, rCol, win, outer] = b;
      const shape = new THREE.Shape(); for (let i = 0; i < outer.length; i += 2) i ? shape.lineTo(outer[i], -outer[i + 1]) : shape.moveTo(outer[i], -outer[i + 1]);
      for (let k = 8; k < b.length; k++) { const hl = b[k]; if (!pointInRing(hl[0], hl[1], outer)) continue; const p = new THREE.Path(); for (let i = 0; i < hl.length; i += 2) i ? p.lineTo(hl[i], -hl[i + 1]) : p.moveTo(hl[i], -hl[i + 1]); shape.holes.push(p); }
      let cx = 0, cz = 0, ar = 0; for (let i = 0; i < outer.length; i += 2) { cx += outer[i]; cz += outer[i + 1]; const j = (i + 2) % outer.length; ar += outer[i] * outer[j + 1] - outer[j] * outer[i + 1]; } cx /= outer.length / 2; cz /= outer.length / 2; ar = Math.abs(ar / 2);
      const gy = groundHeight(cx, cz), base = minH > 0.05 ? 0 : (hill ? 6 : 1.5), y0 = gy + minH - base, depth = Math.max(0.2, wallTop - minH + base);
      const seed = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233)) % 1;
      parseCol(wCol, cityStyle.walls[Math.floor(seed * cityStyle.walls.length)], wc);
      parseCol(rCol, cityStyle.roof, rc);
      let geo; try { geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 }); } catch (e) { continue; }
      geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0);
      if (geo.groups.length >= 2) { roofs.push(sub(geo, geo.groups[0], rShape ? wc : rc)); (win ? wallsWin : wallsPlain).push(sub(geo, geo.groups[1], wc)); }
      geo.dispose();
      const top = gy + wallTop;
      if (rShape === 1 || rShape === 4) { // limas: setiap sisi ke titik puncak di tengah
        const h = rH > 0 ? rH : rShape === 1 ? Math.min(25, Math.max(1.5, 0.55 * Math.sqrt(ar))) : Math.min(6, Math.max(1, 0.18 * Math.sqrt(ar)));
        const ps = [], a = new THREE.Vector3(), bb = new THREE.Vector3(), ap = new THREE.Vector3(cx, top + h, cz), n = new THREE.Vector3();
        for (let i = 0; i + 3 < outer.length; i += 2) {
          a.set(outer[i], top, outer[i + 1]); bb.set(outer[i + 2], top, outer[i + 3]);
          n.subVectors(bb, a).cross(new THREE.Vector3().subVectors(ap, a));
          if (n.y >= 0) ps.push(a.x, a.y, a.z, bb.x, bb.y, bb.z, ap.x, ap.y, ap.z); else ps.push(bb.x, bb.y, bb.z, a.x, a.y, a.z, ap.x, ap.y, ap.z);
        }
        if (ps.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ps.length / 3 * 2), 2)); g.computeVertexNormals(); roofs.push(paint(g, rc)); }
      } else if (rShape === 2 || rShape === 3) { // kubah dan kubah bawang
        const r = Math.max(0.3, Math.sqrt(ar / Math.PI) * 0.92), h = rH > 0 ? rH : rShape === 2 ? r : r * 1.9;
        const prof = rShape === 2 ? Array.from({ length: 9 }, (_, i) => new THREE.Vector2(Math.max(0.001, r * Math.cos(i / 8 * Math.PI / 2)), h * Math.sin(i / 8 * Math.PI / 2)))
          : [[0.86, 0], [1.08, 0.14], [1.14, 0.3], [1.02, 0.48], [0.74, 0.64], [0.42, 0.78], [0.18, 0.9], [0.06, 0.97], [0.001, 1]].map(([u, v]) => new THREE.Vector2(r * u, h * v));
        const g = new THREE.LatheGeometry(prof, 18).toNonIndexed(); g.translate(cx, top, cz); g.computeVertexNormals(); roofs.push(paint(g, rc));
        if (rShape === 3) { const sp = new THREE.CylinderGeometry(0.04, 0.12, Math.max(1, r * 0.7), 6).toNonIndexed(); sp.translate(cx, top + h + Math.max(1, r * 0.7) / 2, cz); roofs.push(paint(sp, parseCol('gold', '#d9b25a', tmpC.clone()))); }
      }
    }
    const addMerged = (arr, mat) => { if (!arr.length) return; const m = new THREE.Mesh(mergeGeometries(arr), mat); m.castShadow = m.receiveShadow = true; zoneGroup.add(m); arr.forEach(g => g.dispose()); };
    addMerged(wallsWin, facadeMat); addMerged(wallsPlain, plainWallMat); addMerged(roofs, roofMatV);

    // --- trees (posisi asli OSM, 3 jenis pohon, bergoyang kena angin) ---
    const T = data.trees, nT = Math.min(T.length / 2, 9000);
    if (nT) {
      const buckets = TREE_TYPES.map(() => []);
      for (let i = 0; i < nT; i++) { const r = Math.random(); buckets[r < 0.6 ? 0 : r < 0.88 ? 1 : 2].push(i); }
      const col = new THREE.Color(), d = new THREE.Object3D();
      TREE_TYPES.forEach((tt, k) => {
        const idx = buckets[k]; if (!idx.length) return;
        const tm = new THREE.InstancedMesh(tt.trunk, barkMat, idx.length), lm = new THREE.InstancedMesh(tt.leaves, leafMat, idx.length);
        tm.userData.shared = lm.userData.shared = true;
        idx.forEach((ti, j) => {
          const x = T[ti * 2], y = T[ti * 2 + 1], s = rnd(0.8, 1.2);
          d.position.set(x, groundHeight(x, y) - 0.05, y); d.rotation.set(0, Math.random() * 6.28, 0); d.scale.set(s, s * rnd(0.9, 1.15), s); d.updateMatrix();
          tm.setMatrixAt(j, d.matrix); lm.setMatrixAt(j, d.matrix);
          lm.setColorAt(j, col.setHSL(rnd(0.22, 0.3), rnd(0.35, 0.6), rnd(0.42, 0.6)));
        });
        tm.castShadow = lm.castShadow = true; lm.customDepthMaterial = leafDepth;
        zoneGroup.add(tm, lm);
      });
    }
    // masker rumput dari peta tanah (hanya area hijau, jalan setapak di taman tidak ditumbuhi)
    {
      const c = document.createElement('canvas'); c.width = c.height = grassMaskN; const cx = c.getContext('2d'); cx.drawImage(gc, 0, 0, grassMaskN, grassMaskN);
      const px = cx.getImageData(0, 0, grassMaskN, grassMaskN).data; grassMask = new Uint8Array(grassMaskN * grassMaskN);
      for (let i = 0; i < grassMask.length; i++) { const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2], a = px[i * 4 + 3]; grassMask[i] = a > 200 && g > r + 25 && g > b + 25 ? 1 : 0; }
    }

    // --- lamps + benches (posisi asli dari OSM, diarahkan ke jalan terdekat) ---
    const nearestRoad = buildRoadGrid(data.roads);
    lampList = []; benchList = []; lampHeads = [];
    const L = data.lamps;
    for (let i = 0; i < L.length; i += 2) {
      const x = L[i], y = L[i + 1], q = nearestRoad(x, y);
      const r = q && (q[0] - x) ** 2 + (q[1] - y) ** 2 > 0.01 ? Math.atan2(q[1] - y, -(q[0] - x)) : Math.random() * 6.28;
      const gy = groundHeight(x, y); lampList.push([x, y, r, gy]);
      lampHeads.push(new THREE.Vector3(x - Math.cos(r) * 0.2 * LAMP_S, gy + 1.56 * LAMP_S, y + Math.sin(r) * 0.2 * LAMP_S));
    }
    const B = data.benches;
    for (let i = 0; i < B.length; i += 2) {
      const x = B[i], y = B[i + 1], q = nearestRoad(x, y);
      const r = q && (q[0] - x) ** 2 + (q[1] - y) ** 2 > 0.01 ? Math.atan2(q[0] - x, q[1] - y) : Math.random() * 6.28;
      benchList.push([x, y, r, groundHeight(x, y)]);
    }
    if (lampHeads.length) {
      const glowGeo = new THREE.BufferGeometry().setFromPoints(lampHeads);
      zoneGroup.add(new THREE.Points(glowGeo, glowMat));
      const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), poolMat, lampHeads.length), d = new THREE.Object3D();
      lampHeads.forEach((h, i) => { d.position.set(h.x, groundHeight(h.x, h.z) + 0.05, h.z); d.updateMatrix(); pools.setMatrixAt(i, d.matrix); });
      zoneGroup.add(pools);
    }
    if (assets.lamp) { lampMesh = new THREE.InstancedMesh(assets.lamp.geometry, assets.lamp.material, 420); lampMesh.userData.shared = true; lampMesh.count = 0; lampMesh.castShadow = true; lampMesh.frustumCulled = false; zoneGroup.add(lampMesh); }
    if (assets.bench) { benchMesh = new THREE.InstancedMesh(assets.bench.geometry, assets.bench.material, 70); benchMesh.userData.shared = true; benchMesh.count = 0; benchMesh.castShadow = benchMesh.receiveShadow = true; benchMesh.frustumCulled = false; zoneGroup.add(benchMesh); }
    // bangku dan lampu jadi penghalang kecil di mask
    m.fillStyle = '#000';
    for (const [x, y] of benchList) { m.beginPath(); m.arc((x + S) * mf, (y + S) * mf, 0.8 * mf, 0, 7); m.fill(); }
    const img = m.getImageData(0, 0, MASK, MASK).data; mask = new Uint8Array(MASK * MASK); for (let i = 0; i < mask.length; i++) mask[i] = img[i * 4];
    {
      const rc = document.createElement('canvas'); rc.width = rc.height = MASK; const rx = rc.getContext('2d');
      rx.fillStyle = '#000'; rx.fillRect(0, 0, MASK, MASK); rx.strokeStyle = '#fff'; rx.lineCap = 'round'; rx.lineJoin = 'round';
      for (const [, w, r] of carRoads) { rx.lineWidth = Math.max(1, (w - 1.6) * mf); line(rx, r, mf); rx.stroke(); }
      rx.fillStyle = '#000'; (data.peds || []).forEach(rs => { path(rx, rs, mf); rx.fill('evenodd'); });
      rx.strokeStyle = '#000'; for (const [k, w, r] of data.roads) if (k === 3) { rx.lineWidth = Math.max(1, w * mf); line(rx, r, mf); rx.stroke(); }
      const ri = rx.getImageData(0, 0, MASK, MASK).data; roadMask = new Uint8Array(MASK * MASK); for (let i = 0; i < roadMask.length; i++) roadMask[i] = ri[i * 4] > 128 ? 1 : 0;
    }
    // tiang lampu penyeberangan
    signals = crossings.filter(c => c.sig);
    if (signals.length) {
      const n = signals.length * 2;
      sigPoleM = new THREE.InstancedMesh(sigPoleGeo, sigPoleMat, n); sigRedM = new THREE.InstancedMesh(sigLampGeo, sigLampMat, n); sigGrnM = new THREE.InstancedMesh(sigLampGeo, sigLampMat, n);
      [sigPoleM, sigRedM, sigGrnM].forEach(o => { o.userData.shared = true; zoneGroup.add(o); });
      sigPoleM.castShadow = true;
      const d = new THREE.Object3D();
      signals.forEach((c, i) => [-1, 1].forEach((side, j) => {
        const off = c.w / 2 + 0.9, px = c.x - c.dz * side * off, pz = c.z + c.dx * side * off, fx = c.dz * side, fz = -c.dx * side;
        d.position.set(px, groundHeight(px, pz), pz); d.rotation.set(0, Math.atan2(fx, fz), 0); d.scale.set(1, 1, 1); d.updateMatrix();
        sigPoleM.setMatrixAt(i * 2 + j, d.matrix);
        d.position.y += 2.86; d.translateZ(0.15); d.updateMatrix(); sigRedM.setMatrixAt(i * 2 + j, d.matrix);
        d.position.y -= 0.36; d.updateMatrix(); sigGrnM.setMatrixAt(i * 2 + j, d.matrix);
        sigRedM.setColorAt(i * 2 + j, SIG.redOff); sigGrnM.setColorAt(i * 2 + j, SIG.grnOff);
      }));
    } else { sigPoleM = sigRedM = sigGrnM = null; }

    // --- label ---
    const tex = canvasTex(512, 128, (c, w, h) => {
      c.fillStyle = 'rgba(255,250,240,.93)'; c.beginPath(); c.roundRect(8, 16, w - 16, h - 32, 40); c.fill();
      c.fillStyle = '#d9532b'; c.beginPath(); c.arc(58, h / 2, 26, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = '900 30px Nunito, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(cityZones(z).indexOf(z) + 1), 58, h / 2 + 1);
      c.fillStyle = '#1b1b22'; c.font = '900 40px Nunito, system-ui'; c.textAlign = 'left'; c.fillText(z.name, 98, h / 2 + 2);
    });
    const lm = new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false }); lm.userData.zone = true;
    const label = new THREE.Sprite(lm); label.renderOrder = 10; label.position.set(0, groundHeight(0, 0) + LABEL_Y[z.id], 0); label.userData.label = true; zoneGroup.add(label);

    // --- minimap base ---
    mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = 320;
    const mb = mapBase.getContext('2d'); mb.fillStyle = '#5d9cc0'; mb.fillRect(0, 0, 320, 320); mb.drawImage(gc, 0, 0, 320, 320);
    const k = 320 / (2 * S); mb.strokeStyle = '#d9532b'; mb.lineWidth = 2; mb.beginPath(); mb.arc(S * k, S * k, ZONE_RADIUS * k, 0, 7); mb.stroke();

    // --- spawn ---
    const sp = toLocal(z.spawn[0], z.spawn[1], z.lat, z.lon);
    const free = findFree(sp[0], sp[1]);
    hero.position.set(free[0], groundHeight(free[0], free[1]), free[1]);
    heading = Math.atan2(-free[0], -free[1]); camYaw = heading + Math.PI; camPitch = 0.28;
    camera.position.set(free[0] + Math.sin(camYaw) * 9, hero.position.y + 4, free[1] + Math.cos(camYaw) * 9);
    lightT = 0; nearT = 0; nearId = null; card.classList.remove('show');
    regrowGrass(); renderStamps(); { const c = MODES[mode]; nightMats.forEach(m => m.emissiveIntensity = c.win * (m.userData.nightK || 1)); }
    wasOnRoad = false; crossOK = null; lastSafe.copy(hero.position); cop.state = 'idle'; police.visible = false; copEl.classList.remove('show'); frozen = false;
    try { localStorage.setItem('pg-zone', z.id); } catch (e) {}
  }

  function maskAt(x, z) {
    const px = Math.floor((x + S) * MASK / (2 * S)), py = Math.floor((z + S) * MASK / (2 * S));
    if (px < 0 || py < 0 || px >= MASK || py >= MASK) return 0;
    return mask[py * MASK + px];
  }
  function roadAt(x, z) {
    if (!roadMask) return false;
    const px = Math.floor((x + S) * MASK / (2 * S)), py = Math.floor((z + S) * MASK / (2 * S));
    return px >= 0 && py >= 0 && px < MASK && py < MASK && roadMask[py * MASK + px] === 1;
  }
  function blocked(x, z) {
    if (!mask) return true;
    if (Math.hypot(x, z) > ZONE_RADIUS - 2) { edgeT = 1.5; return true; }
    return maskAt(x, z) < 128 || maskAt(x + 0.35, z) < 128 || maskAt(x - 0.35, z) < 128 || maskAt(x, z + 0.35) < 128 || maskAt(x, z - 0.35) < 128;
  }
  function findFree(x, z) {
    const ok = (X, Z) => !blocked(X, Z) && !roadAt(X, Z);
    if (ok(x, z)) return [x, z];
    for (let r = 2; r < 200; r += 2) for (let a = 0; a < 24; a++) { const X = x + Math.cos(a / 24 * 6.283) * r, Z = z + Math.sin(a / 24 * 6.283) * r; if (ok(X, Z)) return [X, Z]; }
    return [x, z];
  }

  // ---------- zone loading / teleport ----------
  let loading = false;
  async function loadZone(id) {
    if (loading) return; loading = true;
    const z = ZONES.find(q => q.id === id) || ZONES[0];
    setLoad(`Teleport ke ${z.name}...`, 15);
    try {
      const r = await fetch(dataBase + z.id + '.json');
      if (!r.ok) throw new Error('Data peta ' + z.name + ' belum tersedia (HTTP ' + r.status + ')');
      setLoad(null, 55);
      const data = await r.json();
      await new Promise(res => requestAnimationFrame(() => setTimeout(res, 30)));
      if (disposed) return;
      buildZone(z, data);
      setLoad(null, 100);
      setTimeout(() => loadEl.classList.add('hide'), 150);
    } catch (e) {
      setLoad(String(e.message || e), 100);
      loadEl.querySelector('div').insertAdjacentHTML('beforeend', '<p><button class="pg-btn" data-a="tpopen">Pilih tempat lain</button></p>');
    } finally { loading = false; }
  }

  // ---------- GLB assets ----------
  const sizes = { 'explorer.glb': 1824224, 'lamp.glb': 534264, 'bench.glb': 1933948 }, got = {};
  const loader = new GLTFLoader();
  const loadGLB = name => new Promise((res, rej) => loader.load(assetBase + name, res, e => { got[name] = e.loaded; const t = Object.values(sizes).reduce((a, b) => a + b, 0); setLoad(null, Math.min(95, Object.values(got).reduce((a, b) => a + b, 0) / t * 90)); }, rej));
  const firstMesh = gltf => { let m = null; gltf.scene.traverse(o => { if (o.isMesh && !m) m = o; }); return m; };
  let startZone = 'eiffel'; try { startZone = localStorage.getItem('pg-zone') || 'eiffel'; } catch (e) {}
  Promise.all([loadGLB('explorer.glb'), loadGLB('lamp.glb'), loadGLB('bench.glb')]).then(([h, l, b]) => {
    if (disposed) return;
    const rr = autoRig(firstMesh(h)); heroMesh = rr.mesh; rig = rr.bones;
    heroMesh.scale.setScalar(HERO_S); hero.add(heroMesh);
    assets.lamp = firstMesh(l); assets.bench = firstMesh(b);
    loadZone(startZone);
  }).catch(err => setLoad('Gagal memuat model: ' + (err?.message || err), 100));

  // ---------- mode ----------
  let mode = 'senja';
  function applyMode(mm) {
    mode = mm; const c = MODES[mm];
    skyMat.uniforms.top.value.set(c.top); skyMat.uniforms.bottom.value.set(c.bottom); scene.fog.color.set(c.bottom); scene.fog.near = c.fog[0]; scene.fog.far = c.fog[1];
    sun.intensity = c.sun; sun.color.set(c.sunColor); hemi.intensity = c.hemi;
    hemi.color.set(mm === 'malam' ? '#7d8fd6' : '#ffffff'); hemi.groundColor.set(mm === 'siang' ? '#8a7a5f' : '#3b2f2a');
    glowMat.opacity = c.glow; facadeMat.emissiveIntensity = c.win; poolMat.opacity = c.pool * 0.7;
    pLights.forEach(p => p.intensity = c.pl); renderer.toneMappingExposure = c.exposure;
    nightMats.forEach(m => m.emissiveIntensity = c.win * (m.userData.nightK || 1));
    if (sparkle) sparkle.visible = mm === 'malam';
    $('[data-a=mode]').textContent = MODE_LABEL[mm];
  }
  applyMode(mode);

  // ---------- teleport panel ----------
  const tp = $('.pg-tp'), tpList = $('.pg-tp ul');
  function openTP() {
    tpList.innerHTML = CITIES.map(c => `<li class="city">${c.name}</li>` + ZONES.filter(z => (z.city || 'paris') === c.id).map((z, i) => `<li><button data-zone="${z.id}" class="${collected.has(z.id) ? 'on' : ''} ${zone?.id === z.id ? 'cur' : ''}"><span class="n">${i + 1}</span>${z.name}<span class="s">${zone?.id === z.id ? 'Kamu di sini' : collected.has(z.id) ? 'Sudah dikunjungi' : ''}</span></button></li>`).join('')).join('');
    tp.classList.add('show'); tpList.querySelector('button')?.focus();
  }
  tpList.addEventListener('click', e => { const b = e.target.closest('button[data-zone]'); if (!b) return; tp.classList.remove('show'); if (b.dataset.zone !== zone?.id) loadZone(b.dataset.zone); });
  root.addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'tp' || a === 'tpopen') openTP();
    if (a === 'tpclose') tp.classList.remove('show');
    if (a === 'mode') applyMode(MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % 3]);
    if (a === 'run') { runToggle = !runToggle; e.target.classList.toggle('hot', runToggle); }
    if (a === 'close') $('.pg-done').classList.remove('show');
  });

  // ---------- input ----------
  const keys = {}; let runToggle = false;
  const onKey = (e, down) => {
    const k = e.key.toLowerCase(); keys[k] = down;
    if (down && k === 'n') applyMode(MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % 3]);
    if (down && k === 't') tp.classList.contains('show') ? tp.classList.remove('show') : openTP();
    if (down && k === 'escape') tp.classList.remove('show');
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  };
  const kd = e => onKey(e, true), ku = e => onKey(e, false);
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  let camYaw = 0, camPitch = 0.28, camDist = 9;
  const joy = { id: null, x: 0, y: 0 }, drag = { id: null, x: 0, y: 0 };
  const joyEl = $('.pg-joy'), joyKnob = $('.pg-joy i'), cvs = renderer.domElement;
  cvs.addEventListener('pointerdown', e => {
    const jr = joyEl.getBoundingClientRect();
    if (e.pointerType === 'touch' && joy.id === null && e.clientX < jr.right + 40 && e.clientY > jr.top - 40) { joy.id = e.pointerId; joy.cx = jr.left + jr.width / 2; joy.cy = jr.top + jr.height / 2; }
    else if (drag.id === null) { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; }
    cvs.setPointerCapture(e.pointerId);
  });
  cvs.addEventListener('pointermove', e => {
    if (e.pointerId === joy.id) { let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const l = Math.hypot(dx, dy), mm = 50; if (l > mm) { dx *= mm / l; dy *= mm / l; } joy.x = dx / mm; joy.y = dy / mm; joyKnob.style.transform = `translate(${dx}px,${dy}px)`; }
    else if (e.pointerId === drag.id) { camYaw -= (e.clientX - drag.x) * 0.006; camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - drag.y) * 0.004, -0.75, 1.3); drag.x = e.clientX; drag.y = e.clientY; }
  });
  const upH = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; joyKnob.style.transform = ''; } if (e.pointerId === drag.id) drag.id = null; };
  cvs.addEventListener('pointerup', upH); cvs.addEventListener('pointercancel', upH);
  cvs.addEventListener('wheel', e => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.01, 4, 40); e.preventDefault(); }, { passive: false });

  // ---------- minimap ----------
  const mapCvs = $('.pg-map'), mctx = mapCvs.getContext('2d');
  function drawMap() {
    const W = mapCvs.width, H = mapCvs.height; mctx.clearRect(0, 0, W, H);
    if (!mapBase || !zone) return;
    mctx.drawImage(mapBase, 0, 0, W, H);
    const k = W / (2 * S), P = (x, z) => [(x + S) * k, (z + S) * k];
    const [lx, lz] = P(0, 0); mctx.fillStyle = collected.has(zone.id) ? '#d9532b' : '#fffaf0'; mctx.strokeStyle = '#1b1b22'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(lx, lz, 6, 0, 7); mctx.fill(); mctx.stroke();
    mctx.fillStyle = collected.has(zone.id) ? '#fff' : '#1b1b22'; mctx.font = '800 8px system-ui'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText(cityZones(zone).indexOf(zone) + 1, lx, lz + 0.5);
    const [px, pz] = P(hero.position.x, hero.position.z);
    mctx.save(); mctx.translate(px, pz); mctx.rotate(-heading + Math.PI); mctx.fillStyle = '#1f6feb'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5;
    mctx.beginPath(); mctx.moveTo(0, -7); mctx.lineTo(5, 5); mctx.lineTo(0, 2.5); mctx.lineTo(-5, 5); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
  }

  // ---------- stamp ----------
  const card = $('.pg-card'), toast = $('.pg-toast'); let toastT = 0;
  const sigEl = $('.pg-sig'), sigTxt = $('.pg-sig span'), copEl = $('.pg-cop'), copTxt = $('.pg-cop p');
  function nearestCrossing(x, z, maxD, onlySig) {
    let best = null, bd = maxD * maxD;
    for (const c of crossings) { if (onlySig && !c.sig) continue; const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < bd) { bd = d; best = c; } }
    return best;
  }
  function crossingAt(x, z) { // di dalam area zebra cross (sepanjang lebar jalan, selebar 4 m)
    let best = null, ba = 9;
    for (const c of crossings) {
      const rx = x - c.x, rz = z - c.z, along = Math.abs(rx * c.dx + rz * c.dz), across = Math.abs(-rx * c.dz + rz * c.dx);
      if (along < 3.2 && across < c.w / 2 + 2.5 && along < ba) { ba = along; best = c; }
    }
    return best;
  }
  function updateSignals(t) {
    for (let i = 0; i < signals.length; i++) {
      const c = signals[i], ph = (t + c.off) % 30, g = ph < 12;
      c.left = g ? 12 - ph : 30 - ph;
      if (g === c.green) continue; c.green = g;
      for (const j of [0, 1]) { sigRedM.setColorAt(i * 2 + j, g ? SIG.redOff : SIG.red); sigGrnM.setColorAt(i * 2 + j, g ? SIG.grn : SIG.grnOff); }
      sigRedM.instanceColor.needsUpdate = sigGrnM.instanceColor.needsUpdate = true;
    }
  }
  function violation(reason) {
    if (cop.state !== 'idle') return;
    cop.count++; cop.reason = reason; frozen = true; crossOK = null;
    const back = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(-22);
    const sp = findFree(hero.position.x + back.x, hero.position.z + back.z);
    police.position.set(sp[0], groundHeight(sp[0], sp[1]), sp[1]); police.visible = true;
    cop.state = 'run'; cop.t = 0;
    showToast('Priiit! Berhenti di situ!', 2.5);
  }
  function updateTraffic(dt, t) {
    if (signals.length && sigRedM) updateSignals(t);
    // indikator lampu terdekat
    const ns = nearestCrossing(hero.position.x, hero.position.z, 16, true);
    if (ns && ns.green != null) { sigEl.classList.add('show'); sigEl.classList.toggle('go', ns.green); sigTxt.textContent = ns.green ? `Lampu hijau, silakan menyeberang (${Math.ceil(ns.left)} dtk)` : `Lampu merah, tunggu ${Math.ceil(ns.left)} dtk`; }
    else sigEl.classList.remove('show');
    // aturan menyeberang
    if (cop.state === 'idle' && !frozen) {
      const onRoad = roadAt(hero.position.x, hero.position.z);
      if (!onRoad) { lastSafe.copy(hero.position); crossOK = null; }
      else if (!wasOnRoad) {
        const c = crossingAt(hero.position.x, hero.position.z);
        if (!c) violation('jaywalk'); else if (c.sig && !c.green) violation('red'); else crossOK = c;
      } else if (crossOK && Math.hypot(hero.position.x - crossOK.x, hero.position.z - crossOK.z) > crossOK.w / 2 + 5) violation('jalan');
      wasOnRoad = onRoad;
    }
    // polisi
    if (cop.state === 'idle') return;
    cop.t += dt;
    const to = new THREE.Vector3().subVectors(hero.position, police.position); to.y = 0; const dist = to.length();
    const swing = (amp, sp) => { const a = Math.sin(cop.t * sp) * amp; copLimb.legL.rotation.x = a; copLimb.legR.rotation.x = -a; copLimb.armL.rotation.x = -a; copLimb.armR.rotation.x = a; };
    if (cop.state === 'run') {
      police.rotation.y = Math.atan2(to.x, to.z);
      if (dist > 1.6) { police.position.addScaledVector(to.normalize(), Math.min(dist - 1.5, 7.5 * dt)); police.position.y = groundHeight(police.position.x, police.position.z); swing(0.8, 11); }
      else {
        cop.state = 'talk'; cop.t = 0; swing(0, 1); copLimb.armR.rotation.x = -2.4;
        heading = Math.atan2(-to.x, -to.z); camYaw = heading + Math.PI / 2; camPitch = 0.2;
        const why = cop.reason === 'red' ? 'Kamu menyeberang saat lampu pejalan kaki masih merah.' : cop.reason === 'jalan' ? 'Jangan jalan di tengah jalan raya, kembali ke trotoar.' : 'Kamu menyeberang bukan di zebra cross.';
        copTxt.textContent = `Bonjour! ${why} ${cop.count === 1 ? 'Ini peringatan pertama.' : `Ini pelanggaran ke-${cop.count}.`} Di Paris, menyeberang sembarangan bisa kena denda. Tunggu lampu hijau di penyeberangan, ya.`;
        copEl.classList.add('show');
      }
    } else if (cop.state === 'talk') {
      copLimb.armR.rotation.x = -2.4 + Math.sin(cop.t * 6) * 0.25;
      if (cop.t > 4.5) {
        copEl.classList.remove('show');
        const s2 = findFree(lastSafe.x, lastSafe.z); hero.position.set(s2[0], groundHeight(s2[0], s2[1]), s2[1]); wasOnRoad = false;
        frozen = false; cop.state = 'leave'; cop.t = 0; police.rotation.y += Math.PI;
        showToast('Kamu dikembalikan ke trotoar', 2.2);
      }
    } else if (cop.state === 'leave') {
      police.position.addScaledVector(new THREE.Vector3(Math.sin(police.rotation.y), 0, Math.cos(police.rotation.y)), 3 * dt); police.position.y = groundHeight(police.position.x, police.position.z); swing(0.5, 7);
      if (cop.t > 6) { police.visible = false; cop.state = 'idle'; }
    }
  }
  const showToast = (msg, t = 2.8) => { toast.textContent = msg; toast.classList.add('show'); toastT = t; };
  function checkStamp() {
    if (!zone) return;
    const inside = Math.hypot(hero.position.x, hero.position.z) < zone.stampR;
    const id = inside ? zone.id : null;
    if (id === nearId) return; nearId = id;
    if (!inside) { card.classList.remove('show'); return; }
    const isNew = !collected.has(zone.id);
    card.querySelector('h3').textContent = zone.name; card.querySelector('.fact').textContent = zone.fact; card.querySelector('.tip').textContent = 'Tips FAO: ' + zone.tip;
    card.querySelector('.pg-badge').textContent = isNew ? 'Stamp didapat' : 'Sudah dikunjungi'; card.classList.add('show');
    if (isNew) {
      collected.add(zone.id); renderStamps(); try { localStorage.setItem('pg-stamps', JSON.stringify([...collected])); } catch (e) {}
      const zs = cityZones(zone), got = zs.filter(q => collected.has(q.id)).length;
      showToast(`Stamp ${got}/${zs.length}: ${zone.name}`);
      if (got === zs.length) { $('.pg-done h2').textContent = `Paspor ${cityOf(zone).name} lengkap!`; $('.pg-done p').textContent = `Kamu sudah mengunjungi semua tempat wisata di ${cityOf(zone).name}. Mau lihat aslinya?`; $('.pg-done p + p').innerHTML = `Rencanakan trip ${cityOf(zone).name} bersama FAO Tour: <a href="https://faotour.com" target="_blank" rel="noopener">faotour.com</a><br>WA +62 812 8862 2361`; setTimeout(() => $('.pg-done').classList.add('show'), 1600); }
    }
  }

  // ---------- near instancing (lampu & bangku terdekat saja yang digambar penuh) ----------
  const dmy = new THREE.Object3D();
  function updateNear(mesh, list, s, max) {
    if (!mesh) return;
    const hp = hero.position, arr = list.map(it => [it, (it[0] - hp.x) ** 2 + (it[1] - hp.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, max);
    arr.forEach(([it], i) => { dmy.position.set(it[0], it[3], it[1]); dmy.rotation.set(0, it[2], 0); dmy.scale.setScalar(s); dmy.updateMatrix(); mesh.setMatrixAt(i, dmy.matrix); });
    mesh.count = arr.length; mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- loop ----------
  function resize() { const w = root.clientWidth, h = root.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(root); resize();
  const clock = new THREE.Clock();
  let walkT = 0, speedNow = 0, sparkT = 0, lightT = 0, mapT = 0, nearT = 0, raf = 0;
  const camPos = new THREE.Vector3(), camTarget = new THREE.Vector3(), lookTarget = new THREE.Vector3();
  function tick() {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (!zone) { renderer.render(scene, camera); return; }
    const paused = tp.classList.contains('show') || !loadEl.classList.contains('hide') || frozen;
    let ix = 0, iz = 0;
    if (!paused) {
      if (keys.w || keys.arrowup) iz += 1; if (keys.s || keys.arrowdown) iz -= 1;
      if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
      ix += joy.x; iz -= joy.y;
    }
    const mag = Math.min(1, Math.hypot(ix, iz)), run = keys.shift || runToggle || Math.hypot(joy.x, joy.y) > 0.95;
    const target = mag > 0.05 ? (run ? 12 : 5.2) * mag : 0;
    speedNow += (target - speedNow) * Math.min(1, dt * 8);
    if (mag > 0.05) { const want = camYaw + Math.PI - Math.atan2(ix, iz); let d = want - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * Math.min(1, dt * 10); }
    if (speedNow > 0.01) {
      const vx = Math.sin(heading) * speedNow * dt, vz = Math.cos(heading) * speedNow * dt, p = hero.position;
      if (!blocked(p.x + vx, p.z + vz)) { p.x += vx; p.z += vz; } else if (!blocked(p.x + vx, p.z)) p.x += vx; else if (!blocked(p.x, p.z + vz)) p.z += vz;
    }
    if (edgeT > 0) { edgeT -= dt; if (edgeT > 1.4 && toastT <= 0) showToast('Batas area 1 km. Tekan Teleport untuk pindah tempat', 2.5); }
    const gy = groundHeight(hero.position.x, hero.position.z);
    walkT += dt * (speedNow > 6 ? 5 + speedNow * 0.55 : speedNow * 1.55);
    const bob = Math.abs(Math.sin(walkT)) * Math.min(1, speedNow / 5) * 0.05;
    hero.position.y = gy + bob; hero.rotation.set(0, heading, 0);
    if (heroMesh) { heroMesh.rotation.z = Math.sin(walkT) * 0.025 * Math.min(1, speedNow / 5); heroMesh.rotation.x = Math.min(speedNow / 12, 1) * 0.1; }
    if (rig) animateRig(rig, walkT, speedNow / 5.2, t);
    shadowBlob.position.set(hero.position.x, gy + 0.04, hero.position.z);

    if (drag.id === null && speedNow > 0.5) { let d = (heading + Math.PI) - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * dt * 1.2; }
    camTarget.set(hero.position.x, gy + 1.6, hero.position.z);
    const pp = Math.max(camPitch, 0.05);
    camPos.set(camTarget.x + Math.sin(camYaw) * Math.cos(pp) * camDist, camTarget.y + Math.sin(pp) * camDist, camTarget.z + Math.cos(camYaw) * Math.cos(pp) * camDist);
    camPos.y = Math.max(camPos.y, groundHeight(camPos.x, camPos.z) + 0.6);
    lookTarget.copy(camTarget); lookTarget.y += Math.max(0, 0.05 - camPitch) * camDist * 3;
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 8)); camera.lookAt(lookTarget);

    const sp = MODES[mode].sunPos; sun.position.set(hero.position.x + sp[0], gy + sp[1], hero.position.z + sp[2]); sun.target.position.copy(hero.position);
    sky.position.copy(camera.position);
    waterTex.offset.x = t * 0.004;
    wind.value = t;
    if (grassAt && hero.position.distanceTo(grassAt) > 9) regrowGrass();
    if (sparkle?.visible && (sparkT -= dt) < 0) { sparkT = 0.08; for (let i = 0; i < sparkCol.length; i++) sparkCol[i] = Math.random() < 0.18 ? 1 : 0; sparkGeo.attributes.color.needsUpdate = true; }
    if ((nearT -= dt) < 0) { nearT = 0.5; updateNear(lampMesh, lampList, LAMP_S, 420); updateNear(benchMesh, benchList, BENCH_S, 70); }
    if ((lightT -= dt) < 0 && MODES[mode].pl > 0 && lampHeads.length) {
      lightT = 0.4; const hp = hero.position;
      lampHeads.map(h => [h, (h.x - hp.x) ** 2 + (h.z - hp.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, pLights.length).forEach(([h], i) => pLights[i].position.copy(h).y -= 0.4);
    }
    zoneGroup?.children.forEach(o => { if (o.userData.label) { const d = o.position.distanceTo(camera.position), k = THREE.MathUtils.clamp(d * 0.045, 3, 60); o.scale.set(k * 4, k, 1); } });
    checkStamp();
    updateTraffic(dt, t);
    if (toastT > 0 && (toastT -= dt) <= 0) toast.classList.remove('show');
    if ((mapT -= dt) < 0) { mapT = 0.1; drawMap(); }
    renderer.render(scene, camera);
  }
  tick();

  return {
    dispose() {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect();
      removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      disposeZone(); renderer.dispose(); root.remove();
    },
  };
}
