"""Skrip transformasi datum geodesi dan integrasi jaringan pipa air bersih.

Proyek: SIG Web SDG 6 — Pemetaan Jaringan Air Bersih PDAM Tirtanadi Kota Medan
Wilayah Studi: Kota Medan, Sumatera Utara (UTM Zona 47N / EPSG:32647)

Fungsi utama modul ini:
1. Mentransformasi koordinat jaringan pipa lama era 1990-an dari datum
   Indonesian Datum 1974 / GRS67 (EPSG:4238) ke WGS84 (EPSG:4326).
2. Memproyeksikan koordinat ke UTM Zona 47N (EPSG:32647) untuk menghitung
   pergeseran datum (dx, dy, dan pergeseran 2D dalam meter) serta panjang
   metrik ruas pipa secara akurat.
3. Mengonversi tinggi elipsoid GPS (h) menjadi tinggi ortometrik (H) terhadap
   geoid menggunakan rumus H = h - N, serta mengklasifikasikan zona elevasi.
4. Mengintegrasikan pipa lama tertransformasi dengan pipa baru hasil survei
   GPS WGS84, menerapkan penyelarasan simpul sambungan (junction snapping)
   dengan toleransi <= 0.5 m pada UTM 47N, memverifikasi keunikan `id_pipa`,
   dan menyimpan hasil ke `data/pipa_wgs84_terintegrasi.geojson`.
"""

from __future__ import annotations

import copy
import json
import math
from collections import Counter
from pathlib import Path
from typing import Any, Iterator, Sequence

from pyproj import Transformer

# =============================================================================
# Konstanta Proyek & Transformer Geodesi
# =============================================================================

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"

DEFAULT_RAW_ID74_PATH = DATA_DIR / "pipa_id74_raw.geojson"
DEFAULT_NEW_WGS84_PATH = DATA_DIR / "pipa_baru_wgs84.geojson"
DEFAULT_OUTPUT_PATH = DATA_DIR / "pipa_wgs84_terintegrasi.geojson"

CRS_ID74 = "EPSG:4238"
CRS_WGS84 = "EPSG:4326"
CRS_UTM47N = "EPSG:32647"

WGS84_PRECISION = 6
JUNCTION_SNAP_TOLERANCE_M = 0.5

# Transformasi ID74 (EPSG:4238 / GRS67) -> WGS84 (EPSG:4326)
TO_WGS84 = Transformer.from_crs(CRS_ID74, CRS_WGS84, always_xy=True)

# Proyeksi WGS84 (EPSG:4326) -> UTM Zona 47N (EPSG:32647) untuk perhitungan metrik
TO_UTM47N = Transformer.from_crs(CRS_WGS84, CRS_UTM47N, always_xy=True)


# =============================================================================
# Fungsi Geodesi, Proyeksi & Klasifikasi Elevasi
# =============================================================================


def compute_orthometric_height(
    h_ellipsoid: float,
    geoid_undulation_n: float,
) -> float:
    """Konversi tinggi elipsoid GPS (h) ke tinggi ortometrik (H = h - N).

    Args:
        h_ellipsoid: Tinggi elipsoid GPS dalam meter (h).
        geoid_undulation_n: Nilai undulasi geoid (EGM2008 / INAGEOID) dalam meter (N).

    Returns:
        Tinggi ortometrik (H) dalam meter, dibulatkan hingga 3 angka desimal.
    """
    return round(float(h_ellipsoid) - float(geoid_undulation_n), 3)


def compute_line_length_utm(coords_wgs84: Sequence[Any]) -> float:
    """Menghitung panjang total geometri garis (LineString/MultiLineString) dalam meter.

    Perhitungan dilakukan pada bidang proyeksi UTM Zona 47N (EPSG:32647)
    menggunakan jarak Euclidean antar simpul berurutan.

    Args:
        coords_wgs84: Daftar koordinat WGS84 `[lon, lat]` untuk LineString,
            atau daftar daftar koordinat untuk MultiLineString.

    Returns:
        Panjang total garis dalam meter, dibulatkan hingga 2 angka desimal.
    """
    if not coords_wgs84:
        return 0.0

    # Tangani kasus koordinat titik tunggal (bukan garis)
    if isinstance(coords_wgs84[0], (int, float)):
        return 0.0

    # Tangani MultiLineString (nested list of LineStrings)
    if isinstance(coords_wgs84[0][0], (list, tuple)):
        total_multi = sum(compute_line_length_utm(part) for part in coords_wgs84)
        return round(total_multi, 2)

    if len(coords_wgs84) < 2:
        return 0.0

    utm_points = [
        TO_UTM47N.transform(float(pt[0]), float(pt[1])) for pt in coords_wgs84
    ]
    total_length_m = 0.0
    for (x1, y1), (x2, y2) in zip(utm_points, utm_points[1:]):
        total_length_m += math.hypot(x2 - x1, y2 - y1)

    return round(total_length_m, 2)


def classify_elevation_zone(elev_m: float) -> str:
    """Mengklasifikasikan elevasi ortometrik (meter) ke zona topografi Kota Medan.

    Args:
        elev_m: Nilai elevasi ortometrik dalam meter di atas muka air laut/geoid.

    Returns:
        Label zona elevasi untuk analisis aliran gravitasi dan gradien tekanan.
    """
    elev = float(elev_m)
    if elev >= 25.0:
        return "Tinggi (Hulu / >25 m)"
    if elev >= 15.0:
        return "Menengah (15–25 m)"
    return "Rendah (Pesisir / <15 m)"


def _iter_xy_points(coords: Sequence[Any]) -> Iterator[tuple[float, float]]:
    """Menghasilkan seluruh pasangan koordinat (lon, lat) dari struktur GeoJSON."""
    if not coords:
        return
    if isinstance(coords[0], (int, float)):
        yield float(coords[0]), float(coords[1])
        return
    for item in coords:
        yield from _iter_xy_points(item)


def transform_coords_id74_to_wgs84(
    coords: Sequence[Any],
    precision: int | None = WGS84_PRECISION,
) -> list[Any]:
    """Mentransformasi koordinat GeoJSON secara rekursif dari ID74 ke WGS84.

    Args:
        coords: Koordinat mentah GeoJSON dalam datum ID74 (EPSG:4238).
        precision: Jumlah angka desimal pembulatan koordinat (default 6).
            Jika None, koordinat dikembalikan dengan presisi penuh.

    Returns:
        Struktur koordinat baru dalam datum WGS84 (EPSG:4326).
    """
    if not coords:
        return []
    if isinstance(coords[0], (int, float)):
        lon_wgs, lat_wgs = TO_WGS84.transform(float(coords[0]), float(coords[1]))
        if precision is not None:
            lon_wgs = round(lon_wgs, precision)
            lat_wgs = round(lat_wgs, precision)
        if len(coords) >= 3:
            return [lon_wgs, lat_wgs, coords[2]]
        return [lon_wgs, lat_wgs]
    return [transform_coords_id74_to_wgs84(c, precision=precision) for c in coords]


def compute_datum_shift_utm(
    coords_id74: Sequence[Any],
    coords_wgs84: Sequence[Any],
) -> dict[str, float]:
    """Menghitung rata-rata pergeseran datum (dx, dy, 2D) pada proyeksi UTM 47N.

    Pergeseran diukur antara koordinat mentah ID74 (jika diplot langsung tanpa
    transformasi pada peta WGS84) terhadap koordinat hasil transformasi WGS84.

    Args:
        coords_id74: Koordinat mentah fitur dalam ID74 (EPSG:4238).
        coords_wgs84: Koordinat fitur hasil transformasi WGS84 (EPSG:4326).

    Returns:
        Dictionary berisi `dx_m`, `dy_m`, dan `shift_2d_m` rata-rata dalam meter.
    """
    raw_pts = list(_iter_xy_points(coords_id74))
    wgs_pts = list(_iter_xy_points(coords_wgs84))

    if not raw_pts or len(raw_pts) != len(wgs_pts):
        return {"dx_m": 0.0, "dy_m": 0.0, "shift_2d_m": 0.0}

    dx_list: list[float] = []
    dy_list: list[float] = []
    shift_2d_list: list[float] = []

    for (lon_raw, lat_raw), (lon_wgs, lat_wgs) in zip(raw_pts, wgs_pts):
        x_raw, y_raw = TO_UTM47N.transform(lon_raw, lat_raw)
        x_wgs, y_wgs = TO_UTM47N.transform(lon_wgs, lat_wgs)
        dx = x_wgs - x_raw
        dy = y_wgs - y_raw
        dx_list.append(dx)
        dy_list.append(dy)
        shift_2d_list.append(math.hypot(dx, dy))

    count = len(shift_2d_list)
    return {
        "dx_m": round(sum(dx_list) / count, 3),
        "dy_m": round(sum(dy_list) / count, 3),
        "shift_2d_m": round(sum(shift_2d_list) / count, 2),
    }


# =============================================================================
# Pemrosesan Atribut, Penyelarasan Simpul (Junction Snapping) & Validasi
# =============================================================================


def _apply_elevation_properties(props: dict[str, Any]) -> None:
    """Memperbarui properti elevasi ortometrik dan klasifikasi zona elevasi."""
    undulasi = props.get("undulasi_geoid_m")

    if props.get("h_elipsoid_m") is not None and undulasi is not None:
        props["elevasi_ortometrik_m"] = compute_orthometric_height(
            float(props["h_elipsoid_m"]),
            float(undulasi),
        )

    if props.get("h_hulu_m") is not None and undulasi is not None:
        props["elevasi_hulu_m"] = compute_orthometric_height(
            float(props["h_hulu_m"]),
            float(undulasi),
        )

    if props.get("h_hilir_m") is not None and undulasi is not None:
        props["elevasi_hilir_m"] = compute_orthometric_height(
            float(props["h_hilir_m"]),
            float(undulasi),
        )

    elev_ref = props.get("elevasi_ortometrik_m")
    if elev_ref is None:
        elev_ref = props.get("elevasi_m")
    if elev_ref is not None:
        props["zona_elevasi"] = classify_elevation_zone(float(elev_ref))


def process_old_id74_features(
    raw_features: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, float]]]:
    """Mentransformasi seluruh fitur pipa lama ID74 ke WGS84 beserta atributnya.

    Args:
        raw_features: Daftar fitur GeoJSON pipa lama berdatum ID74.

    Returns:
        Tuple `(transformed_features, shift_records)` di mana `shift_records`
        menyimpan ringkasan pergeseran UTM (`dx_m`, `dy_m`, `shift_2d_m`) tiap fitur.
    """
    transformed_features: list[dict[str, Any]] = []
    shift_records: list[dict[str, float]] = []

    for raw_feat in raw_features:
        feat = copy.deepcopy(raw_feat)
        geom = feat.get("geometry") or {}
        raw_coords = geom.get("coordinates") or []

        # Hitung koordinat presisi penuh untuk akurasi perhitungan pergeseran datum
        wgs84_precise = transform_coords_id74_to_wgs84(raw_coords, precision=None)
        wgs84_rounded = transform_coords_id74_to_wgs84(
            raw_coords, precision=WGS84_PRECISION
        )
        shift_info = compute_datum_shift_utm(raw_coords, wgs84_precise)
        shift_records.append(shift_info)

        geom["coordinates"] = wgs84_rounded
        props = feat.setdefault("properties", {})

        props["era_data"] = "1990-an (Tertransformasi)"
        props["datum_sekarang"] = "WGS84 (EPSG:4326)"
        props["pergeseran_datum_m"] = shift_info["shift_2d_m"]

        _apply_elevation_properties(props)
        props["panjang_utm_m"] = compute_line_length_utm(wgs84_rounded)

        transformed_features.append(feat)

    return transformed_features, shift_records


def process_new_wgs84_features(
    new_features: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Menstandarkan atribut fitur pipa baru hasil survei GPS WGS84.

    Args:
        new_features: Daftar fitur GeoJSON pipa baru berdatum WGS84.

    Returns:
        Daftar fitur GeoJSON yang telah dilengkapi properti standar integrasi.
    """
    processed: list[dict[str, Any]] = []

    for raw_feat in new_features:
        feat = copy.deepcopy(raw_feat)
        geom = feat.get("geometry") or {}
        coords = geom.get("coordinates") or []
        props = feat.setdefault("properties", {})

        props["datum_sekarang"] = "WGS84 (EPSG:4326)"
        props["pergeseran_datum_m"] = 0.0

        _apply_elevation_properties(props)
        props["panjang_utm_m"] = compute_line_length_utm(coords)

        processed.append(feat)

    return processed


def _collect_reference_vertices(
    reference_features: list[dict[str, Any]],
) -> list[tuple[float, float, float, float]]:
    """Mengumpulkan simpul unik `(lon, lat, utm_x, utm_y)` dari fitur acuan GPS."""
    seen: set[tuple[float, float]] = set()
    ref_vertices: list[tuple[float, float, float, float]] = []

    for feat in reference_features:
        coords = (feat.get("geometry") or {}).get("coordinates") or []
        for lon, lat in _iter_xy_points(coords):
            key = (lon, lat)
            if key not in seen:
                seen.add(key)
                utm_x, utm_y = TO_UTM47N.transform(lon, lat)
                ref_vertices.append((lon, lat, utm_x, utm_y))

    return ref_vertices


def _snap_coordinate_tree(
    coords: Any,
    ref_vertices: list[tuple[float, float, float, float]],
    tolerance_m: float,
    snap_distances: list[float],
) -> tuple[Any, bool]:
    """Menyelaraskan simpul secara rekursif ke simpul acuan dalam toleransi meter."""
    if not coords:
        return coords, False

    if isinstance(coords[0], (int, float)):
        lon, lat = float(coords[0]), float(coords[1])
        utm_x, utm_y = TO_UTM47N.transform(lon, lat)

        best_dist = float("inf")
        best_lon_lat: tuple[float, float] | None = None

        for ref_lon, ref_lat, ref_x, ref_y in ref_vertices:
            dist = math.hypot(utm_x - ref_x, utm_y - ref_y)
            if dist <= tolerance_m and dist < best_dist:
                best_dist = dist
                best_lon_lat = (ref_lon, ref_lat)

        if best_lon_lat is not None and (lon != best_lon_lat[0] or lat != best_lon_lat[1]):
            snap_distances.append(best_dist)
            if len(coords) >= 3:
                return [best_lon_lat[0], best_lon_lat[1], coords[2]], True
            return [best_lon_lat[0], best_lon_lat[1]], True

        return coords, False

    modified_any = False
    new_coords = []
    for item in coords:
        snapped_item, item_modified = _snap_coordinate_tree(
            item, ref_vertices, tolerance_m, snap_distances
        )
        new_coords.append(snapped_item)
        modified_any = modified_any or item_modified

    return new_coords, modified_any


def snap_old_pipes_to_new_junctions(
    old_features: list[dict[str, Any]],
    new_features: list[dict[str, Any]],
    tolerance_m: float = JUNCTION_SNAP_TOLERANCE_M,
) -> dict[str, Any]:
    """Menyelaraskan simpul sambungan pipa lama ke simpul pipa baru (acuan GPS).

    Simpul pipa lama tertransformasi yang berjarak <= `tolerance_m` (diukur
    dalam UTM Zona 47N) terhadap simpul pipa baru akan disatukan persis ke
    koordinat simpul pipa baru untuk menghilangkan gap, overshoot, dan
    undershoot pada titik sambungan (junction). Panjang UTM fitur yang
    diselaraskan dihitung ulang agar tetap konsisten dengan geometri akhir.

    Args:
        old_features: Daftar fitur pipa lama tertransformasi (dimodifikasi in-place).
        new_features: Daftar fitur pipa baru WGS84 sebagai acuan GPS presisi.
        tolerance_m: Toleransi jarak penyelarasan dalam meter (default 0.5 m).

    Returns:
        Ringkasan statistik penyelarasan simpul.
    """
    if not old_features or not new_features:
        return {
            "snapped_vertices": 0,
            "snapped_features": 0,
            "max_snap_distance_m": 0.0,
        }

    ref_vertices = _collect_reference_vertices(new_features)
    if not ref_vertices:
        return {
            "snapped_vertices": 0,
            "snapped_features": 0,
            "max_snap_distance_m": 0.0,
        }

    snap_distances: list[float] = []
    snapped_features = 0

    for feat in old_features:
        geom = feat.get("geometry") or {}
        coords = geom.get("coordinates") or []
        snapped_coords, was_modified = _snap_coordinate_tree(
            coords, ref_vertices, tolerance_m, snap_distances
        )
        if was_modified:
            geom["coordinates"] = snapped_coords
            feat.setdefault("properties", {})["panjang_utm_m"] = (
                compute_line_length_utm(snapped_coords)
            )
            snapped_features += 1

    return {
        "snapped_vertices": len(snap_distances),
        "snapped_features": snapped_features,
        "max_snap_distance_m": round(max(snap_distances), 4) if snap_distances else 0.0,
    }


def validate_unique_pipe_ids(features: list[dict[str, Any]]) -> None:
    """Memverifikasi tidak terdapat duplikasi atribut `id_pipa` pada dataset gabungan.

    Args:
        features: Daftar fitur GeoJSON gabungan.

    Raises:
        ValueError: Jika ditemukan satu atau lebih nilai `id_pipa` yang duplikat.
    """
    pipe_ids = [
        str(feat.get("properties", {}).get("id_pipa")).strip()
        for feat in features
        if feat.get("properties", {}).get("id_pipa") is not None
    ]
    counts = Counter(pipe_ids)
    duplicates = sorted(pid for pid, count in counts.items() if count > 1)
    if duplicates:
        raise ValueError(
            f"Ditemukan duplikasi id_pipa pada hasil integrasi: {', '.join(duplicates)}"
        )


# =============================================================================
# Alur Utama Eksekusi
# =============================================================================


def main(
    raw_id74_path: Path = DEFAULT_RAW_ID74_PATH,
    new_wgs84_path: Path = DEFAULT_NEW_WGS84_PATH,
    output_path: Path = DEFAULT_OUTPUT_PATH,
) -> dict[str, Any]:
    """Menjalankan alur lengkap transformasi datum, koreksi elevasi, dan integrasi."""
    if not raw_id74_path.exists():
        raise FileNotFoundError(
            f"Berkas input pipa ID74 tidak ditemukan: {raw_id74_path}"
        )

    raw_geojson = json.loads(raw_id74_path.read_text(encoding="utf-8"))
    raw_features = raw_geojson.get("features", [])

    # 1. Transformasi pipa lama ID74 -> WGS84 + metrik UTM 47N + elevasi ortometrik
    old_features, shift_records = process_old_id74_features(raw_features)

    # 2. Muat dan standarkan pipa baru WGS84 jika berkas tersedia
    new_features: list[dict[str, Any]] = []
    if new_wgs84_path.exists():
        new_geojson = json.loads(new_wgs84_path.read_text(encoding="utf-8"))
        new_features = process_new_wgs84_features(new_geojson.get("features", []))

    # 3. Penyelarasan simpul sambungan (junction snapping <= 0.5 m di UTM 47N)
    snap_summary = snap_old_pipes_to_new_junctions(
        old_features,
        new_features,
        tolerance_m=JUNCTION_SNAP_TOLERANCE_M,
    )

    # 4. Gabungkan seluruh fitur & validasi keunikan id_pipa
    integrated_features = old_features + new_features
    validate_unique_pipe_ids(integrated_features)

    # 5. Hitung statistik ringkas untuk metadata GeoJSON & laporan stdout
    total_panjang_utm_m = round(
        sum(
            float(feat.get("properties", {}).get("panjang_utm_m", 0.0))
            for feat in integrated_features
        ),
        2,
    )
    if shift_records:
        mean_dx_m = round(
            sum(item["dx_m"] for item in shift_records) / len(shift_records), 3
        )
        mean_dy_m = round(
            sum(item["dy_m"] for item in shift_records) / len(shift_records), 3
        )
        mean_shift_m = round(
            sum(item["shift_2d_m"] for item in shift_records) / len(shift_records), 2
        )
    else:
        mean_dx_m = 0.0
        mean_dy_m = 0.0
        mean_shift_m = 0.0

    metadata = {
        "crs": "EPSG:4326 (WGS84)",
        "proyeksi_analisis": "EPSG:32647 (UTM Zona 47N)",
        "transformasi_datum": "EPSG:4238 (ID74 / GRS67) -> EPSG:4326 (WGS84)",
        "total_fitur": len(integrated_features),
        "jumlah_pipa_lama_tertransformasi": len(old_features),
        "jumlah_pipa_baru_wgs84": len(new_features),
        "total_panjang_utm_m": total_panjang_utm_m,
        "rata_rata_pergeseran_datum_m": mean_shift_m,
        "toleransi_snapping_m": JUNCTION_SNAP_TOLERANCE_M,
        "jumlah_simpul_diselaraskan": snap_summary["snapped_vertices"],
    }

    output_geojson: dict[str, Any] = {
        "type": "FeatureCollection",
        "metadata": metadata,
        "features": integrated_features,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(output_geojson, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    # Ringkasan distribusi zona elevasi
    zone_counts = Counter(
        feat.get("properties", {}).get("zona_elevasi", "Tidak Diketahui")
        for feat in integrated_features
    )

    # 6. Cetak ringkasan informatif ke stdout
    print("=" * 72)
    print("TRANSFORMASI DATUM & INTEGRASI JARINGAN PIPA PDAM TIRTANADI MEDAN")
    print("=" * 72)
    print(f"Input Pipa Lama (ID74)   : {raw_id74_path}")
    print(
        f"Input Pipa Baru (WGS84)  : {new_wgs84_path} "
        f"({'ditemukan' if new_wgs84_path.exists() else 'tidak ditemukan, dilewati'})"
    )
    print(f"Output Terintegrasi      : {output_path}")
    print("-" * 72)
    print(f"CRS Keluaran             : {metadata['crs']}")
    print(f"Proyeksi Analisis Metrik : {metadata['proyeksi_analisis']}")
    print(
        f"Jumlah Fitur             : {metadata['total_fitur']} "
        f"(Lama Tertransformasi: {metadata['jumlah_pipa_lama_tertransformasi']}, "
        f"Baru WGS84: {metadata['jumlah_pipa_baru_wgs84']})"
    )
    print(
        f"Total Panjang Jaringan   : {total_panjang_utm_m:,.2f} m "
        f"({total_panjang_utm_m / 1000.0:,.3f} km)"
    )
    print(
        f"Rata-rata Pergeseran ID74: {mean_shift_m:.2f} m "
        f"(dX = {mean_dx_m:+.3f} m, dY = {mean_dy_m:+.3f} m di UTM 47N)"
    )
    print(
        f"Penyelarasan Simpul      : {snap_summary['snapped_vertices']} simpul "
        f"pada {snap_summary['snapped_features']} fitur "
        f"(toleransi <= {JUNCTION_SNAP_TOLERANCE_M} m, "
        f"maks koreksi = {snap_summary['max_snap_distance_m']:.4f} m)"
    )
    print("Validasi id_pipa         : LOLOS (0 duplikat)")
    print("Distribusi Zona Elevasi  :")
    for zone_label, count in sorted(zone_counts.items()):
        print(f"  - {zone_label}: {count} ruas")
    print("=" * 72)

    return output_geojson


if __name__ == "__main__":
    main()
