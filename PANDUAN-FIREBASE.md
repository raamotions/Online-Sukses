# Menyambungkan Online & Sukses ke Firebase

Tujuan: semua admin login dengan akun masing-masing dan melihat data yang sama (dari HP maupun komputer).
Gratis (paket Spark) dan cukup untuk pemakaian ini.

## 1. Buat project
1. Buka https://console.firebase.google.com dan masuk dengan akun Google.
2. **Create a project** → nama: `online-sukses` → Continue. Google Analytics boleh dimatikan → **Create project**.

## 2. Daftarkan aplikasi web & salin konfigurasi
1. Di halaman project, klik ikon **</>** (Web).
2. Isi *App nickname* (mis. `online-sukses-web`). **Jangan** centang Firebase Hosting → **Register app**.
3. Muncul kode `const firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." }`.
4. Buka file **firebase-config.js**, isi 6 nilai itu ke dalam tanda kutip yang sesuai. Simpan.
   (apiKey Firebase untuk web memang tidak rahasia; keamanan diatur oleh *Rules* di langkah 5.)

## 3. Aktifkan login
**Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
(Aplikasi mengubah username `budi` menjadi `budi@onlinesukses.app` di belakang layar; pengguna tidak perlu punya email.)

## 4. Buat database
**Build → Firestore Database → Create database** → lokasi `asia-southeast2 (Jakarta)` → **Start in production mode** → Enable.

## 5. Pasang aturan keamanan
Firestore → tab **Rules** → hapus isinya, tempel ini, lalu **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /users/{uid}   { allow read, write: if request.auth != null && request.auth.uid == uid; }
    match /items/{id}    { allow read, write: if request.auth != null; }
    match /options/{id}  { allow read, write: if request.auth != null; }
  }
}
```
Artinya: hanya orang yang sudah login yang bisa membaca/mengubah produk, warna, dan varian.

## 6. Izinkan domain
**Authentication → Settings → Authorized domains → Add domain**: isi domain tempat aplikasi di-hosting, mis. `namakamu.github.io`.
(`localhost` sudah ada. Untuk uji di komputer, lebih aman buka lewat `http://localhost:5501` daripada `127.0.0.1`.)

## 7. Upload & cek
1. Upload semua file ke hosting (mis. GitHub Pages), termasuk **firebase-config.js yang sudah diisi**.
2. Buka alamat `https://…`. Di layar login, tulisan kecil di bawah harus **"Tersambung ke Firebase"** dan banner kuning "Mode lokal" hilang.
3. Daftar akun pertama → menu **Daftar** → **Muat data awal** (hanya sekali, oleh satu orang).
4. Buka dari HP, daftar/masuk dengan akun lain → data harus sama.

## Bila ada masalah
| Pesan | Artinya / solusi |
|---|---|
| Aktifkan Authentication › Email/Password… | Langkah 3 belum dilakukan |
| Ditolak oleh aturan Firestore | Rules langkah 5 belum dipublish / salah tempel |
| Tidak ada koneksi internet | Periksa internet; juga pastikan `projectId` dan `apiKey` benar |
| Username sudah dipakai | Pilih username lain |
| Masih "Mode lokal" | `firebase-config.js` belum terisi / file lama masih tersimpan di cache — tutup & buka lagi aplikasinya |

Catatan: data yang dibuat saat masih *mode lokal* tidak ikut pindah ke Firebase (tersimpan di browser itu saja). Setelah tersambung, gunakan "Muat data awal" dan input ulang produk baru bila perlu.
