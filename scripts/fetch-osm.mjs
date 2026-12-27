// Mengambil data peta OpenStreetMap untuk setiap zona dan menyimpannya ke public/zones/<id>.json.
// Jalan otomatis sebelum `next build` (lihat package.json). Data © OpenStreetMap contributors, lisensi ODbL.
// Kalau server Overpass sedang sibuk, dipakai salinan dari build sebelumnya (.next/cache/osm), dan build tetap jalan.
import fs from 'node:fs/promises';
import path from 'node:path';
import { ZONES, CITIES, DATA_RADIUS, LANDMARK_MODELS, toLocal } from '../lib/zones.mjs';

const OUT = 'public/zones';
const CACHE = '.next/cache/osm';
const VERSION = 5;
// tapak model buatan (persegi panjang berputar rot, sumbu +z model): bagian gedung OSM di dalamnya dibuang
const inRect = (m, x, y) => { if (!m.rect) return false; const dx = x - m.p[0], dz = y - m.p[1], c = Math.cos(m.rot), s = Math.sin(m.rot); return Math.abs(dx * c - dz * s) < m.rect[0] && Math.abs(dx * s + dz * c) < m.rect[1]; };
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const UA = 'ParisExplorer/1.0 (FAO Tour game; halo@faotour.com)';
const sleep = ms => new Promise(r => setTimeout(r, ms));

function query(z) {
  const a = `(around:${DATA_RADIUS},${z.lat},${z.lon})`, w = `(around:${DATA_RADIUS + 400},${z.lat},${z.lon})`;
  return `[out:json][timeout:180];(
way["building"]${a};relation["building"]${a};${CITIES.find(c => c.id === z.city)?.parts ? `way["building:part"]${a};relation["building:part"]${a};` : ''}
way["highway"]${a};relation["highway"="pedestrian"]${a};
way["natural"="water"]${w};relation["natural"="water"]${w};
way["leisure"~"^(park|garden|pitch|playground)$"]${a};relation["leisure"~"^(park|garden)$"]${a};
way["landuse"~"^(grass|village_green|recreation_ground|flowerbed)$"]${a};
way["place"="square"]${a};
node["highway"="street_lamp"]${a};node["amenity"="bench"]${a};node["natural"="tree"]${a};
node["highway"="crossing"]${a};
);out geom;`;
}

async function fetchZone(z) {
  const body = 'data=' + encodeURIComponent(query(z));
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const url of ENDPOINTS) {
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 200000);
        const r = await fetch(url, { method: 'POST', body, signal: ctl.signal, headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA, Accept: 'application/json' } });
        clearTimeout(t);
        const txt = await r.text();
        if (!r.ok || !txt.trimStart().startsWith('{')) { console.log(`  ${z.id}: ${url} -> HTTP ${r.status}`); continue; }
        const j = JSON.parse(txt);
        if (!j.elements?.length) { console.log(`  ${z.id}: ${url} -> kosong`); continue; }
        if (j.remark && /error|timed out/i.test(j.remark)) { console.log(`  ${z.id}: ${url} -> ${j.remark.slice(0, 120)}`); continue; }
        return j.elements;
      } catch (e) { console.log(`  ${z.id}: ${url} -> ${e.message}`); }
      await sleep(3000);
    }
    await sleep(15000);
  }
  return null;
}

// ---------- geometri ----------
const r1 = v => Math.round(v * 10) / 10;
function project(geom, z) {
  const out = [];
  for (const p of geom) {
    if (!p) continue;
    const [x, y] = toLocal(p.lat, p.lon, z.lat, z.lon);
    const X = r1(x), Y = r1(y);
    const n = out.length;
    if (n >= 2 && out[n - 2] === X && out[n - 1] === Y) continue;
    out.push(X, Y);
  }
  return out;
}
const closed = g => g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
// sambungkan potongan way (member relasi) menjadi ring tertutup
function stitch(parts) {
  const segs = parts.filter(p => p && p.length >= 2).map(p => p.slice());
  const key = p => p.lat.toFixed(7) + ',' + p.lon.toFixed(7);
  const rings = [];
  while (segs.length) {
    let cur = segs.shift();
    let guard = 0;
    while (key(cur[0]) !== key(cur[cur.length - 1]) && guard++ < 5000) {
      const endK = key(cur[cur.length - 1]);
      const i = segs.findIndex(s => key(s[0]) === endK || key(s[s.length - 1]) === endK);
      if (i < 0) break;
      let s = segs.splice(i, 1)[0];
      if (key(s[0]) !== endK) s = s.reverse();
      cur = cur.concat(s.slice(1));
    }
    if (cur.length >= 4 && key(cur[0]) === key(cur[cur.length - 1])) rings.push(cur);
  }
  return rings;
}
function polysOf(e) { // -> [{outer, inners}] dalam lat/lon
  if (e.type === 'way') return e.geometry && closed(e.geometry) ? [{ outer: e.geometry, inners: [] }] : [];
  if (e.type !== 'relation' || !e.members) return [];
  const outers = stitch(e.members.filter(m => m.type === 'way' && m.role !== 'inner').map(m => m.geometry));
  const inners = stitch(e.members.filter(m => m.type === 'way' && m.role === 'inner').map(m => m.geometry));
  return outers.map(o => ({ outer: o, inners })); // lubang dibagikan, dicocokkan saat render (evenodd / point in polygon)
}
function nearAny(flat, R) { // bounding box bersinggungan dengan kotak [-R, R]
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < flat.length; i += 2) { const x = flat[i], y = flat[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 > -R && x0 < R && y1 > -R && y0 < R;
}
function centroid(flat) { let x = 0, y = 0, n = flat.length / 2; for (let i = 0; i < flat.length; i += 2) { x += flat[i]; y += flat[i + 1]; } return [x / n, y / n]; }
function area(flat) { let a = 0; for (let i = 0, n = flat.length; i < n; i += 2) { const j = (i + 2) % n; a += flat[i] * flat[j + 1] - flat[j] * flat[i + 1]; } return Math.abs(a / 2); }

const ROAD_W = { motorway: 16, trunk: 16, primary: 14, secondary: 12, tertiary: 10, unclassified: 7, residential: 7, living_street: 6, service: 4.5, pedestrian: 7, footway: 3, path: 2.5, cycleway: 2.5, steps: 3, track: 3, corridor: 0, platform: 3 };
const CAR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);

function buildingHeight(t) {
  const num = v => { const f = parseFloat(String(v || '').replace(',', '.')); return isFinite(f) ? f : NaN; };
  const lv = num(t['building:levels']), rl = num(t['roof:levels']), h = num(t.height);
  let H = NaN;
  if (isFinite(lv)) H = lv * 3.2 + 1.5 + (isFinite(rl) ? rl * 2.6 : 0);
  if (isFinite(h) && h >= 3 && (!isFinite(H) || Math.abs(h - H) < H)) H = h;
  if (!isFinite(H)) H = ({ house: 9, garage: 3.5, kiosk: 3.5, shed: 3, hut: 3, roof: 5, church: 25, cathedral: 30, chapel: 12 })[t.building] ?? 17;
  return Math.max(3, Math.min(H, 120));
}

const ROOF = { flat: 0, skillion: 0, pyramidal: 1, cone: 1, dome: 2, onion: 3, gabled: 4, hipped: 4, 'half-hipped': 4, gambrel: 4, mansard: 4, saltbox: 4, apse_gabled: 4, round: 4, side_hipped: 4 };
const NOWIN = new Set(['church', 'cathedral', 'chapel', 'monument', 'tower', 'kiosk', 'garage', 'roof', 'shed', 'hut', 'bunker']);
// [minH, puncak dinding, bentuk atap, tinggi atap (-1 = otomatis), warna dinding, warna atap, berjendela]
function record(t, isPart) {
  const num = v => { const f = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(f) ? f : NaN; };
  let minH = num(t.min_height); if (!isFinite(minH)) { const ml = num(t['building:min_level']); minH = isFinite(ml) ? ml * 3.2 : 0; }
  const lv = num(t['building:levels']), rl = num(t['roof:levels']);
  const shape = ROOF[t['roof:shape']] ?? 0;
  let roofH = num(t['roof:height']); if (!isFinite(roofH) && isFinite(rl)) roofH = rl * 2.8;
  let H = num(t.height);
  if (!isFinite(H) || H < 2) {
    if (isFinite(lv)) H = minH + lv * 3.2 + 1.2 + (shape && isFinite(roofH) ? roofH : 0);
    else if (!isPart) H = buildingHeight(t);
    else H = minH + 4;
  }
  let wallTop = H - (shape && isFinite(roofH) ? roofH : 0);
  if (wallTop < minH + 0.2) wallTop = minH + 0.2;
  const win = t.window === 'no' || NOWIN.has(t.building) || (isPart && !isFinite(lv)) ? 0 : 1;
  return [r1(minH), r1(Math.min(wallTop, 400)), shape, isFinite(roofH) ? r1(roofH) : -1, t['building:colour'] || t.colour || '', t['roof:colour'] || '', win];
}

function convert(elements, z) {
  const R = DATA_RADIUS + 50;
  const models = LANDMARK_MODELS.map(m => ({ ...m, p: toLocal(m.lat, m.lon, z.lat, z.lon) }));
  const out = { v: VERSION, id: z.id, R: DATA_RADIUS, buildings: [], roads: [], bridges: [], plazas: [], peds: [], water: [], parks: [], lamps: [], benches: [], trees: [], crossings: [] };
  const seenBuilding = new Set(), usesParts = !!CITIES.find(c => c.id === z.city)?.parts, partList = [], bldList = [];
  for (const e of elements) {
    const t = e.tags || {};
    if (e.type === 'node') {
      const [x, y] = toLocal(e.lat, e.lon, z.lat, z.lon);
      if (Math.hypot(x, y) > R) continue;
      if (t.highway === 'crossing') { // 1 = berlampu, 0 = zebra cross tanpa lampu
        const c = t.crossing || '', sig = c === 'traffic_signals' || t['crossing:signals'] === 'yes' || t['crossing:signals'] === 'separate';
        const zebra = /^(marked|zebra|uncontrolled)$/.test(c) || t.crossing_ref === 'zebra' || t['crossing:markings'] && t['crossing:markings'] !== 'no';
        if (sig || zebra) out.crossings.push(r1(x), r1(y), sig ? 1 : 0);
        continue;
      }
      const arr = t.highway === 'street_lamp' ? out.lamps : t.amenity === 'bench' ? out.benches : t.natural === 'tree' ? out.trees : null;
      if (arr) arr.push(r1(x), r1(y));
      continue;
    }
    const isPart = t['building:part'] && t['building:part'] !== 'no' && usesParts;
    if ((t.building && t.building !== 'no') || isPart) {
      if (t.location === 'underground' || parseFloat(t.layer) < 0) continue;
      if (!isPart && (t.building === 'roof' || (t['building:part'] && !t.building))) continue;
      if (!isPart && t['building:part'] && t['building:part'] !== 'no' && !usesParts) { /* outline yang juga part: pakai sebagai gedung biasa */ }
      if (seenBuilding.has(e.type + e.id)) continue; seenBuilding.add(e.type + e.id);
      const name = t.name || '';
      const rec = record(t, isPart);
      for (const poly of polysOf(e)) {
        const outer = project(poly.outer, z);
        if (outer.length < 8 || !nearAny(outer, R) || area(outer) < (isPart ? 0.3 : 12)) continue;
        const [cx, cy] = centroid(outer);
        if (models.some(m => (m.clear && Math.hypot(cx - m.p[0], cy - m.p[1]) < m.clear) || inRect(m, cx, cy) || (m.names && m.names.test(name) && Math.hypot(cx - m.p[0], cy - m.p[1]) < 200))) continue;
        const holes = poly.inners.map(r => project(r, z)).filter(h => h.length >= 8);
        (isPart ? partList : bldList).push({ rec, outer, holes, cx, cy });
      }
      continue;
    }
    if (t.highway && e.type === 'way' && e.geometry) {
      if (t.tunnel && t.tunnel !== 'no') continue;
      if (parseFloat(t.layer) < 0 || t.location === 'underground' || t.indoor === 'yes') continue;
      const hw = t.highway;
      if (t.area === 'yes' && closed(e.geometry)) { const g = project(e.geometry, z); if (nearAny(g, R)) ((hw === 'pedestrian' || hw === 'footway') ? out.peds : out.plazas).push([g]); continue; }
      let w = ROAD_W[hw] ?? (CAR.has(hw) ? 9 : 0);
      if (!w) continue;
      const lanes = parseFloat(t.lanes); if (CAR.has(hw) && isFinite(lanes)) w = Math.max(w, lanes * 3.3);
      const g = project(e.geometry, z);
      if (g.length < 4 || !nearAny(g, R)) continue;
      const kind = CAR.has(hw) ? 0 : hw === 'steps' ? 2 : (t.footway === 'sidewalk' ? 3 : 1);
      if (kind === 3) w = Math.max(w, 3.6);
      out.roads.push([kind, w, g]);
      if (t.bridge && t.bridge !== 'no') out.bridges.push([Math.max(w, CAR.has(hw) ? w + 6 : w + 1), g]);
      continue;
    }
    const isWater = t.natural === 'water';
    const isPark = /^(park|garden|pitch|playground)$/.test(t.leisure || '') || /^(grass|village_green|recreation_ground|flowerbed)$/.test(t.landuse || '');
    const isSquare = t.place === 'square';
    if (t.highway === 'pedestrian' && e.type === 'relation') { for (const poly of polysOf(e)) { const rings = [project(poly.outer, z), ...poly.inners.map(r => project(r, z))].filter(r => r.length >= 8); if (rings.length && nearAny(rings[0], R)) out.peds.push(rings); } continue; }
    if (isWater || isPark || isSquare) {
      for (const poly of polysOf(e)) {
        const rings = [project(poly.outer, z), ...poly.inners.map(r => project(r, z))].filter(r => r.length >= 8);
        if (!rings.length || !nearAny(rings[0], R + (isWater ? 400 : 0))) continue;
        (isWater ? out.water : isPark ? out.parks : out.plazas).push(rings);
      }
    }
  }
  // gedung yang punya potongan 3D di dalamnya tidak digambar (diganti potongannya)
  const grid = new Map(), C = 20;
  for (const p of partList) { const k = Math.floor(p.cx / C) * 100000 + Math.floor(p.cy / C); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(p); }
  const inside = (x, y, r) => { let o = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) o = !o; } return o; };
  for (const b of bldList) {
    let has = false;
    if (partList.length) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < b.outer.length; i += 2) { x0 = Math.min(x0, b.outer[i]); x1 = Math.max(x1, b.outer[i]); y0 = Math.min(y0, b.outer[i + 1]); y1 = Math.max(y1, b.outer[i + 1]); }
      for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C) && !has; a++) for (let c = Math.floor(y0 / C); c <= Math.floor(y1 / C) && !has; c++) {
        for (const p of grid.get(a * 100000 + c) || []) if (inside(p.cx, p.cy, b.outer)) { has = true; break; }
      }
    }
    if (!has) out.buildings.push([...b.rec, b.outer, ...b.holes]);
  }
  for (const p of partList) out.buildings.push([...p.rec, p.outer, ...p.holes]);
  out.parts = partList.length;
  return out;
}

async function main() {
  await fs.mkdir(OUT, { recursive: true }); await fs.mkdir(CACHE, { recursive: true });
  const index = [];
  for (const z of ZONES) {
    const file = path.join(OUT, z.id + '.json'), cache = path.join(CACHE, z.id + '.json');
    console.log(`OSM: zona ${z.id}...`);
    const t0 = Date.now();
    const els = await fetchZone(z);
    if (els) {
      const data = convert(els, z);
      const s = JSON.stringify(data);
      await fs.writeFile(file, s); await fs.writeFile(cache, s);
      console.log(`  ${z.id}: ${data.buildings.length} gedung, ${data.roads.length} jalan, ${data.bridges.length} jembatan, ${data.water.length} air, ${data.lamps.length / 2} lampu, ${data.benches.length / 2} kursi, ${data.trees.length / 2} pohon, ${data.crossings.length / 3} penyeberangan, ${(s.length / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} dtk`);
      index.push({ id: z.id, ok: true, fresh: true });
    } else {
      try {
        const c = JSON.parse(await fs.readFile(cache, 'utf8'));
        if (c.v !== VERSION) throw new Error('cache versi lama');
        await fs.copyFile(cache, file); console.log(`  ${z.id}: Overpass gagal, pakai cache build sebelumnya`);
        index.push({ id: z.id, ok: true, fresh: false });
      } catch { console.log(`  ${z.id}: Overpass gagal dan belum ada cache`); index.push({ id: z.id, ok: false }); }
    }
    await sleep(2000);
  }
  await fs.writeFile(path.join(OUT, 'index.json'), JSON.stringify({ built: new Date().toISOString(), zones: index }));
}
main().catch(e => { console.log('OSM: gagal total, build tetap lanjut:', e.message); });
