# Paris Explorer (Next.js + three.js)

Sekarang juga ada Moskow: Lapangan Merah dengan Katedral St. Basil, Kremlin, Museum Sejarah, GUM dan Jalan Nikolskaya, dibangun dari potongan bangunan 3D OpenStreetMap (tinggi, warna, kubah bawang, atap limas).

Game 3D jelajah Paris dengan karakter explorer. Ada 7 tempat wisata: Menara Eiffel, Arc de Triomphe, Champs-Élysées, Place de la Concorde, Louvre, Notre-Dame dan Sacré-Cœur. Setiap tempat adalah area jalan-jalan radius 1 km dengan denah jalan, sungai dan gedung asli dari OpenStreetMap (skala 1:1). Pindah tempat lewat tombol Teleport (atau tombol T), dan kumpulkan 7 stamp paspor.

## Data peta

`scripts/fetch-osm.mjs` mengambil data OpenStreetMap (gedung + jumlah lantai, jalan, jembatan, Sungai Seine, taman, lampu jalan, kursi, pohon) lewat Overpass API dan menyimpannya ke `public/zones/<id>.json`. Script ini jalan otomatis di awal `npm run build`, atau manual dengan `npm run data`. Kalau server Overpass sedang sibuk, dipakai salinan dari build sebelumnya.

Daftar tempat wisata, titik muncul dan fakta ada di `lib/zones.mjs`. Peta © OpenStreetMap contributors (ODbL), tulisan atribusinya wajib tetap tampil di layar.

## Menjalankan

```bash
npm install
npm run dev
```

Buka http://localhost:3000

Untuk produksi: `npm run build` lalu `npm start`, atau deploy langsung ke Vercel.

## Kontrol

- WASD / panah: jalan (A kiri, D kanan, relatif ke kamera)
- Shift atau tombol "Lari": lari
- Drag mouse: putar kamera, scroll: zoom
- N atau tombol waktu: ganti Siang / Senja / Malam
- T atau tombol Teleport: pindah tempat wisata
- HP: joystick kiri bawah untuk jalan, geser layar untuk putar kamera

## Struktur

```
app/page.js              halaman utama
components/ParisGame.jsx komponen client yang memuat game
lib/game.js              seluruh logika game (three.js murni)
lib/zones.mjs            daftar tempat wisata (koordinat, titik muncul, fakta)
scripts/fetch-osm.mjs    pengambil data OpenStreetMap saat build
public/models/           explorer.glb, lamp.glb, bench.glb
```

## Tentang model 3D

File GLB dari Meshy sudah dioptimasi supaya ringan di web:

- explorer.glb: 684 ribu segitiga dikurangi jadi sekitar 92 ribu, ukuran 12 MB jadi 1,8 MB. Model aslinya tidak punya tekstur, jadi warnanya (topi oranye, baju teal, celana khaki, ransel cokelat) diberikan per area.
- lamp.glb: tekstur diperkecil, 7,6 MB jadi 0,5 MB.
- bench.glb: 437 ribu segitiga jadi sekitar 54 ribu, 23 MB jadi 1,9 MB.

Model karakter dari Meshy belum punya tulang, jadi game memasang rig otomatis (pinggul, dada, paha, betis, lengan) dan menggerakkan kaki serta tangan secara prosedural saat jalan dan lari. Kalau model di-rig dulu (misalnya lewat Meshy Animate atau Mixamo) dan diekspor dengan animasi "walk" dan "idle", game bisa diubah untuk memutar animasi aslinya lewat THREE.AnimationMixer.

## Menambah tempat wisata

Tambah satu objek di `ZONES` di `lib/zones.mjs` (dengan `city`; kota baru ditambahkan di `CITIES`) (nama, lat/lon, titik muncul, fakta, tips), lalu build ulang. Data petanya diambil otomatis. Kalau tempat itu butuh model 3D khusus, tambahkan di `LANDMARK_MODELS` dan buat bentuknya di `MODEL` di `lib/game.js`.
