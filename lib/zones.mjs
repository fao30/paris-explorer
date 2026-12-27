// Tempat wisata Paris. Dipakai oleh scripts/fetch-osm.mjs (data peta) dan lib/game.js (game).
// Setiap zona = area jalan-jalan radius 1 km di sekitar titik pusatnya, skala asli 1:1.
export const ZONE_RADIUS = 1000;   // batas jalan-jalan (meter)
export const DATA_RADIUS = 1150;   // data peta diambil sedikit lebih luas supaya kota terlihat berlanjut

// Kota: gaya bangunan default (dipakai kalau data OSM tidak punya warna) dan apakah memakai potongan bangunan 3D (building:part).
export const CITIES = [
  { id: 'paris', name: 'Paris', parts: false, style: { walls: ['#ecdfc6'], roof: '#5f6a7c', base: '#cfc6b4', plaza: '#dcd2bf', ped: '#d9cfbb', sidewalk: '#d3cab8' } },
  { id: 'moskow', name: 'Moskow', parts: true, style: { walls: ['#efe3c8', '#f2d9c4', '#e9e1c9', '#f5f0e6', '#e8d5b0', '#f0c9b0'], roof: '#5b6e63', base: '#c9c3ba', plaza: '#9a5f4c', ped: '#9a5f4c', sidewalk: '#bdb6ab' } },
];

export const ZONES = [
  { id: 'eiffel', city: 'paris', name: 'Menara Eiffel', lat: 48.85826, lon: 2.29450, spawn: [48.85590, 2.29830], stampR: 170,
    fact: 'Dibangun 1887-1889 untuk Exposition Universelle 1889, tingginya sekitar 330 m. Setelah gelap, lampunya berkelip 5 menit di setiap awal jam.',
    tip: 'Spot foto terbaik ada di Champ de Mars dan Trocadéro di seberang sungai. Tiket naik sebaiknya dipesan jauh hari.' },
  { id: 'arc', city: 'paris', name: 'Arc de Triomphe', lat: 48.87378, lon: 2.29504, spawn: [48.87290, 2.29800], stampR: 95,
    fact: 'Dibangun atas perintah Napoleon setelah kemenangan Austerlitz (1806) dan diresmikan 1836. Di bawahnya ada Makam Prajurit Tak Dikenal.',
    tip: 'Masuk lewat terowongan bawah tanah, jangan menyeberangi bundaran. Dari atapnya terlihat 12 avenue yang memancar seperti bintang.' },
  { id: 'champs', city: 'paris', name: 'Champs-Élysées', lat: 48.86980, lon: 2.30760, spawn: [48.87035, 2.30580], stampR: 80,
    fact: 'Avenue sepanjang sekitar 1,9 km dari Arc de Triomphe sampai Place de la Concorde, penuh butik dan kafe.',
    tip: 'Paling cantik saat lampu jalan menyala di sore hari.' },
  { id: 'concorde', city: 'paris', name: 'Place de la Concorde', lat: 48.86553, lon: 2.32125, spawn: [48.86545, 2.31850], stampR: 100,
    fact: 'Obelisk Luxor di tengah alun-alun berusia sekitar 3.000 tahun, hadiah dari Mesir, dan dipasang di sini tahun 1836.',
    tip: 'Dari sini bisa jalan kaki menyusuri Taman Tuileries menuju Louvre.' },
  { id: 'louvre', city: 'paris', name: 'Museum Louvre', lat: 48.86100, lon: 2.33585, spawn: [48.86150, 2.33310], stampR: 110,
    fact: 'Museum seni yang paling banyak dikunjungi di dunia, rumah Mona Lisa. Piramida kacanya karya I. M. Pei, dibuka 1989.',
    tip: 'Museum tutup setiap Selasa. Pesan slot masuk online supaya tidak antre.' },
  { id: 'notredame', city: 'paris', name: 'Notre-Dame', lat: 48.85297, lon: 2.34997, spawn: [48.85330, 2.34700], stampR: 130,
    fact: 'Katedral gotik di Île de la Cité, dibangun abad ke-12 sampai ke-14. Terbakar tahun 2019 dan dibuka kembali Desember 2024.',
    tip: 'Masuk katedral gratis, tapi antrean bisa panjang di siang hari.' },
  { id: 'sacrecoeur', city: 'paris', name: 'Sacré-Cœur', lat: 48.88671, lon: 2.34308, spawn: [48.88470, 2.34300], stampR: 140,
    fact: 'Basilika putih di puncak bukit Montmartre, selesai dibangun 1914. Dari tangganya terlihat hampir seluruh kota Paris.',
    tip: 'Datang menjelang matahari terbenam, lalu jalan ke Place du Tertre yang penuh pelukis.' },
  { id: 'redsquare', city: 'moskow', name: 'Lapangan Merah', lat: 55.75393, lon: 37.62079, spawn: [55.75460, 37.62040], stampR: 170,
    fact: 'Lapangan Merah (Krasnaya Ploshchad) diapit Kremlin di barat, Museum Sejarah Negara di utara, pusat belanja GUM di timur, dan Katedral St. Basil di selatan. Kata "krasnaya" dalam bahasa Rusia kuno juga berarti "indah".',
    tip: 'Katedral St. Basil dibangun 1555-1561 atas perintah Ivan IV. Jalan Nikolskaya di samping GUM penuh lampu hias dan paling cantik malam hari. Lapangan kadang ditutup untuk acara resmi.' },
];

// Model 3D buatan sendiri, diletakkan di koordinat aslinya. Gedung OSM di dalam radius "clear" disembunyikan.
// rot = arah sumbu model (radian, searah jarum jam dari utara untuk sumbu +z model ke selatan-timur, lihat game.js)
export const LANDMARK_MODELS = [
  { id: 'eiffel', lat: 48.85826, lon: 2.29450, clear: 85 },
  { id: 'arc', lat: 48.87378, lon: 2.29504, clear: 32 },
  { id: 'concorde', lat: 48.86553, lon: 2.32125, clear: 10 },
  { id: 'pyramid', lat: 48.86100, lon: 2.33585, clear: 28 },
  { id: 'notredame', lat: 48.85297, lon: 2.34997, clear: 0, names: /notre-dame de paris|cathédrale notre-dame/i },
  { id: 'sacrecoeur', lat: 48.88671, lon: 2.34308, clear: 0, names: /sacré-c(œ|oe)ur/i },
  { id: 'gum', lat: 55.75466, lon: 37.62152, clear: 60, names: /^ГУМ|главный универсальный магазин/i },
  { id: 'lenin', lat: 55.753611, lon: 37.619775, clear: 15, names: /мавзолей/i },
  { id: 'histmuseum', lat: 55.755315, lon: 37.617725, clear: 0, rect: [31, 62.5], rot: 0.82, names: /исторический музей/i },
  { id: 'voskgate', lat: 55.755667, lon: 37.617988, clear: 0, rect: [12.8, 11.8], rot: 0.75, names: /воскресенские ворота|иверск/i },
  { id: 'zhukov', lat: 55.755787, lon: 37.616831, clear: 4, names: /жуков/i },
];

export function toLocal(lat, lon, lat0, lon0) {
  const x = (lon - lon0) * Math.cos(lat0 * Math.PI / 180) * 111320;
  const z = -(lat - lat0) * 110540;
  return [x, z];
}
