# Pemetaan Jaringan Air Bersih Kota Medan — SDG 6 (PDAM Tirtanadi)

Proyek **Sistem Informasi Geografis (SIG) Web & Integrasi Geodesi** untuk menyatukan data jaringan pipa air bersih PDAM Tirtanadi Kota Medan dari dua era datum berbeda—arsip pipa era 1990-an berdatum **ID74 / GRS67 (`EPSG:4238`)** dan survei GPS era 2020-an berdatum **WGS84 (`EPSG:4326` / SRGI2013)**—beserta pemetaan ketinggian ortometrik ($H = h - N$) dan validasi kualitas data geodesi untuk mendukung pencapaian **SDG 6 (*Clean Water and Sanitation*)**.

- **Live Demo SIG Web:** https://fikriyuzaki.github.io/Projek_SIG_Air_Bersih/
- **Laporan Integrasi & Uji Kualitas:** [`docs/laporan-integrasi-sdg6.md`](docs/laporan-integrasi-sdg6.md)
- **Repositori GitHub:** `https://github.com/FikriYuzaki/Projek_SIG_Air_Bersih.git`
- **Penyusun:** M. Fikri Ramadhan Sembiring (`241712027`)
- **Mata Kuliah:** Pengembangan SIG Web / Geodesi
- **Dosen Pengampu:** Dr. Syahriol Sitorus, M.IT
- **Wilayah Studi:** Kota Medan, Sumatera Utara — Proyeksi Analisis **UTM Zona 47N (`EPSG:32647`)**

---

## Ringkasan Metadata Kualitas Data Geodesi

Seluruh metrik di bawah ini dihitung secara otomatis dari 15 titik kontrol GCP, 18 ruas jaringan pipa (68,317 km), dan 12 fasilitas utama PDAM Tirtanadi melalui `scripts/qa_geodesi.py` dan tersimpan konsisten pada [`data/qa_metrics.json`](data/qa_metrics.json).

| Parameter Kualitas Geodesi | Sebelum Transformasi (ID74 Raw) | Sesudah Transformasi (Konsisten WGS84) | Toleransi / Keterangan | Status |
| --- | --- | --- | --- | --- |
| **Sistem Referensi / Proyeksi** | `EPSG:4238` (ID74 / GRS67) | `EPSG:4326` (WGS84) · Analisis `EPSG:32647` (UTM 47N) | Seragam lintas seluruh fitur | **Konsisten** |
| **Jumlah Titik Kontrol (GCP)** | 15 titik | 15 titik | Pilar BIG & BM PDAM se-Kota Medan | **Tervalidasi** |
| **RMSE_x / RMSE_y Horizontal** | 24,7599 m / 3,0263 m | 0,3831 m / 0,4438 m | Mean dx' = +0,0439 m, dy' = +0,0264 m | **Lulus** |
| **RMSE_2D Horizontal** | 24,9441 m | **0,5863 m** | Reduksi error sebesar **97,65%** | **Lulus** |
| **CE90 Horizontal (1,5175 × RMSE_2D)** | 37,8527 m | **0,8897 m** | Lulus skala 1:2.500 (≤ 1,25 m), 1:5.000 (≤ 2,50 m), 1:10.000 (≤ 5,00 m) | **Lulus** |
| **Rasio Bias Sistematis (\|mean\|/RMSE)** | 0,9997 (bias datum dominan) | **0,0874** (error acak) | Reduksi bias sistematis sebesar **91,26%** | **Lulus** |
| **Akurasi Vertikal (RMSE_z / LE90)** | Tinggi elipsoid mentah $h$ | **RMSE_z = 0,0984 m · LE90 = 0,1618 m** | $H = h - N$ ($N \approx$ -11,49 s.d. -12,33 m); batas ≤ 0,50 m; rasio bias 0,1843 | **Lulus** |
| **Topologi Jaringan Pipa** | Gap ~25 m pada sambungan lama–baru | **0 gap, 0 overshoot/undershoot, 0 duplikat** | 1 komponen graf terhubung; 12/12 infrastruktur tersambung (jarak maks = 0,0 m) | **Lulus** |
| **Cakupan Jaringan & Elevasi** | 10 ruas lama (pergeseran rata-rata 24,98 m) | **18 ruas (68,317 km) & 12 infrastruktur** | Elevasi ortometrik 3,8 m (Belawan) hingga 41,5 m (IPA Deli Tua) | **Terintegrasi** |
| **Kelengkapan Atribut (*Completeness*)** | — | **100,0% (360 / 360 sel wajib)** | 186 / 186 aturan validitas domain terpenuhi | **Lulus** |
| **Skor Audit Kualitas 7 Dimensi** | — | **96,31 / 100** | Akurasi 93,32 · Kelengkapan 100 · Konsistensi 100 · Validitas 100 · Presisi 95,31 · Ketepatan Waktu 84,44 · Keunikan 100 | **Sangat Baik** |

---

## Fitur Utama SIG Web Interaktif

Aplikasi peta dibangun menggunakan **Leaflet 1.9.4** dengan antarmuka responsif modern dan sinkronisasi data langsung dari berkas GeoJSON, CSV, serta `data/qa_metrics.json`:

- **Layer Control (4 Basemap & 4 Layer Tematik):** Pilihan basemap **OpenStreetMap**, **CARTO Voyager (Terang)**, **CARTO Dark (Gelap)**, dan **Esri Satellite**, dipadukan dengan layer **Pipa Terintegrasi (WGS84)**, **Pipa 1990-an (ID74 Raw)**, **Infrastruktur PDAM Tirtanadi**, serta **Titik Kontrol GCP & Elevasi**.
- **Perbandingan Visual Pergeseran Datum ID74 (~25 m):** Tombol **Bandingkan ID74** mengaktifkan layer pipa lama sebelum transformasi (garis putus-putus jingga) dan memfokuskan peta ke koridor pergeseran ~25 meter agar dampak transformasi ID74 → WGS84 terlihat langsung.
- **Simbologi Dinamis & Filter Interaktif:** Filter ruas pipa berdasarkan **Era Data** (1990-an Tertransformasi / 2020-an GPS WGS84) dan **Status Operasional** (Aktif, Rehabilitasi, Prioritas Penggantian, Uji Tekanan), serta pergantian simbologi garis berdasarkan **Era Data**, **Zona Elevasi Ortometrik**, atau **Diameter Pipa** dengan legenda otomatis tersinkronisasi.
- **Popup Atribut Geodetik & Elevasi Ortometrik ($H = h - N$):** Klik pada pipa, fasilitas PDAM (IPA, Reservoir, Pompa Booster, Valve Utama, Menara Air), atau titik GCP menampilkan atribut lengkap termasuk diameter, material, panjang UTM 47N, tinggi elipsoid ($h$), undulasi geoid ($N$), tinggi ortometrik ($H$), dan residual validasi.
- **Navigasi Profil Elevasi Hulu–Hilir:** Daftar cepat infrastruktur dan grafik profil elevasi gravitasi (IPA Deli Tua 41,5 m → Belawan 3,8 m) yang terhubung langsung dengan animasi *flyTo* ke lokasi peta.
- **Alat Interaksi Lapangan & Responsif Mobile (375px):** Dilengkapi fitur **Lokasi Saya** (*Geolocation*), alat **Ukur Panjang Pipa** interaktif (*multi-point* dengan HUD jarak m/km serta tombol Urungkan/Selesai), kartu KPI & tabel evaluasi QA geodesi, serta tata letak responsif yang teruji hingga lebar layar **375px**.

---

## Pratinjau Grafik QA Geodesi

| Perbandingan Pergeseran Datum (ID74 vs WGS84) | Analisis Residual Horizontal (CE90) & Vertikal (LE90) |
| :---: | :---: |
| ![Perbandingan Pergeseran Datum](docs/assets/perbandingan_pergeseran_datum.png) | ![Analisis Residual QA](docs/assets/analisis_residual_qa.png) |

**Profil Ketinggian Ortometrik ($H = h - N$) & Gradien Aliran Gravitasi Kota Medan:**

![Profil Elevasi Jaringan PDAM Tirtanadi Medan](docs/assets/profil_elevasi_jaringan.png)

---

## Struktur Folder Repositori

```text
Projek_SIG_Air_Bersih/
├── index.html                                         # Halaman utama SIG Web interaktif Leaflet
├── css/
│   └── style.css                                      # Styling responsif modern (teruji pada layar 375px)
├── js/
│   └── app.js                                         # Logika peta Leaflet, 4 basemap, filter, simbologi, ukur panjang, QA
├── scripts/
│   ├── transform_datum.py                             # Transformasi ID74 -> WGS84, UTM 47N, H = h - N, & junction snapping
│   └── qa_geodesi.py                                  # Audit akurasi (RMSE/CE90/LE90/bias), topologi, 7 dimensi & grafik QA
├── data/
│   ├── pipa_id74_raw.geojson                          # 10 ruas pipa lama era 1990-an (datum ID74 / EPSG:4238)
│   ├── pipa_baru_wgs84.geojson                        # 8 ruas pipa survei GPS era 2020-an (datum WGS84 / EPSG:4326)
│   ├── pipa_wgs84_terintegrasi.geojson                # 18 ruas jaringan gabungan terintegrasi WGS84 (68,317 km)
│   ├── infrastruktur_pdam.geojson                     # 12 titik IPA, Reservoir, Pompa Booster, Valve Utama, & Menara Air
│   ├── titik_gcp_elevasi.csv                          # 15 titik kontrol GCP (koordinat ID74/WGS84/UTM, h, N, & H leveling)
│   └── qa_metrics.json                                # Output terstruktur seluruh metrik evaluasi kualitas geodesi
├── docs/
│   ├── laporan-integrasi-sdg6.md                      # Laporan teknis strategi integrasi, QA 7 dimensi, & rekomendasi PDAM
│   └── assets/
│       ├── perbandingan_pergeseran_datum.png          # Peta jaringan penuh & inset pergeseran datum ~25 m
│       ├── analisis_residual_qa.png                   # Sebaran residual horizontal CE90 & residual vertikal LE90
│       └── profil_elevasi_jaringan.png                # Profil longitudinal elevasi ortometrik & variasi undulasi geoid
├── panduan_proyek_sdg6_jaringan_air_bersih_medan.md   # Spesifikasi & panduan proyek SIG Web SDG 6
└── README.md                                          # Dokumentasi ringkas proyek, metadata kualitas, & panduan jalankan
```

---

## Cara Menjalankan Secara Lokal & Reproduksi Pipeline Geodesi

### 1. Prasyarat

- **Python 3.10+** (untuk menjalankan pipeline transformasi datum dan evaluasi QA geodesi)
- Browser modern (Chrome, Edge, Firefox, atau Safari)

### 2. Instalasi Dependensi & Reproduksi Pipeline Geodesi

```bash
# 1. Pasang pustaka geodesi & visualisasi
pip install pyproj matplotlib

# 2. Jalankan transformasi datum ID74 (EPSG:4238) -> WGS84 (EPSG:4326),
#    perhitungan panjang UTM 47N, koreksi ortometrik H = h - N, dan integrasi jaringan
python scripts/transform_datum.py

# 3. Jalankan evaluasi kualitas geodesi (Q1–Q5) untuk menghasilkan
#    data/qa_metrics.json dan 3 grafik resolusi tinggi di docs/assets/
python scripts/qa_geodesi.py
```

### 3. Menjalankan Aplikasi SIG Web Secara Lokal

Karena aplikasi memuat berkas GeoJSON, CSV, dan JSON melalui `fetch()`, jalankan server HTTP lokal dari direktori akar repositori:

```bash
python -m http.server 8000
```

Kemudian buka browser dan akses: `http://localhost:8000/`

---

## Langkah Publikasi ke GitHub Pages

1. Pastikan repositori publik GitHub bernama **`Projek_SIG_Air_Bersih`** tersedia pada akun `FikriYuzaki` (`https://github.com/FikriYuzaki/Projek_SIG_Air_Bersih`).
2. Unggah seluruh berkas proyek ke branch `main` dari terminal:

```bash
git init
git add .
git commit -m "Proyek SIG Web SDG 6 - Pemetaan Jaringan Air Bersih Medan"
git branch -M main
git remote add origin https://github.com/FikriYuzaki/Projek_SIG_Air_Bersih.git
git push -u origin main
```

3. Di halaman repositori GitHub, buka **Settings → Pages**.
4. Pada bagian **Build and deployment**, pilih **Source: Deploy from a branch**, lalu tentukan **Branch: `main`** dan folder **`/ (root)`**, kemudian klik **Save**.
5. Tunggu proses *deployment* selesai (1–2 menit), lalu uji tautan live demo **https://fikriyuzaki.github.io/Projek_SIG_Air_Bersih/** pada tampilan desktop maupun layar mobile (**375px**).
