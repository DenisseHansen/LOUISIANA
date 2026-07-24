(function () {
  const { cargarProyecto } = window.AltaltiumData;
  const { calcularProyecto, resumenGanttPorFase } = window.AltaltiumCalc;

  async function init() {
  const projectId = getProjectIdFromUrl();
  if (!projectId) {
    window.location.href = "proyectos.html";
    return;
  }
  const hideLoading = showLoadingOverlay();
  let project;
  try {
    project = await cargarProyecto(projectId);
  } catch (e) {
    hideLoading();
    showLoadErrorOverlay("No se pudo cargar el proyecto. Revisa tu conexión e intenta de nuevo.");
    return;
  }
  if (!requireProject(project)) return;
  const results = calcularProyecto(project);

  mountShell("index.html", project, { lockable: false });
  hideLoading();
  document.getElementById("linkCronograma").href = projectUrl("cronograma.html", project.id);

  document.getElementById("dhNombre").textContent = project.general.nombre || "—";
  document.getElementById("dhDireccion").innerHTML = project.general.mapsUrl
    ? `${project.general.direccion} · <a href="${project.general.mapsUrl}" target="_blank" rel="noopener">Ver en mapa ↗</a>`
    : project.general.direccion || "Dirección no capturada";

  function num(v) {
    const n = typeof v === "number" ? v : parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  }

  // ---------- Hero: foto + características del inmueble ----------
  // Datos del Estudio de Mercado → Edificio completo, para no duplicar captura.
  const edificio = project.estudiosMercado.edificio || {};
  const heroPhoto = document.getElementById("heroPhoto");
  const heroPhotoEmpty = document.getElementById("heroPhotoEmpty");
  if (project.general.fotoInmueble) {
    heroPhoto.src = project.general.fotoInmueble;
    heroPhoto.style.display = "block";
    heroPhotoEmpty.style.display = "none";
  } else {
    heroPhoto.style.display = "none";
    heroPhotoEmpty.style.display = "flex";
  }

  document.getElementById("heroAddress").textContent = edificio.direccionSujeto || project.general.direccion || "Dirección no capturada";

  function heroStat(label, value) {
    const div = document.createElement("div");
    div.className = "hero-stat";
    div.innerHTML = `<div class="label">${label}</div><div class="value">${value}</div>`;
    return div;
  }

  const tiposConUnidades = (project.tipologias || []).filter((t) => num(t.noDeptos) > 0).length;

  const heroStats = document.getElementById("heroStats");
  [
    ["Tipo vivienda", edificio.tipoVivienda || "—"],
    ["Antigüedad", edificio.antiguedad || "—"],
    ["Terreno", edificio.terrenoM2Sujeto != null ? `${fmtNumber(num(edificio.terrenoM2Sujeto))} m²` : "—"],
    ["Construcción", edificio.construccionM2Sujeto != null ? `${fmtNumber(num(edificio.construccionM2Sujeto))} m²` : "—"],
    ["Niveles", project.general.niveles != null ? `PB + ${fmtNumber(num(project.general.niveles))}` : "—"],
    ["Unidades", results.totalUnidades ? fmtNumber(results.totalUnidades) : "—"],
    ["Tipologías", tiposConUnidades || "—"],
    ["Uso de suelo", project.general.usoSuelo || "—"],
  ].forEach(([label, value]) => heroStats.appendChild(heroStat(label, value)));

  // ---------- Desglose de Inversión & Ganancia (resumido) ----------
  document.getElementById("bkTotal").textContent = fmtMoney(results.precioEsperado);

  function breakdownRow({ label, value, base, color, strong }) {
    const pct = base ? value / base : 0;
    const row = document.createElement("div");
    row.className = "breakdown-row" + (strong ? " strong" : "");
    row.innerHTML = `
      <span class="dot" style="background:${color}"></span>
      <span class="bk-label">${label}</span>
      <div class="bk-bar-track"><div class="bk-bar" style="width:${Math.min(100, Math.abs(pct) * 100)}%; background:${color}"></div></div>
      <span class="bk-amount">${fmtMoney(value)} <em>${fmtPercent(pct)}</em></span>
    `;
    return row;
  }

  const breakdownRows = document.getElementById("breakdownRows");
  const precioBase = results.precioEsperado;
  [
    { label: "Costo del Edificio", value: num(project.costosConstruccion.costoEdificio), color: "var(--chart-cat-1)" },
    { label: "Costo RENOVA", value: num(project.costosConstruccion.costoRenova), color: "var(--chart-cat-2)" },
    { label: "Gastos Operativos (con comisiones)", value: results.gastosOperativosTotal, color: "var(--chart-cat-3)" },
  ].forEach((r) => breakdownRows.appendChild(breakdownRow({ ...r, base: precioBase })));

  const divider = document.createElement("div");
  divider.className = "breakdown-divider";
  breakdownRows.appendChild(divider);

  breakdownRows.appendChild(breakdownRow({ label: "Total Gastos", value: results.gastosTotales, base: precioBase, color: "var(--ink-600)", strong: true }));
  breakdownRows.appendChild(
    breakdownRow({ label: "Ganancia del Proyecto", value: results.gananciaProyecto, base: precioBase, color: "var(--status-good)", strong: true })
  );

  // ---------- KPIs ----------
  function kpiCard(label, value, sub, alt) {
    const div = document.createElement("div");
    div.className = "kpi-card" + (alt ? " alt" : "");
    div.innerHTML = `
      <div class="kpi-label">${label}</div>
      <div class="kpi-value">${value}</div>
      ${sub ? `<div class="kpi-sub">${sub}</div>` : ""}
    `;
    return div;
  }

  const kpiGrid = document.getElementById("kpiGrid");
  kpiGrid.appendChild(kpiCard("Precio Esperado", fmtMoney(results.precioEsperado), `Máximo ${fmtMoney(results.precioMaximo)}`));
  kpiGrid.appendChild(kpiCard("Ganancia del Proyecto", fmtMoney(results.gananciaProyecto), `${fmtMoney(results.gananciaPorUnidad)} por unidad`, true));
  kpiGrid.appendChild(kpiCard("Margen de Utilidad", fmtPercent(results.margenUtilidad), "Ganancia / Precio Esperado"));
  kpiGrid.appendChild(kpiCard("Rendimiento", fmtPercent(results.rendimiento), "Ganancia / Inversión Inicial", true));

  function metricTile(label, value) {
    const div = document.createElement("div");
    div.className = "metric-tile";
    div.innerHTML = `<div class="m-label">${label}</div><div class="m-value">${value}</div>`;
    return div;
  }

  const metricGrid = document.getElementById("metricGrid");
  [
    ["ROI sobre Costo Total", fmtPercent(results.roiCostoTotal)],
    ["MOIC", fmtMultiplier(results.moic)],
    ["Rendimiento Anualizado", fmtPercent(results.rendimientoAnualizado)],
    ["Precio de Equilibrio", fmtMoney(results.precioEquilibrio)],
    ["Margen de Seguridad", fmtPercent(results.margenSeguridad)],
    ["Ganancia por m² Construido", fmtMoney(results.gananciaPorM2Construido)],
    ["Utilidad Neta después de ISR", fmtMoney(results.utilidadNetaDespuesISR)],
    ["Margen Neto (después de ISR)", fmtPercent(results.margenNeto)],
    ["Rendimiento Neto (después de ISR)", fmtPercent(results.rendimientoNeto)],
  ].forEach(([label, value]) => metricGrid.appendChild(metricTile(label, value)));

  // Gráfica — Margen vs Rendimiento vs ROI
  renderCategoryBarChart(document.getElementById("chartMetricas"), {
    items: [
      { label: "Margen de Utilidad", value: results.margenUtilidad },
      { label: "Rendimiento", value: results.rendimiento },
      { label: "ROI s/ Costo Total", value: results.roiCostoTotal },
    ],
    formatValue: fmtPercent,
    formatAxis: fmtPercent,
    colorVars: ["var(--chart-cat-1)", "var(--chart-cat-2)", "var(--chart-cat-3)"],
  });

  // Gráfica — Precio/m² modelo vs mercado, por tipología
  renderGroupedBarChart(document.getElementById("chartTipologias"), {
    categories: results.tipologias.map((t) => t.nombre),
    seriesA: { name: "Precio en modelo", values: results.tipologias.map((t) => t.precioM2) },
    seriesB: { name: "Valor $/m² de mercado", values: results.tipologias.map((t) => t.precioM2Mercado) },
    formatValue: fmtMoney,
  });

  // Cronograma — puntos principales (una barra por fase, sin desglose por tarea)
  renderGanttChart(document.getElementById("chartGanttResumen"), {
    tasks: resumenGanttPorFase(project.cronograma.gantt || []),
    areaColors: {
      ARQUITECTURA: "var(--chart-cat-1)",
      "CONSTRUCCIÓN": "var(--chart-cat-2)",
      VENTAS: "var(--chart-cat-3)",
    },
  });

  // Equipo
  const teamGrid = document.getElementById("teamGrid");
  (project.general.equipo || []).forEach((m) => {
    const div = document.createElement("div");
    div.className = "team-card";
    div.innerHTML = `<div class="role">${m.puesto}</div><div class="name">${m.nombre || ""}</div>`;
    teamGrid.appendChild(div);
  });

  // Ubicación
  document.getElementById("locInfo").textContent = project.general.direccion || "Dirección no capturada";
  const mapEmbed = document.getElementById("mapEmbed");
  if (project.general.direccion) {
    const iframe = document.createElement("iframe");
    iframe.loading = "lazy";
    iframe.referrerPolicy = "no-referrer-when-downgrade";
    iframe.src = `https://maps.google.com/maps?q=${encodeURIComponent(project.general.direccion)}&output=embed`;
    mapEmbed.appendChild(iframe);
  } else {
    mapEmbed.innerHTML = '<p style="padding:16px;color:var(--ink-400);">Captura la dirección en el formulario para ver el mapa.</p>';
  }
  }

  init();
})();
