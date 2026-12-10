# Online & Sukses — mesin pembuat SKU & IMP

File: `index.html`, `style.css`, `script.js`, `engine.js` (aturan SKU/IMP), `store.js` (login & data), `exporter.js` (Excel/PDF),
`seed-data.js` (542 produk dari Excel sheet 6), `firebase-config.js`, `manifest.webmanifest`, `sw.js`, folder `icons/`.

## Aturan yang dipelajari dari Excel (sheet 6 + sheet 7)
- **IMP** = `IMP/<nomor urut>`. Nomor baru otomatis = nomor tertinggi di daftar + 1.
- **SKU** = `<AWALAN>-1<BB>0<CC>`, contoh `KBLBUSI-100001`.
  - `CC` kode warna: 01 Black, 02 Blue, 03 Red, 04 Gray, 05 White, 06 Silver, 07 Green, 08 Yellow, 09 Gold, 10 Pink, 11 Ice Blue, 12 Orange, 14 Purple, 15 Stabilo, 16 Titanium.
  - `BB` varian dasar (00 biasa; 01/06 untuk shock dua warna) — ubah langsung di kolom SKU bila perlu.
  - Awalan: kalau produk (nama tanpa warna) sudah ada di daftar, awalannya dipakai lagi; kalau baru, dibuat otomatis dan bisa diubah.
- HPP -8% = HPP x 92% (persen bisa diubah di mesin).

## Mode
- **Lokal** (bawaan, `firebase-config.js` kosong): untuk coba-coba; data hanya di browser itu.
- **Firebase** (agar semua admin melihat data yang sama):
  1. console.firebase.google.com → buat project → tambah **Web app** → salin `firebaseConfig` ke `firebase-config.js`.
  2. Build → **Authentication** → Sign-in method → aktifkan **Email/Password** (username diubah jadi `username@onlinesukses.app`).
  3. Build → **Firestore Database** → buat database → tab **Rules**: tempel aturan di `PANDUAN-FIREBASE.md` (langkah 5), lalu Publish.
  4. Authentication → Settings → Authorized domains: tambahkan domain hosting (mis. `namakamu.github.io`).
  5. Upload semua file ke GitHub Pages (harus https). Login pertama → menu Daftar → **Muat data awal**.

Catatan: semua yang sudah login bisa melihat, mengubah, dan menghapus semua produk (cocok untuk tim terpercaya).

## Pasang di HP
Android Chrome: tombol **Pasang** / menu ⋮ → Instal aplikasi. iPhone Safari: Bagikan → Tambah ke Layar Utama.

## Revisi 2
- **Foto** (opsional) di tiap kartu Mesin; bawaannya kotak abu-abu berlogo gear. Foto dikecilkan otomatis (maks. 480 px) sebelum disimpan. Foto tidak ikut ke Excel/PDF.
- **Ubah** produk di menu Daftar: foto, nama, IMP, SKU, HPP, **potongan HPP (%)**, dan **warna**. Mengganti warna otomatis mengganti kode warna di SKU (masih bisa diedit).
- **Unduh**: pilih format (Excel / PDF) dan dasar (IMP / SKU). Dasar IMP = hanya produk ber-IMP, urut IMP; dasar SKU = hanya produk ber-SKU, urut SKU. Kolom lain tetap ikut.
- Kolom tabel (layar, Excel, PDF): No | IMP | SKU | Nama Produk | HPP | Persenan HPP | HPP - Persenan. Di Excel kolom terakhir berupa rumus.
- Jika sebelumnya sudah memasang aplikasi di HP, tutup lalu buka lagi sekali supaya versi baru termuat.

## Revisi 3
- Unduh: pilih **IMP & SKU**, **IMP saja**, atau **SKU saja**. Nama file: `ONLINE-SUKSES-IMP&SKU-DDMMYYYY`, `ONLINE-SUKSES-IMP-DDMMYYYY`, `ONLINE-SUKSES-SKU-DDMMYYYY`.
- Tombol **＋ Warna / varian baru** di menu Mesin: tambah nama + kode 2 angka (dan warna tampilan). Warna/varian baru dipakai semua pengguna. Tiap kartu produk kini punya pilihan Varian; di dialog Ubah juga.
- Tombol ubah di tabel tidak lagi terpotong (kolom ubah menempel di kanan).
- Panduan sambung Firebase: `PANDUAN-FIREBASE.md`.

## Revisi 4
- Menu: **Mesin SKU & IMP | Produk Satuan | Produk Gabungan**. Di Mesin pilih jenis produk (Satuan / Gabungan) sebelum menyimpan; hasilnya masuk ke daftar yang sesuai. Data lama otomatis dianggap Produk Satuan. Nomor IMP berlanjut satu urutan untuk keduanya. Jenis produk bisa dipindah lewat tombol ubah.
- Unduhan Produk Gabungan diberi nama `ONLINE-SUKSES-GABUNGAN-IMP&SKU-DDMMYYYY` (dan varian IMP / SKU).
- Efek bara api tipis di sisi bawah latar (file `fire.js`). Tombol 🔥 di atas untuk mematikan/menyalakan; otomatis mati bila HP/PC memakai mode "kurangi animasi".
- File baru: `fire.js` (wajib ikut di-upload).

## Revisi 5
- Menu atas dibuat ramping (satu baris, tab kecil); menu bawah di HP lebih tipis dengan penanda garis aluminium pada menu aktif.
- Layar **Loading...**: gear aluminium berputar dengan latar transparan dan teks "Loading..." di bawahnya. Tampil saat membuka aplikasi dan saat proses yang agak lama (masuk/daftar, simpan, muat data awal, ubah).

## Revisi 6
- Loading: hanya gear berputar + tulisan "Loading" dengan tiga titik yang muncul bergantian; latar sedikit blur (±1,5 px) dan sangat tipis gelapnya.
- Pembaruan lebih mudah: file aplikasi kini diambil dari server lebih dulu (cache hanya cadangan saat offline), dan link CSS/JS memakai `?v=6`. Jika tampilan lama masih muncul setelah menimpa file, tekan **Ctrl+Shift+R** (atau tutup tab lalu buka lagi).

## Revisi 7 — Role, gembok Owner, Ruang Kerja
- Daftar wajib memilih role: **Online Adm** atau **Sukses Adm**; tombol **🔒** untuk Owner (kode 030201).
- Akun Admin baru **belum bisa masuk** sampai di-ACC Owner.
- Owner punya menu **Ruang Kerja**: ACC / cabut ACC, atur role, ubah password, hapus akun, dan ubah password sendiri. Owner juga bisa semua yang dilakukan Admin.
- Mode Firebase: pasang aturan baru di PANDUAN-FIREBASE.md (kode Owner diperiksa server). Mode lokal hanya untuk coba-coba — keamanannya cuma di sisi browser.

## Revisi 8 — Label New & Ruang Diskusi
- Produk ditambahkan 1–7 hari lalu: label **New** emas (teks cokelat tua). >7–14 hari: **New** biru glossy (teks putih). Lewat 14 hari: label hilang.
- Menu **Diskusi** untuk semua Online Adm, Sukses Adm & Owner: teks, foto, dokumen (maks 700 KB), pesan suara (maks 2 menit). Ada ikon merah jumlah pesan belum dibaca, suara notifikasi (tombol 🔔 untuk mute), dan angka di judul tab/ikon aplikasi.
- Firebase: **tambahkan aturan `chat` dan `chatfiles`** dari PANDUAN-FIREBASE.md. Berkas disimpan di Firestore (bukan Storage, karena Storage butuh paket berbayar).

## Revisi 9 — Notifikasi (sederhana)
- Ikon 🔔 (bar atas & Ruang Diskusi): **Otomatis jam kerja** (bawaan 08.00–18.00, jam bisa diubah), **Selalu hidup**, atau **Mute**; pengaturan pop-up, suara, dan pengingat 10 menit.
- Pop-up layar HP/laptop + angka merah (badge) bekerja **selama aplikasi/tab masih terbuka**. Tidak memakai server tambahan.


## Revisi 11 — NIP

- **Kolom NIP** di antara IMP dan SKU (tabel, kartu HP, dan form Ubah). Nomor NIP boleh kosong (tampil `NIP/-`); IMP kosong tampil `IMP/-`.
- **Cocokkan NIP** (tombol di atas daftar Produk Satuan): daftar 629 NIP (`nip-data.js`) dicocokkan dengan nama produk yang sudah ada. Nama persis sama otomatis cocok; nama mirip (mis. *Vixion* ≈ *Vixioon*, *Domination* ≈ *Dominotion*) ditampilkan dulu untuk dicentang. Warna dan angka tipe/ukuran harus sama supaya produk berbeda tidak tertukar.
- NIP yang tidak ada pasangannya dibuat sebagai **produk baru**: SKU otomatis (dijamin tidak kembar), IMP dikosongkan. **Tidak ada data lama yang dihapus atau diubah** selain pengisian NIP.
- **Unduh** punya tiga pilihan baru: *NIP saja*, *SKU + NIP*, *IMP + NIP* (Excel & PDF). Pilihan lama tidak berubah.
- Berkas baru: `nip.js`, `nip-data.js`. Cache service worker `os-v12`. Aturan Firebase tidak perlu diubah.

## Revisi 12 — Label New NIP & menu Riwayat
- Produk yang **dibuat dari Daftar NIP** (tombol Cocokkan NIP) diberi label hijau **New NIP** selama **4 hari**, di tabel (web) dan kartu (HP). Bila produk itu juga punya label **New**, keduanya tampil berdampingan. Produk NIP yang dibuat sebelum revisi ini memakai waktu pembuatannya; mengubah produk tidak memperpanjang 4 harinya.
- Menu baru **Riwayat** (semua admin): produk yang dihapus disimpan di sini. Centang satu atau banyak (atau **Pilih semua**), lalu **Pulihkan terpilih** / **Pulihkan semua** / tombol **Pulihkan** per baris. Ada pop-up konfirmasi; data yang masih ada di daftar akan **tertimpa**, yang sudah tidak ada akan **dimasukkan kembali**. Bila IMP/NIP yang dipulihkan sudah dipakai produk lain, nomor itu dikosongkan (diberi tahu).
- Hanya penghapusan **setelah revisi ini** yang tercatat di Riwayat.
- **Firebase: tambahkan aturan `trash`** (PANDUAN-FIREBASE.md) lalu Publish. Cache `os-v13`, link `?v=13`.

## Revisi 13 — Kolom Varian di export

- Excel dan PDF kini punya kolom **Varian** setelah *Nama Produk* dan sebelum *HPP* (semua pilihan export). Isinya nama varian dari kode di SKU (mis. Dasar Black, Dasar Silver, atau varian buatan sendiri); produk tanpa varian dikosongkan (PDF: `-`).
- Ditambah kolom **Warna** setelah Varian (nama warna dari data produk/SKU). Urutan: Nama Produk, Varian, Warna, HPP.
- Cache service worker `os-v16`.

## Revisi 14 — Cari di Satuan & Gabungan sekaligus

- Saat kolom cari diisi, hasil diambil dari **Produk Satuan dan Produk Gabungan** (filter label/IMP/NIP ikut berlaku). Hasil dari daftar yang tidak sedang dibuka diberi lencana abu-abu "Satuan"/"Gabungan" di samping nama, dan ditaruh setelah hasil daftar yang sedang dibuka.
- Tombol Unduh tetap hanya mengunduh produk dari daftar yang sedang dibuka.
- Cache service worker `os-v17`.