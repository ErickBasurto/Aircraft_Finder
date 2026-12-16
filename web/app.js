(() => {
  "use strict";

  const COMPARE_COLORS = ["#38bdf8", "#f59e0b", "#10b981", "#a78bfa"];
  const STORAGE_FAVS_KEY = "aircraft_finder_favorites_v21";
  const STORAGE_PREFS_KEY = "aircraft_finder_prefs_v21";

  const AIRPORTS = [
    { code: "MEX", name: "Ciudad de México (AICM)", lat: 19.4363, lon: -99.0721 },
    { code: "GDL", name: "Guadalajara", lat: 20.5218, lon: -103.3112 },
    { code: "CUN", name: "Cancún", lat: 21.0365, lon: -86.8771 },
    { code: "JFK", name: "Nueva York (JFK)", lat: 40.6413, lon: -73.7781 },
    { code: "LAX", name: "Los Ángeles", lat: 33.9416, lon: -118.4085 },
    { code: "MIA", name: "Miami", lat: 25.7959, lon: -80.2870 },
    { code: "YYZ", name: "Toronto Pearson", lat: 43.6777, lon: -79.6248 },
    { code: "BOG", name: "Bogotá", lat: 4.7016, lon: -74.1469 },
    { code: "GRU", name: "São Paulo (Guarulhos)", lat: -23.4356, lon: -46.4731 },
    { code: "EZE", name: "Buenos Aires (Ezeiza)", lat: -34.8222, lon: -58.5358 },
    { code: "SCL", name: "Santiago de Chile", lat: -33.3930, lon: -70.7858 },
    { code: "MAD", name: "Madrid (Barajas)", lat: 40.4983, lon: -3.5676 },
    { code: "LHR", name: "Londres (Heathrow)", lat: 51.4700, lon: -0.4543 },
    { code: "CDG", name: "París (Charles de Gaulle)", lat: 49.0097, lon: 2.5479 },
    { code: "FRA", name: "Fráncfort", lat: 50.0379, lon: 8.5622 },
    { code: "IST", name: "Estambul", lat: 41.2753, lon: 28.7519 },
    { code: "DXB", name: "Dubái", lat: 25.2532, lon: 55.3657 },
    { code: "DOH", name: "Doha (Hamad)", lat: 25.2731, lon: 51.6081 },
    { code: "SIN", name: "Singapur (Changi)", lat: 1.3644, lon: 103.9915 },
    { code: "NRT", name: "Tokio (Narita)", lat: 35.7720, lon: 140.3929 },
    { code: "ICN", name: "Seúl (Incheon)", lat: 37.4602, lon: 126.4407 },
    { code: "PEK", name: "Pekín (Capital)", lat: 40.0799, lon: 116.6031 },
    { code: "SYD", name: "Sídney", lat: -33.9399, lon: 151.1753 },
    { code: "JNB", name: "Johannesburgo", lat: -26.1367, lon: 28.2411 },
  ];

  const STEALTH_REGEX = /(furtiv|stealth|baja observabilidad|b-2|f-22|f-35|f-117|j-20|su-57|rq-170|rq-180|s-70|gj-11|x-45|x-47|taranis|neuron|kizilelma|xq-58a|yf-23)/i;

  function loadFavorites() {
    try {
      const raw = localStorage.getItem(STORAGE_FAVS_KEY);
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
    } catch (_) {
      return new Set();
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify(Array.from(state.favorites)));
    } catch (_) {}
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        STORAGE_PREFS_KEY,
        JSON.stringify({ unit: state.unit, displayMode: state.displayMode })
      );
    } catch (_) {}
  }

  const savedPrefs = loadPrefs();

  const state = {
    version: "v2.1.0",
    dbPath: "aviones.txt",
    aircraft: [],
    filtered: [],
    view: "explore",
    unit: savedPrefs.unit === "aero" ? "aero" : "metric",
    displayMode: savedPrefs.displayMode === "table" ? "table" : "grid",
    analyticsScope: "all",
    radarScale: "fleet",
    compareIds: [],
    favorites: loadFavorites(),
    filters: {
      search: "",
      crew: "Todos", // Todos | Tripulados | Drones / UAV
      tipo: "Cualquiera",
      motor: "Cualquiera",
      ala: "Cualquiera",
      categoria: "Cualquiera",
      pais: "Cualquiera",
      preset: null,
      minCapacidad: "",
      minAlcance: "",
      maxPrecio: "",
      maxHora: "",
      minVelocidad: "",
      minTecho: "",
      sort: "nombre-asc",
    },
    mission: {
      origin: "MEX",
      dest: "MAD",
      distanceKm: 9070,
      customLabel: null,
      mode: "pax", // pax | uav
      pax: 150,
      trip: "oneway", // oneway | roundtrip
      reservePct: 15,
      tipo: "Cualquiera",
      maxBudget: "",
      serviceOnly: true,
      directOnly: false,
      favOnly: false,
      sort: "score",
      highlightId: null,
    },
    dbSearch: "",
  };

  const els = {
    versionBadge: document.getElementById("app-version-badge"),
    footerVersion: document.getElementById("footer-version"),
    comparePill: document.getElementById("compare-count-pill"),
    favCountPill: document.getElementById("fav-count-pill"),
    kpis: document.getElementById("explore-kpis"),
    searchInput: document.getElementById("search-input"),
    comboWarning: document.getElementById("combo-warning"),
    activeFiltersBar: document.getElementById("active-filters-bar"),
    resultsSummary: document.getElementById("results-summary"),
    resultsContainer: document.getElementById("aircraft-results"),
    sortSelect: document.getElementById("sort-select"),
    missionOrigin: document.getElementById("mission-origin"),
    missionDest: document.getElementById("mission-dest"),
    missionDistance: document.getElementById("mission-distance"),
    missionDistanceUnit: document.getElementById("mission-distance-unit"),
    missionMode: document.getElementById("mission-mode"),
    missionPax: document.getElementById("mission-pax"),
    missionPaxWrap: document.getElementById("mission-pax-wrap"),
    missionTrip: document.getElementById("mission-trip"),
    missionReserve: document.getElementById("mission-reserve"),
    missionTipo: document.getElementById("mission-tipo"),
    missionBudget: document.getElementById("mission-budget"),
    missionServiceOnly: document.getElementById("mission-service-only"),
    missionDirectOnly: document.getElementById("mission-direct-only"),
    missionFavOnly: document.getElementById("mission-fav-only"),
    missionRouteBanner: document.getElementById("mission-route-banner"),
    missionResultsSummary: document.getElementById("mission-results-summary"),
    missionSort: document.getElementById("mission-sort"),
    missionResults: document.getElementById("mission-results"),
    compareDock: document.getElementById("compare-dock"),
    compareDockChips: document.getElementById("compare-dock-chips"),
    compareSlots: document.getElementById("compare-slots"),
    compareAddSelect: document.getElementById("compare-add-select"),
    compareContent: document.getElementById("compare-content"),
    rankingMetric: document.getElementById("ranking-metric"),
    rankingOrder: document.getElementById("ranking-order"),
    rankingLimit: document.getElementById("ranking-limit"),
    rankingChart: document.getElementById("ranking-chart"),
    scatterX: document.getElementById("scatter-x"),
    scatterY: document.getElementById("scatter-y"),
    scatterChart: document.getElementById("scatter-chart"),
    distributionCharts: document.getElementById("distribution-charts"),
    dbPathLabel: document.getElementById("db-path-label"),
    dbSearch: document.getElementById("db-search"),
    dbCountLabel: document.getElementById("db-count-label"),
    dbTableBody: document.getElementById("db-table-body"),
    rawPreview: document.getElementById("raw-preview"),
    detailModal: document.getElementById("detail-modal"),
    detailTitle: document.getElementById("detail-title"),
    detailEyebrow: document.getElementById("detail-eyebrow"),
    detailBody: document.getElementById("detail-body"),
    editorModal: document.getElementById("editor-modal"),
    editorTitle: document.getElementById("editor-title"),
    aircraftForm: document.getElementById("aircraft-form"),
    tooltip: document.getElementById("chart-tooltip"),
    toastContainer: document.getElementById("toast-container"),
  };

  // -------------------- UTILIDADES --------------------
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeText(value) {
    return String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function showToast(message, isError = false) {
    const toast = document.createElement("div");
    toast.className = `toast${isError ? " error" : ""}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3400);
  }

  function formatNumber(n, decimals = 0) {
    if (n === null || n === undefined || !Number.isFinite(n)) return "N/D";
    return n.toLocaleString("es-MX", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  function formatDistance(km) {
    if (!Number.isFinite(km)) return "N/D";
    if (state.unit === "aero") {
      return `${formatNumber(Math.round(km * 0.539957))} NM`;
    }
    return `${formatNumber(Math.round(km))} km`;
  }

  function formatSpeed(kmh) {
    if (kmh === null || kmh === undefined || !Number.isFinite(kmh)) return "N/D";
    if (state.unit === "aero") {
      const kt = Math.round(kmh * 0.539957);
      const mach = kmh / 1225;
      return mach >= 0.85 ? `${formatNumber(kt)} kt (M ${mach.toFixed(2)})` : `${formatNumber(kt)} kt`;
    }
    return `${formatNumber(kmh)} km/h`;
  }

  function formatCeiling(m) {
    if (m === null || m === undefined || !Number.isFinite(m)) return "N/D";
    if (state.unit === "aero") {
      const ft = Math.round(m * 3.28084);
      const fl = Math.round(ft / 100);
      return `${formatNumber(ft)} ft (FL${fl})`;
    }
    return `${formatNumber(m)} m`;
  }

  function formatPriceM(m) {
    if (!Number.isFinite(m)) return "N/D";
    if (m > 0 && m < 0.1) return `$${formatNumber(Math.round(m * 1000))}k`;
    if (m > 0 && m < 1) return `$${formatNumber(m, 2)} M`;
    return `$${formatNumber(m, 1)} M`;
  }

  function formatHourCost(usd) {
    return `$${formatNumber(usd, 0)}/h`;
  }

  function formatDuration(hours) {
    if (hours === null || hours === undefined || !Number.isFinite(hours)) return "N/D";
    const totalMin = Math.max(1, Math.round(hours * 60));
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
  }

  function isStealthAircraft(a) {
    return STEALTH_REGEX.test(`${a.nombre} ${a.notas ?? ""}`);
  }

  function computeDerived(a) {
    const enduranceH =
      a.velocidadCrucero && a.velocidadCrucero > 0 ? a.alcance / a.velocidadCrucero : null;
    const maxMissionCost = enduranceH !== null ? enduranceH * a.precioHora : null;
    const costPerPaxHour = a.capacidad > 0 ? a.precioHora / a.capacidad : null;
    const costPer1000Km =
      a.velocidadCrucero && a.velocidadCrucero > 0
        ? (1000 / a.velocidadCrucero) * a.precioHora
        : null;
    const tacticalRadiusKm = Math.round(a.alcance * 0.425);
    const isStealth = isStealthAircraft(a);
    return {
      enduranceH,
      maxMissionCost,
      costPerPaxHour,
      costPer1000Km,
      tacticalRadiusKm,
      isStealth,
    };
  }

  function isFavorite(a) {
    return state.favorites.has(a.nombre);
  }

  function toggleFavorite(id) {
    const a = state.aircraft.find((x) => x.id === id);
    if (!a) return;
    if (state.favorites.has(a.nombre)) {
      state.favorites.delete(a.nombre);
      showToast(`"${a.nombre}" quitada de favoritos.`);
    } else {
      state.favorites.add(a.nombre);
      showToast(`★ "${a.nombre}" guardada en favoritos.`);
    }
    saveFavorites();
    syncFavoritesUI();
  }

  function syncFavoritesUI() {
    const activeFavCount = state.aircraft.filter((a) => state.favorites.has(a.nombre)).length;
    if (els.favCountPill) {
      els.favCountPill.textContent = activeFavCount;
    }
    applyFilters();
    renderMissionView();
    renderDatabaseView();
  }

  function silhouetteSvg(a) {
    if (a.capacidad === 0) {
      if (a.ala === "Delta") {
        // Ala volante / dron furtivo
        return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 7l13 13.5-3.2 2.2-6-3.2L16 21.5l-3.8-2-6 3.2L3 20.5 16 7z"/></svg>`;
      }
      if (a.motor === "Electrico") {
        // Dron eléctrico / solar de alta envergadura
        return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 6l1.4 7.8L30 14.8v1.8l-12.6-.4-.5 7.5 3.6 2.1v1.4L16 26l-4.5 1.2v-1.4l3.6-2.1-.5-7.5L2 16.6v-1.8l12.6-1L16 6z"/></svg>`;
      }
      // UAV MALE / HALE clásico con cola en V
      return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 4l1.8 9.2L29.5 15v2L17.6 16l-.5 7.5 4.4 3.4v1.4L16 25.8 10.5 28.3v-1.4l4.4-3.4-.5-7.5L2.5 17v-2l11.7-1.8L16 4z"/></svg>`;
    }
    if (a.ala === "Delta" || a.ala === "Variable") {
      return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 3l2.2 8 9.8 9.5V23l-9.5-2.2-.8 5.2 3.3 2.2v1.6L16 28.5 11 29.8v-1.6l3.3-2.2-.8-5.2L4 23v-2.5L13.8 11 16 3z"/></svg>`;
    }
    if (a.motor === "Helice") {
      return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 5l1.8 7.5L28 14v2.5l-10.2-.4-.5 6.8 3.7 2.5v1.8L16 26l-5 1.2v-1.8l3.7-2.5-.5-6.8L4 16.5V14l10.2-1.5L16 5z"/></svg>`;
    }
    return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 4l2.4 8.5L29 16v2.4l-10.6-1.3-.6 6.8 3.7 2.6v1.8L16 27l-5.5 1.3v-1.8l3.7-2.6-.6-6.8L3 18.4V16l10.6-3.5L16 4z"/></svg>`;
  }

  function applyUnitPrefsUI() {
    document.querySelectorAll(".unit-btn[data-unit]").forEach((b) =>
      b.classList.toggle("active", b.dataset.unit === state.unit)
    );
    document.querySelectorAll(".mode-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.mode === state.displayMode)
    );
  }

  // -------------------- API --------------------
  async function apiFetch(url, options = {}) {
    const res = await fetch(url, options);
    const contentType = res.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await res.json() : await res.text();
    if (!res.ok) {
      throw new Error((data && data.error) || `Error HTTP ${res.status}`);
    }
    return data;
  }

  async function loadData(forceReload = false) {
    const payload = forceReload
      ? await apiFetch("/api/reload", { method: "POST" })
      : await apiFetch("/api/aircraft");
    state.version = payload.version || state.version;
    state.dbPath = payload.dbPath || state.dbPath;
    state.aircraft = payload.aircraft || [];
    els.versionBadge.textContent = state.version;
    els.footerVersion.textContent = state.version;
    els.dbPathLabel.innerHTML = `Archivo externo activo: <code>${escapeHtml(state.dbPath)}</code> (${state.aircraft.length} aeronaves)`;
    els.favCountPill.textContent = state.aircraft.filter((a) => state.favorites.has(a.nombre)).length;
    buildDynamicFilterButtons();
    applyFilters();
    renderMissionView();
    renderCompareView();
    renderAnalyticsView();
    renderDatabaseView();
  }

  // -------------------- FILTROS Y EXPLORACIÓN --------------------
  function uniqueValues(field) {
    return Array.from(new Set(state.aircraft.map((a) => a[field]).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, "es")
    );
  }

  function renderSegmentedGroup(containerId, key, values, includeDefault = true) {
    const container = document.getElementById(containerId);
    const allOptions = includeDefault ? ["Cualquiera", ...values] : values;
    container.innerHTML = allOptions
      .map((val) => {
        const active = state.filters[key] === val ? "active" : "";
        return `<button class="seg-btn ${active}" data-filter-key="${key}" data-filter-val="${escapeHtml(val)}">${escapeHtml(val)}</button>`;
      })
      .join("");
  }

  function buildDynamicFilterButtons() {
    renderSegmentedGroup("filter-crew", "crew", ["Todos", "Tripulados", "Drones / UAV"], false);
    renderSegmentedGroup("filter-tipo", "tipo", uniqueValues("tipo"));
    renderSegmentedGroup("filter-motor", "motor", uniqueValues("motor"));
    renderSegmentedGroup("filter-ala", "ala", uniqueValues("ala"));
    renderSegmentedGroup("filter-categoria", "categoria", uniqueValues("categoria"));
  }

  function checkComboWarning() {
    const { motor, ala } = state.filters;
    if (motor === "Cualquiera" || ala === "Cualquiera") {
      els.comboWarning.classList.add("hidden");
      return;
    }
    const matches = state.aircraft.some((a) => a.motor === motor && a.ala === ala);
    if (!matches) {
      els.comboWarning.textContent = `Aviso aeronáutico: la combinación Motor "${motor}" + Ala "${ala}" no cuenta con aeronaves registradas en la base actual.`;
      els.comboWarning.classList.remove("hidden");
    } else {
      els.comboWarning.classList.add("hidden");
    }
  }

  function renderActiveFiltersBar() {
    const f = state.filters;
    const pills = [];
    const addPill = (label, key, resetVal) =>
      pills.push({ label, key, resetVal });

    if (f.search.trim()) addPill(`Texto: "${f.search.trim()}"`, "search", "");
    if (f.preset) addPill(`Acceso: ${f.preset}`, "preset", null);
    if (f.crew !== "Todos") addPill(`Tripulación: ${f.crew}`, "crew", "Todos");
    if (f.tipo !== "Cualquiera") addPill(`Tipo: ${f.tipo}`, "tipo", "Cualquiera");
    if (f.motor !== "Cualquiera") addPill(`Motor: ${f.motor}`, "motor", "Cualquiera");
    if (f.ala !== "Cualquiera") addPill(`Ala: ${f.ala}`, "ala", "Cualquiera");
    if (f.categoria !== "Cualquiera") addPill(`Estado: ${f.categoria}`, "categoria", "Cualquiera");
    if (f.pais !== "Cualquiera") addPill(`País: ${f.pais}`, "pais", "Cualquiera");
    if (f.minCapacidad !== "") addPill(`Pax ≥ ${f.minCapacidad}`, "minCapacidad", "");
    if (f.minAlcance !== "") addPill(`Alcance ≥ ${f.minAlcance} km`, "minAlcance", "");
    if (f.maxPrecio !== "") addPill(`Precio ≤ $${f.maxPrecio}M`, "maxPrecio", "");
    if (f.maxHora !== "") addPill(`Hora ≤ $${f.maxHora}`, "maxHora", "");
    if (f.minVelocidad !== "") addPill(`Crucero ≥ ${f.minVelocidad} km/h`, "minVelocidad", "");
    if (f.minTecho !== "") addPill(`Techo ≥ ${f.minTecho} m`, "minTecho", "");

    if (pills.length === 0) {
      els.activeFiltersBar.classList.add("hidden");
      els.activeFiltersBar.innerHTML = "";
      return;
    }

    els.activeFiltersBar.classList.remove("hidden");
    els.activeFiltersBar.innerHTML = `
      <span class="muted" style="font-size:0.75rem">Filtros activos:</span>
      ${pills
        .map(
          (p) =>
            `<button class="active-filter-pill" data-clear-filter="${escapeHtml(p.key)}" data-reset-val="${escapeHtml(p.resetVal ?? "")}">${escapeHtml(p.label)} &times;</button>`
        )
        .join("")}
      <button class="link-btn" onclick="document.getElementById('btn-reset-filters').click()">Limpiar todos</button>
    `;
  }

  function applyFilters() {
    const f = state.filters;
    const tokens = normalizeText(f.search).trim().split(/\s+/).filter(Boolean);

    const list = state.aircraft.filter((a) => {
      if (f.crew === "Tripulados" && a.capacidad === 0) return false;
      if (f.crew === "Drones / UAV" && a.capacidad !== 0) return false;

      if (f.tipo !== "Cualquiera" && a.tipo !== f.tipo) return false;
      if (f.motor !== "Cualquiera" && a.motor !== f.motor) return false;
      if (f.ala !== "Cualquiera" && a.ala !== f.ala) return false;
      if (f.categoria !== "Cualquiera" && a.categoria !== f.categoria) return false;
      if (f.pais !== "Cualquiera" && !(a.pais || "").includes(f.pais)) return false;

      if (f.preset === "favorites" && !isFavorite(a)) return false;
      if (f.preset === "supersonic" && (!a.velocidadCrucero || a.velocidadCrucero < 1225)) return false;
      if (f.preset === "longrange" && a.alcance < 10000) return false;
      if (f.preset === "stealth" && !isStealthAircraft(a)) return false;
      if (f.preset === "electric" && a.motor !== "Electrico") return false;
      if (f.preset === "budget" && a.precioHora > 3000) return false;

      if (f.minCapacidad !== "" && a.capacidad < Number(f.minCapacidad)) return false;
      if (f.minAlcance !== "" && a.alcance < Number(f.minAlcance)) return false;
      if (f.maxPrecio !== "" && a.precio > Number(f.maxPrecio)) return false;
      if (f.maxHora !== "" && a.precioHora > Number(f.maxHora)) return false;
      if (f.minVelocidad !== "" && (a.velocidadCrucero ?? 0) < Number(f.minVelocidad)) return false;
      if (f.minTecho !== "" && (a.techoVuelo ?? 0) < Number(f.minTecho)) return false;

      if (tokens.length > 0) {
        const synthetic = [
          a.capacidad === 0 ? "dron uav no tripulado" : "tripulado",
          a.velocidadCrucero && a.velocidadCrucero >= 1225 ? "supersonico" : "",
          isStealthAircraft(a) ? "furtivo stealth" : "",
        ].join(" ");
        const hay = normalizeText(
          `${a.nombre} ${a.tipo} ${a.motor} ${a.ala} ${a.categoria} ${a.pais ?? ""} ${a.anio ?? ""} ${a.notas ?? ""} ${synthetic}`
        );
        if (!tokens.every((tok) => hay.includes(tok))) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (f.sort) {
        case "favorites-first": {
          const fa = isFavorite(a) ? 1 : 0;
          const fb = isFavorite(b) ? 1 : 0;
          return fb - fa || a.nombre.localeCompare(b.nombre, "es");
        }
        case "alcance-desc": return b.alcance - a.alcance;
        case "alcance-asc": return a.alcance - b.alcance;
        case "velocidad-desc": return (b.velocidadCrucero ?? 0) - (a.velocidadCrucero ?? 0);
        case "techo-desc": return (b.techoVuelo ?? 0) - (a.techoVuelo ?? 0);
        case "endurance-desc": return (computeDerived(b).enduranceH ?? 0) - (computeDerived(a).enduranceH ?? 0);
        case "capacidad-desc": return b.capacidad - a.capacidad;
        case "precio-asc": return a.precio - b.precio;
        case "precio-desc": return b.precio - a.precio;
        case "hora-asc": return a.precioHora - b.precioHora;
        case "hora-desc": return b.precioHora - a.precioHora;
        case "cost-km-asc":
          return (computeDerived(a).costPer1000Km ?? 1e9) - (computeDerived(b).costPer1000Km ?? 1e9);
        case "anio-desc": return (b.anio ?? 0) - (a.anio ?? 0);
        default: return a.nombre.localeCompare(b.nombre, "es");
      }
    });

    state.filtered = list;
    checkComboWarning();
    renderActiveFiltersBar();
    renderKpis();
    renderResults();
    if (state.analyticsScope === "filtered") renderAnalyticsView();
  }

  function renderKpis() {
    const data = state.filtered;
    const total = state.aircraft.length;
    const dronesCount = data.filter((a) => a.capacidad === 0).length;
    const favCount = data.filter((a) => isFavorite(a)).length;
    const maxRange = data.reduce((best, a) => (a.alcance > (best?.alcance ?? -1) ? a : best), null);
    const maxSpeed = data.reduce((best, a) => ((a.velocidadCrucero ?? -1) > (best?.velocidadCrucero ?? -1) ? a : best), null);
    const maxCeiling = data.reduce((best, a) => ((a.techoVuelo ?? -1) > (best?.techoVuelo ?? -1) ? a : best), null);
    const avgHour = data.length ? data.reduce((s, a) => s + a.precioHora, 0) / data.length : 0;

    els.kpis.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Aeronaves activas</div>
        <div class="kpi-value">${data.length} <span class="muted">/ ${total}</span></div>
        <div class="kpi-sub">${dronesCount} drones/UAV · ${favCount} ★ favs</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Mayor alcance</div>
        <div class="kpi-value">${maxRange ? formatDistance(maxRange.alcance) : "N/D"}</div>
        <div class="kpi-sub">${maxRange ? escapeHtml(maxRange.nombre) : "Sin resultados"}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Mayor crucero</div>
        <div class="kpi-value">${maxSpeed ? formatSpeed(maxSpeed.velocidadCrucero) : "N/D"}</div>
        <div class="kpi-sub">${maxSpeed ? escapeHtml(maxSpeed.nombre) : "Sin resultados"}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Techo máximo</div>
        <div class="kpi-value">${maxCeiling ? formatCeiling(maxCeiling.techoVuelo) : "N/D"}</div>
        <div class="kpi-sub">${maxCeiling ? escapeHtml(maxCeiling.nombre) : "Sin resultados"}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Costo/hora promedio</div>
        <div class="kpi-value">${data.length ? formatHourCost(avgHour) : "N/D"}</div>
        <div class="kpi-sub">Selección actual</div>
      </div>
    `;
  }

  function renderResults() {
    const list = state.filtered;
    const uavTotal = list.filter((a) => a.capacidad === 0).length;
    els.resultsSummary.innerHTML = `Mostrando <strong>${list.length}</strong> de <strong>${state.aircraft.length}</strong> aeronaves (${uavTotal} drones/UAV)`;

    if (list.length === 0) {
      els.resultsContainer.className = "";
      els.resultsContainer.innerHTML = `
        <div class="empty-state">
          <h3>Sin coincidencias</h3>
          <p>Ninguna aeronave cumple con todos los filtros aplicados.</p>
          <button class="btn btn-primary" onclick="document.getElementById('btn-reset-filters').click()">Restablecer filtros</button>
        </div>
      `;
      return;
    }

    if (state.displayMode === "table") {
      els.resultsContainer.className = "panel-card";
      els.resultsContainer.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>★</th>
                <th>Aeronave</th>
                <th>Tipo</th>
                <th>Motor / Ala</th>
                <th>Estado</th>
                <th class="num">Pax</th>
                <th class="num">Alcance</th>
                <th class="num">Crucero</th>
                <th class="num">Techo</th>
                <th class="num">Precio</th>
                <th class="num">Hora</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map((a) => {
                  const isCmp = state.compareIds.includes(a.id);
                  const fav = isFavorite(a);
                  return `
                    <tr>
                      <td>
                        <button class="fav-btn ${fav ? "is-fav" : ""}" data-action="toggle-fav" data-id="${a.id}" title="${fav ? "Quitar de favoritos" : "Guardar en favoritos"}">${fav ? "★" : "☆"}</button>
                      </td>
                      <td>
                        <strong class="card-title" data-action="detail" data-id="${a.id}">${escapeHtml(a.nombre)}</strong>
                        ${a.capacidad === 0 ? `<span class="tag tag-uav" style="margin-left:6px">UAV</span>` : ""}
                      </td>
                      <td><span class="tag tag-tipo-${escapeHtml(a.tipo)}">${escapeHtml(a.tipo)}</span></td>
                      <td>${escapeHtml(a.motor)} · ${escapeHtml(a.ala)}</td>
                      <td><span class="status-badge ${a.categoria === "Servicio" ? "status-service" : "status-retired"}">${escapeHtml(a.categoria)}</span></td>
                      <td class="num">${a.capacidad === 0 ? "Dron" : formatNumber(a.capacidad)}</td>
                      <td class="num">${formatDistance(a.alcance)}</td>
                      <td class="num">${formatSpeed(a.velocidadCrucero)}</td>
                      <td class="num">${formatCeiling(a.techoVuelo)}</td>
                      <td class="num">${formatPriceM(a.precio)}</td>
                      <td class="num">${formatHourCost(a.precioHora)}</td>
                      <td>
                        <button class="btn btn-ghost btn-sm" data-action="detail" data-id="${a.id}">Ficha</button>
                        <button class="btn ${isCmp ? "btn-primary" : "btn-ghost"} btn-sm" data-action="toggle-compare" data-id="${a.id}">${isCmp ? "En comp." : "+ Comparar"}</button>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    els.resultsContainer.className = "aircraft-grid";
    els.resultsContainer.innerHTML = list
      .map((a) => {
        const isCmp = state.compareIds.includes(a.id);
        const fav = isFavorite(a);
        const isUav = a.capacidad === 0;
        const statusCls = a.categoria === "Servicio" ? "status-service" : "status-retired";
        const paxText = isUav ? "0 (UAV / Dron)" : `${formatNumber(a.capacidad)} pax`;
        return `
          <article class="aircraft-card ${isCmp ? "is-compared" : ""} ${fav ? "is-favorite" : ""} ${isUav ? "is-uav" : ""}">
            <div class="card-top">
              <div class="card-title-group">
                <div class="silhouette-box">${silhouetteSvg(a)}</div>
                <div>
                  <h3 class="card-title" data-action="detail" data-id="${a.id}">${escapeHtml(a.nombre)}</h3>
                  <div class="card-meta">${escapeHtml(a.pais || "Origen N/D")}${a.anio ? ` · ${a.anio}` : ""}</div>
                </div>
              </div>
              <div class="card-right-badges">
                <button class="fav-btn ${fav ? "is-fav" : ""}" data-action="toggle-fav" data-id="${a.id}" title="${fav ? "Quitar de favoritos" : "Guardar en favoritos"}">${fav ? "★" : "☆"}</button>
                <span class="status-badge ${statusCls}">${escapeHtml(a.categoria)}</span>
              </div>
            </div>

            <div class="badge-row">
              <span class="tag tag-tipo-${escapeHtml(a.tipo)}">${escapeHtml(a.tipo)}</span>
              ${isUav ? `<span class="tag tag-uav">UAV / Dron</span>` : ""}
              <span class="tag ${a.motor === "Electrico" ? "tag-electric" : ""}">${escapeHtml(a.motor)}</span>
              <span class="tag">Ala ${escapeHtml(a.ala)}</span>
            </div>

            <div class="telemetry-grid">
              <div class="tele-cell">
                <div class="tele-label">Alcance</div>
                <div class="tele-val">${formatDistance(a.alcance)}</div>
              </div>
              <div class="tele-cell">
                <div class="tele-label">Crucero</div>
                <div class="tele-val">${formatSpeed(a.velocidadCrucero)}</div>
              </div>
              <div class="tele-cell">
                <div class="tele-label">Techo</div>
                <div class="tele-val">${formatCeiling(a.techoVuelo)}</div>
              </div>
              <div class="tele-cell">
                <div class="tele-label">Capacidad</div>
                <div class="tele-val">${paxText}</div>
              </div>
              <div class="tele-cell">
                <div class="tele-label">Precio</div>
                <div class="tele-val">${formatPriceM(a.precio)}</div>
              </div>
              <div class="tele-cell">
                <div class="tele-label">Operación</div>
                <div class="tele-val">${formatHourCost(a.precioHora)}</div>
              </div>
            </div>

            <p class="card-notes">${escapeHtml(a.notas || "Sin reseña técnica registrada.")}</p>

            <div class="card-actions">
              <button class="btn btn-ghost btn-sm" data-action="detail" data-id="${a.id}">Ficha técnica</button>
              <button class="btn ${isCmp ? "btn-primary" : "btn-ghost"} btn-sm" data-action="toggle-compare" data-id="${a.id}">${isCmp ? "✓ Comparando" : "+ Comparar"}</button>
              <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${a.id}" title="Editar">✎</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // -------------------- PLANIFICADOR DE MISIÓN Y RUTAS --------------------
  function haversineKm(a1, a2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(a2.lat - a1.lat);
    const dLon = toRad(a2.lon - a1.lon);
    const s =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(a1.lat)) * Math.cos(toRad(a2.lat)) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.sqrt(s)));
  }

  function populateAirportSelectors() {
    const opts = AIRPORTS.map(
      (ap) => `<option value="${ap.code}">${ap.code} — ${escapeHtml(ap.name)}</option>`
    ).join("");
    els.missionOrigin.innerHTML = opts;
    els.missionDest.innerHTML = opts;
    els.missionOrigin.value = state.mission.origin;
    els.missionDest.value = state.mission.dest;
    syncMissionDistanceFromAirports();
  }

  function syncMissionDistanceFromAirports() {
    const orig = AIRPORTS.find((a) => a.code === state.mission.origin);
    const dest = AIRPORTS.find((a) => a.code === state.mission.dest);
    if (orig && dest) {
      state.mission.distanceKm = Math.max(50, haversineKm(orig, dest));
      state.mission.customLabel = null;
      syncMissionInputsUI();
    }
  }

  function syncMissionInputsUI() {
    els.missionOrigin.value = state.mission.origin;
    els.missionDest.value = state.mission.dest;
    els.missionDistanceUnit.textContent = state.unit === "aero" ? "NM" : "km";
    const shownDist =
      state.unit === "aero"
        ? Math.round(state.mission.distanceKm * 0.539957)
        : Math.round(state.mission.distanceKm);
    els.missionDistance.value = shownDist;
    els.missionMode.value = state.mission.mode;
    els.missionPax.value = state.mission.pax;
    els.missionPaxWrap.classList.toggle("hidden", state.mission.mode === "uav");
    els.missionTrip.value = state.mission.trip;
    els.missionReserve.value = state.mission.reservePct;
    els.missionTipo.value = state.mission.tipo;
    els.missionServiceOnly.checked = state.mission.serviceOnly;
    els.missionDirectOnly.checked = state.mission.directOnly;
    els.missionFavOnly.checked = state.mission.favOnly;
  }

  function evaluateMissionCandidates() {
    const m = state.mission;
    const baseDistKm = Math.max(10, Number(m.distanceKm) || 0);
    const effectiveDistKm = m.trip === "roundtrip" ? baseDistKm * 2 : baseDistKm;
    const reserveFactor = Math.max(0.5, 1 - (Number(m.reservePct) || 0) / 100);
    const maxBudget = m.maxBudget !== "" ? Number(m.maxBudget) : null;

    const candidates = [];
    for (const a of state.aircraft) {
      if (m.serviceOnly && a.categoria !== "Servicio") continue;
      if (m.tipo !== "Cualquiera" && a.tipo !== m.tipo) continue;
      if (m.favOnly && !isFavorite(a)) continue;

      if (m.mode === "uav") {
        if (a.capacidad !== 0) continue;
      } else {
        if (a.capacidad < Math.max(1, Number(m.pax) || 1)) continue;
      }

      const usableLegKm = a.alcance * reserveFactor;
      if (usableLegKm <= 0) continue;

      const legs = Math.max(1, Math.ceil(effectiveDistKm / usableLegKm));
      const stops = legs - 1;
      if (stops > 4) continue;
      if (m.directOnly && stops > 0) continue;

      const cruise =
        a.velocidadCrucero && a.velocidadCrucero > 0
          ? a.velocidadCrucero
          : a.motor === "Electrico"
            ? 140
            : a.motor === "Helice"
              ? 380
              : 820;

      const flightHours = effectiveDistKm / cruise + legs * 0.3;
      const totalTimeHours = flightHours + stops * 0.75;
      const totalCost = flightHours * a.precioHora;
      if (maxBudget !== null && Number.isFinite(maxBudget) && totalCost > maxBudget) continue;

      const legDistKm = effectiveDistKm / legs;
      const rangeMarginKm = usableLegKm - legDistKm;
      const marginPct = Math.max(0, Math.min(100, Math.round((rangeMarginKm / usableLegKm) * 100)));
      const loiterHours =
        m.mode === "uav" && stops === 0 ? Math.max(0, (usableLegKm - effectiveDistKm) / cruise) : 0;
      const costPerPax = m.mode === "pax" && m.pax > 0 ? totalCost / m.pax : null;

      candidates.push({
        aircraft: a,
        legs,
        stops,
        cruise,
        flightHours,
        totalTimeHours,
        totalCost,
        costPerPax,
        rangeMarginKm,
        marginPct,
        loiterHours,
        score: 0,
      });
    }

    if (candidates.length > 0) {
      const minCost = Math.min(...candidates.map((c) => c.totalCost), 1);
      const maxSpeed = Math.max(...candidates.map((c) => c.cruise), 1);

      candidates.forEach((c) => {
        const directScore = c.stops === 0 ? 40 : Math.max(8, 30 - c.stops * 8);
        const costRatio = minCost / Math.max(c.totalCost, 1);
        const costScore = Math.round(costRatio * 25);
        const speedScore = Math.round((c.cruise / maxSpeed) * 20);

        let fitScore = 10;
        if (m.mode === "pax") {
          const paxRatio = Math.min(1, m.pax / Math.max(c.aircraft.capacidad, 1));
          fitScore = Math.round(5 + paxRatio * 10);
        } else {
          const loiterBonus = Math.min(10, c.loiterHours * 1.2);
          const ceilBonus = c.aircraft.techoVuelo ? Math.min(5, c.aircraft.techoVuelo / 4000) : 2;
          fitScore = Math.round(loiterBonus + ceilBonus);
        }
        c.score = Math.min(100, Math.max(1, directScore + costScore + speedScore + fitScore));
      });
    }

    candidates.sort((a, b) => {
      switch (m.sort) {
        case "cost": return a.totalCost - b.totalCost;
        case "time": return a.totalTimeHours - b.totalTimeHours;
        case "pax-cost": return (a.costPerPax ?? a.totalCost) - (b.costPerPax ?? b.totalCost);
        case "margin":
          return m.mode === "uav"
            ? b.loiterHours - a.loiterHours || b.rangeMarginKm - a.rangeMarginKm
            : b.rangeMarginKm - a.rangeMarginKm;
        default: return b.score - a.score || a.totalCost - b.totalCost;
      }
    });

    return { candidates, effectiveDistKm };
  }

  function renderMissionView() {
    if (!els.missionRouteBanner) return;
    const m = state.mission;
    const { candidates, effectiveDistKm } = evaluateMissionCandidates();
    const directCount = candidates.filter((c) => c.stops === 0).length;
    const best = candidates[0] || null;

    const origLabel = m.customLabel ? "BASE" : m.origin;
    const destLabel = m.customLabel ? "OBJETIVO" : m.dest;
    const routeTitle = m.customLabel || `${m.origin} → ${m.dest}`;

    els.missionRouteBanner.innerHTML = `
      <div class="mission-route-svg">
        <svg viewBox="0 0 520 130" width="100%" style="max-height:130px">
          <defs>
            <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#38bdf8"/>
              <stop offset="100%" stop-color="#a78bfa"/>
            </linearGradient>
          </defs>
          <line x1="45" y1="98" x2="475" y2="98" stroke="rgba(148,163,184,0.22)" stroke-dasharray="4 4"/>
          <path d="M 55 98 Q 260 12 465 98" fill="none" stroke="url(#routeGrad)" stroke-width="2.6"/>
          <circle cx="55" cy="98" r="6" fill="#38bdf8"/>
          <circle cx="465" cy="98" r="6" fill="#a78bfa"/>
          <circle cx="260" cy="55" r="4" fill="#f59e0b"/>
          <text x="55" y="118" fill="#e6edf7" font-size="12" font-weight="700" text-anchor="middle">${escapeHtml(origLabel)}</text>
          <text x="465" y="118" fill="#e6edf7" font-size="12" font-weight="700" text-anchor="middle">${escapeHtml(destLabel)}</text>
          <text x="260" y="34" fill="#38bdf8" font-size="12" font-weight="700" text-anchor="middle">${escapeHtml(routeTitle)} · ${formatDistance(effectiveDistKm)}</text>
          <text x="260" y="76" fill="#93a4bd" font-size="10.5" text-anchor="middle">${m.trip === "roundtrip" ? "Ida y vuelta" : "Solo ida"} · Reserva ${m.reservePct}% · ${m.mode === "uav" ? "Operación UAV" : `${m.pax} pax`}</text>
        </svg>
      </div>
      <div class="mission-banner-stats">
        <div class="detail-stat">
          <div class="detail-stat-label">Aeronaves viables</div>
          <div class="detail-stat-value">${candidates.length} <span class="muted" style="font-size:0.78rem">(${directCount} directas)</span></div>
        </div>
        <div class="detail-stat">
          <div class="detail-stat-label">Mejor candidata</div>
          <div class="detail-stat-value" style="font-size:0.95rem">${best ? escapeHtml(best.aircraft.nombre) : "Sin opciones"}</div>
        </div>
        <div class="detail-stat">
          <div class="detail-stat-label">Tiempo estimado líder</div>
          <div class="detail-stat-value">${best ? formatDuration(best.totalTimeHours) : "N/D"}</div>
        </div>
        <div class="detail-stat" style="display:flex;align-items:center;justify-content:center">
          <button class="btn btn-primary" id="btn-compare-mission-top3" ${candidates.length < 2 ? "disabled" : ""}>Comparar Top 3 de misión →</button>
        </div>
      </div>
    `;

    const btnTop3 = document.getElementById("btn-compare-mission-top3");
    if (btnTop3) {
      btnTop3.addEventListener("click", () => {
        state.compareIds = candidates.slice(0, 3).map((c) => c.aircraft.id);
        syncCompareUI();
        document.querySelector('.nav-tab[data-view="compare"]').click();
        showToast("Top 3 de la misión cargado en el comparador.");
      });
    }

    els.missionResultsSummary.innerHTML = `<strong>${candidates.length}</strong> aeronaves viables para <strong>${formatDistance(effectiveDistKm)}</strong> (${directCount} sin escalas)`;

    if (candidates.length === 0) {
      els.missionResults.className = "";
      els.missionResults.innerHTML = `
        <div class="empty-state">
          <h3>Ninguna aeronave cumple estos parámetros de misión</h3>
          <p>Prueba reducir los pasajeros requeridos, desactivar "Solo sin escalas", ampliar el presupuesto o cambiar de modo.</p>
        </div>
      `;
      return;
    }

    els.missionResults.className = "mission-results-grid";
    els.missionResults.innerHTML = candidates
      .slice(0, 36)
      .map((c, idx) => {
        const a = c.aircraft;
        const fav = isFavorite(a);
        const isHl = m.highlightId === a.id;
        const badgeClass = c.stops === 0 ? "feasibility-direct" : "feasibility-stops";
        const badgeText = c.stops === 0 ? "Directo (0 escalas)" : `${c.stops} escala${c.stops > 1 ? "s" : ""}`;
        const extraLabel = m.mode === "uav" ? "Loiter disponible" : "Costo / pasajero";
        const extraVal =
          m.mode === "uav"
            ? c.stops === 0
              ? `${c.loiterHours.toFixed(1)} h`
              : "0 h (con escalas)"
            : c.costPerPax !== null
              ? `$${formatNumber(c.costPerPax, 0)}`
              : "N/D";

        return `
          <article class="mission-card ${isHl ? "is-highlighted" : ""}">
            <div class="mission-card-head">
              <div>
                <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">
                  <span class="mission-rank-pill">#${idx + 1} · ${c.score} pts</span>
                  <span class="feasibility-badge ${badgeClass}">${badgeText}</span>
                </div>
                <h3 class="card-title" data-action="detail" data-id="${a.id}">${escapeHtml(a.nombre)}</h3>
                <div class="card-meta">${escapeHtml(a.tipo)} · ${escapeHtml(a.motor)} · ${a.capacidad === 0 ? "UAV" : `${a.capacidad} pax`}</div>
              </div>
              <button class="fav-btn ${fav ? "is-fav" : ""}" data-action="toggle-fav" data-id="${a.id}" title="Favorito">${fav ? "★" : "☆"}</button>
            </div>

            <div class="telemetry-grid">
              <div class="tele-cell">
                <div class="tele-label">Tiempo total</div>
                <div class="tele-val">${formatDuration(c.totalTimeHours)}</div>
              </div>
              <div class="tele-cell">
                <div class="tele-label">Costo misión</div>
                <div class="tele-val">$${formatNumber(c.totalCost, 0)}</div>
              </div>
              <div class="tele-cell">
                <div class="tele-label">${extraLabel}</div>
                <div class="tele-val">${extraVal}</div>
              </div>
            </div>

            <div class="score-bar-row">
              <span>Margen alcance</span>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.max(6, c.marginPct)}%;background:${c.stops === 0 ? "#10b981" : "#f59e0b"}"></div></div>
              <span class="num">${formatDistance(c.rangeMarginKm)}</span>
            </div>

            <div class="card-actions">
              <button class="btn btn-ghost btn-sm" data-action="detail" data-id="${a.id}">Ficha técnica</button>
              <button class="btn ${state.compareIds.includes(a.id) ? "btn-primary" : "btn-ghost"} btn-sm" data-action="toggle-compare" data-id="${a.id}">${state.compareIds.includes(a.id) ? "✓ Comparando" : "+ Comparar"}</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function launchMissionFromAircraft(a) {
    state.mission.mode = a.capacidad === 0 ? "uav" : "pax";
    state.mission.pax = a.capacidad === 0 ? 1 : Math.max(1, Math.min(a.capacidad, Math.round(a.capacidad * 0.75)));
    state.mission.distanceKm = Math.max(100, Math.round(a.alcance * 0.7));
    state.mission.customLabel = `Misión calibrada para ${a.nombre}`;
    state.mission.trip = "oneway";
    state.mission.tipo = "Cualquiera";
    state.mission.serviceOnly = a.categoria === "Servicio";
    state.mission.highlightId = a.id;
    syncMissionInputsUI();
    closeModal("detail-modal");
    document.querySelector('.nav-tab[data-view="mission"]').click();
  }

  // -------------------- COMPARADOR --------------------
  function toggleCompare(id) {
    const idx = state.compareIds.indexOf(id);
    if (idx >= 0) {
      state.compareIds.splice(idx, 1);
    } else {
      if (state.compareIds.length >= 4) {
        showToast("Puedes comparar hasta 4 aeronaves a la vez.", true);
        return;
      }
      state.compareIds.push(id);
    }
    syncCompareUI();
  }

  function syncCompareUI() {
    els.comparePill.textContent = state.compareIds.length;
    if (state.compareIds.length > 0 && state.view !== "compare") {
      els.compareDock.classList.remove("hidden");
      els.compareDockChips.innerHTML = state.compareIds
        .map((id) => {
          const a = state.aircraft.find((x) => x.id === id);
          if (!a) return "";
          return `<span class="dock-chip">${escapeHtml(a.nombre)} <button data-remove-compare="${a.id}">&times;</button></span>`;
        })
        .join("");
    } else {
      els.compareDock.classList.add("hidden");
    }
    renderResults();
    renderMissionView();
    renderCompareView();
  }

  function renderCompareView() {
    const selected = state.compareIds
      .map((id) => state.aircraft.find((a) => a.id === id))
      .filter(Boolean);

    els.compareSlots.innerHTML = [0, 1, 2, 3]
      .map((slotIdx) => {
        const a = selected[slotIdx];
        if (!a) {
          return `<div class="compare-slot muted"><span>Slot ${slotIdx + 1} disponible</span></div>`;
        }
        return `
          <div class="compare-slot">
            <div>
              <span class="slot-dot" style="background:${COMPARE_COLORS[slotIdx]}"></span>
              <strong>${escapeHtml(a.nombre)}</strong>
              <div class="card-meta">${escapeHtml(a.tipo)} · ${escapeHtml(a.motor)}${a.capacidad === 0 ? " · UAV" : ""}</div>
            </div>
            <button class="btn btn-ghost btn-sm" data-remove-compare="${a.id}">Quitar</button>
          </div>
        `;
      })
      .join("");

    els.compareAddSelect.innerHTML = state.aircraft
      .filter((a) => !state.compareIds.includes(a.id))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
      .map((a) => `<option value="${a.id}">${escapeHtml(a.nombre)} (${escapeHtml(a.tipo)}${a.capacidad === 0 ? " · UAV" : ""})</option>`)
      .join("");

    if (selected.length === 0) {
      els.compareContent.innerHTML = `
        <div class="empty-state">
          <h3>Selecciona 2 a 4 aeronaves para comparar</h3>
          <p>Usa los duelos rápidos de arriba (incluyendo drones estratégicos y furtivos) o haz clic en <strong>+ Comparar</strong> en cualquier tarjeta.</p>
        </div>
      `;
      return;
    }

    const metrics = [
      { key: "alcance", label: "Alcance", fmt: (a) => formatDistance(a.alcance), val: (a) => a.alcance, better: "max" },
      { key: "velocidadCrucero", label: "Velocidad crucero", fmt: (a) => formatSpeed(a.velocidadCrucero), val: (a) => a.velocidadCrucero ?? 0, better: "max" },
      { key: "techoVuelo", label: "Techo de vuelo", fmt: (a) => formatCeiling(a.techoVuelo), val: (a) => a.techoVuelo ?? 0, better: "max" },
      { key: "capacidad", label: "Capacidad", fmt: (a) => (a.capacidad === 0 ? "0 (Dron)" : `${formatNumber(a.capacidad)} pax`), val: (a) => a.capacidad, better: "max" },
      { key: "precio", label: "Precio", fmt: (a) => formatPriceM(a.precio), val: (a) => a.precio, better: "min" },
      { key: "precioHora", label: "Costo / hora", fmt: (a) => formatHourCost(a.precioHora), val: (a) => a.precioHora, better: "min" },
    ];

    const barsHtml = metrics
      .map((m) => {
        const maxVal = Math.max(...selected.map((a) => m.val(a)), 1);
        return `
          <div class="bar-group">
            <div class="bar-group-title">${m.label}</div>
            ${selected
              .map((a, i) => {
                const pct = Math.max(4, Math.round((m.val(a) / maxVal) * 100));
                return `
                  <div class="bar-row">
                    <span title="${escapeHtml(a.nombre)}">${escapeHtml(a.nombre)}</span>
                    <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${COMPARE_COLORS[i]}"></div></div>
                    <span class="num">${m.fmt(a)}</span>
                  </div>
                `;
              })
              .join("")}
          </div>
        `;
      })
      .join("");

    const matrixRows = metrics
      .map((m) => {
        const vals = selected.map((a) => m.val(a));
        const target = m.better === "max" ? Math.max(...vals) : Math.min(...vals);
        return `
          <tr>
            <td><strong>${m.label}</strong></td>
            ${selected
              .map((a) => {
                const isBest = selected.length > 1 && m.val(a) === target && target > 0;
                return `<td class="num ${isBest ? "best-cell" : ""}">${m.fmt(a)}${isBest ? " ★" : ""}</td>`;
              })
              .join("")}
          </tr>
        `;
      })
      .join("");

    els.compareContent.innerHTML = `
      <div class="compare-visuals">
        <div class="panel-card">
          <div class="compare-radar-head">
            <div>
              <h3>Radar de Desempeño Normalizado</h3>
              <p class="muted">${state.radarScale === "fleet" ? "Escala relativa respecto al máximo de la flota completa" : "Escala relativa entre las aeronaves seleccionadas"}</p>
            </div>
            <div class="unit-switch">
              <button class="unit-btn ${state.radarScale === "fleet" ? "active" : ""}" data-radar-scale="fleet">Flota</button>
              <button class="unit-btn ${state.radarScale === "selected" ? "active" : ""}" data-radar-scale="selected">Relativa</button>
            </div>
          </div>
          <div id="compare-radar-wrap">${buildRadarSvg(selected)}</div>
          <div class="compare-legend">
            ${selected.map((a, i) => `<span><span class="slot-dot" style="background:${COMPARE_COLORS[i]}"></span>${escapeHtml(a.nombre)}</span>`).join("")}
          </div>
        </div>
        <div class="panel-card">
          <h3>Comparativa Directa por Métrica</h3>
          ${barsHtml}
        </div>
      </div>

      <div class="panel-card">
        <h3>Tabla Matriz Comparativa</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Parámetro</th>
                ${selected.map((a, i) => `<th><span class="slot-dot" style="background:${COMPARE_COLORS[i]}"></span>${escapeHtml(a.nombre)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Tipo / Motor / Ala</strong></td>
                ${selected.map((a) => `<td>${escapeHtml(a.tipo)} · ${escapeHtml(a.motor)} · ${escapeHtml(a.ala)}</td>`).join("")}
              </tr>
              <tr>
                <td><strong>Estado / Año</strong></td>
                ${selected.map((a) => `<td>${escapeHtml(a.categoria)}${a.anio ? ` (${a.anio})` : ""}</td>`).join("")}
              </tr>
              ${matrixRows}
              <tr>
                <td><strong>Autonomía estimada</strong></td>
                ${selected.map((a) => {
                  const d = computeDerived(a);
                  return `<td class="num">${d.enduranceH !== null ? `${d.enduranceH.toFixed(1)} h` : "N/D"}</td>`;
                }).join("")}
              </tr>
              <tr>
                <td><strong>Costo por 1,000 km</strong></td>
                ${selected.map((a) => {
                  const d = computeDerived(a);
                  return `<td class="num">${d.costPer1000Km !== null ? `$${formatNumber(d.costPer1000Km, 0)}` : "N/D"}</td>`;
                }).join("")}
              </tr>
              <tr>
                <td><strong>Costo por pasajero-hora</strong></td>
                ${selected.map((a) => {
                  const d = computeDerived(a);
                  return `<td class="num">${d.costPerPaxHour !== null ? `$${formatNumber(d.costPerPaxHour, 1)}` : "N/A (Dron)"}</td>`;
                }).join("")}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function buildRadarSvg(selected) {
    const refSet =
      state.radarScale === "selected" && selected.length > 0
        ? selected
        : state.aircraft.length
          ? state.aircraft
          : selected;
    const maxAlcance = Math.max(...refSet.map((a) => a.alcance), 1);
    const maxVel = Math.max(...refSet.map((a) => a.velocidadCrucero ?? 0), 1);
    const maxTecho = Math.max(...refSet.map((a) => a.techoVuelo ?? 0), 1);
    const maxCap = Math.max(...refSet.map((a) => a.capacidad), 1);
    const maxHora = Math.max(...refSet.map((a) => a.precioHora), 1);
    const maxPrecio = Math.max(...refSet.map((a) => a.precio), 1);

    const axes = [
      { label: "Alcance", norm: (a) => a.alcance / maxAlcance },
      { label: "Velocidad", norm: (a) => (a.velocidadCrucero ?? 0) / maxVel },
      { label: "Techo", norm: (a) => (a.techoVuelo ?? 0) / maxTecho },
      { label: "Capacidad", norm: (a) => a.capacidad / maxCap },
      { label: "Eficiencia $/h", norm: (a) => Math.max(0.08, 1 - a.precioHora / maxHora) },
      { label: "Accesibilidad $", norm: (a) => Math.max(0.08, 1 - a.precio / maxPrecio) },
    ];

    const cx = 190;
    const cy = 175;
    const r = 120;
    const rings = [0.25, 0.5, 0.75, 1];

    const ringSvg = rings
      .map((ratio) => {
        const pts = axes
          .map((_, idx) => {
            const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
            return `${(cx + r * ratio * Math.cos(ang)).toFixed(1)},${(cy + r * ratio * Math.sin(ang)).toFixed(1)}`;
          })
          .join(" ");
        return `<polygon points="${pts}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1"/>`;
      })
      .join("");

    const axisSvg = axes
      .map((ax, idx) => {
        const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
        const x2 = cx + r * Math.cos(ang);
        const y2 = cy + r * Math.sin(ang);
        const lx = cx + (r + 22) * Math.cos(ang);
        const ly = cy + (r + 18) * Math.sin(ang);
        return `
          <line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(148,163,184,0.22)"/>
          <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="#93a4bd" font-size="11" text-anchor="middle" dominant-baseline="middle">${ax.label}</text>
        `;
      })
      .join("");

    const polySvg = selected
      .map((a, i) => {
        const color = COMPARE_COLORS[i];
        const pts = axes
          .map((ax, idx) => {
            const ratio = Math.max(0.06, Math.min(1, ax.norm(a)));
            const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
            return `${(cx + r * ratio * Math.cos(ang)).toFixed(1)},${(cy + r * ratio * Math.sin(ang)).toFixed(1)}`;
          })
          .join(" ");
        return `<polygon points="${pts}" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2.2"/>`;
      })
      .join("");

    return `<svg viewBox="0 0 380 350" width="100%" style="max-height:330px">${ringSvg}${axisSvg}${polySvg}</svg>`;
  }

  // -------------------- ANALÍTICA --------------------
  function getAnalyticsDataset() {
    return state.analyticsScope === "filtered" ? state.filtered : state.aircraft;
  }

  function metricValue(a, key) {
    if (key === "costoPorPaxHora") {
      return a.capacidad > 0 ? a.precioHora / a.capacidad : null;
    }
    if (key === "enduranceH") {
      return computeDerived(a).enduranceH;
    }
    if (key === "costPer1000Km") {
      return computeDerived(a).costPer1000Km;
    }
    return a[key] ?? null;
  }

  function formatMetricValue(val, key) {
    if (val === null || val === undefined) return "N/D";
    switch (key) {
      case "alcance": return formatDistance(val);
      case "velocidadCrucero": return formatSpeed(val);
      case "techoVuelo": return formatCeiling(val);
      case "enduranceH": return `${val.toFixed(1)} h`;
      case "capacidad": return `${formatNumber(val)} pax`;
      case "precio": return formatPriceM(val);
      case "precioHora": return formatHourCost(val);
      case "costPer1000Km": return `$${formatNumber(val, 0)}/1k km`;
      case "costoPorPaxHora": return `$${formatNumber(val, 1)}/pax·h`;
      case "anio": return String(val);
      default: return String(val);
    }
  }

  function renderAnalyticsView() {
    const dataset = getAnalyticsDataset();
    renderRankingChart(dataset);
    renderScatterChart(dataset);
    renderDistributions(dataset);
  }

  function renderRankingChart(dataset) {
    const metric = els.rankingMetric.value;
    const order = els.rankingOrder.value;
    const limit = Number(els.rankingLimit.value) || 10;
    const rows = dataset
      .map((a) => ({ aircraft: a, val: metricValue(a, metric) }))
      .filter((r) => r.val !== null && Number.isFinite(r.val))
      .sort((a, b) => (order === "asc" ? a.val - b.val : b.val - a.val))
      .slice(0, limit);

    if (rows.length === 0) {
      els.rankingChart.innerHTML = `<div class="empty-state">No hay datos numéricos disponibles para esta métrica.</div>`;
      return;
    }

    const maxVal = Math.max(...rows.map((r) => r.val), 1);
    const barHeight = 28;
    const height = rows.length * barHeight + 20;
    const width = 620;
    const leftPad = 205;
    const rightPad = 120;
    const plotW = width - leftPad - rightPad;

    const svgRows = rows
      .map((r, idx) => {
        const y = idx * barHeight + 10;
        const w = Math.max(4, (r.val / maxVal) * plotW);
        const color = r.aircraft.tipo === "Comercial" ? "#38bdf8" : r.aircraft.tipo === "Privado" ? "#f59e0b" : "#a78bfa";
        const labelPrefix = r.aircraft.capacidad === 0 ? "◆ " : "";
        return `
          <g class="svg-rank-row" data-detail-id="${r.aircraft.id}" style="cursor:pointer">
            <text x="${leftPad - 8}" y="${y + 16}" fill="#cbd5e1" font-size="11.2" text-anchor="end">${escapeHtml(labelPrefix + r.aircraft.nombre.slice(0, 25))}</text>
            <rect x="${leftPad}" y="${y + 4}" width="${plotW}" height="16" rx="4" fill="rgba(255,255,255,0.05)"/>
            <rect x="${leftPad}" y="${y + 4}" width="${w.toFixed(1)}" height="16" rx="4" fill="${color}" fill-opacity="0.86"/>
            <text x="${leftPad + w + 8}" y="${y + 16}" fill="#e6edf7" font-size="11" font-family="Consolas, monospace">${escapeHtml(formatMetricValue(r.val, metric))}</text>
          </g>
        `;
      })
      .join("");

    els.rankingChart.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="100%">${svgRows}</svg>`;
  }

  function renderScatterChart(dataset) {
    const xKey = els.scatterX.value;
    const yKey = els.scatterY.value;
    const pts = dataset
      .map((a) => ({ a, x: metricValue(a, xKey), y: metricValue(a, yKey) }))
      .filter((p) => p.x !== null && p.y !== null && Number.isFinite(p.x) && Number.isFinite(p.y));

    if (pts.length === 0) {
      els.scatterChart.innerHTML = `<div class="empty-state">No hay suficientes datos para cruzar estos ejes.</div>`;
      return;
    }

    const w = 620;
    const h = 360;
    const pad = { top: 24, right: 24, bottom: 44, left: 66 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;

    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxY = Math.max(...pts.map((p) => p.y));
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;

    const gridLines = [0, 0.25, 0.5, 0.75, 1]
      .map((t) => {
        const y = pad.top + ph * (1 - t);
        const x = pad.left + pw * t;
        const yVal = Math.round(minY + spanY * t);
        const xVal = Math.round(minX + spanX * t);
        return `
          <line x1="${pad.left}" y1="${y}" x2="${pad.left + pw}" y2="${y}" stroke="rgba(148,163,184,0.14)"/>
          <text x="${pad.left - 8}" y="${y + 4}" fill="#64748b" font-size="10" text-anchor="end">${formatNumber(yVal)}</text>
          <line x1="${x}" y1="${pad.top}" x2="${x}" y2="${pad.top + ph}" stroke="rgba(148,163,184,0.1)"/>
          <text x="${x}" y="${pad.top + ph + 16}" fill="#64748b" font-size="10" text-anchor="middle">${formatNumber(xVal)}</text>
        `;
      })
      .join("");

    const shapes = pts
      .map((p) => {
        const cx = pad.left + ((p.x - minX) / spanX) * pw;
        const cy = pad.top + ph - ((p.y - minY) / spanY) * ph;
        const color = p.a.tipo === "Comercial" ? "#38bdf8" : p.a.tipo === "Privado" ? "#f59e0b" : "#a78bfa";
        const tip = `${escapeHtml(p.a.nombre + (p.a.capacidad === 0 ? " (UAV)" : ""))}|${escapeHtml(formatMetricValue(p.x, xKey))}|${escapeHtml(formatMetricValue(p.y, yKey))}`;
        if (p.a.capacidad === 0) {
          return `<polygon class="scatter-dot" data-detail-id="${p.a.id}" data-tip="${tip}" points="${cx.toFixed(1)},${(cy - 6).toFixed(1)} ${(cx + 6).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + 6).toFixed(1)} ${(cx - 6).toFixed(1)},${cy.toFixed(1)}" fill="${color}" fill-opacity="0.92" stroke="#e2e8f0" stroke-width="1" style="cursor:pointer"/>`;
        }
        return `<circle class="scatter-dot" data-detail-id="${p.a.id}" data-tip="${tip}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.2" fill="${color}" fill-opacity="0.85" stroke="#070b12" stroke-width="1.2" style="cursor:pointer"/>`;
      })
      .join("");

    els.scatterChart.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" width="100%">
        ${gridLines}
        ${shapes}
      </svg>
      <div class="badge-row" style="margin-top:6px">
        <span class="tag tag-tipo-Comercial">● Comercial</span>
        <span class="tag tag-tipo-Privado">● Privado</span>
        <span class="tag tag-tipo-Militar">● Militar</span>
        <span class="tag tag-uav">◆ Rombo = Dron / UAV</span>
      </div>
    `;
  }

  function renderDistributions(dataset) {
    const groups = [
      { title: "Por Tipo", filterKey: "tipo", getVal: (a) => a.tipo, color: "#38bdf8", limit: 8 },
      { title: "Por Tripulación", filterKey: "crew", getVal: (a) => (a.capacidad === 0 ? "Drones / UAV" : "Tripulados"), color: "#f43f5e", limit: 4 },
      { title: "Por Propulsión", filterKey: "motor", getVal: (a) => a.motor, color: "#f59e0b", limit: 8 },
      { title: "Por Tipo de Ala", filterKey: "ala", getVal: (a) => a.ala, color: "#a78bfa", limit: 8 },
      { title: "Por Estado", filterKey: "categoria", getVal: (a) => a.categoria, color: "#10b981", limit: 4 },
      { title: "Top Países / Regiones", filterKey: "pais", getVal: (a) => a.pais || "Sin especificar", color: "#38bdf8", limit: 6 },
    ];
    const total = dataset.length || 1;

    els.distributionCharts.innerHTML = groups
      .map((g) => {
        const counts = {};
        dataset.forEach((a) => {
          const v = g.getVal(a);
          counts[v] = (counts[v] || 0) + 1;
        });
        const sorted = Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, g.limit);
        return `
          <div class="panel-card">
            <h3>${g.title}</h3>
            <p class="muted" style="font-size:0.74rem;margin-bottom:8px">Clic para filtrar flota</p>
            ${sorted
              .map(([label, count]) => {
                const pct = Math.round((count / total) * 100);
                return `
                  <div class="dist-row clickable" data-dist-key="${g.filterKey}" data-dist-val="${escapeHtml(label)}">
                    <div class="dist-head">
                      <span>${escapeHtml(label)}</span>
                      <span class="num">${count} (${pct}%)</span>
                    </div>
                    <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${g.color}"></div></div>
                  </div>
                `;
              })
              .join("")}
          </div>
        `;
      })
      .join("");
  }

  // -------------------- BASE DE DATOS --------------------
  async function renderDatabaseView() {
    const q = normalizeText(state.dbSearch).trim();
    const rows = state.aircraft.filter((a) => {
      if (!q) return true;
      return normalizeText(`${a.nombre} ${a.tipo} ${a.motor} ${a.ala} ${a.categoria} ${a.pais ?? ""}`).includes(q);
    });

    els.dbCountLabel.textContent = `${rows.length} de ${state.aircraft.length} registros`;
    els.dbTableBody.innerHTML = rows
      .map(
        (a) => `
          <tr>
            <td>
              <strong class="card-title" data-action="detail" data-id="${a.id}">${escapeHtml(a.nombre)}</strong>
              ${a.capacidad === 0 ? `<span class="tag tag-uav" style="margin-left:5px">UAV</span>` : ""}
            </td>
            <td>${escapeHtml(a.tipo)}</td>
            <td>${escapeHtml(a.motor)}</td>
            <td>${escapeHtml(a.ala)}</td>
            <td><span class="status-badge ${a.categoria === "Servicio" ? "status-service" : "status-retired"}">${escapeHtml(a.categoria)}</span></td>
            <td class="num">${a.capacidad}</td>
            <td class="num">${formatDistance(a.alcance)}</td>
            <td class="num">${formatSpeed(a.velocidadCrucero)}</td>
            <td class="num">${formatCeiling(a.techoVuelo)}</td>
            <td class="num">${formatPriceM(a.precio)}</td>
            <td class="num">${formatHourCost(a.precioHora)}</td>
            <td>
              <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${a.id}">Editar</button>
              <button class="btn btn-danger-ghost btn-sm" data-action="delete" data-id="${a.id}">Eliminar</button>
            </td>
          </tr>
        `
      )
      .join("");

    try {
      const raw = await apiFetch("/api/raw");
      els.rawPreview.textContent = raw;
    } catch (_) {
      els.rawPreview.textContent = "No se pudo leer la vista previa.";
    }
  }

  // -------------------- MODALES (FICHA Y EDITOR) --------------------
  function openDetailModal(id) {
    const a = state.aircraft.find((x) => x.id === id);
    if (!a) return;

    const d = computeDerived(a);
    const isUav = a.capacidad === 0;
    const fav = isFavorite(a);
    const peers = state.aircraft.filter((x) => (isUav ? x.capacidad === 0 : x.tipo === a.tipo));
    const pct = (val, fn) => {
      if (val === null || val === undefined || peers.length === 0) return 0;
      const below = peers.filter((p) => (fn(p) ?? 0) <= val).length;
      return Math.round((below / peers.length) * 100);
    };

    const isCmp = state.compareIds.includes(a.id);
    els.detailEyebrow.textContent = `${a.tipo.toUpperCase()} · ${a.motor.toUpperCase()} · ALA ${a.ala.toUpperCase()}${isUav ? " · UAV / NO TRIPULADO" : ""}`;
    els.detailTitle.textContent = a.nombre;
    els.detailBody.innerHTML = `
      <div class="badge-row">
        <span class="status-badge ${a.categoria === "Servicio" ? "status-service" : "status-retired"}">${escapeHtml(a.categoria)}</span>
        ${isUav ? `<span class="tag tag-uav">Vehículo No Tripulado (UAV)</span>` : ""}
        ${d.isStealth ? `<span class="tag" style="color:#a78bfa;border-color:rgba(167,139,250,0.4)">Diseño Furtivo</span>` : ""}
        ${a.pais ? `<span class="tag">Origen: ${escapeHtml(a.pais)}</span>` : ""}
        ${a.anio ? `<span class="tag">Año: ${a.anio}</span>` : ""}
      </div>
      ${a.notas ? `<p style="margin:12px 0;color:#cbd5e1">${escapeHtml(a.notas)}</p>` : ""}

      <div class="detail-grid">
        <div class="detail-stat"><div class="detail-stat-label">Capacidad</div><div class="detail-stat-value">${isUav ? "0 (No tripulada)" : `${formatNumber(a.capacidad)} pax`}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Alcance</div><div class="detail-stat-value">${formatDistance(a.alcance)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Velocidad de crucero</div><div class="detail-stat-value">${formatSpeed(a.velocidadCrucero)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Techo de vuelo</div><div class="detail-stat-value">${formatCeiling(a.techoVuelo)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Precio adquisición</div><div class="detail-stat-value">${formatPriceM(a.precio)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Costo por hora</div><div class="detail-stat-value">${formatHourCost(a.precioHora)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Autonomía estimada</div><div class="detail-stat-value">${d.enduranceH !== null ? `${d.enduranceH.toFixed(1)} h` : "N/D"}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Costo por 1,000 km</div><div class="detail-stat-value">${d.costPer1000Km !== null ? `$${formatNumber(d.costPer1000Km, 0)}` : "N/D"}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">${isUav ? "Radio táctico (ida/vuelta)" : "Costo / pasajero-hora"}</div><div class="detail-stat-value">${isUav ? formatDistance(d.tacticalRadiusKm) : d.costPerPaxHour !== null ? `$${formatNumber(d.costPerPaxHour, 1)}` : "N/D"}</div></div>
      </div>

      <div class="panel-card" style="margin-top:12px">
        <h3>Percentil dentro de ${isUav ? "flota UAV / Drones" : `categoría ${escapeHtml(a.tipo)}`} (${peers.length} aeronaves)</h3>
        <div class="bar-row"><span>Alcance</span><div class="bar-track"><div class="bar-fill" style="width:${pct(a.alcance, (x) => x.alcance)}%;background:#38bdf8"></div></div><span class="num">${pct(a.alcance, (x) => x.alcance)}%</span></div>
        <div class="bar-row"><span>Velocidad crucero</span><div class="bar-track"><div class="bar-fill" style="width:${pct(a.velocidadCrucero, (x) => x.velocidadCrucero)}%;background:#f59e0b"></div></div><span class="num">${pct(a.velocidadCrucero, (x) => x.velocidadCrucero)}%</span></div>
        <div class="bar-row"><span>Techo de vuelo</span><div class="bar-track"><div class="bar-fill" style="width:${pct(a.techoVuelo, (x) => x.techoVuelo)}%;background:#a78bfa"></div></div><span class="num">${pct(a.techoVuelo, (x) => x.techoVuelo)}%</span></div>
      </div>

      <div class="form-actions" style="flex-wrap:wrap">
        <button class="btn btn-ghost" data-modal-fav="${a.id}">${fav ? "★ En favoritos" : "☆ Guardar favorito"}</button>
        <button class="btn btn-ghost" data-modal-mission="${a.id}">Simular misión</button>
        <button class="btn btn-ghost" data-modal-compare="${a.id}">${isCmp ? "Quitar de comparador" : "+ Comparar"}</button>
        <button class="btn btn-ghost" data-modal-duplicate="${a.id}">Duplicar</button>
        <button class="btn btn-primary" data-modal-edit="${a.id}">Editar</button>
        <button class="btn btn-danger-ghost" data-modal-delete="${a.id}">Eliminar</button>
      </div>
    `;
    els.detailModal.classList.remove("hidden");
  }

  function openEditorModal(aircraft = null, isDuplicate = false) {
    document.getElementById("form-id").value = aircraft && !isDuplicate ? String(aircraft.id) : "";
    els.editorTitle.textContent = aircraft && !isDuplicate
      ? `Editar: ${aircraft.nombre}`
      : isDuplicate
        ? `Duplicar: ${aircraft.nombre}`
        : "Nueva Aeronave";

    document.getElementById("form-nombre").value = aircraft ? (isDuplicate ? `${aircraft.nombre} (Copia)` : aircraft.nombre) : "";
    document.getElementById("form-tipo").value = aircraft ? aircraft.tipo : "Comercial";
    document.getElementById("form-motor").value = aircraft ? aircraft.motor : "Turbofan";
    document.getElementById("form-ala").value = aircraft ? aircraft.ala : "Fija";
    document.getElementById("form-categoria").value = aircraft ? aircraft.categoria : "Servicio";
    document.getElementById("form-capacidad").value = aircraft ? aircraft.capacidad : "";
    document.getElementById("form-alcance").value = aircraft ? aircraft.alcance : "";
    document.getElementById("form-precio").value = aircraft ? aircraft.precio : "";
    document.getElementById("form-precio-hora").value = aircraft ? aircraft.precioHora : "";
    document.getElementById("form-velocidad").value = aircraft?.velocidadCrucero ?? "";
    document.getElementById("form-techo").value = aircraft?.techoVuelo ?? "";
    document.getElementById("form-anio").value = aircraft?.anio ?? "";
    document.getElementById("form-pais").value = aircraft?.pais ?? "";
    document.getElementById("form-notas").value = aircraft?.notas ?? "";

    els.editorModal.classList.remove("hidden");
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.add("hidden");
  }

  async function deleteAircraft(id) {
    const a = state.aircraft.find((x) => x.id === id);
    if (!a) return;
    if (!window.confirm(`¿Eliminar "${a.nombre}" de aviones.txt? Esta acción modificará el archivo en disco.`)) {
      return;
    }
    try {
      await apiFetch(`/api/aircraft/${id}`, { method: "DELETE" });
      state.compareIds = state.compareIds.filter((cid) => cid !== id);
      if (state.favorites.delete(a.nombre)) saveFavorites();
      closeModal("detail-modal");
      showToast(`Aeronave "${a.nombre}" eliminada de aviones.txt.`);
      await loadData(false);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function exportCsvList(list, fileName) {
    const cols = ["nombre", "capacidad", "alcance", "precio", "tipo", "motor", "precioHora", "ala", "categoria", "velocidadCrucero", "techoVuelo", "anio", "pais", "notas"];
    const lines = [cols.join(",")];
    list.forEach((a) => {
      lines.push([
        a.nombre,
        a.capacidad,
        a.alcance,
        a.precio,
        a.tipo,
        a.motor,
        a.precioHora,
        a.ala,
        a.categoria,
        a.velocidadCrucero ?? "",
        a.techoVuelo ?? "",
        a.anio ?? "",
        a.pais ?? "",
        a.notas ?? "",
      ].join(","));
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exportadas ${list.length} aeronaves a ${fileName}.`);
  }

  // -------------------- EVENTOS --------------------
  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.view = btn.dataset.view;
        document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${state.view}`));
        syncCompareUI();
        if (state.view === "mission") renderMissionView();
        if (state.view === "analytics") renderAnalyticsView();
        if (state.view === "database") renderDatabaseView();
      });
    });

    document.querySelectorAll(".unit-btn[data-unit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.unit = btn.dataset.unit;
        savePrefs();
        applyUnitPrefsUI();
        syncMissionInputsUI();
        renderKpis();
        renderResults();
        renderMissionView();
        renderCompareView();
        renderAnalyticsView();
        renderDatabaseView();
      });
    });

    document.querySelectorAll(".unit-btn[data-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.analyticsScope = btn.dataset.scope;
        document.querySelectorAll(".unit-btn[data-scope]").forEach((b) => b.classList.toggle("active", b === btn));
        renderAnalyticsView();
      });
    });

    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.displayMode = btn.dataset.mode;
        savePrefs();
        applyUnitPrefsUI();
        renderResults();
      });
    });

    document.addEventListener("click", (e) => {
      const seg = e.target.closest("[data-filter-key]");
      if (seg) {
        state.filters[seg.dataset.filterKey] = seg.dataset.filterVal;
        buildDynamicFilterButtons();
        applyFilters();
        return;
      }

      const clearFilterBtn = e.target.closest("[data-clear-filter]");
      if (clearFilterBtn) {
        const key = clearFilterBtn.dataset.clearFilter;
        const resetVal = clearFilterBtn.dataset.resetVal;
        state.filters[key] = key === "preset" ? null : resetVal;
        if (key === "search") els.searchInput.value = "";
        if (key === "preset") {
          document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("active"));
        }
        const numMap = {
          minCapacidad: "min-capacidad",
          minAlcance: "min-alcance",
          maxPrecio: "max-precio",
          maxHora: "max-hora",
          minVelocidad: "min-velocidad",
          minTecho: "min-techo",
        };
        if (numMap[key]) document.getElementById(numMap[key]).value = "";
        buildDynamicFilterButtons();
        applyFilters();
        return;
      }

      const presetBtn = e.target.closest("[data-preset]");
      if (presetBtn) {
        const p = presetBtn.dataset.preset;
        state.filters.preset = state.filters.preset === p ? null : p;
        document.querySelectorAll("[data-preset]").forEach((b) => b.classList.toggle("active", b.dataset.preset === state.filters.preset));
        applyFilters();
        return;
      }

      const missionPresetBtn = e.target.closest("[data-mission-preset]");
      if (missionPresetBtn) {
        const p = missionPresetBtn.dataset.missionPreset;
        const routes = {
          "mex-mad": { o: "MEX", d: "MAD", mode: "pax", pax: 280 },
          "jfk-lhr": { o: "JFK", d: "LHR", mode: "pax", pax: 220 },
          "lax-nrt": { o: "LAX", d: "NRT", mode: "pax", pax: 300 },
          "mex-jfk": { o: "MEX", d: "JFK", mode: "pax", pax: 150 },
          "sin-jfk": { o: "SIN", d: "JFK", mode: "pax", pax: 250 },
          "cdg-dxb": { o: "CDG", d: "DXB", mode: "pax", pax: 350 },
        };
        if (routes[p]) {
          state.mission.origin = routes[p].o;
          state.mission.dest = routes[p].d;
          state.mission.mode = routes[p].mode;
          state.mission.pax = routes[p].pax;
          state.mission.trip = "oneway";
          state.mission.highlightId = null;
          syncMissionDistanceFromAirports();
        } else if (p === "uav-patrol") {
          state.mission.mode = "uav";
          state.mission.distanceKm = 2500;
          state.mission.customLabel = "Patrulla UAV Táctica (2,500 km)";
          state.mission.trip = "oneway";
          state.mission.highlightId = null;
          syncMissionInputsUI();
        } else if (p === "uav-hale") {
          state.mission.mode = "uav";
          state.mission.distanceKm = 10000;
          state.mission.customLabel = "Reconocimiento HALE (10,000 km)";
          state.mission.trip = "oneway";
          state.mission.highlightId = null;
          syncMissionInputsUI();
        }
        renderMissionView();
        return;
      }

      const radarScaleBtn = e.target.closest("[data-radar-scale]");
      if (radarScaleBtn) {
        state.radarScale = radarScaleBtn.dataset.radarScale;
        renderCompareView();
        return;
      }

      const duelBtn = e.target.closest("[data-duel]");
      if (duelBtn) {
        const duels = {
          airliners: ["Airbus A350", "Boeing 787", "Boeing 747", "Airbus A380"],
          fighters: ["F-22 Raptor", "F-35 Lightning II", "Chengdu J-20", "Sukhoi Su-57"],
          supersonic: ["Concorde", "Lockheed SR-71 Blackbird", "XB-70 Valkyrie", "Tupolev Tu-144"],
          bizjets: ["Bombardier Global 8000", "Gulfstream G700", "Dassault Falcon 8X", "Cessna Citation X"],
          "uav-strategic": ["Northrop Grumman RQ-4 Global Hawk", "MQ-9 Reaper", "Baykar Bayraktar Akinci", "Northrop Grumman MQ-4C Triton"],
          "uav-stealth": ["Boeing X-47B", "Lockheed Martin RQ-170 Sentinel", "Hongdu GJ-11 Sharp Sword", "Kratos XQ-58A Valkyrie"],
        };
        const names = duels[duelBtn.dataset.duel] || [];
        state.compareIds = names
          .map((n) => state.aircraft.find((a) => a.nombre === n)?.id)
          .filter(Boolean);
        syncCompareUI();
        return;
      }

      const scatterPreset = e.target.closest("[data-sx]");
      if (scatterPreset) {
        els.scatterX.value = scatterPreset.dataset.sx;
        els.scatterY.value = scatterPreset.dataset.sy;
        renderAnalyticsView();
        return;
      }

      const distRow = e.target.closest("[data-dist-key]");
      if (distRow) {
        const key = distRow.dataset.distKey;
        const val = distRow.dataset.distVal;
        state.filters[key] = val;
        buildDynamicFilterButtons();
        applyFilters();
        document.querySelector('.nav-tab[data-view="explore"]').click();
        showToast(`Filtro aplicado: ${val}`);
        return;
      }

      const actionEl = e.target.closest("[data-action]");
      if (actionEl) {
        const id = Number(actionEl.dataset.id);
        const action = actionEl.dataset.action;
        if (action === "detail") openDetailModal(id);
        else if (action === "toggle-compare") toggleCompare(id);
        else if (action === "toggle-fav") toggleFavorite(id);
        else if (action === "edit") openEditorModal(state.aircraft.find((x) => x.id === id));
        else if (action === "delete") deleteAircraft(id);
        return;
      }

      const rmCmp = e.target.closest("[data-remove-compare]");
      if (rmCmp) {
        toggleCompare(Number(rmCmp.dataset.removeCompare));
        return;
      }

      const closeTarget = e.target.closest("[data-close-modal]");
      if (closeTarget) {
        closeModal(closeTarget.dataset.closeModal);
        return;
      }

      const rankItem = e.target.closest("[data-detail-id]");
      if (rankItem) {
        openDetailModal(Number(rankItem.dataset.detailId));
        return;
      }

      const mFav = e.target.closest("[data-modal-fav]");
      if (mFav) {
        const id = Number(mFav.dataset.modalFav);
        toggleFavorite(id);
        openDetailModal(id);
        return;
      }
      const mMission = e.target.closest("[data-modal-mission]");
      if (mMission) {
        const a = state.aircraft.find((x) => x.id === Number(mMission.dataset.modalMission));
        if (a) launchMissionFromAircraft(a);
        return;
      }
      const mCmp = e.target.closest("[data-modal-compare]");
      if (mCmp) {
        toggleCompare(Number(mCmp.dataset.modalCompare));
        openDetailModal(Number(mCmp.dataset.modalCompare));
        return;
      }
      const mEdit = e.target.closest("[data-modal-edit]");
      if (mEdit) {
        closeModal("detail-modal");
        openEditorModal(state.aircraft.find((x) => x.id === Number(mEdit.dataset.modalEdit)));
        return;
      }
      const mDup = e.target.closest("[data-modal-duplicate]");
      if (mDup) {
        closeModal("detail-modal");
        openEditorModal(state.aircraft.find((x) => x.id === Number(mDup.dataset.modalDuplicate)), true);
        return;
      }
      const mDel = e.target.closest("[data-modal-delete]");
      if (mDel) {
        deleteAircraft(Number(mDel.dataset.modalDelete));
      }
    });

    els.searchInput.addEventListener("input", () => {
      state.filters.search = els.searchInput.value;
      applyFilters();
    });

    [
      ["min-capacidad", "minCapacidad"],
      ["min-alcance", "minAlcance"],
      ["max-precio", "maxPrecio"],
      ["max-hora", "maxHora"],
      ["min-velocidad", "minVelocidad"],
      ["min-techo", "minTecho"],
    ].forEach(([elId, key]) => {
      document.getElementById(elId).addEventListener("input", (e) => {
        state.filters[key] = e.target.value;
        applyFilters();
      });
    });

    els.sortSelect.addEventListener("change", () => {
      state.filters.sort = els.sortSelect.value;
      applyFilters();
    });

    document.getElementById("btn-reset-filters").addEventListener("click", () => {
      state.filters = {
        search: "",
        crew: "Todos",
        tipo: "Cualquiera",
        motor: "Cualquiera",
        ala: "Cualquiera",
        categoria: "Cualquiera",
        pais: "Cualquiera",
        preset: null,
        minCapacidad: "",
        minAlcance: "",
        maxPrecio: "",
        maxHora: "",
        minVelocidad: "",
        minTecho: "",
        sort: "nombre-asc",
      };
      els.searchInput.value = "";
      ["min-capacidad", "min-alcance", "max-precio", "max-hora", "min-velocidad", "min-techo"].forEach(
        (id) => (document.getElementById(id).value = "")
      );
      els.sortSelect.value = "nombre-asc";
      document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("active"));
      buildDynamicFilterButtons();
      applyFilters();
    });

    // Eventos Planificador de Misión
    els.missionOrigin.addEventListener("change", () => {
      state.mission.origin = els.missionOrigin.value;
      state.mission.highlightId = null;
      syncMissionDistanceFromAirports();
      renderMissionView();
    });
    els.missionDest.addEventListener("change", () => {
      state.mission.dest = els.missionDest.value;
      state.mission.highlightId = null;
      syncMissionDistanceFromAirports();
      renderMissionView();
    });
    document.getElementById("btn-swap-airports").addEventListener("click", () => {
      const tmp = state.mission.origin;
      state.mission.origin = state.mission.dest;
      state.mission.dest = tmp;
      syncMissionDistanceFromAirports();
      renderMissionView();
    });
    els.missionDistance.addEventListener("input", () => {
      const raw = Number(els.missionDistance.value) || 0;
      state.mission.distanceKm = state.unit === "aero" ? Math.round(raw / 0.539957) : raw;
      state.mission.customLabel = `Ruta personalizada (${formatDistance(state.mission.distanceKm)})`;
      state.mission.highlightId = null;
      renderMissionView();
    });
    els.missionMode.addEventListener("change", () => {
      state.mission.mode = els.missionMode.value;
      els.missionPaxWrap.classList.toggle("hidden", state.mission.mode === "uav");
      renderMissionView();
    });
    els.missionPax.addEventListener("input", () => {
      state.mission.pax = Math.max(1, Number(els.missionPax.value) || 1);
      renderMissionView();
    });
    els.missionTrip.addEventListener("change", () => {
      state.mission.trip = els.missionTrip.value;
      renderMissionView();
    });
    els.missionReserve.addEventListener("input", () => {
      state.mission.reservePct = Math.min(40, Math.max(0, Number(els.missionReserve.value) || 0));
      renderMissionView();
    });
    els.missionTipo.addEventListener("change", () => {
      state.mission.tipo = els.missionTipo.value;
      renderMissionView();
    });
    els.missionBudget.addEventListener("input", () => {
      state.mission.maxBudget = els.missionBudget.value;
      renderMissionView();
    });
    [els.missionServiceOnly, els.missionDirectOnly, els.missionFavOnly].forEach((chk) => {
      chk.addEventListener("change", () => {
        state.mission.serviceOnly = els.missionServiceOnly.checked;
        state.mission.directOnly = els.missionDirectOnly.checked;
        state.mission.favOnly = els.missionFavOnly.checked;
        renderMissionView();
      });
    });
    els.missionSort.addEventListener("change", () => {
      state.mission.sort = els.missionSort.value;
      renderMissionView();
    });

    // Comparador y Favoritos
    document.getElementById("btn-compare-favorites").addEventListener("click", () => {
      const favIds = state.aircraft.filter((a) => isFavorite(a)).slice(0, 4).map((a) => a.id);
      if (favIds.length === 0) {
        showToast("No tienes aeronaves marcadas con ★ todavía.", true);
        return;
      }
      state.compareIds = favIds;
      syncCompareUI();
      showToast(`Cargadas ${favIds.length} aeronaves favoritas en el comparador.`);
    });

    document.getElementById("btn-new-aircraft").addEventListener("click", () => openEditorModal(null));
    document.getElementById("btn-db-new").addEventListener("click", () => openEditorModal(null));

    document.getElementById("btn-reload-db").addEventListener("click", async () => {
      try {
        await loadData(true);
        showToast("Base de datos aviones.txt recargada desde disco.");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("btn-refresh-raw").addEventListener("click", () => loadData(true));
    document.getElementById("btn-export-csv").addEventListener("click", () =>
      exportCsvList(state.filtered, "aircraft_finder_export.csv")
    );
    document.getElementById("btn-export-favs").addEventListener("click", () => {
      const favs = state.aircraft.filter((a) => isFavorite(a));
      if (favs.length === 0) {
        showToast("No hay favoritas marcadas para exportar.", true);
        return;
      }
      exportCsvList(favs, "aircraft_finder_favoritos.csv");
    });

    document.getElementById("btn-add-compare-slot").addEventListener("click", () => {
      const val = Number(els.compareAddSelect.value);
      if (val) toggleCompare(val);
    });

    document.getElementById("btn-clear-compare").addEventListener("click", () => {
      state.compareIds = [];
      syncCompareUI();
    });
    document.getElementById("btn-dock-clear").addEventListener("click", () => {
      state.compareIds = [];
      syncCompareUI();
    });
    document.getElementById("btn-dock-open").addEventListener("click", () => {
      document.querySelector('.nav-tab[data-view="compare"]').click();
    });

    [els.rankingMetric, els.rankingOrder, els.rankingLimit, els.scatterX, els.scatterY].forEach((el) =>
      el.addEventListener("change", renderAnalyticsView)
    );

    els.dbSearch.addEventListener("input", () => {
      state.dbSearch = els.dbSearch.value;
      renderDatabaseView();
    });

    els.aircraftForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("form-id").value;
      const prevAircraft = id ? state.aircraft.find((x) => x.id === Number(id)) : null;
      const optInt = (elId) => {
        const v = document.getElementById(elId).value.trim();
        return v === "" ? null : Number(v);
      };
      const optStr = (elId) => {
        const v = document.getElementById(elId).value.trim();
        return v === "" ? null : v;
      };

      const body = {
        nombre: document.getElementById("form-nombre").value.trim(),
        tipo: document.getElementById("form-tipo").value,
        motor: document.getElementById("form-motor").value,
        ala: document.getElementById("form-ala").value,
        categoria: document.getElementById("form-categoria").value,
        capacidad: Number(document.getElementById("form-capacidad").value),
        alcance: Number(document.getElementById("form-alcance").value),
        precio: Number(document.getElementById("form-precio").value),
        precioHora: Number(document.getElementById("form-precio-hora").value),
        velocidadCrucero: optInt("form-velocidad"),
        techoVuelo: optInt("form-techo"),
        anio: optInt("form-anio"),
        pais: optStr("form-pais"),
        notas: optStr("form-notas"),
      };

      try {
        if (id) {
          const updated = await apiFetch(`/api/aircraft/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (prevAircraft && state.favorites.has(prevAircraft.nombre) && prevAircraft.nombre !== updated.nombre) {
            state.favorites.delete(prevAircraft.nombre);
            state.favorites.add(updated.nombre);
            saveFavorites();
          }
          showToast(`Aeronave "${body.nombre}" actualizada en aviones.txt.`);
        } else {
          await apiFetch("/api/aircraft", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          showToast(`Aeronave "${body.nombre}" agregada a aviones.txt.`);
        }
        closeModal("editor-modal");
        await loadData(false);
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("btn-shutdown-app").addEventListener("click", async () => {
      if (!window.confirm("¿Deseas detener el servidor local de Aircraft Finder?")) return;
      try {
        await apiFetch("/api/shutdown", { method: "POST" });
        showToast("Servidor detenido. Ya puedes cerrar esta pestaña.");
      } catch (_) {
        showToast("Servidor cerrado.");
      }
    });

    document.addEventListener("mousemove", (e) => {
      const dot = e.target.closest(".scatter-dot");
      if (!dot) {
        els.tooltip.classList.add("hidden");
        return;
      }
      const [name, vx, vy] = dot.dataset.tip.split("|");
      els.tooltip.innerHTML = `<strong>${escapeHtml(name)}</strong><br/>X: ${escapeHtml(vx)}<br/>Y: ${escapeHtml(vy)}`;
      const maxLeft = window.innerWidth - 270;
      const maxTop = window.innerHeight - 90;
      els.tooltip.style.left = `${Math.min(e.clientX + 14, maxLeft)}px`;
      els.tooltip.style.top = `${Math.min(e.clientY + 14, maxTop)}px`;
      els.tooltip.classList.remove("hidden");
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        e.preventDefault();
        els.searchInput.focus();
      } else if (e.key === "Escape") {
        closeModal("detail-modal");
        closeModal("editor-modal");
      }
    });
  }

  applyUnitPrefsUI();
  populateAirportSelectors();
  bindEvents();
  loadData(false).catch((err) => showToast(`Error cargando datos: ${err.message}`, true));
})();
