# Laporan Strategi Integrasi Data & Pemetaan Jaringan Air Bersih Kota Medan (SDG 6)

| Informasi Proyek | Keterangan |
| --- | --- |
| **Judul Proyek** | Pemetaan Jaringan Air Bersih PDAM Tirtanadi Kota Medan (SDG 6) |
| **Penyusun** | M. Fikri Ramadhan Sembiring |
| **NIM** | 241712027 |
| **Mata Kuliah** | Pengembangan SIG Web / Geodesi |
| **Dosen Pengampu** | Dr. Syahriol Sitorus, M.IT |
| **Wilayah Studi** | Kota Medan, Sumatera Utara — Proyeksi Analisis UTM Zona 47N (`EPSG:32647`) |
| **Repositori GitHub** | `https://github.com/FikriYuzaki/Projek_SIG_Air_Bersih.git` |
| **Live Demo SIG Web** | `https://fikriyuzaki.github.io/Projek_SIG_Air_Bersih/` |

---

## 1. Latar Belakang & Kaitan SDG 6

### 1.1 Permasalahan Integrasi Data Geospasial PDAM Tirtanadi Medan

Perusahaan Umum Daerah (Perumda) Air Minum Tirtanadi merupakan operator utama penyediaan air bersih bagi penduduk Kota Medan, Sumatera Utara, yang melayani wilayah dengan karakteristik topografi landai-miring dari selatan (dataran tinggi hulu sekitar Deli Tua dan Sunggal pada elevasi ~32–42 m dpl) menuju utara (dataran pesisir Medan Marelan dan Medan Labuhan/Belawan pada elevasi ~3–8 m dpl). Dalam perjalanan operasional selama lebih dari tiga dekade, basis data spasial jaringan pipa transmisi dan distribusi PDAM Tirtanadi terakumulasi dari dua era survei dengan sistem referensi koordinat (*Coordinate Reference System* / CRS) yang berbeda:

1. **Arsip Jaringan Pipa Era 1990-an (Datum ID74 / GRS67 — `EPSG:4238`):** Sebanyak 10 ruas pipa utama berdiameter 250–600 mm (didominasi material *Steel/Baja*, *Besi Tuang/CI*, dan *Asbes Semen/ACP*) direkam pada peta dasar lama menggunakan *Indonesian Datum 1974* (ID74) yang bereferensi pada elipsoid lokal GRS67.
2. **Data Survei GPS & Ekspansi Era 2020-an (Datum WGS84 — `EPSG:4326` / SRGI2013):** Sebanyak 8 ruas pipa baru dan rehabilitasi (didominasi *HDPE*, *PVC SNI*, dan *Steel/Baja*) diukur menggunakan penerima GNSS/GPS modern yang secara inheren mengacu pada datum geosentrik global WGS84 (selaras dengan Sistem Referensi Geospasial Indonesia 2013 / SRGI2013).

Apabila kedua dataset tersebut langsung ditumpangsusunkan (*overlay*) pada sistem SIG Web tanpa transformasi datum yang konsisten, terjadi **pergeseran posisi sistematis rata-rata sebesar 24,98 meter** (komponen Easting sekitar -24,76 m dan Northing sekitar -2,99 m pada proyeksi UTM Zona 47N). Pergeseran ~25 meter ini setara dengan lebar satu hingga dua ruas jalan arteri di Kota Medan, sehingga menimbulkan dampak teknis dan operasional yang serius:

- **Kesalahan Lokasi Galian Perbaikan & Pemeliharaan:** Tim teknis lapangan yang mengandalkan peta tak-tertransformasi berisiko menggali di sisi jalan yang keliru, memperlambat penanganan pipa pecah (*burst pipe*), meningkatkan biaya restorasi perkerasan jalan, serta berpotensi merusak utilitas bawah tanah lain (kabel listrik, fiber optik, dan pipa gas).
- **Tingginya Tingkat Kehilangan Air (*Non-Revenue Water* / NRW):** Diskontinuitas topologi (*gap* ~25 m pada titik temu pipa lama dan pipa baru) menghambat pemodelan *District Metered Area* (DMA) dan deteksi lokasi kebocoran aktif.
- **Kesalahan Perencanaan Sambungan & Analisis Hidrolik:** Ketidakpastian posisi horizontal serta penggunaan tinggi elipsoid GPS mentah ($h$) tanpa koreksi undulasi geoid ($N$) menyebabkan perhitungan gradien hidrolik, kebutuhan tekanan pompa *booster*, dan skema ekspansi sambungan baru menjadi tidak akurat—terutama di koridor pesisir utara Belawan di mana tinggi elipsoid GPS bernilai negatif padahal permukaan tanah nyata berada di atas muka laut rata-rata.

### 1.2 Keterkaitan dengan Tujuan Pembangunan Berkelanjutan (SDG 6)

Integrasi datum geodesi dan pemetaan ketinggian ortometrik dalam proyek ini berkontribusi langsung terhadap pencapaian **Sustainable Development Goal 6 (*Clean Water and Sanitation*)**, khususnya dua target utama:

- **Target SDG 6.1 (Akses Universal dan Merata terhadap Air Minum yang Aman dan Terjangkau):** Pemetaan terintegrasi sepanjang **68,317 km** (18 ruas transmisi/distribusi primer dan 12 fasilitas utama PDAM) yang memenuhi ketelitian skala 1:2.500 memungkinkan perencanaan perluasan jaringan secara tepat sasaran menuju kawasan padat dan pesisir utara (Medan Marelan dan Medan Labuhan/Belawan) yang secara historis rentan terhadap rendahnya tekanan air.
- **Target SDG 6.4 (Peningkatan Efisiensi Penggunaan Air dan Penurunan Kelangkaan Air):** Akurasi posisi horizontal pasca-transformasi (CE90 = **0,8897 m**), konektivitas topologi bersih (0 *gap*, 0 *overshoot/undershoot*, 0 duplikat), serta profil ketinggian ortometrik terverifikasi (LE90 = **0,1618 m**) mendukung pengendalian kehilangan air (NRW), identifikasi cepat ruas prioritas penggantian (pipa ACP/CI era 1990-an), dan optimalisasi sistem distribusi gravitasi serta operasi pompa *booster*.

---

## 2. Strategi Integrasi Datum & Pemetaan Ketinggian

Strategi integrasi geodesi dijalankan secara sistematis mengikuti tahapan **G1 hingga G5** dan diotomatisasi melalui skrip Python reproduksibel (`scripts/transform_datum.py`) serta diaudit oleh skrip evaluasi kualitas (`scripts/qa_geodesi.py`).

### 2.1 Inventarisasi Sistem Referensi Koordinat (G1)

Seluruh sumber data spasial diinventarisasi dan dipetakan pada kerangka referensi yang baku:

| Peran Sistem Referensi | Nama Datum / Proyeksi | Kode EPSG | Kegunaan dalam Proyek |
| --- | --- | --- | --- |
| **Datum Asal Pipa Lama (1990-an)** | Indonesian Datum 1974 (ID74 / Elipsoid GRS67) | `EPSG:4238` | Sistem koordinat arsip 10 ruas pipa lama (`data/pipa_id74_raw.geojson`) |
| **Datum Referensi Terintegrasi** | World Geodetic System 1984 (WGS84 / setara SRGI2013) | `EPSG:4326` | Sistem penyimpanan standar GeoJSON web (`data/pipa_wgs84_terintegrasi.geojson`, `data/infrastruktur_pdam.geojson`) |
| **Proyeksi Analisis Metrik** | WGS84 / UTM Zona 47N (Belahan Bumi Utara) | `EPSG:32647` | Perhitungan panjang pipa (meter), vektor pergeseran datum ($\Delta X, \Delta Y$), *junction snapping*, dan validasi RMSE/CE90 |
| **Datum Vertikal** | Tinggi Ortometrik ($H$) terhadap Geoid Lokal (EGM2008 / INAGEOID) | Geoid Lokal Medan | Analisis aliran gravitasi hulu-hilir, zona elevasi, dan kalibrasi tekanan hidrolik |

### 2.2 Pengumpulan Titik Sekutu / *Ground Control Points* (G2)

Untuk memvalidasi transformasi horizontal maupun konversi elevasi vertikal, dihimpun **15 titik sekutu (*Ground Control Points* / GCP)** yang tersebar merata dari selatan hingga utara Kota Medan di 13 kecamatan (Medan Sunggal, Medan Johor, Medan Baru, Medan Amplas, Medan Kota, Medan Barat, Medan Petisah, Medan Helvetia, Medan Perjuangan, Medan Denai, Medan Timur, Medan Marelan, dan Medan Labuhan). Titik sekutu memanfaatkan pilar kontrol BIG serta *Bench Mark* (BM) pada fasilitas kunci PDAM dan simpul jalan utama (misalnya *Pilar BIG IPA Sunggal*, *Pilar BIG IPA Deli Tua*, *BM Menara Air Tirtanadi Kesawan*, *BM Lapangan Merdeka Medan*, hingga *Pilar BIG Medan Labuhan Belawan*) yang terekam dalam `data/titik_gcp_elevasi.csv`. Setiap GCP memiliki pasangan koordinat ID74, koordinat referensi WGS84/UTM 47N, tinggi elipsoid GPS ($h$), nilai undulasi geoid lokal ($N$), dan tinggi ortometrik hasil pengukuran sipat datar (*leveling*) sebagai referensi vertikal ($H_{\text{ref}}$).

### 2.3 Transformasi Datum Konsisten & Penyelarasan Topologi (G3 & G4)

Alur pemrosesan pada `scripts/transform_datum.py` memanfaatkan pustaka `pyproj` (`Transformer.from_crs`) dengan urutan baku:

1. **Transformasi Datum Horizontal (`EPSG:4238` → `EPSG:4326`):** Seluruh simpul (*vertex*) pada 10 ruas pipa era 1990-an ditransformasikan secara otomatis dari ID74 ke WGS84 menggunakan definisi transformasi datum `EPSG:4238` → `EPSG:4326` yang tertanam dalam basis data PROJ (transformasi translasi 3-parameter nasional ID74 ke WGS84). Hasil koordinat geografis disimpan pada presisi 6 angka desimal (~0,11 m di ekuator/Medan).
2. **Proyeksi Metrik UTM Zona 47N (`EPSG:4326` → `EPSG:32647`):** Seluruh koordinat WGS84 (baik 10 ruas lama tertransformasi maupun 8 ruas baru survei GPS) diproyeksikan ke UTM Zona 47N untuk menghitung panjang metrik aktual tiap ruas (`panjang_utm_m`) serta besaran vektor pergeseran datum per ruas (`pergeseran_datum_m`). Total panjang jaringan terintegrasi tercatat sebesar **68.317,05 m (68,317 km)** dengan rata-rata pergeseran datum pada 10 ruas lama sebesar **24,98 m**.
3. **Integrasi & Penyelarasan Topologi (*Junction Snapping*):** 10 ruas pipa lama tertransformasi digabungkan dengan 8 ruas pipa baru (`data/pipa_baru_wgs84.geojson`) membentuk 18 ruas terintegrasi (`data/pipa_wgs84_terintegrasi.geojson`). Fungsi `snap_old_pipes_to_new_junctions()` menerapkan toleransi penyelarasan simpul ≤ 0,5 m pada bidang UTM 47N dengan simpul pipa GPS baru sebagai acuan, dilanjutkan validasi keunikan `id_pipa`. Setelah transformasi, seluruh simpul sambungan telah menyatu secara presisi (`jumlah_simpul_diselaraskan = 0`, 1 komponen graf terhubung, 0 *gap*, 0 *overshoot/undershoot*, 0 duplikat).

### 2.4 Pemetaan Ketinggian Ortometrik & Gradien Gravitasi (G5)

Pengukuran ketinggian menggunakan GPS menghasilkan tinggi geometris terhadap permukaan matematis elipsoid WGS84 ($h$). Dalam rekayasa jaringan air bersih, arah aliran gravitasi tidak ditentukan oleh tinggi elipsoid melainkan oleh permukaan ekipotensial gaya berat bumi (**geoid**, yang berimpit dengan Muka Laut Rata-Rata / MSL). Oleh karena itu, setiap titik infrastruktur dan segmen pipa dikonversikan menjadi **tinggi ortometrik ($H$)** menggunakan persamaan geodesi fundamental:

$$H = h - N$$

di mana:
- $H$ = tinggi ortometrik di atas permukaan geoid / MSL (meter),
- $h$ = tinggi elipsoid hasil pengukuran GPS WGS84 (meter),
- $N$ = undulasi geoid lokal terhadap elipsoid WGS84 berdasarkan model EGM2008 / INAGEOID (meter).

Di wilayah Kota Medan, nilai undulasi geoid ($N$) bernilai **negatif** dan bervariasi secara spasial dari selatan ke utara, yaitu **$N \approx$ -11,49 m** di kawasan hulu selatan (IPA Deli Tua, `GCP-04`: -11,490 m; `INF-02`: -11,487 m) hingga **$N \approx$ -12,33 m** di kawasan pesisir utara (Medan Labuhan/Belawan, `GCP-15`: -12,332 m; `INF-12`: -12,334 m). Karena $N < 0$, koreksi geoid bernilai positif ($-N \approx$ +11,49 s.d. +12,33 m). Dampak paling krusial terlihat di kawasan pesisir utara:
- Pada **Pompa Booster Medan Marelan (`INF-11`)**, tinggi elipsoid GPS mentah adalah $h =$ -3,740 m, namun setelah dikoreksi $N =$ -12,140 m diperoleh elevasi fisik nyata $H =$ +8,40 m dpl.
- Pada **Reservoir & Valve Medan Labuhan/Belawan (`INF-12`)**, tinggi elipsoid GPS mentah adalah $h =$ -8,534 m, namun elevasi ortometrik nyatanya adalah $H =$ +3,80 m dpl.

Hasil pemetaan ketinggian ini memetakan **gradien aliran gravitasi hulu-hilir Kota Medan** secara konsisten:
1. **Zona Tinggi / Hulu ($H > 25$ m, 9 ruas pipa):** Berpusat di **IPA Deli Tua (41,5 m)** dan **IPA Sunggal (32,8 m)**, mengalir menuju **Valve Simpang Pos (31,2 m)**, **Reservoir Utama Sunggal (30,4 m)**, **Reservoir Medan Amplas (28,5 m)**, dan **Valve Sei Sikambing (25,4 m)**.
2. **Zona Menengah (15–25 m, 7 ruas pipa):** Meliputi koridor inti perkotaan, yakni **IPA Tirta Deli/Medan Denai (24,2 m)**, **Pompa Booster Medan Petisah (23,2 m)**, **Menara Air Tirtanadi (22,6 m)**, hingga **Pompa Booster Pulo Brayan (16,8 m)**.
3. **Zona Rendah / Pesisir ($H < 15$ m, 2 ruas pipa):** Koridor ekspansi utara dari Pulo Brayan menuju **Pompa Booster Medan Marelan (8,4 m)** hingga titik terendah **Reservoir & Valve Medan Labuhan/Belawan (3,8 m)**.

Kalibrasi vertikal dilakukan dengan membandingkan $H_{\text{calc}} = h - N$ terhadap tinggi ortometrik hasil pengukuran sipat datar (*leveling*) $H_{\text{ref}}$ pada seluruh 15 GCP.

---

## 3. Hasil Evaluasi Kualitas Data

Seluruh metrik kualitas data pada bab ini dihitung secara otomatis oleh skrip `scripts/qa_geodesi.py` dan tersimpan pada `data/qa_metrics.json` menggunakan konvensi tanda residual konsisten:
- Horizontal: $dx = X_{\text{uji}} - X_{\text{ref,WGS84}}$ dan $dy = Y_{\text{uji}} - Y_{\text{ref,WGS84}}$ (UTM Zona 47N).
- Vertikal: $dz = H_{\text{calc}} - H_{\text{ref,leveling}}$ dengan $H_{\text{calc}} = h - N$.

### 3.1 Akurasi Horizontal (Sebelum vs Sesudah Transformasi Datum)

Pengujian akurasi horizontal dilakukan pada **15 GCP** untuk membandingkan posisi data lama ID74 mentah (*sebelum transformasi*) terhadap posisi pasca-transformasi konsisten WGS84 (*sesudah transformasi*). Nilai **CE90** (*Circular Error 90%*) dihitung menggunakan faktor standar ketelitian horizontal $\text{CE90} = 1{,}5175 \times \text{RMSE}_{2D}$, sedangkan diagnosis bias sistematis menggunakan rasio $|\text{mean}| / \text{RMSE}$.

| Kondisi Evaluasi | Mean dx (m) | Mean dy (m) | RMSE_x (m) | RMSE_y (m) | RMSE_2D (m) | CE90 (m) | Rasio \|mean\|/RMSE (2D) | Rasio Bias X / Y |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Sebelum Transformasi (ID74 Raw vs WGS84)** | -24,7569 | -2,9933 | 24,7599 | 3,0263 | 24,9441 | 37,8527 | 0,9997 | X: 0,9999 / Y: 0,9891 |
| **Sesudah Transformasi (Konsisten WGS84)** | +0,0439 | +0,0264 | 0,3831 | 0,4438 | 0,5863 | 0,8897 | 0,0874 | X: 0,1146 / Y: 0,0594 |
| **Perubahan / Reduksi Error** | — | — | **-98,45%** | **-85,34%** | **-97,65%** | **-97,65%** | **-91,26%** | Dominan acak |

**Analisis & Evaluasi Kelulusan Terhadap Toleransi Skala Peta ($0{,}5\text{ mm} \times \text{skala}$):**

1. **Reduksi Kesalahan Posisi (97,65%):** Transformasi datum ID74 → WGS84 menurunkan `RMSE_2D` secara drastis dari **24,9441 m** menjadi **0,5863 m** (reduksi **97,65%**), serta menurunkan `CE90` dari **37,8527 m** menjadi **0,8897 m**.
2. **Eliminasi Bias Sistematis (91,26%):** Sebelum transformasi, rasio $|\text{mean}| / \text{RMSE}$ = **0,9997** (hampir 1,00; komponen X = 0,9999, Y = 0,9891) membuktikan bahwa hampir 100% kesalahan berasal dari **bias sistematis perbedaan datum**. Pasca-transformasi, rasio bias anjlok **91,26%** menjadi **0,0874** (komponen X = 0,1146, Y = 0,0594), dengan rata-rata residual mendekati nol (mean dx = +0,0439 m, mean dy = +0,0264 m). Artinya, bias datum telah berhasil dieliminasi dan residual tersisa murni berupa galat acak digitalisasi/survei.
3. **Uji Kelulusan Skala Peta Teknis:**

| Skala Peta Target | Rumus Toleransi (0,5 mm × skala) | Batas Toleransi (m) | Nilai CE90 Aktual (m) | Margin Keamanan | Status Kelulusan |
| --- | --- | ---: | ---: | ---: | --- |
| **Skala 1:2.500 (Detail Jaringan Utilitas)** | 0,5 mm × 2.500 | 1,25 | 0,8897 | 0,3603 m di bawah batas | **Lulus** |
| **Skala 1:5.000 (Perencanaan Zona Distribusi)** | 0,5 mm × 5.000 | 2,50 | 0,8897 | 1,6103 m di bawah batas | **Lulus** |
| **Skala 1:10.000 (Peta Induk Kota Medan)** | 0,5 mm × 10.000 | 5,00 | 0,8897 | 4,1103 m di bawah batas | **Lulus** |

### 3.2 Akurasi Vertikal (Ketinggian Pipa) & Tabel Lengkap 15 Residual GCP

Ketelitian vertikal hasil konversi tinggi ortometrik $H_{\text{calc}} = h - N$ diuji terhadap hasil pengukuran sipat datar (*leveling*) pada seluruh 15 GCP menggunakan $\text{RMSE}_z = \sqrt{\frac{1}{n}\sum dz_i^2}$ dan **LE90** (*Linear Error 90%*) dengan faktor $\text{LE90} = 1{,}6449 \times \text{RMSE}_z$:

- **Rata-rata Residual Vertikal (`mean_dz`):** **+0,0181 m** (sangat mendekati nol)
- **`RMSE_z`:** **0,0984 m** (≈ 9,8 cm)
- **`LE90`:** **0,1618 m** (≈ 16,2 cm)
- **Rasio Bias Vertikal (`|mean_dz| / RMSE_z`):** **0,1843** (tidak ada bias sistematis geoid yang dominan)
- **Toleransi Teknis Vertikal Jaringan Pipa:** ≤ 0,50 m → **Status: Lulus** (margin keamanan 0,3382 m di bawah batas toleransi).

Berikut rekapitulasi lengkap seluruh **15 titik kontrol GCP** dari `data/qa_metrics.json`:

| ID GCP | Nama Lokasi | Kecamatan | Err2D Sebelum (m) | dx' Sesudah (m) | dy' Sesudah (m) | Err2D Sesudah (m) | h Elipsoid (m) | Geoid N (m) | H_calc (m) | H_ref (m) | dz (m) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `GCP-01` | Pilar BIG IPA Sunggal | Medan Sunggal | 24,9407 | -0,0340 | +0,5993 | 0,6003 | 21,042 | -11,717 | 32,759 | 32,650 | +0,109 |
| `GCP-02` | BM Simpang Ring Road Sunggal | Medan Sunggal | 24,5929 | +0,3689 | +0,1264 | 0,3900 | 18,513 | -11,747 | 30,260 | 30,280 | -0,020 |
| `GCP-03` | BM Simpang Pos Padang Bulan | Medan Johor | 25,6201 | -0,6974 | +0,5424 | 0,8835 | 19,641 | -11,610 | 31,251 | 31,140 | +0,111 |
| `GCP-04` | Pilar BIG IPA Deli Tua | Medan Johor | 25,5779 | -0,5344 | -0,4238 | 0,6821 | 29,668 | -11,490 | 41,158 | 41,350 | -0,192 |
| `GCP-05` | BM Simpang Kampus USU | Medan Baru | 25,1358 | -0,2216 | +0,6445 | 0,6816 | 16,754 | -11,667 | 28,421 | 28,420 | +0,001 |
| `GCP-06` | BM Terminal Amplas | Medan Amplas | 24,3284 | +0,6467 | +0,2251 | 0,6848 | 16,882 | -11,603 | 28,485 | 28,360 | +0,125 |
| `GCP-07` | BM Menara Air Tirtanadi Kesawan | Medan Kota | 25,2633 | -0,2306 | -0,3757 | 0,4408 | 10,969 | -11,778 | 22,747 | 22,580 | +0,167 |
| `GCP-08` | BM Lapangan Merdeka Medan | Medan Barat | 24,9517 | +0,0466 | -0,0989 | 0,1093 | 10,353 | -11,790 | 22,143 | 22,150 | -0,007 |
| `GCP-09` | BM Bundaran Gatot Subroto Petisah | Medan Petisah | 24,8921 | +0,0434 | +0,4197 | 0,4219 | 11,422 | -11,795 | 23,217 | 23,120 | +0,097 |
| `GCP-10` | BM Simpang Sei Sikambing | Medan Helvetia | 25,0531 | +0,0839 | -1,0968 | 1,1000 | 13,667 | -11,780 | 25,447 | 25,340 | +0,107 |
| `GCP-11` | BM Simpang Aksara Perjuangan | Medan Perjuangan | 24,7914 | +0,1742 | +0,2366 | 0,2938 | 7,618 | -11,831 | 19,449 | 19,550 | -0,101 |
| `GCP-12` | BM IPA Medan Denai Tembung | Medan Denai | 25,0648 | -0,0624 | -0,0327 | 0,0705 | 12,407 | -11,712 | 24,119 | 24,180 | -0,061 |
| `GCP-13` | BM Pulo Brayan Medan Timur | Medan Timur | 24,5327 | +0,4766 | -0,1818 | 0,5101 | 4,817 | -11,913 | 16,730 | 16,760 | -0,030 |
| `GCP-14` | BM Simpang Marelan Raya | Medan Marelan | 24,2933 | +0,6995 | -0,1167 | 0,7092 | -3,652 | -12,139 | 8,487 | 8,460 | +0,027 |
| `GCP-15` | Pilar BIG Medan Labuhan Belawan | Medan Labuhan | 25,0808 | -0,1005 | -0,0725 | 0,1240 | -8,553 | -12,332 | 3,779 | 3,840 | -0,061 |

Seluruh 15 titik GCP berada di dalam lingkaran toleransi skala 1:2.500 (1,25 m), dengan residual horizontal pasca-transformasi terkecil pada `GCP-12` (0,0705 m) dan terbesar pada `GCP-10` (1,1000 m). Pada dimensi vertikal, residual terbesar berada pada `GCP-04` (-0,192 m) dan `GCP-07` (+0,167 m), seluruhnya masih jauh di bawah batas toleransi ±0,50 m.

### 3.3 Topologi Jaringan & Audit Kualitas 7 Dimensi

#### A. Validasi Topologi Jaringan Pipa & Infrastruktur (Q4)

Audit topologi dilakukan pada bidang metrik UTM Zona 47N terhadap seluruh 18 ruas pipa terintegrasi dan 12 titik infrastruktur utama PDAM Tirtanadi:

| Parameter Topologi | Hasil Audit | Target / Standar | Status |
| --- | ---: | --- | --- |
| *Gap* antar simpul sambungan (0,01 m < d ≤ 50 m) | **0** | 0 | **Lulus** |
| *Overshoot / Undershoot* & perpotongan interior tak-tersimpul | **0** | 0 | **Lulus** |
| Duplikasi (`duplikat_id = 0`, `duplikat_geometri = 0`) | **0** | 0 | **Lulus** |
| Jumlah komponen graf terhubung (BFS) | **1** (seluruh 18 ruas saling terhubung) | 1 | **Lulus** |
| Jumlah simpul jaringan unik / ujung terminal | **15 simpul unik** / **4 ujung terminal** | Sesuai 3 IPA & 1 hilir Belawan | **Lulus** |
| Keterhubungan infrastruktur PDAM ke simpul pipa | **12 / 12** (jarak maks = 0,0 m) | 100% (≤ 0,5 m) | **Lulus** |
| Kelengkapan atribut wajib (*Completeness*) | **100,0%** (**360 / 360** sel terisi) | ≥ 95% | **Lulus** |

#### B. Audit Kualitas Data Berbobot 7 Dimensi (Q5)

Penilaian holistik kualitas data spasial dilakukan melalui kerangka **Audit 7 Dimensi Berbobot** dengan hasil akhir **96,31 / 100 (Kategori: Sangat Baik)**:

| No | Dimensi Kualitas | Bobot (%) | Skor (0–100) | Kontribusi Berbobot | Keterangan Evaluasi Teknis |
| :---: | --- | ---: | ---: | ---: | --- |
| 1 | **Akurasi** | 25 | 93,32 | 23,33 | CE90 = 0,8897 m (≤ 1,25 m skala 1:2.500) & LE90 = 0,1618 m (≤ 0,50 m); bias sistematis tereduksi 91,26%. |
| 2 | **Kelengkapan** | 20 | 100,00 | 20,00 | 360/360 sel atribut wajib pada 18 ruas pipa (18 × 14 = 252) dan 12 infrastruktur PDAM (12 × 9 = 108) terisi lengkap (100,00%). |
| 3 | **Konsistensi** | 15 | 100,00 | 15,00 | Datum seragam WGS84 (`EPSG:4326`) & UTM 47N, 0 *gap*, 0 *overshoot/undershoot*, 1 komponen graf terhubung, 12/12 infrastruktur tersambung. |
| 4 | **Validitas** | 15 | 100,00 | 15,00 | 186/186 uji aturan domain (*bounding box* Medan, diameter > 0, panjang UTM > 0, domain status, dan konsistensi $H = h - N$) terpenuhi. |
| 5 | **Presisi** | 10 | 95,31 | 9,53 | Koordinat WGS84 disimpan 6 desimal (~0,11 m), elevasi 3 desimal (mm), dan residual pasca-transformasi bersifat acak (*bias ratio* = 0,0874). |
| 6 | **Ketepatan Waktu** | 10 | 84,44 | 8,44 | 8/18 ruas merupakan survei GPS 2020-an, namun 10/18 ruas (55,6%) masih bersumber dari peta dasar era 1990-an yang ditransformasi sehingga memerlukan pembaruan survei lapangan berkala. |
| 7 | **Keunikan** | 5 | 100,00 | 5,00 | 0 duplikasi `id_pipa`, 0 duplikasi `id_infra`, dan 0 duplikasi geometri segmen `LineString`. |
| — | **Total Skor Audit 7 Dimensi** | **100** | — | **96,31 / 100** | **Kategori: Sangat Baik** *(pembulatan 2 desimal dari jumlah berbobot tak-terbulatkan 96,305)* |

---

## 4. Visualisasi Hasil & Implementasi SIG Web

### 4.1 Grafik Evaluasi Kualitas Geodesi

Ketiga grafik di bawah ini dihasilkan secara langsung oleh `scripts/qa_geodesi.py` pada resolusi 180 DPI berdasarkan data aktual jaringan pipa dan 15 titik kontrol GCP.

#### Gambar 1 — Perbandingan Pergeseran Posisi Jaringan Pipa Sebelum (ID74 Raw) vs Sesudah Transformasi (WGS84)

![Perbandingan Pergeseran Datum Jaringan Pipa PDAM Tirtanadi Medan](assets/perbandingan_pergeseran_datum.png)

**Interpretasi Teknis:**
- **Panel A (Skala Kota — 18 Ruas, 68,32 km):** Menampilkan sebaran spasial penuh jaringan transmisi dan distribusi primer PDAM Tirtanadi pada koordinat UTM Zona 47N dari hulu selatan (**IPA Deli Tua 41,5 m** dan **IPA Sunggal 32,8 m**) melintasi pusat kota (**Menara Air 22,6 m** dan **IPA Denai 24,2 m**) hingga koridor pesisir utara (**Pompa Marelan 8,4 m** dan **Reservoir Labuhan Belawan 3,8 m**), lengkap dengan sebaran 15 titik kontrol GCP.
- **Panel B (Inset Zoom Koridor Menara Air Tirtanadi):** Memperlihatkan secara tajam dampak nyata pergeseran datum **Δ ≈ 24,95 m** (ΔX = +24,77 m, ΔY = +2,98 m). Garis putus-putus jingga (pipa 1990-an ID74 mentah `P-MDN-007` Jl. Sisingamangaraja dan `P-MDN-008` Jl. HM Yamin) terlihat meleset ~25 m ke arah barat-barat daya sehingga **terputus** dari pipa baru GPS 2020-an (`P-MDN-013` Jl. Brigjen Katamso) di Simpul Menara Air. Setelah transformasi ke WGS84 (garis biru solid), ketiga ruas bertemu presisi di simpul `(0, 0 m lokal)` dan residual pada `GCP-07` menyusut menjadi hanya **0,441 m**.

#### Gambar 2 — Analisis Residual Uji Kualitas Horizontal (CE90) dan Vertikal (LE90)

![Analisis Residual Uji Kualitas Geodesi CE90 dan LE90](assets/analisis_residual_qa.png)

**Interpretasi Teknis:**
- **Panel A (Sebaran Residual Horizontal Pasca-Transformasi pada 15 GCP):** Titik-titik residual $(dx', dy')$ tersebar merata di keempat kuadran sekitar titik asal $(0, 0)$ dengan pusat massa (*mean residual*) (+0,044 m, +0,026 m) — mengonfirmasi hilangnya bias sistematis (*bias ratio* turun dari 0,9997 menjadi 0,0874). Sebanyak 13 dari 15 titik berada di dalam lingkaran CE90 = 0,890 m dan **seluruh 15 titik (100%)** berada aman di dalam lingkaran batas toleransi skala 1:2.500 (1,25 m), termasuk titik dengan deviasi terbesar `GCP-10` (1,100 m).
- **Panel B (Residual Elevasi Ortometrik $dz = (h - N) - H_{\text{leveling}}$ per GCP):** Batang residual berosilasi seimbang di sisi positif (hijau) dan negatif (biru) di sekitar rata-rata +0,0181 m tanpa kecenderungan kemiringan sistematik dari selatan (`G01`–`G04`) ke utara (`G13`–`G15`). Garis ±RMSE_z = ±0,0984 m dan pita ±LE90 = ±0,1618 m membuktikan bahwa model undulasi geoid lokal Kota Medan konsisten dan lulus jauh di bawah ambang toleransi vertikal 0,50 m.

#### Gambar 3 — Profil Ketinggian Ortometrik ($H = h - N$) & Analisis Gradien Gravitasi

![Profil Ketinggian Ortometrik dan Gradien Gravitasi Medan](assets/profil_elevasi_jaringan.png)

**Interpretasi Teknis:**
- **Panel A (Profil Longitudinal Hulu–Hilir 27 km):** Membandingkan kurva tinggi ortometrik nyata $H = h - N$ (garis biru solid) terhadap tinggi elipsoid GPS mentah $h$ (garis jingga putus-putus) sepanjang koridor utama **IPA Deli Tua (41,5 m) → Simpang Kampung Baru (27,8 m) → Menara Air Tirtanadi (22,6 m) → Simpang Aksara (19,6 m) → Pompa Booster Pulo Brayan (16,8 m) → Pompa Booster Marelan (8,4 m) → Reservoir Labuhan Belawan (3,8 m)**. Pita koreksi geoid sebesar +11,49 s.d. +12,33 m menunjukkan bahwa tanpa reduksi geoid, segmen Marelan–Belawan terbaca negatif ($h =$ -8,5 m di hilir) yang keliru secara fisik.
- **Panel B (Variasi Undulasi Geoid Lokal):** Memvisualisasikan kemiringan permukaan geoid lokal dari -11,49 m di Medan selatan menuju -12,33 m di pesisir utara Belawan (selisih kemiringan geoid ~0,84 m sepanjang ~27 km), yang menegaskan pentingnya koreksi $N$ berbasis lokasi spasial dan bukan sekadar konstanta tunggal kota.
- **Panel C (Cabang Hulu Barat — IPA Sunggal ke Pulo Brayan):** Memperlihatkan penurunan gravitasi berjenjang dari **IPA Sunggal (32,8 m)** → **Reservoir Sunggal (30,4 m)** → **Sei Sikambing (25,4 m)** → **Pompa Petisah (23,2 m)** → **Pulo Brayan (16,8 m)** beserta selisih konstan terhadap tinggi elipsoid $h$.

### 4.2 Implementasi Antarmuka SIG Web Interaktif (Leaflet)

Hasil integrasi data geodesi dipublikasikan melalui aplikasi SIG Web statis berbasis **Leaflet 1.9.4** (`index.html`, `css/style.css`, `js/app.js`) yang langsung memuat dataset GeoJSON, CSV GCP, dan `data/qa_metrics.json` secara sinkron tanpa *hardcoding*:

- **Inisialisasi Peta & 4 Basemap:** Peta berpusat di Kota Medan (`[3.5952, 98.6722]`, zoom 12) dilengkapi *Layer Control* dengan 4 basemap (**OpenStreetMap**, **CARTO Voyager Terang**, **CARTO Dark Gelap**, dan **Esri Satellite**) serta 4 layer tematik (**Pipa Terintegrasi WGS84**, **Pipa 1990-an ID74 Raw**, **Infrastruktur PDAM Tirtanadi**, dan **Titik Kontrol GCP & Elevasi** lengkap dengan vektor pergeseran).
- **Mode Perbandingan Pergeseran ID74 ~25 m:** Tombol cepat **Bandingkan ID74** otomatis mengaktifkan layer pipa mentah ID74 (garis putus-putus jingga) dan memfokuskan peta (*flyTo*) ke koridor pembanding sehingga pergeseran ~25 meter terlihat jelas secara visual.
- **Filter Interaktif & Simbologi Dinamis:** Panel kontrol kaca (*glass-panel*) menyediakan filter berdasarkan **Era Data** (Semua / 1990-an Tertransformasi / 2020-an GPS WGS84), **Status Operasional** (Aktif, Rehabilitasi, Prioritas Penggantian, Uji Tekanan), serta 3 mode simbologi dinamis (**Berdasarkan Era Data**, **Zona Elevasi Ortometrik**, dan **Diameter Pipa**) yang langsung menyinkronkan isi legenda peta.
- **Popup Geodetik & Profil Elevasi:** Setiap klik pada ruas pipa menampilkan ID, kecamatan, era data, datum asal vs sekarang, diameter & material, elevasi ortometrik $H$, panjang UTM 47N, pergeseran datum, dan zona elevasi; klik pada infrastruktur & GCP menampilkan rincian $h$, $N$, $H = h - N$, serta residual $dz$. Daftar cepat infrastruktur di panel kiri dan diagram batang profil gravitasi di bagian analitik memungkinkan navigasi cepat (*flyTo* + buka *popup*).
- **Alat Interaksi Lapangan & Responsivitas Mobile (375px):** Dilengkapi fitur **Lokasi Saya** (*Geolocation API*), **Ukur Panjang Pipa** interaktif (*multi-point polyline* dengan HUD jumlah titik, jarak total m/km, tombol Urungkan/Selesai), notifikasi *toast* non-pemblokir, tabel QA & kartu KPI yang terhubung langsung ke `data/qa_metrics.json`, serta tata letak responsif yang teruji hingga lebar layar **375px**.

---

## 5. Limitations (Keterbatasan) & Rekomendasi Operasional PDAM Tirtanadi

### 5.1 Keterbatasan (*Limitations*)

Evaluasi kritis terhadap pendekatan geodesi dan dataset proyek mengidentifikasi lima keterbatasan teknis yang perlu diperhatikan sebelum penggunaan untuk konstruksi detail lapangan:

1. **Distorsi Non-Uniform Peta Kertas & Digitalisasi Era 1990-an:** Sebanyak 10 dari 18 ruas pipa (55,6%) berasal dari arsip peta lama era 1990-an. Selain pergeseran datum global ID74 → WGS84, peta analog berpotensi menyimpan distorsi lokal tak-seragam (*non-uniform paper shrinkage*, kesalahan pelacakan/digitalisasi, dan variasi ketelitian gambar *as-built* lama) yang tercermin pada residual acak pasca-transformasi hingga 1,10 m (`GCP-10` Simpang Sei Sikambing).
2. **Penggunaan Parameter Transformasi 3-Parameter Nasional (`EPSG:4238`):** Transformasi datum dalam `scripts/transform_datum.py` memanfaatkan parameter transformasi nasional ID74 → WGS84 bawaan EPSG/PROJ (model translasi 3-parameter) yang sudah sangat memadai untuk pemetaan utilitas skala 1:2.500 (CE90 = 0,8897 m). Namun, apabila di masa mendatang PDAM Tirtanadi memerlukan ketelitian level sentimeter (misalnya skala 1:500 untuk koridor galian padat utilitas di pusat kota), diperlukan estimasi parameter **transformasi 7-parameter lokal (Helmert / Bursa-Wolf)** atau model *grid-shift* khusus Kota Medan berbasis minimal 20–30 pilar BIG/SRGI2013 yang tersebar merata.
3. **Resolusi Spasial Model Geoid di Wilayah Pesisir Utara (Belawan):** Nilai undulasi geoid lokal ($N \approx$ -11,49 s.d. -12,33 m) diturunkan dari model geoid regional/global (EGM2008 / INAGEOID). Pada zona transisi darat-laut seperti Medan Marelan dan Medan Labuhan/Belawan yang mengalami dinamika pasang surut dan potensi penurunan muka tanah (*land subsidence*), ketelitian model geoid global dapat memiliki deviasi lokal puluhan sentimeter jika tidak diikat ulang secara berkala ke *tidal benchmark* (stasiun pasut BIG Belawan) dan jaringan sipat datar orde-1/orde-2.
4. **Cakupan Hierarki Jaringan Baru pada Level Primer/Transmisi:** Dataset 18 ruas (68,317 km) dan 12 fasilitas utama merepresentasikan tulang punggung (*backbone*) jaringan transmisi dan distribusi primer (diameter 250–600 mm) PDAM Tirtanadi, belum mencakup ribuan kilometer jaringan pipa distribusi sekunder, tersier (≤ 150 mm), dan titik sambungan rumah (SR) pelanggan.
5. **Keterbatasan Kemutakhiran Data Lama (Skor Ketepatan Waktu 84,44):** Dimensi *Ketepatan Waktu* memperoleh skor terendah di antara 7 dimensi audit (84,44 / 100) karena 10 ruas lama belum seluruhnya diverifikasi ulang melalui pengukuran fisik GNSS/detektor pipa bawah tanah (*pipe locator*) mutakhir, sehingga posisi aktual ruas lama yang pernah mengalami relokasi jalan atau penyesuaian parsial masih memerlukan verifikasi lapangan.

### 5.2 Rekomendasi Operasional untuk PDAM Tirtanadi Kota Medan

Berdasarkan temuan teknis dan hasil audit kualitas data, direkomendasikan empat langkah strategis bagi operasional PDAM Tirtanadi:

1. **Standarisasi SOP Survei GNSS RTK/NTRIP Berreferensi SRGI2013 & INAGEOID2020:** Mewajibkan seluruh pekerjaan galian perbaikan kebocoran (*open trench*), rehabilitasi, dan pemasangan pipa ekspansi baru untuk merekam koordinat simpul pipa, *valve*, dan *tee* menggunakan GNSS RTK terhubung jaringan InaCORS BIG dalam kerangka **SRGI2013 / WGS84 (`EPSG:4326` / UTM 47N `EPSG:32647`)** serta konversi elevasi otomatis menggunakan **INAGEOID2020**, agar arsip 10 ruas era 1990-an termutakhirkan secara progresif setiap kali galian dibuka.
2. **Migrasi Penyimpanan Spasial ke PostgreSQL/PostGIS dengan Validasi Topologi Otomatis:** Memigrasikan berkas statis GeoJSON menuju basis data spasial terpusat **PostgreSQL/PostGIS** yang dilengkapi *topology rules* (larangan *gap*, *overshoot/undershoot*, dan duplikasi geometri), *audit trail* riwayat pemeliharaan, serta publikasi layanan standar OGC (WMS/WFS/Vector Tiles) agar dapat diakses serentak oleh divisi perencanaan, operasi lapangan, dan layanan pelanggan.
3. **Implementasi Pemodelan Hidrolik EPANET & Manajemen *Pressure Zone* Berbasis Elevasi Ortometrik:** Memanfaatkan data konektivitas graf (1 komponen terhubung, 0 error topologi) dan elevasi ortometrik terverifikasi (LE90 = 0,1618 m) sebagai masukan langsung perangkat lunak pemodelan hidrolik (**EPANET**). Pengaturan *Pressure Reducing Valve* (PRV) pada zona hulu (Deli Tua–Sunggal, $H > 25$ m) dan penjadwalan optimal pompa *booster* di Petisah, Pulo Brayan, serta Marelan akan menstabilkan tekanan hingga pesisir Belawan ($H =$ 3,8 m) sekaligus menekan kebocoran fisik (NRW).
4. **Program Rehabilitasi & Penggantian Prioritas pada Pipa ACP dan Besi Tuang Era 1990-an:** Mengarahkan anggaran peremajaan jaringan secara terukur pada **3 ruas berstatus Prioritas Penggantian** bermaterial Asbes Semen (ACP) era 1990-an—yaitu `P-MDN-005` (Jl. AH Nasution, 3,13 km), `P-MDN-008` (Jl. Prof. HM Yamin, 3,02 km), dan `P-MDN-009` (Jl. Krakatau, 3,90 km)—disusul **3 ruas berstatus Rehabilitasi** bermaterial Besi Tuang (CI)—yaitu `P-MDN-003` (Jl. Iskandar Muda), `P-MDN-007` (Jl. Sisingamangaraja), dan `P-MDN-010` (Jl. Yos Sudarso Selatan)—menuju material *HDPE* yang lebih lentur, tahan korosi, dan rendah risiko kebocoran.
