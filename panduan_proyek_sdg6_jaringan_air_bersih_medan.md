# Panduan Lengkap Proyek SIG Web & Geodesi — SDG 6: Pemetaan Jaringan Air Bersih di Kota Medan

**Mata Kuliah:** Pengembangan SIG Web / Geodesi

**Dosen Pengampu:** Dr. Syahriol Sitorus, M.IT

**Nama Mahasiswa:** M. Fikri Ramadhan Sembiring

**NIM:** 241712027

**Tautan Repositori:** `https://github.com/FikriYuzaki/Projek_SIG_Air_Bersih.git`

**Tautan Live Demo:** `https://fikriyuzaki.github.io/Projek_SIG_Air_Bersih/`

## Ringkasan Proyek & Studi Kasus

| Aspek | Keterangan | 
| ----- | ----- | 
| **Judul Proyek** | Pemetaan Jaringan Air Bersih di Kota Medan (Level Menengah) | 
| **Wilayah Studi** | Kota Medan, Sumatera Utara (UTM Zona 47N — `EPSG:32647`) | 
| **Fokus SDG** | **SDG 6** — Air Bersih dan Sanitasi Layak (*Clean Water and Sanitation*) | 
| **Studi Kasus** | PDAM Tirtanadi Medan mengelola jaringan air bersih pada wilayah dengan topografi bervariasi. Data posisi pipa lama berasal dari era 1990-an (**datum ID74**), sedangkan data baru menggunakan GPS (**datum WGS84**). | 
| **Tujuan Utama** | Merancang strategi integrasi data dengan datum yang konsisten (ID74 → WGS84 / SRGI2013), pemetaan ketinggian yang akurat (tinggi ortometrik $H$), serta visualisasi web SIG interaktif dan laporan evaluasi kualitas data. | 

> **Cakupan Eksekusi:** Dokumen ini **khusus proyek saja** (integrasi datum geodesi, pemetaan ketinggian, aplikasi SIG Web Leaflet, validasi kualitas data, laporan teknis, dan publikasi GitHub Pages). Kuis cepat maupun soal essay latihan tidak termasuk dalam cakupan pengerjaan agent.

## 1. Instruksi Orkestrasi Sub-Agent (Untuk AI Agent)

Dokumen ini dirancang untuk dieksekusi oleh **Main Agent (Orchestrator)** yang mendelegasikan pekerjaan ke beberapa **Sub-Agent** secara paralel dan berurutan sesuai dependensi file.

### Pembagian Peran Sub-Agent

| Sub-Agent | Fase | Ruang Lingkup & Tanggung Jawab | Output File Utama | 
| ----- | ----- | ----- | ----- | 
| **Main Agent (Orchestrator)** | Semua Fase | Menyiapkan struktur folder, mengunci kontrak skema GeoJSON & parameter transformasi, mendelegasikan tugas ke sub-agent, mengintegrasikan hasil, dan melakukan commit ke repositori | Struktur repo & integrasi akhir | 
| `subagent-geodesi-transformasi` | Fase 1 (Paralel) | Merancang & menulis skrip transformasi datum **ID74 (`EPSG:4238`) → WGS84 (`EPSG:4326`)** & proyeksi **UTM 47N (`EPSG:32647`)**, serta perhitungan tinggi ortometrik $H = h - N$ untuk koreksi elevasi pipa | `scripts/transform_datum.py` | 
| `subagent-data-spasial` | Fase 1 (Paralel) | Menyiapkan data GeoJSON jaringan pipa lama (1990-an/ID74), pipa baru (WGS84), titik infrastruktur PDAM Tirtanadi (IPA, reservoir, pompa, valve), serta data GCP & profil ketinggian | `data/pipa_id74_raw.geojson`, `data/pipa_wgs84_terintegrasi.geojson`, `data/titik_gcp_elevasi.csv` | 
| `subagent-frontend-sig` | Fase 1 (Paralel) | Membangun aplikasi peta Leaflet interaktif berpusat di Kota Medan dengan standar desain dari skill `ui-ux-pro-max-skill` & referensi demo `uupm.cc/demo/travel-tourism`: min. 2 basemap + *layer control* (pipa lama vs terintegrasi, infrastruktur, elevasi), *popup* atribut & elevasi, legenda, atribusi, *geolocation*, dan ukur panjang pipa | `index.html`, `css/style.css`, `js/app.js` | 
| `subagent-qa-geodesi` | Fase 2 (Setelah Fase 1) | Menghitung validasi akurasi transformasi datum terhadap GCP: `RMSE_x`, `RMSE_y`, `RMSE_2D`, `CE90` (horizontal), `RMSE_z` & `LE90` (vertikal/elevasi), analisis bias sistematis (\` | mean | 
| `subagent-dokumentasi-deploy` | Fase 3 (Setelah Fase 2) | Menyusun laporan strategi integrasi & uji kualitas (termasuk *Limitations* & rekomendasi operasional PDAM Tirtanadi), melengkapi `README.md` beserta metadata kualitas & tautan *live demo*, serta konfigurasi GitHub Pages | `docs/laporan-integrasi-sdg6.md`, `README.md` | 
| `subagent-verifikasi-rubrik` | Fase 3 (Final Gate) | Menguji responsivitas layar **375px**, memastikan 0 error *console*, mengecek kontras/atribusi, memverifikasi konsistensi angka antara web, `README.md`, dan laporan, serta memastikan tidak ada placeholder `[...]` tersisa | Laporan validasi & persetujuan rilis | 

### Alur Eksekusi & Aturan Handoff

1. **Fase 1 — Eksekusi Paralel:** Main Agent menjalankan `subagent-geodesi-transformasi`, `subagent-data-spasial`, dan `subagent-frontend-sig` secara paralel dengan kontrak skema properti GeoJSON yang disepakati (`id_pipa`, `nama_ruas`, `era_data`, `datum_asal`, `diameter_mm`, `material`, `elevasi_m`, `status`).

2. **Fase 2 — Transformasi & QA Geodesi:** Main Agent menjalankan skrip `scripts/transform_datum.py` pada data mentah ID74 untuk menghasilkan `data/pipa_wgs84_terintegrasi.geojson`, lalu menugaskan `subagent-qa-geodesi` menghitung akurasi horizontal (`RMSE_2D`, `CE90`), vertikal (`RMSE_z`, `LE90`), dan topologi jaringan.

3. **Fase 3 — Dokumentasi & Verifikasi Akhir:** Main Agent menjalankan `subagent-dokumentasi-deploy` untuk menulis `docs/laporan-integrasi-sdg6.md` dan `README.md`, lalu menutup dengan `subagent-verifikasi-rubrik` sebagai *quality gate* sebelum `git push`.

4. **Aturan Isolasi File:** Setiap sub-agent hanya menulis ke file miliknya agar tidak terjadi konflik penimpaan.

5. **Definition of Done (DoD):** Seluruh checklist Tahap 1 (integrasi geodesi & SIG Web) dan Tahap 2 (validasi akurasi horizontal, vertikal, topologi, dan laporan) terpenuhi, semua angka metrik konsisten, dan *live demo* berjalan bersih tanpa error.

## 2. Struktur Folder Repositori

```
sig-web-sdg6-medan/
├── index.html                           # Halaman utama peta jaringan air bersih Medan
├── css/
│   └── style.css                        # Styling responsif (uji layar 375px)
├── js/
│   └── app.js                           # Peta Leaflet, layer pipa/elevasi, interaksi
├── scripts/
│   └── transform_datum.py               # Skrip transformasi ID74 -> WGS84 & koreksi elevasi
├── data/
│   ├── pipa_id74_raw.geojson            # Data jaringan pipa era 1990-an (sebelum transformasi)
│   ├── pipa_wgs84_terintegrasi.geojson  # Data gabungan pipa lama + baru (konsisten WGS84)
│   ├── infrastruktur_pdam.geojson       # Titik IPA, reservoir, pompa, dan valve
│   └── titik_gcp_elevasi.csv            # Data GCP (dx, dy, dz) & undulasi geoid untuk QA
├── docs/
│   └── laporan-integrasi-sdg6.md        # Laporan strategi integrasi & hasil uji kualitas
└── README.md                            # Dokumentasi proyek, metadata kualitas, & live demo

```

## 3. Strategi Geodesi — Integrasi Datum & Pemetaan Ketinggian

### Checklist Tahap Geodesi & Integrasi Data

* \[ \] **G1 — Inventarisasi sistem referensi:** Identifikasi metadata peta pipa lama era 1990-an (**ID74 / GRS67, `EPSG:4238`**) dan survei GPS baru (**WGS84, `EPSG:4326`** / SRGI2013).

* \[ \] **G2 — Pengumpulan titik kontrol (GCP):** Siapkan titik sekutu (*common points*) yang teridentifikasi jelas di kedua datum (persimpangan jalan, *valve* utama, reservoir, atau titik kontrol BIG di Medan).

* \[ \] **G3 — Transformasi datum konsisten:** Lakukan transformasi 3-parameter (Molodensky) atau 7-parameter (Helmert / Bursa-Wolf) dari ID74 ke WGS84, lalu proyeksikan ke **UTM Zona 47N (`EPSG:32647`)** untuk perhitungan metrik panjang & jarak pipa.

* \[ \] **G4 — Integrasi & penyelarasan topologi pipa:** Gabungkan layer pipa lama (tertransformasi) dengan layer pipa baru, lalu perbaiki *gap*, *overshoot/undershoot*, dan duplikasi di titik sambungan (*junction*).

* \[ \] **G5 — Pemetaan ketinggian akurat (tinggi ortometrik):** Konversikan tinggi elipsoid hasil GPS ($h$) menjadi tinggi ortometrik ($H$) menggunakan model geoid ($N$, mis. EGM2008 / INAGEOID) dengan rumus:

  * $H = h - N$

  * Kalibrasi dengan data DEM resolusi tinggi / *leveling* (sipat datar) pada jalur pipa utama agar arah aliran gravitasi dan gradien tekanan air bersih terpetakan akurat.

### Template Skrip Transformasi (`scripts/transform_datum.py`)

```
import json
import math
from pathlib import Path
from pyproj import Transformer

# Transformasi ID74 (EPSG:4238) -> WGS84 (EPSG:4326) dan UTM Zona 47N (EPSG:32647)
to_wgs84 = Transformer.from_crs("EPSG:4238", "EPSG:4326", always_xy=True)
to_utm47n = Transformer.from_crs("EPSG:4326", "EPSG:32647", always_xy=True)

def transform_coords(coords):
    if isinstance(coords[0], (int, float)):
        lon, lat = to_wgs84.transform(coords[0], coords[1])
        return [round(lon, 6), round(lat, 6)]
    return [transform_coords(c) for c in coords]

def compute_orthometric_height(h_ellipsoid: float, geoid_undulation_n: float) -> float:
    """Konversi tinggi elipsoid GPS (h) ke tinggi ortometrik (H = h - N)."""
    return round(h_ellipsoid - geoid_undulation_n, 3)

def main():
    raw_path = Path("data/pipa_id74_raw.geojson")
    out_path = Path("data/pipa_wgs84_terintegrasi.geojson")
    geojson = json.loads(raw_path.read_text(encoding="utf-8"))

    for feat in geojson["features"]:
        feat["geometry"]["coordinates"] = transform_coords(feat["geometry"]["coordinates"])
        props = feat["properties"]
        props["datum_sekarang"] = "WGS84 (EPSG:4326)"
        if "h_elipsoid_m" in props and "undulasi_geoid_m" in props:
            props["elevasi_ortometrik_m"] = compute_orthometric_height(
                props["h_elipsoid_m"], props["undulasi_geoid_m"]
            )

    out_path.write_text(json.dumps(geojson, indent=2), encoding="utf-8")
    print(f"Transformasi selesai: {out_path}")

if __name__ == "__main__":
    main()

```

## 4. Implementasi SIG Web Interaktif (Leaflet)

### Referensi & Standar UI/UX

Gunakan referensi berikut sebagai acuan desain antarmuka (*layout*, tipografi, hierarki visual, *glass/card styling*, animasi mikro, dan responsivitas) saat membangun `index.html` dan `css/style.css`:

- **Skill UI/UX:** `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill`
- **Referensi Visual & Layout Demo:** `https://uupm.cc/demo/travel-tourism`

**Arahan Adaptasi untuk `subagent-frontend-sig`:**
- Terapkan kualitas tata letak editorial, *spacing* lega, kartu/panel overlay modern, dan kontras tipografi dari referensi demo di atas, lalu sesuaikan palet warna serta ikonografinya ke tema air bersih & geodesi (**SDG 6 — PDAM Tirtanadi Medan**).
- Pastikan peta Leaflet tetap menjadi fokus utama (*hero/canvas*) dengan panel kontrol, legenda, dan kartu ringkasan metrik (RMSE, CE90, LE90, elevasi) yang bersih serta responsif hingga lebar layar **375px**.

### Checklist Pembangunan Web SIG

* \[ \] **W1 — Inisialisasi peta Kota Medan:** Atur `center: [3.5952, 98.6722]` dan `zoom: 12` tanpa error di *console*.

* \[ \] **W2 — Basemap & *Layer Control*:** Sediakan minimal 2 basemap (OSM, CARTO Dark, Esri Satellite) serta layer tematik terpisah: **Pipa Terintegrasi (WGS84)**, **Pipa Lama (ID74 Raw — perbandingan pergeseran)**, **Infrastruktur PDAM**, dan **Titik Uji GCP / Elevasi**.

* \[ \] **W3 — *Popup* informatif & simbologi:** Bedakan warna/ketebalan garis pipa berdasarkan era/diameter atau zona elevasi; tampilkan atribut `nama_ruas`, `era_data`, `datum_asal`, `diameter_mm`, `elevasi_ortometrik_m`, dan `status`.

* \[ \] **W4 — Legenda & atribusi:** Cantumkan keterangan simbol pipa/elevasi serta atribusi basemap & sumber data.

* \[ \] **W5 — Interaksi tambahan:** Aktifkan *geolocation* ("Lokasi Saya"), alat ukur panjang pipa, dan filter era/status pipa.

* \[ \] **W6 — Uji responsif & aksesibilitas:** Uji pada lebar layar **375px**, pastikan kontras teks jelas dan 0 error *console*.

### Struktur Data GeoJSON Pipa (`data/pipa_wgs84_terintegrasi.geojson`)

```
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "id_pipa": "P-MDN-001",
        "nama_ruas": "Jaringan Transmisi Sunggal - Pusat Kota",
        "era_data": "1990-an (Tertransformasi)",
        "datum_asal": "ID74 (EPSG:4238)",
        "datum_sekarang": "WGS84 (EPSG:4326)",
        "diameter_mm": 300,
        "material": "Besi Tuang / HDPE",
        "elevasi_ortometrik_m": 24.5,
        "status": "Aktif"
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [98.6250, 3.5850],
          [98.6520, 3.5900],
          [98.6722, 3.5952]
        ]
      }
    }
  ]
}

```

### Template Kode Web (`index.html` & `js/app.js`)

**`index.html`**

```
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SIG Web SDG 6 — Jaringan Air Bersih PDAM Tirtanadi Medan</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <link rel="stylesheet" href="css/style.css" />
</head>
<body>
  <header class="topbar">
    <h1>Pemetaan Jaringan Air Bersih Kota Medan (SDG 6)</h1>
    <div class="controls">
      <button id="btnLocate">Lokasi Saya</button>
      <button id="btnMeasure">Ukur Panjang Pipa</button>
      <button id="btnReset">Bersihkan</button>
    </div>
  </header>

  <main>
    <div id="map" role="region" aria-label="Peta jaringan air bersih Kota Medan"></div>
    <aside class="legend" id="legend">
      <h2>Legenda Jaringan</h2>
      <ul>
        <li><span class="line cyan"></span> Pipa Terintegrasi (WGS84)</li>
        <li><span class="line amber"></span> Pipa Lama 1990-an (ID74 Raw)</li>
        <li><span class="dot green"></span> Infrastruktur PDAM (IPA/Reservoir)</li>
      </ul>
      <p class="source">Proyeksi analisis: UTM 47N (EPSG:32647) · SDG 6 Medan</p>
    </aside>
  </main>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="js/app.js"></script>
</body>
</html>

```

**`js/app.js`**

```
const map = L.map('map', { center: [3.5952, 98.6722], zoom: 12 });

const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const cartoDark = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
  maxZoom: 20, attribution: '&copy; CARTO'
});

const esriSat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
  maxZoom: 19, attribution: '&copy; Esri'
});

const pipaTerintegrasi = L.layerGroup().addTo(map);
const pipaId74Raw = L.layerGroup();
const infrastrukturLayer = L.layerGroup().addTo(map);

function bindPipaPopup(feature, layer) {
  const p = feature.properties;
  layer.bindPopup(
    `<h4>${p.nama_ruas}</h4>
     <p>ID: ${p.id_pipa}<br>
     Era: ${p.era_data}<br>
     Datum Asal: ${p.datum_asal}<br>
     Diameter: ${p.diameter_mm} mm (${p.material})<br>
     Elevasi Ortometrik (H): ${p.elevasi_ortometrik_m ?? '-'} m<br>
     Status: ${p.status}</p>`
  );
}

fetch('data/pipa_wgs84_terintegrasi.geojson')
  .then((r) => r.json())
  .then((g) => L.geoJSON(g, {
    style: { color: '#22d3ee', weight: 4 },
    onEachFeature: bindPipaPopup
  }).addTo(pipaTerintegrasi));

fetch('data/pipa_id74_raw.geojson')
  .then((r) => r.json())
  .then((g) => L.geoJSON(g, {
    style: { color: '#fbbf24', weight: 3, dashArray: '6 6' },
    onEachFeature: bindPipaPopup
  }).addTo(pipaId74Raw));

fetch('data/infrastruktur_pdam.geojson')
  .then((r) => r.json())
  .then((g) => L.geoJSON(g, {
    onEachFeature: (f, l) => {
      const p = f.properties;
      l.bindPopup(`<h4>${p.nama}</h4><p>Tipe: ${p.tipe}<br>Elevasi (H): ${p.elevasi_ortometrik_m} m</p>`);
    }
  }).addTo(infrastrukturLayer));

L.control.layers(
  { 'OpenStreetMap': osm, 'CARTO Dark': cartoDark, 'Esri Satellite': esriSat },
  {
    'Pipa Terintegrasi (WGS84)': pipaTerintegrasi,
    'Pipa 1990-an (ID74 Raw)': pipaId74Raw,
    'Infrastruktur PDAM': infrastrukturLayer
  },
  { position: 'topright' }
).addTo(map);

// Interaksi: Geolocation & Ukur Panjang Pipa
const userLayer = L.layerGroup().addTo(map);
let measureActive = false, pts = [], line = null;

document.getElementById('btnLocate').addEventListener('click', () => {
  map.locate({ setView: true, maxZoom: 15, timeout: 8000 });
});
map.on('locationfound', (e) => {
  L.marker(e.latlng).addTo(userLayer)
    .bindPopup(`Lokasi Anda (±${Math.round(e.accuracy)} m)`).openPopup();
});

document.getElementById('btnMeasure').addEventListener('click', () => {
  measureActive = !measureActive;
  pts = [];
  if (line) { map.removeLayer(line); line = null; }
});
map.on('click', (e) => {
  if (!measureActive) return;
  pts.push(e.latlng);
  if (!line) line = L.polyline([], { color: '#34d399', weight: 3 }).addTo(map);
  line.setLatLngs(pts);
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += pts[i - 1].distanceTo(pts[i]);
  const lbl = total >= 1000 ? `${(total / 1000).toFixed(2)} km` : `${total.toFixed(0)} m`;
  line.bindTooltip(`Panjang: ${lbl}`, { permanent: true }).openTooltip();
});

document.getElementById('btnReset').addEventListener('click', () => {
  userLayer.clearLayers();
  if (line) { map.removeLayer(line); line = null; }
  pts = []; measureActive = false;
});

```

## 5. Evaluasi Kualitas Data Geodesi & Jaringan Pipa

### Checklist Validasi Kualitas Data

* \[ \] **Q1 — Uji akurasi horizontal (pasca-transformasi ID74 → WGS84):** Hitung $\text{RMSE}_x$, $\text{RMSE}_y$, $\text{RMSE}_{2D}$, dan $\text{CE90} = 1{,}5175 \times \text{RMSE}_{2D}$ pada titik kontrol (GCP), lalu bandingkan dengan toleransi skala peta ($0{,}5\text{ mm} \times \text{skala}$).

* \[ \] **Q2 — Uji akurasi vertikal (ketinggian):** Hitung $\text{RMSE}_z = \sqrt{\frac{1}{n}\sum dz_i^2}$ dan $\text{LE90} = 1{,}6449 \times \text{RMSE}_z$ untuk memastikan ketelitian profil elevasi pipa.

* \[ \] **Q3 — Diagnosis bias sistematis vs error acak:** Cek rasio $\vert{}\text{mean}\vert{} / \text{RMSE}$ sebelum dan sesudah transformasi datum (bias sistematis harus turun drastis setelah transformasi ID74 → WGS84).

* \[ \] **Q4 — Konsistensi topologi jaringan pipa:** Verifikasi 0 *gap* sambungan, 0 *overshoot/undershoot*, dan 0 duplikasi segmen pipa.

* \[ \] **Q5 — Kelengkapan & audit 7 dimensi:** Hitung *completeness* atribut (≥ 95%) dan skor audit berbobot 7 dimensi (Akurasi 25%, Kelengkapan 20%, Konsistensi 15%, Validitas 15%, Presisi 10%, Ketepatan Waktu 10%, Keunikan 5%).

### Template Laporan Teknis (`docs/laporan-integrasi-sdg6.md`)

```
# Laporan Strategi Integrasi Data & Pemetaan Jaringan Air Bersih Kota Medan (SDG 6)

**Penyusun:** M. Fikri Ramadhan Sembiring (241712027)  
**Dosen Pengampu:** Dr. Syahriol Sitorus, M.IT

## 1. Latar Belakang & Kaitan SDG 6
- Permasalahan integrasi data pipa era 1990-an (datum ID74) dan data GPS baru (datum WGS84) pada PDAM Tirtanadi Medan.
- Peran akurasi posisi dan elevasi terhadap efisiensi distribusi air bersih, deteksi kebocoran, dan pemerataan layanan (SDG 6).

## 2. Strategi Integrasi Datum & Pemetaan Ketinggian
- **Transformasi Datum:** ID74 (`EPSG:4238`) → WGS84 (`EPSG:4326`) / SRGI2013 dengan proyeksi analisis UTM Zona 47N (`EPSG:32647`).
- **Pemetaan Ketinggian:** Konversi tinggi elipsoid GPS ($h$) ke tinggi ortometrik ($H = h - N$) menggunakan model geoid (EGM2008 / INAGEOID) dan verifikasi terhadap titik kontrol elevasi.
- **Integrasi Topologi:** Penyelarasan simpul sambungan (*junction*) antara pipa lama dan pipa baru.

## 3. Hasil Evaluasi Kualitas Data
### 3.1 Akurasi Horizontal (Sebelum vs Sesudah Transformasi Datum)
| Kondisi | RMSE_x (m) | RMSE_y (m) | RMSE_2D (m) | CE90 (m) | Rasio |mean|/RMSE |
| --- | --- | --- | --- | --- | --- |
| Sebelum Transformasi (ID74 vs WGS84) | [nilai] | [nilai] | [nilai] | [nilai] | [nilai] |
| Sesudah Transformasi (Konsisten WGS84) | [nilai] | [nilai] | [nilai] | [nilai] | [nilai] |

### 3.2 Akurasi Vertikal (Ketinggian Pipa)
- RMSE_z = [nilai] m
- LE90 = [nilai] m → Status: [Lulus / Perlu Perbaikan]

### 3.3 Topologi Jaringan & Audit 7 Dimensi
- Completeness atribut = [nilai]%
- Error topologi (gap / overshoot / duplikat) = [angka]
- Skor Audit 7 Dimensi = [nilai] / 100 ([Kategori])

## 4. Visualisasi Hasil
- Peta perbandingan pergeseran pipa sebelum dan sesudah transformasi datum.
- Grafik residual horizontal/vertikal dan profil ketinggian jalur pipa utama.

## 5. Limitations (Keterbatasan) & Rekomendasi Operasional
- **Keterbatasan:** [Catat ketidakpastian peta kertas 1990-an, resolusi model geoid, atau cakupan GCP]
- **Rekomendasi:** [Standarisasi SOP survei GPS RTK/geodetik di PDAM Tirtanadi, pembaruan berkala basis data spasial PostGIS/GeoJSON]

```

## 6. Template `README.md` & Publikasi GitHub Pages

### Template `README.md`

```
# Pemetaan Jaringan Air Bersih Kota Medan — SDG 6 (PDAM Tirtanadi)

Proyek SIG Web dan integrasi geodesi untuk menyatukan data jaringan pipa air bersih era 1990-an (datum ID74) dan data survei GPS baru (datum WGS84) beserta pemetaan ketinggian ortometrik di Kota Medan.

- **Live Demo:** https://fikriyuzaki.github.io/Projek_SIG_Air_Bersih/
- **Laporan Integrasi & Uji Kualitas:** `docs/laporan-integrasi-sdg6.md`
- **Penyusun:** M. Fikri Ramadhan Sembiring (241712027)
- **Dosen Pengampu:** Dr. Syahriol Sitorus, M.IT

## Fitur Utama
- Perbandingan layer pipa 1990-an (ID74 mentah) vs jaringan terintegrasi (WGS84) melalui *Layer Control*.
- Informasi atribut pipa & elevasi ortometrik ($H = h - N$) pada setiap *popup*.
- Skrip transformasi datum otomatis (`scripts/transform_datum.py`) dan evaluasi akurasi horizontal (RMSE, CE90) serta vertikal (RMSE_z, LE90).
- Tampilan responsif (diuji pada layar 375px) dengan fitur *geolocation* dan ukur panjang pipa.

```

### Langkah Publikasi ke GitHub Pages

1. Gunakan repositori publik di GitHub dengan nama `Projek_SIG_Air_Bersih` (`https://github.com/FikriYuzaki/Projek_SIG_Air_Bersih`).

2. Unggah seluruh file proyek dari terminal:

```
git init
git add .
git commit -m "Proyek SIG Web SDG 6 - Pemetaan Jaringan Air Bersih Medan"
git branch -M main
git remote add origin https://github.com/FikriYuzaki/Projek_SIG_Air_Bersih.git
git push -u origin main

```

3. Buka **Settings → Pages** di GitHub, pilih **Deploy from a branch** → branch `main` dan folder `/ (root)`, lalu klik **Save**.

4. Uji tautan `https://fikriyuzaki.github.io/Projek_SIG_Air_Bersih/` di desktop dan layar mobile (375px).