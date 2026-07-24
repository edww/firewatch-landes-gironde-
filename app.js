const AREA = '-1.8,43.3,0.8,45.8';
const NAVARROSSE = { lat: 44.4105, lon: -1.1815 };

const map = L.map('map', { zoomControl: true }).setView([44.55, -0.65], 8);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const hotspotLayer = L.layerGroup().addTo(map);
L.circleMarker([NAVARROSSE.lat, NAVARROSSE.lon], {
  radius: 7, color: '#eaf4ff', weight: 2, fillColor: '#4da3ff', fillOpacity: 1
}).bindPopup('<strong>Navarrosse</strong><br>Point de référence').addTo(map);

const els = {
  mapKey: document.querySelector('#mapKey'), source: document.querySelector('#source'),
  days: document.querySelector('#days'), loadBtn: document.querySelector('#loadBtn'),
  status: document.querySelector('#status'), count: document.querySelector('#count'),
  clusters: document.querySelector('#clusters'), frp: document.querySelector('#frp'),
  nearest: document.querySelector('#nearest'), wind: document.querySelector('#wind'),
  windTime: document.querySelector('#windTime'), windArrow: document.querySelector('#windArrow')
};

els.mapKey.value = localStorage.getItem('firmsMapKey') || '';
els.loadBtn.addEventListener('click', loadDetections);

function setStatus(text, kind = 'idle') {
  els.status.textContent = text;
  els.status.className = `status status-${kind}`;
}

async function loadDetections() {
  const key = els.mapKey.value.trim();
  if (!key) {
    setStatus('Clé FIRMS requise', 'error');
    els.mapKey.focus();
    return;
  }

  localStorage.setItem('firmsMapKey', key);
  const source = els.source.value;
  const days = els.days.value;
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(key)}/${source}/${AREA}/${days}`;

  els.loadBtn.disabled = true;
  setStatus('Chargement NASA…', 'loading');

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Erreur FIRMS ${response.status}`);
    const csv = await response.text();
    if (/invalid map_key|error/i.test(csv.slice(0, 250))) throw new Error('Clé FIRMS invalide ou service indisponible');

    const parsed = Papa.parse(csv, { header: true, dynamicTyping: true, skipEmptyLines: true });
    if (parsed.errors.length && !parsed.data.length) throw new Error('Réponse FIRMS illisible');

    const rows = parsed.data.filter(row => Number.isFinite(row.latitude) && Number.isFinite(row.longitude));
    renderHotspots(rows);
    updateMetrics(rows);
    setStatus(`${rows.length} détection${rows.length > 1 ? 's' : ''}`, 'ok');
  } catch (error) {
    console.error(error);
    setStatus(error.message || 'Échec du chargement', 'error');
  } finally {
    els.loadBtn.disabled = false;
  }
}

function renderHotspots(rows) {
  hotspotLayer.clearLayers();
  const bounds = [];

  rows.forEach(row => {
    const date = detectionDate(row);
    const ageHours = (Date.now() - date.getTime()) / 3_600_000;
    const color = ageHours <= 6 ? '#ff3b30' : ageHours <= 24 ? '#ff9f0a' : '#ffd60a';
    const frp = Number(row.frp) || 0;
    const radius = Math.max(4, Math.min(12, 4 + Math.sqrt(frp)));

    L.circleMarker([row.latitude, row.longitude], {
      radius, color: '#160b06', weight: 1, fillColor: color, fillOpacity: .82
    }).bindPopup(`
      <strong>${row.instrument || 'Satellite'} ${row.satellite || ''}</strong><br>
      Acquisition : ${formatDate(date)}<br>
      FRP : ${frp.toFixed(1)} MW<br>
      Confiance : ${row.confidence ?? '—'}<br>
      Coordonnées : ${row.latitude.toFixed(4)}, ${row.longitude.toFixed(4)}
    `).addTo(hotspotLayer);
    bounds.push([row.latitude, row.longitude]);
  });

  if (bounds.length) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 11 });
  else map.setView([44.55, -0.65], 8);
}

function updateMetrics(rows) {
  els.count.textContent = rows.length.toLocaleString('fr-FR');
  const totalFrp = rows.reduce((sum, row) => sum + (Number(row.frp) || 0), 0);
  els.frp.textContent = `${totalFrp.toFixed(1)} MW`;
  els.clusters.textContent = countGridClusters(rows).toLocaleString('fr-FR');

  if (!rows.length) {
    els.nearest.textContent = 'Aucune donnée';
    return;
  }
  const nearest = Math.min(...rows.map(row => haversineKm(NAVARROSSE.lat, NAVARROSSE.lon, row.latitude, row.longitude)));
  els.nearest.textContent = `${nearest.toFixed(1)} km`;
}

function countGridClusters(rows) {
  const cells = new Set();
  rows.forEach(row => cells.add(`${Math.round(row.latitude / .05)}:${Math.round(row.longitude / .05)}`));
  return cells.size;
}

function detectionDate(row) {
  const rawTime = String(row.acq_time ?? '0000').padStart(4, '0');
  const iso = `${row.acq_date || new Date().toISOString().slice(0, 10)}T${rawTime.slice(0, 2)}:${rawTime.slice(2)}:00Z`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function formatDate(date) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris'
  }).format(date);
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = value => value * Math.PI / 180;
  const earth = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return earth * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function loadWind() {
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=44.55&longitude=-0.65&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kmh&timezone=Europe%2FParis';
    const response = await fetch(url);
    if (!response.ok) throw new Error('Météo indisponible');
    const data = await response.json();
    const current = data.current;
    els.wind.textContent = `${Math.round(current.wind_speed_10m)} km/h · rafales ${Math.round(current.wind_gusts_10m)} km/h`;
    els.windTime.textContent = `Direction ${Math.round(current.wind_direction_10m)}° · ${current.time.replace('T', ' ')}`;
    els.windArrow.style.transform = `rotate(${current.wind_direction_10m}deg)`;
  } catch (error) {
    els.wind.textContent = 'Indisponible';
    els.windTime.textContent = error.message;
  }
}

loadWind();
