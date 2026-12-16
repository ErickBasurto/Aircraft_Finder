(() => {
  "use strict";

  const COMPARE_COLORS = ["#38bdf8", "#f59e0b", "#10b981", "#a78bfa"];

  const state = {
    version: "v2.0.0",
    dbPath: "aviones.txt",
    aircraft: [],
    filtered: [],
    view: "explore",
    unit: "metric", // metric | aero
    displayMode: "grid", // grid | table
    analyticsScope: "all", // all | filtered
    compareIds: [],
    filters: {
      search: "",
      tipo: "Cualquiera",
      motor: "Cualquiera",
      ala: "Cualquiera",
      categoria: "Cualquiera",
      preset: null,
      minCapacidad: "",
      minAlcance: "",
      maxPrecio: "",
      maxHora: "",
      minVelocidad: "",
      minTecho: "",
      sort: "nombre-asc",
    },
    dbSearch: "",
  };

  const els = {
    versionBadge: document.getElementById("app-version-badge"),
    footerVersion: document.getElementById("footer-version"),
    comparePill: document.getElementById("compare-count-pill"),
    kpis: document.getElementById("explore-kpis"),
    searchInput: document.getElementById("search-input"),
    comboWarning: document.getElementById("combo-warning"),
    resultsSummary: document.getElementById("results-summary"),
    resultsContainer: document.getElementById("aircraft-results"),
    sortSelect: document.getElementById("sort-select"),
    compareDock: document.getElementById("compare-dock"),
    compareDockChips: document.getElementById("compare-dock-chips"),
    compareSlots: document.getElementById("compare-slots"),
    compareAddSelect: document.getElementById("compare-add-select"),
    compareContent: document.getElementById("compare-content"),
    rankingMetric: document.getElementById("ranking-metric"),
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
    return `${formatNumber(km)} km`;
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
    return `$${formatNumber(m, 1)} M`;
  }

  function formatHourCost(usd) {
    return `$${formatNumber(usd, 0)}/h`;
  }

  function computeDerived(a) {
    const enduranceH = a.velocidadCrucero && a.velocidadCrucero > 0 ? a.alcance / a.velocidadCrucero : null;
    const maxMissionCost = enduranceH !== null ? enduranceH * a.precioHora : null;
    const costPerPaxHour = a.capacidad > 0 ? a.precioHora / a.capacidad : null;
    const rangePerMillion = a.precio > 0 ? a.alcance / a.precio : null;
    return { enduranceH, maxMissionCost, costPerPaxHour, rangePerMillion };
  }

  function silhouetteSvg(a) {
    if (a.capacidad === 0) {
      return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 4l2.2 8.5L29 14v2.2l-10.8-.7L17.5 23l3.5 3v1.8L16 26.5 11 27.8V26l3.5-3-.7-7.5L3 16.2V14l10.8-1.5L16 4z"/></svg>`;
    }
    if (a.ala === "Delta" || a.ala === "Variable") {
      return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 3l2.2 8 9.8 9.5V23l-9.5-2.2-.8 5.2 3.3 2.2v1.6L16 28.5 11 29.8v-1.6l3.3-2.2-.8-5.2L4 23v-2.5L13.8 11 16 3z"/></svg>`;
    }
    if (a.motor === "Helice") {
      return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 5l1.8 7.5L28 14v2.5l-10.2-.4-.5 6.8 3.7 2.5v1.8L16 26l-5 1.2v-1.8l3.7-2.5-.5-6.8L4 16.5V14l10.2-1.5L16 5z"/></svg>`;
    }
    return `<svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor"><path d="M16 4l2.4 8.5L29 16v2.4l-10.6-1.3-.6 6.8 3.7 2.6v1.8L16 27l-5.5 1.3v-1.8l3.7-2.6-.6-6.8L3 18.4V16l10.6-3.5L16 4z"/></svg>`;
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
    buildDynamicFilterButtons();
    applyFilters();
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

  function renderSegmentedGroup(containerId, key, values) {
    const container = document.getElementById(containerId);
    const allOptions = ["Cualquiera", ...values];
    container.innerHTML = allOptions
      .map((val) => {
        const active = state.filters[key] === val ? "active" : "";
        return `<button class="seg-btn ${active}" data-filter-key="${key}" data-filter-val="${escapeHtml(val)}">${escapeHtml(val)}</button>`;
      })
      .join("");
  }

  function buildDynamicFilterButtons() {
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

  function applyFilters() {
    const f = state.filters;
    const q = f.search.trim().toLowerCase();

    const list = state.aircraft.filter((a) => {
      if (f.tipo !== "Cualquiera" && a.tipo !== f.tipo) return false;
      if (f.motor !== "Cualquiera" && a.motor !== f.motor) return false;
      if (f.ala !== "Cualquiera" && a.ala !== f.ala) return false;
      if (f.categoria !== "Cualquiera" && a.categoria !== f.categoria) return false;

      if (f.preset === "drones" && a.capacidad !== 0) return false;
      if (f.preset === "supersonic" && (!a.velocidadCrucero || a.velocidadCrucero < 1200)) return false;
      if (f.preset === "longrange" && a.alcance < 10000) return false;
      if (f.preset === "budget" && a.precioHora > 3000) return false;

      if (f.minCapacidad !== "" && a.capacidad < Number(f.minCapacidad)) return false;
      if (f.minAlcance !== "" && a.alcance < Number(f.minAlcance)) return false;
      if (f.maxPrecio !== "" && a.precio > Number(f.maxPrecio)) return false;
      if (f.maxHora !== "" && a.precioHora > Number(f.maxHora)) return false;
      if (f.minVelocidad !== "" && (a.velocidadCrucero ?? 0) < Number(f.minVelocidad)) return false;
      if (f.minTecho !== "" && (a.techoVuelo ?? 0) < Number(f.minTecho)) return false;

      if (q) {
        const hay = `${a.nombre} ${a.tipo} ${a.motor} ${a.ala} ${a.categoria} ${a.pais ?? ""} ${a.notas ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (f.sort) {
        case "alcance-desc": return b.alcance - a.alcance;
        case "alcance-asc": return a.alcance - b.alcance;
        case "velocidad-desc": return (b.velocidadCrucero ?? 0) - (a.velocidadCrucero ?? 0);
        case "techo-desc": return (b.techoVuelo ?? 0) - (a.techoVuelo ?? 0);
        case "capacidad-desc": return b.capacidad - a.capacidad;
        case "precio-asc": return a.precio - b.precio;
        case "precio-desc": return b.precio - a.precio;
        case "hora-asc": return a.precioHora - b.precioHora;
        case "hora-desc": return b.precioHora - a.precioHora;
        case "anio-desc": return (b.anio ?? 0) - (a.anio ?? 0);
        default: return a.nombre.localeCompare(b.nombre, "es");
      }
    });

    state.filtered = list;
    checkComboWarning();
    renderKpis();
    renderResults();
    if (state.analyticsScope === "filtered") renderAnalyticsView();
  }

  function renderKpis() {
    const data = state.filtered;
    const total = state.aircraft.length;
    const maxRange = data.reduce((best, a) => (a.alcance > (best?.alcance ?? -1) ? a : best), null);
    const maxSpeed = data.reduce((best, a) => ((a.velocidadCrucero ?? -1) > (best?.velocidadCrucero ?? -1) ? a : best), null);
    const maxCeiling = data.reduce((best, a) => ((a.techoVuelo ?? -1) > (best?.techoVuelo ?? -1) ? a : best), null);
    const avgHour = data.length ? data.reduce((s, a) => s + a.precioHora, 0) / data.length : 0;

    els.kpis.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Aeronaves activas</div>
        <div class="kpi-value">${data.length} <span class="muted">/ ${total}</span></div>
        <div class="kpi-sub">${data.filter((a) => a.categoria === "Servicio").length} en servicio</div>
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
    els.resultsSummary.innerHTML = `Mostrando <strong>${list.length}</strong> de <strong>${state.aircraft.length}</strong> aeronaves`;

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
                  return `
                    <tr>
                      <td><strong class="card-title" data-action="detail" data-id="${a.id}">${escapeHtml(a.nombre)}</strong></td>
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
        const statusCls = a.categoria === "Servicio" ? "status-service" : "status-retired";
        const paxText = a.capacidad === 0 ? "0 (Dron)" : `${formatNumber(a.capacidad)} pax`;
        return `
          <article class="aircraft-card ${isCmp ? "is-compared" : ""}">
            <div class="card-top">
              <div class="card-title-group">
                <div class="silhouette-box">${silhouetteSvg(a)}</div>
                <div>
                  <h3 class="card-title" data-action="detail" data-id="${a.id}">${escapeHtml(a.nombre)}</h3>
                  <div class="card-meta">${escapeHtml(a.pais || "Origen N/D")}${a.anio ? ` · ${a.anio}` : ""}</div>
                </div>
              </div>
              <span class="status-badge ${statusCls}">${escapeHtml(a.categoria)}</span>
            </div>

            <div class="badge-row">
              <span class="tag tag-tipo-${escapeHtml(a.tipo)}">${escapeHtml(a.tipo)}</span>
              <span class="tag">${escapeHtml(a.motor)}</span>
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
              <div class="card-meta">${escapeHtml(a.tipo)} · ${escapeHtml(a.motor)}</div>
            </div>
            <button class="btn btn-ghost btn-sm" data-remove-compare="${a.id}">Quitar</button>
          </div>
        `;
      })
      .join("");

    els.compareAddSelect.innerHTML = state.aircraft
      .filter((a) => !state.compareIds.includes(a.id))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
      .map((a) => `<option value="${a.id}">${escapeHtml(a.nombre)} (${escapeHtml(a.tipo)})</option>`)
      .join("");

    if (selected.length === 0) {
      els.compareContent.innerHTML = `
        <div class="empty-state">
          <h3>Selecciona 2 a 4 aeronaves para comparar</h3>
          <p>Usa los duelos rápidos de arriba o haz clic en <strong>+ Comparar</strong> en cualquier tarjeta.</p>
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
          <h3>Radar de Desempeño Normalizado</h3>
          <p class="muted">Escala relativa respecto al máximo de la flota completa</p>
          <div id="compare-radar-wrap">${buildRadarSvg(selected)}</div>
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
    const fleet = state.aircraft.length ? state.aircraft : selected;
    const maxAlcance = Math.max(...fleet.map((a) => a.alcance), 1);
    const maxVel = Math.max(...fleet.map((a) => a.velocidadCrucero ?? 0), 1);
    const maxTecho = Math.max(...fleet.map((a) => a.techoVuelo ?? 0), 1);
    const maxCap = Math.max(...fleet.map((a) => a.capacidad), 1);
    const maxHora = Math.max(...fleet.map((a) => a.precioHora), 1);
    const maxPrecio = Math.max(...fleet.map((a) => a.precio), 1);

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

    return `<svg viewBox="0 0 380 350" width="100%" style="max-height:340px">${ringSvg}${axisSvg}${polySvg}</svg>`;
  }

  // -------------------- ANALÍTICA --------------------
  function getAnalyticsDataset() {
    return state.analyticsScope === "filtered" ? state.filtered : state.aircraft;
  }

  function metricValue(a, key) {
    if (key === "costoPorPaxHora") {
      return a.capacidad > 0 ? a.precioHora / a.capacidad : null;
    }
    return a[key] ?? null;
  }

  function formatMetricValue(val, key) {
    if (val === null || val === undefined) return "N/D";
    switch (key) {
      case "alcance": return formatDistance(val);
      case "velocidadCrucero": return formatSpeed(val);
      case "techoVuelo": return formatCeiling(val);
      case "capacidad": return `${formatNumber(val)} pax`;
      case "precio": return formatPriceM(val);
      case "precioHora": return formatHourCost(val);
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
    const limit = Number(els.rankingLimit.value) || 10;
    const rows = dataset
      .map((a) => ({ aircraft: a, val: metricValue(a, metric) }))
      .filter((r) => r.val !== null && Number.isFinite(r.val))
      .sort((a, b) => b.val - a.val)
      .slice(0, limit);

    if (rows.length === 0) {
      els.rankingChart.innerHTML = `<div class="empty-state">No hay datos numéricos disponibles para esta métrica.</div>`;
      return;
    }

    const maxVal = Math.max(...rows.map((r) => r.val), 1);
    const barHeight = 28;
    const height = rows.length * barHeight + 20;
    const width = 620;
    const leftPad = 195;
    const rightPad = 115;
    const plotW = width - leftPad - rightPad;

    const svgRows = rows
      .map((r, idx) => {
        const y = idx * barHeight + 10;
        const w = Math.max(4, (r.val / maxVal) * plotW);
        const color = r.aircraft.tipo === "Comercial" ? "#38bdf8" : r.aircraft.tipo === "Privado" ? "#f59e0b" : "#a78bfa";
        return `
          <g class="svg-rank-row" data-detail-id="${r.aircraft.id}" style="cursor:pointer">
            <text x="${leftPad - 8}" y="${y + 16}" fill="#cbd5e1" font-size="11.5" text-anchor="end">${escapeHtml(r.aircraft.nombre.slice(0, 26))}</text>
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

    const circles = pts
      .map((p) => {
        const cx = pad.left + ((p.x - minX) / spanX) * pw;
        const cy = pad.top + ph - ((p.y - minY) / spanY) * ph;
        const color = p.a.tipo === "Comercial" ? "#38bdf8" : p.a.tipo === "Privado" ? "#f59e0b" : "#a78bfa";
        return `<circle class="scatter-dot" data-detail-id="${p.a.id}" data-tip="${escapeHtml(p.a.nombre)}|${escapeHtml(formatMetricValue(p.x, xKey))}|${escapeHtml(formatMetricValue(p.y, yKey))}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.5" fill="${color}" fill-opacity="0.85" stroke="#070b12" stroke-width="1.2" style="cursor:pointer"/>`;
      })
      .join("");

    els.scatterChart.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" width="100%">
        ${gridLines}
        ${circles}
      </svg>
      <div class="badge-row" style="margin-top:6px">
        <span class="tag tag-tipo-Comercial">● Comercial</span>
        <span class="tag tag-tipo-Privado">● Privado</span>
        <span class="tag tag-tipo-Militar">● Militar</span>
      </div>
    `;
  }

  function renderDistributions(dataset) {
    const groups = [
      { title: "Por Tipo", key: "tipo", color: "#38bdf8" },
      { title: "Por Propulsión", key: "motor", color: "#f59e0b" },
      { title: "Por Tipo de Ala", key: "ala", color: "#a78bfa" },
      { title: "Por Estado", key: "categoria", color: "#10b981" },
    ];
    const total = dataset.length || 1;

    els.distributionCharts.innerHTML = groups
      .map((g) => {
        const counts = {};
        dataset.forEach((a) => {
          counts[a[g.key]] = (counts[a[g.key]] || 0) + 1;
        });
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        return `
          <div class="panel-card">
            <h3>${g.title}</h3>
            ${sorted
              .map(([label, count]) => {
                const pct = Math.round((count / total) * 100);
                return `
                  <div class="dist-row">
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
    const q = state.dbSearch.trim().toLowerCase();
    const rows = state.aircraft.filter((a) => {
      if (!q) return true;
      return `${a.nombre} ${a.tipo} ${a.motor} ${a.ala} ${a.categoria} ${a.pais ?? ""}`.toLowerCase().includes(q);
    });

    els.dbCountLabel.textContent = `${rows.length} de ${state.aircraft.length} registros`;
    els.dbTableBody.innerHTML = rows
      .map(
        (a) => `
          <tr>
            <td><strong class="card-title" data-action="detail" data-id="${a.id}">${escapeHtml(a.nombre)}</strong></td>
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
    const peers = state.aircraft.filter((x) => x.tipo === a.tipo);
    const pct = (val, fn) => {
      if (val === null || val === undefined || peers.length === 0) return 0;
      const below = peers.filter((p) => (fn(p) ?? 0) <= val).length;
      return Math.round((below / peers.length) * 100);
    };

    const isCmp = state.compareIds.includes(a.id);
    els.detailEyebrow.textContent = `${a.tipo.toUpperCase()} · ${a.motor.toUpperCase()} · ALA ${a.ala.toUpperCase()}`;
    els.detailTitle.textContent = a.nombre;
    els.detailBody.innerHTML = `
      <div class="badge-row">
        <span class="status-badge ${a.categoria === "Servicio" ? "status-service" : "status-retired"}">${escapeHtml(a.categoria)}</span>
        ${a.pais ? `<span class="tag">Origen: ${escapeHtml(a.pais)}</span>` : ""}
        ${a.anio ? `<span class="tag">Año: ${a.anio}</span>` : ""}
      </div>
      ${a.notas ? `<p style="margin:12px 0;color:#cbd5e1">${escapeHtml(a.notas)}</p>` : ""}

      <div class="detail-grid">
        <div class="detail-stat"><div class="detail-stat-label">Capacidad</div><div class="detail-stat-value">${a.capacidad === 0 ? "0 (No tripulada)" : `${formatNumber(a.capacidad)} pax`}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Alcance</div><div class="detail-stat-value">${formatDistance(a.alcance)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Velocidad de crucero</div><div class="detail-stat-value">${formatSpeed(a.velocidadCrucero)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Techo de vuelo</div><div class="detail-stat-value">${formatCeiling(a.techoVuelo)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Precio adquisición</div><div class="detail-stat-value">${formatPriceM(a.precio)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Costo por hora</div><div class="detail-stat-value">${formatHourCost(a.precioHora)}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Autonomía estimada</div><div class="detail-stat-value">${d.enduranceH !== null ? `${d.enduranceH.toFixed(1)} h` : "N/D"}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Costo misión máxima</div><div class="detail-stat-value">${d.maxMissionCost !== null ? `$${formatNumber(d.maxMissionCost, 0)}` : "N/D"}</div></div>
        <div class="detail-stat"><div class="detail-stat-label">Costo / pasajero-hora</div><div class="detail-stat-value">${d.costPerPaxHour !== null ? `$${formatNumber(d.costPerPaxHour, 1)}` : "N/A (Dron)"}</div></div>
      </div>

      <div class="panel-card" style="margin-top:12px">
        <h3>Percentil dentro de categoría ${escapeHtml(a.tipo)} (${peers.length} aeronaves)</h3>
        <div class="bar-row"><span>Alcance</span><div class="bar-track"><div class="bar-fill" style="width:${pct(a.alcance, (x) => x.alcance)}%;background:#38bdf8"></div></div><span class="num">${pct(a.alcance, (x) => x.alcance)}%</span></div>
        <div class="bar-row"><span>Velocidad crucero</span><div class="bar-track"><div class="bar-fill" style="width:${pct(a.velocidadCrucero, (x) => x.velocidadCrucero)}%;background:#f59e0b"></div></div><span class="num">${pct(a.velocidadCrucero, (x) => x.velocidadCrucero)}%</span></div>
        <div class="bar-row"><span>Techo de vuelo</span><div class="bar-track"><div class="bar-fill" style="width:${pct(a.techoVuelo, (x) => x.techoVuelo)}%;background:#a78bfa"></div></div><span class="num">${pct(a.techoVuelo, (x) => x.techoVuelo)}%</span></div>
      </div>

      <div class="form-actions">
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
      closeModal("detail-modal");
      showToast(`Aeronave "${a.nombre}" eliminada de aviones.txt.`);
      await loadData(false);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function exportFilteredCsv() {
    const cols = ["nombre", "capacidad", "alcance", "precio", "tipo", "motor", "precioHora", "ala", "categoria", "velocidadCrucero", "techoVuelo", "anio", "pais", "notas"];
    const lines = [cols.join(",")];
    state.filtered.forEach((a) => {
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
    link.download = "aircraft_finder_export.csv";
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exportadas ${state.filtered.length} aeronaves a CSV.`);
  }

  // -------------------- EVENTOS --------------------
  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.view = btn.dataset.view;
        document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${state.view}`));
        syncCompareUI();
        if (state.view === "analytics") renderAnalyticsView();
        if (state.view === "database") renderDatabaseView();
      });
    });

    document.querySelectorAll(".unit-btn[data-unit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.unit = btn.dataset.unit;
        document.querySelectorAll(".unit-btn[data-unit]").forEach((b) => b.classList.toggle("active", b === btn));
        renderKpis();
        renderResults();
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
        document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b === btn));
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

      const presetBtn = e.target.closest("[data-preset]");
      if (presetBtn) {
        const p = presetBtn.dataset.preset;
        state.filters.preset = state.filters.preset === p ? null : p;
        document.querySelectorAll("[data-preset]").forEach((b) => b.classList.toggle("active", b.dataset.preset === state.filters.preset));
        applyFilters();
        return;
      }

      const duelBtn = e.target.closest("[data-duel]");
      if (duelBtn) {
        const duels = {
          airliners: ["Airbus A350", "Boeing 787", "Boeing 747", "Airbus A320"],
          fighters: ["F-22 Raptor", "F-35 Lightning II", "Chengdu J-20", "Sukhoi Su-57"],
          supersonic: ["Concorde", "Lockheed SR-71 Blackbird", "XB-70 Valkyrie", "Mikoyan MiG-31"],
          bizjets: ["Bombardier Global 7500", "Gulfstream G650", "Dassault Falcon 8X", "Cessna Citation X"],
        };
        const names = duels[duelBtn.dataset.duel] || [];
        state.compareIds = names
          .map((n) => state.aircraft.find((a) => a.nombre === n)?.id)
          .filter(Boolean);
        syncCompareUI();
        return;
      }

      const actionEl = e.target.closest("[data-action]");
      if (actionEl) {
        const id = Number(actionEl.dataset.id);
        const action = actionEl.dataset.action;
        if (action === "detail") openDetailModal(id);
        else if (action === "toggle-compare") toggleCompare(id);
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
        tipo: "Cualquiera",
        motor: "Cualquiera",
        ala: "Cualquiera",
        categoria: "Cualquiera",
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
    document.getElementById("btn-export-csv").addEventListener("click", exportFilteredCsv);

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

    [els.rankingMetric, els.rankingLimit, els.scatterX, els.scatterY].forEach((el) =>
      el.addEventListener("change", renderAnalyticsView)
    );

    els.dbSearch.addEventListener("input", () => {
      state.dbSearch = els.dbSearch.value;
      renderDatabaseView();
    });

    els.aircraftForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("form-id").value;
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
          await apiFetch(`/api/aircraft/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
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
      els.tooltip.style.left = `${e.clientX + 14}px`;
      els.tooltip.style.top = `${e.clientY + 14}px`;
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

  bindEvents();
  loadData(false).catch((err) => showToast(`Error cargando datos: ${err.message}`, true));
})();
