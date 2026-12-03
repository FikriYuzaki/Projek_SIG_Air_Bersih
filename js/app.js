/* ==========================================================================
   SIG Web SDG 6 — Jaringan Air Bersih PDAM Tirtanadi Kota Medan
   Leaflet 1.9.4 Interactive GIS Application
   ========================================================================== */

(() => {
  'use strict';

  const MEDAN_CENTER = [3.5952, 98.6722];
  const MEDAN_DEFAULT_ZOOM = 12;
  const COMPARE_FALLBACK_COORD = [3.5915, 98.6465];

  const state = {
    pipesWgs84Raw: null,
    pipesId74Raw: null,
    infraRaw: null,
    gcpRows: [],
    qaMetrics: null,
    filterEra: 'all',
    filterStatus: 'all',
    symbologyMode: 'era',
    measureActive: false,
    measurePoints: [],
    measureLine: null,
    measureMarkers: [],
    compareActive: false,
    toastTimer: null,
    infraLayerIndex: new Map()
  };

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    if (value === null || value === undefined) return '-';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  }

  function formatNum(value, decimals = 2, suffix = '') {
    const num = toNumber(value);
    if (num === null) return '-';
    return `${num.toFixed(decimals)}${suffix ? ` ${suffix}` : ''}`;
  }

  function formatDistanceMeters(meters) {
    const val = toNumber(meters);
    if (val === null) return '-';
    if (val >= 1000) return `${(val / 1000).toFixed(2)} km`;
    return `${Math.round(val)} m`;
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  async function fetchJsonSafe(url) {
    try {
      const response = await fetch(url, { cache: 'no-cache' });
      if (!response.ok) return null;
      return await response.json();
    } catch {
      return null;
    }
  }

  async function fetchTextSafe(url) {
    try {
      const response = await fetch(url, { cache: 'no-cache' });
      if (!response.ok) return null;
      return await response.text();
    } catch {
      return null;
    }
  }

  function parseCsv(csvText) {
    if (!csvText || typeof csvText !== 'string') return [];
    const lines = csvText
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (lines.length < 2) return [];

    const parseLine = (line) => {
      const result = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i += 1;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseLine(lines[0]);
    const rows = [];
    for (let i = 1; i < lines.length; i += 1) {
      const values = parseLine(lines[i]);
      if (values.length === 0) continue;
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = values[idx] !== undefined ? values[idx] : '';
      });
      rows.push(obj);
    }
    return rows;
  }

  /* ------------------------------------------------------------------------
     Toast Notification (Non-blocking, Zero alert())
     ------------------------------------------------------------------------ */
  function showToast(message, variant = 'info', durationMs = 4500) {
    const toast = document.getElementById('mapToast');
    const toastText = document.getElementById('mapToastText');
    if (!toast || !toastText) return;

    toastText.textContent = message;
    toast.classList.remove('toast-warning', 'toast-success');
    if (variant === 'warning') toast.classList.add('toast-warning');
    if (variant === 'success') toast.classList.add('toast-success');
    toast.hidden = false;

    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    if (durationMs > 0) {
      state.toastTimer = window.setTimeout(() => {
        toast.hidden = true;
      }, durationMs);
    }
  }

  function hideToast() {
    const toast = document.getElementById('mapToast');
    if (toast) toast.hidden = true;
    if (state.toastTimer) {
      window.clearTimeout(state.toastTimer);
      state.toastTimer = null;
    }
  }

  /* ------------------------------------------------------------------------
     W1 & W2: Initialize Leaflet Map, 4 Basemaps & 4 Thematic Layers
     ------------------------------------------------------------------------ */
  const map = L.map('map', {
    center: MEDAN_CENTER,
    zoom: MEDAN_DEFAULT_ZOOM,
    zoomControl: false,
    preferCanvas: false
  });

  L.control.zoom({ position: 'topright' }).addTo(map);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

  const projectAttr = 'PDAM Tirtanadi Medan · UTM 47N (EPSG:32647) · SDG 6';

  const basemapOsm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: `&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors | ${projectAttr}`
  }).addTo(map);

  const basemapCartoLight = L.tileLayer(
    'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    {
      maxZoom: 20,
      subdomains: 'abcd',
      attribution: `&copy; OpenStreetMap contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a> | ${projectAttr}`
    }
  );

  const basemapCartoDark = L.tileLayer(
    'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    {
      maxZoom: 20,
      subdomains: 'abcd',
      attribution: `&copy; OpenStreetMap contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a> | ${projectAttr}`
    }
  );

  const basemapEsriSat = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19,
      attribution: `Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics | ${projectAttr}`
    }
  );

  // Thematic Overlay Layer Groups
  const pipaTerintegrasiGroup = L.layerGroup().addTo(map);
  const pipaId74RawGroup = L.layerGroup();
  const infrastrukturGroup = L.layerGroup().addTo(map);
  const gcpGroup = L.layerGroup();
  const userLocationGroup = L.layerGroup().addTo(map);
  const measureGroup = L.layerGroup().addTo(map);

  const layerControl = L.control
    .layers(
      {
        OpenStreetMap: basemapOsm,
        'CARTO Voyager (Terang)': basemapCartoLight,
        'CARTO Dark (Gelap)': basemapCartoDark,
        'Esri Satellite': basemapEsriSat
      },
      {
        'Pipa Terintegrasi (WGS84)': pipaTerintegrasiGroup,
        'Pipa 1990-an (ID74 Raw)': pipaId74RawGroup,
        'Infrastruktur PDAM Tirtanadi': infrastrukturGroup,
        'Titik Kontrol GCP & Elevasi': gcpGroup
      },
      { position: 'topright', collapsed: true }
    )
    .addTo(map);

  // Keep Compare button synced if user toggles ID74 Raw layer manually
  map.on('overlayadd', (e) => {
    if (e.layer === pipaId74RawGroup) {
      state.compareActive = true;
      updateCompareButtonUi();
    }
  });
  map.on('overlayremove', (e) => {
    if (e.layer === pipaId74RawGroup) {
      state.compareActive = false;
      updateCompareButtonUi();
    }
  });

  /* ------------------------------------------------------------------------
     W3: Dynamic Pipe Symbology, Highlight Hover & Modern Card Popups
     ------------------------------------------------------------------------ */
  function getPipeWeight(diameterMm) {
    const d = toNumber(diameterMm);
    if (d === null) return 4;
    if (d >= 400) return 6;
    if (d >= 250) return 4.6;
    return 3.2;
  }

  function getPipeStyle(feature) {
    const p = feature.properties || {};
    const weight = getPipeWeight(p.diameter_mm);

    if (state.symbologyMode === 'elevasi') {
      const elev = toNumber(p.elevasi_ortometrik_m);
      const zona = String(p.zona_elevasi || '').toLowerCase();
      let color = '#0284c7';
      if (zona.includes('tinggi') || zona.includes('hulu') || (elev !== null && elev > 25)) {
        color = '#059669';
      } else if (zona.includes('rendah') || zona.includes('hilir') || zona.includes('pesisir') || (elev !== null && elev < 15)) {
        color = '#7c3aed';
      }
      return { color, weight, opacity: 0.92, lineCap: 'round', lineJoin: 'round' };
    }

    if (state.symbologyMode === 'diameter') {
      const d = toNumber(p.diameter_mm) || 0;
      if (d >= 400) return { color: '#0369a1', weight: 6.4, opacity: 0.95, lineCap: 'round', lineJoin: 'round' };
      if (d >= 250) return { color: '#0891b2', weight: 4.5, opacity: 0.92, lineCap: 'round', lineJoin: 'round' };
      return { color: '#38bdf8', weight: 3.1, opacity: 0.92, lineCap: 'round', lineJoin: 'round' };
    }

    // Default: Berdasarkan Era Data
    const eraText = String(p.era_data || '').toLowerCase();
    const isNew = eraText.includes('2020') || eraText.includes('baru') || eraText.includes('gps');
    return {
      color: isNew ? '#06b6d4' : '#0284c7',
      weight,
      opacity: 0.92,
      lineCap: 'round',
      lineJoin: 'round'
    };
  }

  function getId74RawStyle(feature) {
    const p = feature.properties || {};
    return {
      color: '#d97706',
      weight: Math.max(3, getPipeWeight(p.diameter_mm) - 0.8),
      opacity: 0.9,
      dashArray: '8 7',
      lineCap: 'round'
    };
  }

  function getStatusBadgeClass(status) {
    const s = String(status || '').toLowerCase();
    if (s.includes('prioritas') || s.includes('rusak') || s.includes('ganti')) return 'popup-badge-rose';
    if (s.includes('rehab') || s.includes('raw') || s.includes('id74')) return 'popup-badge-amber';
    if (s.includes('uji')) return 'popup-badge';
    return 'popup-badge-emerald';
  }

  function buildPipePopupHtml(props, isRawId74 = false) {
    const p = props || {};
    const headClass = isRawId74 ? 'popup-head popup-head-amber' : 'popup-head';
    const eraBadgeClass = isRawId74 ? 'popup-badge popup-badge-amber' : 'popup-badge';
    const statusClass = getStatusBadgeClass(p.status);
    const panjangStr =
      p.panjang_utm_m !== undefined && p.panjang_utm_m !== null
        ? formatDistanceMeters(p.panjang_utm_m)
        : '-';
    const shiftStr =
      p.pergeseran_datum_m !== undefined && p.pergeseran_datum_m !== null
        ? formatNum(p.pergeseran_datum_m, 2, 'm')
        : isRawId74
          ? '~25 m (ID74 Raw)'
          : '0.00 m';

    return `
      <div class="popup-card">
        <div class="${headClass}">
          <div class="popup-badges">
            <span class="${eraBadgeClass}">${escapeHtml(p.era_data || (isRawId74 ? '1990-an (ID74 Raw)' : 'WGS84'))}</span>
            <span class="popup-badge ${statusClass}">${escapeHtml(p.status || 'Aktif')}</span>
          </div>
          <h4 class="popup-title">${escapeHtml(p.nama_ruas || 'Ruas Pipa PDAM')}</h4>
          <p class="popup-id">ID: ${escapeHtml(p.id_pipa || '-')} &middot; Kec. ${escapeHtml(p.kecamatan || 'Medan')}</p>
        </div>
        <div class="popup-grid">
          <div class="popup-field">
            <span class="popup-label">Datum Asal</span>
            <span class="popup-val">${escapeHtml(p.datum_asal || '-')}</span>
          </div>
          <div class="popup-field">
            <span class="popup-label">Datum Sekarang</span>
            <span class="popup-val">${escapeHtml(p.datum_sekarang || (isRawId74 ? 'ID74 (Belum Transformasi)' : 'WGS84 (EPSG:4326)'))}</span>
          </div>
          <div class="popup-field">
            <span class="popup-label">Diameter &amp; Material</span>
            <span class="popup-val">${escapeHtml(p.diameter_mm ?? '-')} mm &middot; ${escapeHtml(p.material || '-')}</span>
          </div>
          <div class="popup-field">
            <span class="popup-label">Elevasi Ortometrik (H)</span>
            <span class="popup-val">${formatNum(p.elevasi_ortometrik_m, 2, 'm')}</span>
          </div>
          <div class="popup-field">
            <span class="popup-label">Panjang (UTM 47N)</span>
            <span class="popup-val">${escapeHtml(panjangStr)}</span>
          </div>
          <div class="popup-field">
            <span class="popup-label">Pergeseran Datum</span>
            <span class="popup-val">${escapeHtml(shiftStr)}</span>
          </div>
          <div class="popup-field popup-field-full">
            <span class="popup-label">Zona Elevasi Topografi</span>
            <span class="popup-val">${escapeHtml(p.zona_elevasi || '-')}</span>
          </div>
        </div>
      </div>
    `;
  }

  function attachPipeInteractions(feature, layer, isRawId74 = false) {
    layer.bindPopup(buildPipePopupHtml(feature.properties, isRawId74), { maxWidth: 300 });

    layer.on('mouseover', () => {
      if (state.measureActive) return;
      const base = isRawId74 ? getId74RawStyle(feature) : getPipeStyle(feature);
      layer.setStyle({
        weight: base.weight + 2.4,
        opacity: 1
      });
      if (typeof layer.bringToFront === 'function') layer.bringToFront();
    });

    layer.on('mouseout', () => {
      const base = isRawId74 ? getId74RawStyle(feature) : getPipeStyle(feature);
      layer.setStyle(base);
    });

    layer.on('click', (e) => {
      if (state.measureActive) {
        L.DomEvent.stopPropagation(e);
        layer.closePopup();
        addMeasurePoint(e.latlng);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Infrastructure Custom Colored SVG Markers & Popups
     ------------------------------------------------------------------------ */
  function getInfraMeta(tipe) {
    const t = String(tipe || '').toLowerCase();
    if (t.includes('ipa') || t.includes('pengolahan')) {
      return {
        color: '#0284c7',
        dotClass: 'dot-ipa',
        svg: '<svg viewBox="0 0 20 20" fill="none"><path d="M10 3C10 3 5 8.5 5 12.2a5 5 0 0 0 10 0C15 8.5 10 3 10 3Z" fill="currentColor"/></svg>'
      };
    }
    if (t.includes('reservoir')) {
      return {
        color: '#0891b2',
        dotClass: 'dot-reservoir',
        svg: '<svg viewBox="0 0 20 20" fill="none"><rect x="4" y="6" width="12" height="9" rx="2" stroke="currentColor" stroke-width="2"/><path d="M4 10h12" stroke="currentColor" stroke-width="1.8"/></svg>'
      };
    }
    if (t.includes('pompa') || t.includes('booster')) {
      return {
        color: '#059669',
        dotClass: 'dot-pompa',
        svg: '<svg viewBox="0 0 20 20" fill="none"><path d="M11 2.5L5.5 11h4.2L9 17.5 14.5 9h-4.2L11 2.5Z" fill="currentColor"/></svg>'
      };
    }
    if (t.includes('valve') || t.includes('katup')) {
      return {
        color: '#4f46e5',
        dotClass: 'dot-valve',
        svg: '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="4.5" stroke="currentColor" stroke-width="2"/><path d="M10 3.5v13M3.5 10h13" stroke="currentColor" stroke-width="1.8"/></svg>'
      };
    }
    if (t.includes('menara')) {
      return {
        color: '#0d9488',
        dotClass: 'dot-menara',
        svg: '<svg viewBox="0 0 20 20" fill="none"><path d="M6 5h8v4H6V5ZM7.5 9l-1.5 7M12.5 9l1.5 7M7 13h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
      };
    }
    return {
      color: '#0284c7',
      dotClass: 'dot-ipa',
      svg: '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="4.5" fill="currentColor"/></svg>'
    };
  }

  function createInfraIcon(tipe) {
    const meta = getInfraMeta(tipe);
    return L.divIcon({
      className: 'custom-marker-wrap',
      html: `<div class="infra-marker" style="background:${meta.color};">${meta.svg}</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 29],
      popupAnchor: [0, -28]
    });
  }

  function buildInfraPopupHtml(props) {
    const p = props || {};
    const statusClass = getStatusBadgeClass(p.status);
    return `
      <div class="popup-card">
        <div class="popup-head popup-head-emerald">
          <div class="popup-badges">
            <span class="popup-badge">${escapeHtml(p.tipe || 'Infrastruktur PDAM')}</span>
            <span class="popup-badge ${statusClass}">${escapeHtml(p.status || 'Beroperasi')}</span>
          </div>
          <h4 class="popup-title">${escapeHtml(p.nama || 'Infrastruktur PDAM')}</h4>
          <p class="popup-id">ID: ${escapeHtml(p.id_infra || '-')} &middot; Kec. ${escapeHtml(p.kecamatan || 'Medan')}</p>
        </div>
        <div class="popup-grid">
          <div class="popup-field popup-field-full">
            <span class="popup-label">Kapasitas / Fungsi</span>
            <span class="popup-val">${escapeHtml(p.kapasitas || '-')}</span>
          </div>
          <div class="popup-field">
            <span class="popup-label">Tinggi Elipsoid (h)</span>
            <span class="popup-val">${formatNum(p.h_elipsoid_m, 2, 'm')}</span>
          </div>
          <div class="popup-field">
            <span class="popup-label">Undulasi Geoid (N)</span>
            <span class="popup-val">${formatNum(p.undulasi_geoid_m, 2, 'm')}</span>
          </div>
          <div class="popup-field popup-field-full">
            <span class="popup-label">Elevasi Ortometrik (H = h &minus; N)</span>
            <span class="popup-val">${formatNum(p.elevasi_ortometrik_m, 2, 'm dpl')}</span>
          </div>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     GCP CSV Layer (ID74 vs WGS84 Position Shift & Orthometric H = h - N)
     ------------------------------------------------------------------------ */
  function createGcpIcon() {
    return L.divIcon({
      className: 'custom-marker-wrap',
      html: '<div class="gcp-marker" aria-hidden="true"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
      popupAnchor: [0, -10]
    });
  }

  function renderGcpLayer(rows) {
    gcpGroup.clearLayers();
    if (!Array.isArray(rows) || rows.length === 0) return;

    rows.forEach((row) => {
      const latWgs = toNumber(row.lat_wgs84_ref);
      const lonWgs = toNumber(row.lon_wgs84_ref);
      const latId74 = toNumber(row.lat_id74);
      const lonId74 = toNumber(row.lon_id74);
      if (latWgs === null || lonWgs === null) return;

      const hEllip = toNumber(row.h_elipsoid_gps_m);
      const geoidN = toNumber(row.undulasi_geoid_n_m);
      const hRef = toNumber(row.H_ortometrik_leveling_m);
      const hCalc = hEllip !== null && geoidN !== null ? hEllip - geoidN : null;
      const dz = hCalc !== null && hRef !== null ? hCalc - hRef : null;

      const xRaw = toNumber(row.x_utm_id74_raw);
      const yRaw = toNumber(row.y_utm_id74_raw);
      const xRef = toNumber(row.x_utm_wgs84_ref);
      const yRef = toNumber(row.y_utm_wgs84_ref);
      let shift2d = null;
      if (xRaw !== null && yRaw !== null && xRef !== null && yRef !== null) {
        shift2d = Math.hypot(xRef - xRaw, yRef - yRaw);
      }

      // Draw subtle vector from ID74 raw position to WGS84 ref position
      if (latId74 !== null && lonId74 !== null) {
        L.polyline(
          [
            [latId74, lonId74],
            [latWgs, lonWgs]
          ],
          {
            color: '#d97706',
            weight: 2,
            dashArray: '4 4',
            opacity: 0.85
          }
        ).addTo(gcpGroup);

        L.circleMarker([latId74, lonId74], {
          radius: 4,
          color: '#b45309',
          fillColor: '#fbbf24',
          fillOpacity: 0.9,
          weight: 1.5
        })
          .bindTooltip(`${row.id_gcp || 'GCP'} (Posisi ID74 Raw)`, { direction: 'top' })
          .addTo(gcpGroup);
      }

      const popupHtml = `
        <div class="popup-card">
          <div class="popup-head popup-head-gcp">
            <div class="popup-badges">
              <span class="popup-badge popup-badge-rose">Titik Kontrol GCP</span>
              <span class="popup-badge">${escapeHtml(row.id_gcp || '-')}</span>
            </div>
            <h4 class="popup-title">${escapeHtml(row.nama_lokasi || 'Titik Kontrol Medan')}</h4>
            <p class="popup-id">Kec. ${escapeHtml(row.kecamatan || 'Medan')}</p>
          </div>
          <div class="popup-grid">
            <div class="popup-field">
              <span class="popup-label">Tinggi Elipsoid (h)</span>
              <span class="popup-val">${formatNum(hEllip, 3, 'm')}</span>
            </div>
            <div class="popup-field">
              <span class="popup-label">Undulasi Geoid (N)</span>
              <span class="popup-val">${formatNum(geoidN, 3, 'm')}</span>
            </div>
            <div class="popup-field">
              <span class="popup-label">H Hitung (h &minus; N)</span>
              <span class="popup-val">${formatNum(hCalc, 3, 'm')}</span>
            </div>
            <div class="popup-field">
              <span class="popup-label">H Leveling Ref</span>
              <span class="popup-val">${formatNum(hRef, 3, 'm')}</span>
            </div>
            <div class="popup-field">
              <span class="popup-label">Selisih (H<sub>calc</sub> &minus; H<sub>ref</sub>)</span>
              <span class="popup-val">${dz !== null ? `${dz >= 0 ? '+' : ''}${dz.toFixed(3)} m` : '-'}</span>
            </div>
            <div class="popup-field">
              <span class="popup-label">Pergeseran ID74 &rarr; WGS84</span>
              <span class="popup-val">${shift2d !== null ? `${shift2d.toFixed(2)} m` : '-'}</span>
            </div>
          </div>
        </div>
      `;

      const marker = L.marker([latWgs, lonWgs], { icon: createGcpIcon() });
      marker.bindPopup(popupHtml, { maxWidth: 300 });
      marker.on('click', (e) => {
        if (state.measureActive) {
          L.DomEvent.stopPropagation(e);
          marker.closePopup();
          addMeasurePoint(e.latlng);
        }
      });
      marker.addTo(gcpGroup);
    });
  }

  /* ------------------------------------------------------------------------
     Filtering, Pipe Rendering & Dynamic Legend Sync
     ------------------------------------------------------------------------ */
  function matchesFilters(props) {
    const p = props || {};
    const eraStr = String(p.era_data || '').toLowerCase();
    const statusStr = String(p.status || '').toLowerCase();

    if (state.filterEra === '1990') {
      if (!eraStr.includes('1990') && !eraStr.includes('lama') && !eraStr.includes('tertransformasi')) {
        return false;
      }
    } else if (state.filterEra === '2020') {
      if (!eraStr.includes('2020') && !eraStr.includes('baru') && !eraStr.includes('gps')) {
        return false;
      }
    }

    if (state.filterStatus !== 'all') {
      if (!statusStr.includes(state.filterStatus.toLowerCase())) {
        return false;
      }
    }

    return true;
  }

  function renderWgs84Pipes() {
    pipaTerintegrasiGroup.clearLayers();
    if (!state.pipesWgs84Raw || !Array.isArray(state.pipesWgs84Raw.features)) {
      setText('pipeCountBadge', '0 ruas');
      return;
    }

    const total = state.pipesWgs84Raw.features.length;
    const filteredFeatures = state.pipesWgs84Raw.features.filter((f) => matchesFilters(f.properties));

    L.geoJSON(
      { type: 'FeatureCollection', features: filteredFeatures },
      {
        style: (feature) => getPipeStyle(feature),
        onEachFeature: (feature, layer) => attachPipeInteractions(feature, layer, false)
      }
    ).addTo(pipaTerintegrasiGroup);

    setText('pipeCountBadge', `${filteredFeatures.length} / ${total} ruas`);
    updateDynamicLegend();
  }

  function renderId74RawPipes() {
    pipaId74RawGroup.clearLayers();
    if (!state.pipesId74Raw || !Array.isArray(state.pipesId74Raw.features)) return;

    L.geoJSON(state.pipesId74Raw, {
      style: (feature) => getId74RawStyle(feature),
      onEachFeature: (feature, layer) => attachPipeInteractions(feature, layer, true)
    }).addTo(pipaId74RawGroup);
  }

  function renderInfrastructureLayer() {
    infrastrukturGroup.clearLayers();
    state.infraLayerIndex.clear();
    if (!state.infraRaw || !Array.isArray(state.infraRaw.features)) return;

    L.geoJSON(state.infraRaw, {
      pointToLayer: (feature, latlng) => {
        const tipe = feature.properties ? feature.properties.tipe : '';
        return L.marker(latlng, { icon: createInfraIcon(tipe) });
      },
      onEachFeature: (feature, layer) => {
        const p = feature.properties || {};
        layer.bindPopup(buildInfraPopupHtml(p), { maxWidth: 300 });
        layer.on('click', (e) => {
          if (state.measureActive) {
            L.DomEvent.stopPropagation(e);
            layer.closePopup();
            addMeasurePoint(e.latlng);
          }
        });
        const key = p.id_infra || p.nama;
        if (key) state.infraLayerIndex.set(key, layer);
      }
    }).addTo(infrastrukturGroup);

    renderElevationProfileAndQuickList();
  }

  function updateDynamicLegend() {
    const titleEl = document.getElementById('legendPipeTitle');
    const listEl = document.getElementById('legendPipeList');
    if (!titleEl || !listEl) return;

    if (state.symbologyMode === 'elevasi') {
      titleEl.textContent = 'Jaringan Pipa WGS84 (Zona Elevasi H)';
      listEl.innerHTML = `
        <li><span class="legend-line line-emerald" aria-hidden="true"></span><span>Zona Tinggi / Hulu (&gt; 25 m dpl)</span></li>
        <li><span class="legend-line line-blue" aria-hidden="true"></span><span>Zona Menengah (15&ndash;25 m dpl)</span></li>
        <li><span class="legend-line line-violet" aria-hidden="true"></span><span>Zona Rendah / Pesisir (&lt; 15 m dpl)</span></li>
      `;
    } else if (state.symbologyMode === 'diameter') {
      titleEl.textContent = 'Jaringan Pipa WGS84 (Diameter Pipa)';
      listEl.innerHTML = `
        <li><span class="legend-line line-deep" aria-hidden="true"></span><span>Transmisi Utama (&ge; 400 mm)</span></li>
        <li><span class="legend-line line-cyan" aria-hidden="true"></span><span>Distribusi Primer (250&ndash;399 mm)</span></li>
        <li><span class="legend-line line-sky" aria-hidden="true"></span><span>Distribusi Sekunder (&lt; 250 mm)</span></li>
      `;
    } else {
      titleEl.textContent = 'Jaringan Pipa WGS84 (Berdasarkan Era)';
      listEl.innerHTML = `
        <li><span class="legend-line line-blue" aria-hidden="true"></span><span>Pipa 1990-an (Tertransformasi WGS84)</span></li>
        <li><span class="legend-line line-cyan" aria-hidden="true"></span><span>Pipa 2020-an (Survei GPS WGS84)</span></li>
      `;
    }
  }

  /* ------------------------------------------------------------------------
     Elevation Profile Panel & Editorial Bar Chart
     ------------------------------------------------------------------------ */
  function renderElevationProfileAndQuickList() {
    const quickList = document.getElementById('infraQuickList');
    const chartContainer = document.getElementById('elevationChart');

    const features =
      state.infraRaw && Array.isArray(state.infraRaw.features) ? state.infraRaw.features : [];

    if (features.length === 0) {
      if (quickList) quickList.innerHTML = '<li class="infra-empty">Data infrastruktur belum tersedia.</li>';
      if (chartContainer) chartContainer.innerHTML = '<p class="chart-loading">Data elevasi belum tersedia.</p>';
      return;
    }

    const items = features
      .map((f) => {
        const p = f.properties || {};
        const coords = f.geometry && Array.isArray(f.geometry.coordinates) ? f.geometry.coordinates : null;
        return {
          key: p.id_infra || p.nama,
          nama: p.nama || 'Infrastruktur PDAM',
          tipe: p.tipe || 'Fasilitas',
          kecamatan: p.kecamatan || 'Medan',
          elev: toNumber(p.elevasi_ortometrik_m) ?? 0,
          latlng: coords ? [coords[1], coords[0]] : null
        };
      })
      .sort((a, b) => b.elev - a.elev);

    const maxElev = Math.max(...items.map((i) => i.elev), 1);
    const minElev = Math.min(...items.map((i) => i.elev));

    // Update min/max if qa_metrics hasn't already provided network min/max
    const elevMaxEl = document.getElementById('elevMax');
    const elevMinEl = document.getElementById('elevMin');
    if (elevMaxEl && (elevMaxEl.textContent === 'Memuat...' || !state.qaMetrics)) {
      elevMaxEl.textContent = `${maxElev.toFixed(1)} m`;
    }
    if (elevMinEl && (elevMinEl.textContent === 'Memuat...' || !state.qaMetrics)) {
      elevMinEl.textContent = `${minElev.toFixed(1)} m`;
    }

    if (quickList) {
      quickList.innerHTML = '';
      items.slice(0, 8).forEach((item) => {
        const meta = getInfraMeta(item.tipe);
        const pct = Math.max(8, Math.round((item.elev / maxElev) * 100));
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'infra-item-btn';
        btn.innerHTML = `
          <div class="infra-item-top">
            <span class="infra-item-name">
              <span class="legend-dot ${meta.dotClass}" aria-hidden="true"></span>
              <span>${escapeHtml(item.nama)}</span>
            </span>
            <span class="infra-item-elev">${item.elev.toFixed(1)} m</span>
          </div>
          <div class="infra-mini-bar" aria-hidden="true">
            <div class="infra-mini-fill" style="width:${pct}%"></div>
          </div>
        `;
        btn.addEventListener('click', () => {
          if (!item.latlng) return;
          if (!map.hasLayer(infrastrukturGroup)) map.addLayer(infrastrukturGroup);
          map.flyTo(item.latlng, 15, { duration: 1.0 });
          const targetLayer = state.infraLayerIndex.get(item.key);
          if (targetLayer) {
            window.setTimeout(() => targetLayer.openPopup(), 450);
          }
          closeMobileDrawer();
        });
        li.appendChild(btn);
        quickList.appendChild(li);
      });
    }

    if (chartContainer) {
      chartContainer.innerHTML = items
        .map((item) => {
          const pct = Math.max(6, Math.round((item.elev / maxElev) * 100));
          const barColor =
            item.elev > 25
              ? 'linear-gradient(90deg, #10b981, #059669)'
              : item.elev >= 15
                ? 'linear-gradient(90deg, #06b6d4, #0284c7)'
                : 'linear-gradient(90deg, #818cf8, #7c3aed)';
          return `
            <div class="chart-row">
              <div class="chart-row-label">
                <span class="chart-row-name">${escapeHtml(item.nama)}</span>
                <span class="chart-row-meta">${escapeHtml(item.tipe)} &middot; Kec. ${escapeHtml(item.kecamatan)}</span>
              </div>
              <div class="chart-bar-track" role="presentation">
                <div class="chart-bar-fill" style="width:${pct}%; background:${barColor};"></div>
              </div>
              <span class="chart-row-val">${item.elev.toFixed(2)} m</span>
            </div>
          `;
        })
        .join('');
    }
  }

  /* ------------------------------------------------------------------------
     Dynamic QA Metrics Binding (data/qa_metrics.json)
     ------------------------------------------------------------------------ */
  function applyQaMetrics(qa) {
    if (!qa || typeof qa !== 'object') {
      applyFallbackMetricsFromGeoJson();
      return;
    }

    state.qaMetrics = qa;
    const hBefore = qa.horizontal && qa.horizontal.sebelum ? qa.horizontal.sebelum : {};
    const hAfter = qa.horizontal && qa.horizontal.sesudah ? qa.horizontal.sesudah : {};
    const vert = qa.vertikal || {};
    const topo = qa.topologi || {};
    const audit = qa.audit || {};
    const net = qa.jaringan || {};

    // Mini KPI Cards
    setText('kpiCe90', formatNum(hAfter.ce90_m, 2, 'm'));
    setText(
      'kpiCe90Sub',
      hAfter.toleransi_skala_2500_m
        ? `Tol. ${formatNum(hAfter.toleransi_skala_2500_m, 2, 'm')} · ${hAfter.status || 'Lulus'}`
        : `Status: ${hAfter.status || 'Lulus'}`
    );

    setText('kpiLe90', formatNum(vert.le90_m, 2, 'm'));
    setText('kpiLe90Sub', `RMSEz ${formatNum(vert.rmse_z_m, 3, 'm')} · ${vert.status || 'Lulus'}`);

    const shiftVal =
      toNumber(net.rata_pergeseran_m) !== null ? net.rata_pergeseran_m : hBefore.rmse_2d_m;
    setText('kpiShift', formatNum(shiftVal, 2, 'm'));
    setText('kpiShiftSub', `Bias: ${formatNum(hBefore.bias_ratio, 2)} → ${formatNum(hAfter.bias_ratio, 2)}`);

    const auditScore = toNumber(audit.skor_7_dimensi);
    setText('kpiAudit', auditScore !== null ? `${auditScore.toFixed(2)}/100` : '-');
    setText('kpiAuditSub', `${audit.kategori || 'Tervalidasi'} · ${formatNum(audit.completeness_pct, 0, '%')}`);

    // Status Badges
    const isPass =
      String(hAfter.status || '').toLowerCase().includes('lulus') &&
      String(vert.status || '').toLowerCase().includes('lulus');

    ['qaOverallBadge', 'tableStatusBadge'].forEach((badgeId) => {
      const el = document.getElementById(badgeId);
      if (!el) return;
      el.classList.remove('status-neutral', 'status-pass', 'status-warn');
      el.classList.add(isPass ? 'status-pass' : 'status-warn');
      el.textContent = isPass ? 'Lulus Uji QA' : hAfter.status || 'Evaluasi';
    });

    // Elevation Min/Max from QA network summary
    if (toNumber(net.elevasi_max_m) !== null) {
      setText('elevMax', `${Number(net.elevasi_max_m).toFixed(1)} m`);
    }
    if (toNumber(net.elevasi_min_m) !== null) {
      setText('elevMin', `${Number(net.elevasi_min_m).toFixed(1)} m`);
    }

    // Comparison Table
    setText('qaBeforeRmseX', formatNum(hBefore.rmse_x_m, 3));
    setText('qaBeforeRmseY', formatNum(hBefore.rmse_y_m, 3));
    setText('qaBeforeRmse2d', formatNum(hBefore.rmse_2d_m, 3));
    setText('qaBeforeCe90', formatNum(hBefore.ce90_m, 3));
    setText('qaBeforeBias', formatNum(hBefore.bias_ratio, 3));

    setText('qaAfterRmseX', formatNum(hAfter.rmse_x_m, 3));
    setText('qaAfterRmseY', formatNum(hAfter.rmse_y_m, 3));
    setText('qaAfterRmse2d', formatNum(hAfter.rmse_2d_m, 3));
    setText('qaAfterCe90', formatNum(hAfter.ce90_m, 3));
    setText('qaAfterBias', formatNum(hAfter.bias_ratio, 3));

    // Secondary Summary Strip
    setText(
      'qaVertSummary',
      `RMSEz ${formatNum(vert.rmse_z_m, 3, 'm')} · LE90 ${formatNum(vert.le90_m, 3, 'm')} (${vert.status || 'Lulus'})`
    );
    setText(
      'qaTopoSummary',
      `${topo.gap ?? 0} gap · ${topo.overshoot_undershoot ?? 0} overshoot · ${topo.duplikat ?? 0} duplikat (${topo.status || 'Lulus'})`
    );
    setText(
      'qaNetSummary',
      `${net.total_ruas ?? '-'} ruas pipa · ${formatNum(net.total_panjang_km, 2, 'km')}`
    );
    setText(
      'qaTolSummary',
      `CE90 ${formatNum(hAfter.ce90_m, 2, 'm')} ≤ ${formatNum(hAfter.toleransi_skala_2500_m ?? 1.25, 2, 'm')}`
    );
  }

  function applyFallbackMetricsFromGeoJson() {
    const features =
      state.pipesWgs84Raw && Array.isArray(state.pipesWgs84Raw.features)
        ? state.pipesWgs84Raw.features
        : [];
    if (features.length > 0) {
      const shifts = features
        .map((f) => toNumber(f.properties && f.properties.pergeseran_datum_m))
        .filter((v) => v !== null && v > 0);
      const lengths = features
        .map((f) => toNumber(f.properties && f.properties.panjang_utm_m))
        .filter((v) => v !== null);
      const avgShift = shifts.length > 0 ? shifts.reduce((a, b) => a + b, 0) / shifts.length : null;
      const totalKm = lengths.reduce((a, b) => a + b, 0) / 1000;

      if (avgShift !== null) setText('kpiShift', `${avgShift.toFixed(2)} m`);
      setText('qaNetSummary', `${features.length} ruas pipa · ${totalKm.toFixed(2)} km`);
    }
    setText('qaTolSummary', 'Toleransi 1.25 m (Skala 1:2.500)');
  }

  /* ------------------------------------------------------------------------
     W5: Geolocation ("Lokasi Saya")
     ------------------------------------------------------------------------ */
  function handleLocateClick() {
    if (!navigator.geolocation) {
      showToast('Peramban Anda tidak mendukung fitur geolokasi.', 'warning');
      return;
    }
    showToast('Mencari posisi Anda saat ini...', 'info', 3000);
    map.locate({ setView: true, maxZoom: 15, timeout: 8000, enableHighAccuracy: true });
  }

  map.on('locationfound', (e) => {
    userLocationGroup.clearLayers();
    const radius = Math.max(15, Math.round(e.accuracy));

    L.circle(e.latlng, {
      radius,
      color: '#0284c7',
      fillColor: '#38bdf8',
      fillOpacity: 0.18,
      weight: 1.5
    }).addTo(userLocationGroup);

    L.circleMarker(e.latlng, {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#0284c7',
      fillOpacity: 1
    })
      .addTo(userLocationGroup)
      .bindPopup(
        `<div class="popup-card"><div class="popup-head"><h4 class="popup-title">Lokasi Anda Saat Ini</h4><p class="popup-id">Akurasi estimasi: &plusmn;${radius} m</p></div><div class="popup-grid"><div class="popup-field"><span class="popup-label">Lintang</span><span class="popup-val">${e.latlng.lat.toFixed(5)}&deg;</span></div><div class="popup-field"><span class="popup-label">Bujur</span><span class="popup-val">${e.latlng.lng.toFixed(5)}&deg;</span></div></div></div>`
      )
      .openPopup();

    showToast(`Lokasi ditemukan dengan akurasi ±${radius} meter.`, 'success');
  });

  map.on('locationerror', (e) => {
    let msg = 'Lokasi tidak dapat diakses saat ini. Anda tetap dapat menjelajahi peta Kota Medan.';
    if (e && e.code === 1) {
      msg = 'Izin lokasi ditolak. Aktifkan izin lokasi browser untuk menampilkan posisi Anda.';
    } else if (e && e.code === 3) {
      msg = 'Permintaan lokasi melebihi batas waktu (timeout). Silakan coba lagi.';
    }
    showToast(msg, 'warning', 5200);
  });

  /* ------------------------------------------------------------------------
     W5: Pipe Length Measurement Tool ("Ukur Panjang")
     ------------------------------------------------------------------------ */
  function clearMeasurement(keepModeActive = false) {
    measureGroup.clearLayers();
    state.measurePoints = [];
    state.measureLine = null;
    state.measureMarkers = [];
    if (!keepModeActive) {
      state.measureActive = false;
    }
    updateMeasureUi();
  }

  function computeMeasureDistance() {
    let total = 0;
    for (let i = 1; i < state.measurePoints.length; i += 1) {
      total += state.measurePoints[i - 1].distanceTo(state.measurePoints[i]);
    }
    return total;
  }

  function updateMeasureUi() {
    const btnMeasure = document.getElementById('btnMeasure');
    const measureHud = document.getElementById('measureHud');
    const mapEl = document.getElementById('map');

    if (btnMeasure) {
      btnMeasure.classList.toggle('is-active', state.measureActive);
      btnMeasure.setAttribute('aria-pressed', String(state.measureActive));
    }
    if (mapEl) {
      mapEl.classList.toggle('measure-cursor', state.measureActive);
    }
    if (measureHud) {
      measureHud.hidden = !state.measureActive;
    }

    const total = computeMeasureDistance();
    setText('measurePointsCount', `${state.measurePoints.length} titik`);
    setText('measureTotalDistance', formatDistanceMeters(total));
  }

  function renderMeasurementGeometry() {
    measureGroup.clearLayers();
    state.measureMarkers = [];
    state.measureLine = null;

    if (state.measurePoints.length === 0) {
      updateMeasureUi();
      return;
    }

    state.measurePoints.forEach((pt, idx) => {
      const m = L.marker(pt, {
        interactive: false,
        icon: L.divIcon({
          className: 'custom-marker-wrap',
          html: '<div class="measure-vertex"></div>',
          iconSize: [12, 12],
          iconAnchor: [6, 6]
        })
      }).addTo(measureGroup);
      state.measureMarkers.push(m);
      if (idx === 0 && state.measurePoints.length === 1) {
        m.bindTooltip('Titik awal ukur', { permanent: true, direction: 'top', offset: [0, -8] }).openTooltip();
      }
    });

    if (state.measurePoints.length >= 2) {
      const total = computeMeasureDistance();
      const label = formatDistanceMeters(total);
      state.measureLine = L.polyline(state.measurePoints, {
        color: '#059669',
        weight: 3.5,
        dashArray: '8 5',
        opacity: 0.95
      }).addTo(measureGroup);

      const lastMarker = state.measureMarkers[state.measureMarkers.length - 1];
      lastMarker
        .bindTooltip(`Total panjang: ${label}`, {
          permanent: true,
          direction: 'top',
          offset: [0, -10]
        })
        .openTooltip();
    }

    updateMeasureUi();
  }

  function addMeasurePoint(latlng) {
    state.measurePoints.push(latlng);
    renderMeasurementGeometry();
  }

  function toggleMeasureMode() {
    if (state.measureActive) {
      state.measureActive = false;
      updateMeasureUi();
      showToast('Mode ukur panjang dinonaktifkan.', 'info', 2500);
    } else {
      clearMeasurement(true);
      state.measureActive = true;
      updateMeasureUi();
      showToast('Mode ukur aktif: klik beberapa titik pada peta untuk mengukur panjang pipa.', 'success', 4200);
    }
  }

  map.on('click', (e) => {
    if (!state.measureActive) return;
    addMeasurePoint(e.latlng);
  });

  /* ------------------------------------------------------------------------
     W5: Compare ID74 vs WGS84 Corridor Action ("Bandingkan ID74")
     ------------------------------------------------------------------------ */
  function updateCompareButtonUi() {
    const btn = document.getElementById('btnCompareId74');
    if (!btn) return;
    btn.classList.toggle('is-active', state.compareActive);
    btn.setAttribute('aria-pressed', String(state.compareActive));
  }

  function findCompareCorridorLatLng() {
    const features =
      state.pipesWgs84Raw && Array.isArray(state.pipesWgs84Raw.features)
        ? state.pipesWgs84Raw.features
        : [];

    const match =
      features.find((f) => {
        const name = String((f.properties && f.properties.nama_ruas) || '').toLowerCase();
        return name.includes('gatot subroto') || name.includes('sunggal');
      }) ||
      features.find((f) =>
        String((f.properties && f.properties.era_data) || '').toLowerCase().includes('1990')
      );

    if (match && match.geometry && Array.isArray(match.geometry.coordinates)) {
      const coords =
        match.geometry.type === 'MultiLineString'
          ? match.geometry.coordinates[0]
          : match.geometry.coordinates;
      if (Array.isArray(coords) && coords.length > 0) {
        const mid = coords[Math.floor(coords.length / 2)];
        if (Array.isArray(mid) && mid.length >= 2) {
          return [mid[1], mid[0]];
        }
      }
    }
    return COMPARE_FALLBACK_COORD;
  }

  function handleCompareId74Click() {
    if (!state.compareActive) {
      if (!map.hasLayer(pipaTerintegrasiGroup)) map.addLayer(pipaTerintegrasiGroup);
      if (!map.hasLayer(pipaId74RawGroup)) map.addLayer(pipaId74RawGroup);
      state.compareActive = true;
      updateCompareButtonUi();

      const target = findCompareCorridorLatLng();
      map.flyTo(target, 16, { duration: 1.15 });
      closeMobileDrawer();
      showToast(
        'Perbandingan aktif: garis putus-putus amber (ID74 1990-an) vs garis biru (WGS84) menampilkan koreksi pergeseran ~25 m.',
        'info',
        5800
      );
    } else {
      if (map.hasLayer(pipaId74RawGroup)) map.removeLayer(pipaId74RawGroup);
      state.compareActive = false;
      updateCompareButtonUi();
      showToast('Layer perbandingan ID74 Raw disembunyikan.', 'info', 2800);
    }
  }

  /* ------------------------------------------------------------------------
     Reset All Interactive State ("Bersihkan")
     ------------------------------------------------------------------------ */
  function handleResetClick() {
    userLocationGroup.clearLayers();
    clearMeasurement(false);

    if (map.hasLayer(pipaId74RawGroup)) map.removeLayer(pipaId74RawGroup);
    state.compareActive = false;
    updateCompareButtonUi();

    state.filterEra = 'all';
    state.filterStatus = 'all';
    state.symbologyMode = 'era';

    const eraSelect = document.getElementById('filterEra');
    const statusSelect = document.getElementById('filterStatus');
    const symSelect = document.getElementById('symbologyMode');
    if (eraSelect) eraSelect.value = 'all';
    if (statusSelect) statusSelect.value = 'all';
    if (symSelect) symSelect.value = 'era';

    if (!map.hasLayer(pipaTerintegrasiGroup)) map.addLayer(pipaTerintegrasiGroup);
    if (!map.hasLayer(infrastrukturGroup)) map.addLayer(infrastrukturGroup);

    renderWgs84Pipes();
    map.closePopup();
    map.flyTo(MEDAN_CENTER, MEDAN_DEFAULT_ZOOM, { duration: 0.9 });
    showToast('Peta dan filter dikembalikan ke tampilan awal Kota Medan.', 'info', 3000);
  }

  /* ------------------------------------------------------------------------
     W6: Responsive Mobile Drawer, Desktop Panel Collapse & Legend Toggle
     ------------------------------------------------------------------------ */
  function openMobileDrawer() {
    const panel = document.getElementById('controlPanel');
    const backdrop = document.getElementById('panelBackdrop');
    const toggleBtn = document.getElementById('btnTogglePanel');
    if (panel) panel.classList.add('is-mobile-open');
    if (backdrop) backdrop.hidden = false;
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
  }

  function closeMobileDrawer() {
    const panel = document.getElementById('controlPanel');
    const backdrop = document.getElementById('panelBackdrop');
    const toggleBtn = document.getElementById('btnTogglePanel');
    if (panel) panel.classList.remove('is-mobile-open');
    if (backdrop) backdrop.hidden = true;
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
  }

  function setupResponsiveControls() {
    const btnTogglePanel = document.getElementById('btnTogglePanel');
    const btnCloseMobilePanel = document.getElementById('btnCloseMobilePanel');
    const panelBackdrop = document.getElementById('panelBackdrop');
    const btnCollapseDesktop = document.getElementById('btnCollapseDesktop');
    const btnExpandDesktop = document.getElementById('btnExpandDesktop');
    const controlPanel = document.getElementById('controlPanel');
    const mapLegend = document.getElementById('mapLegend');
    const btnToggleLegend = document.getElementById('btnToggleLegend');

    if (btnTogglePanel) {
      btnTogglePanel.addEventListener('click', () => {
        const isOpen = controlPanel && controlPanel.classList.contains('is-mobile-open');
        if (isOpen) closeMobileDrawer();
        else openMobileDrawer();
      });
    }
    if (btnCloseMobilePanel) btnCloseMobilePanel.addEventListener('click', closeMobileDrawer);
    if (panelBackdrop) panelBackdrop.addEventListener('click', closeMobileDrawer);

    if (btnCollapseDesktop && btnExpandDesktop && controlPanel) {
      btnCollapseDesktop.addEventListener('click', () => {
        controlPanel.classList.add('is-collapsed-desktop');
        btnCollapseDesktop.setAttribute('aria-expanded', 'false');
        btnExpandDesktop.hidden = false;
        btnExpandDesktop.setAttribute('aria-expanded', 'false');
      });

      btnExpandDesktop.addEventListener('click', () => {
        controlPanel.classList.remove('is-collapsed-desktop');
        btnCollapseDesktop.setAttribute('aria-expanded', 'true');
        btnExpandDesktop.hidden = true;
        btnExpandDesktop.setAttribute('aria-expanded', 'true');
      });
    }

    if (mapLegend && btnToggleLegend) {
      // Minimize legend initially on narrow mobile viewports (e.g., 375px) so map stays open
      if (window.innerWidth <= 640) {
        mapLegend.classList.add('is-collapsed');
        btnToggleLegend.setAttribute('aria-expanded', 'false');
      }

      btnToggleLegend.addEventListener('click', () => {
        const collapsed = mapLegend.classList.toggle('is-collapsed');
        btnToggleLegend.setAttribute('aria-expanded', String(!collapsed));
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeMobileDrawer();
        if (state.measureActive) {
          state.measureActive = false;
          updateMeasureUi();
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     Bind UI Event Listeners
     ------------------------------------------------------------------------ */
  function bindEventListeners() {
    const btnLocate = document.getElementById('btnLocate');
    const btnMeasure = document.getElementById('btnMeasure');
    const btnCompareId74 = document.getElementById('btnCompareId74');
    const btnReset = document.getElementById('btnReset');
    const btnCloseToast = document.getElementById('btnCloseToast');
    const btnMeasureUndo = document.getElementById('btnMeasureUndo');
    const btnMeasureDone = document.getElementById('btnMeasureDone');
    const filterEra = document.getElementById('filterEra');
    const filterStatus = document.getElementById('filterStatus');
    const symbologyMode = document.getElementById('symbologyMode');

    if (btnLocate) btnLocate.addEventListener('click', handleLocateClick);
    if (btnMeasure) btnMeasure.addEventListener('click', toggleMeasureMode);
    if (btnCompareId74) btnCompareId74.addEventListener('click', handleCompareId74Click);
    if (btnReset) btnReset.addEventListener('click', handleResetClick);
    if (btnCloseToast) btnCloseToast.addEventListener('click', hideToast);

    if (btnMeasureUndo) {
      btnMeasureUndo.addEventListener('click', () => {
        if (state.measurePoints.length > 0) {
          state.measurePoints.pop();
          renderMeasurementGeometry();
        }
      });
    }

    if (btnMeasureDone) {
      btnMeasureDone.addEventListener('click', () => {
        state.measureActive = false;
        updateMeasureUi();
        const total = computeMeasureDistance();
        if (state.measurePoints.length >= 2) {
          showToast(`Pengukuran selesai: total panjang ${formatDistanceMeters(total)}.`, 'success', 4000);
        }
      });
    }

    if (filterEra) {
      filterEra.addEventListener('change', (e) => {
        state.filterEra = e.target.value;
        renderWgs84Pipes();
      });
    }

    if (filterStatus) {
      filterStatus.addEventListener('change', (e) => {
        state.filterStatus = e.target.value;
        renderWgs84Pipes();
      });
    }

    if (symbologyMode) {
      symbologyMode.addEventListener('change', (e) => {
        state.symbologyMode = e.target.value;
        renderWgs84Pipes();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Bootstrap Data Loading (Parallel, Resilient, Zero Console Errors)
     ------------------------------------------------------------------------ */
  async function loadAllData() {
    const [wgs84Data, id74Data, infraData, gcpCsvText, qaMetricsData] = await Promise.all([
      fetchJsonSafe('data/pipa_wgs84_terintegrasi.geojson'),
      fetchJsonSafe('data/pipa_id74_raw.geojson'),
      fetchJsonSafe('data/infrastruktur_pdam.geojson'),
      fetchTextSafe('data/titik_gcp_elevasi.csv'),
      fetchJsonSafe('data/qa_metrics.json')
    ]);

    if (wgs84Data) {
      state.pipesWgs84Raw = wgs84Data;
      renderWgs84Pipes();
    } else {
      setText('pipeCountBadge', 'Menunggu data');
    }

    if (id74Data) {
      state.pipesId74Raw = id74Data;
      renderId74RawPipes();
    }

    if (infraData) {
      state.infraRaw = infraData;
      renderInfrastructureLayer();
    } else {
      renderElevationProfileAndQuickList();
    }

    if (gcpCsvText) {
      state.gcpRows = parseCsv(gcpCsvText);
      renderGcpLayer(state.gcpRows);
    }

    applyQaMetrics(qaMetricsData);
  }

  // Initialize App
  setupResponsiveControls();
  bindEventListeners();
  updateDynamicLegend();
  loadAllData();
})();
