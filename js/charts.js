/**
 * Gráficas de barras en SVG plano (sin dependencias externas).
 * Specs de marca seguidos: barra <=24px, esquina superior redondeada 4px,
 * base cuadrada, gridlines hairline recesivas, etiqueta directa en el tope,
 * gap de 2px entre barras vecinas, tooltip por barra.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs || {}).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}

function roundedTopPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, Math.max(h, 0));
  if (h <= 0) return "";
  return `M${x},${y + h} L${x},${y + rr}
    Q${x},${y} ${x + rr},${y}
    L${x + w - rr},${y}
    Q${x + w},${y} ${x + w},${y + rr}
    L${x + w},${y + h} Z`;
}

function attachTooltip(wrap) {
  let tip = wrap.querySelector(".chart-tooltip");
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "chart-tooltip";
    wrap.appendChild(tip);
  }
  return {
    show(evt, html) {
      tip.innerHTML = html;
      tip.style.opacity = "1";
      const rect = wrap.getBoundingClientRect();
      tip.style.left = `${evt.clientX - rect.left}px`;
      tip.style.top = `${evt.clientY - rect.top}px`;
    },
    hide() {
      tip.style.opacity = "0";
    },
  };
}

function niceMax(value) {
  if (value <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const norm = value / magnitude;
  let step;
  if (norm <= 1) step = 1;
  else if (norm <= 2) step = 2;
  else if (norm <= 5) step = 5;
  else step = 10;
  return step * magnitude;
}

/**
 * Gráfica de una serie (una categoría = una barra). No requiere leyenda:
 * cada barra lleva su propio label directo debajo del eje.
 */
function renderCategoryBarChart(container, { items, formatValue, formatAxis, colorVars, height = 260 }) {
  container.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "chart-wrap";
  container.appendChild(wrap);
  const axisFmt = formatAxis || fmtMoneyCompact;

  const width = container.clientWidth || 420;
  const padL = 56, padR = 16, padT = 20, padB = 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = niceMax(Math.max(...items.map((i) => i.value), 1) * 1.15);

  const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img" });
  wrap.appendChild(svg);
  const tooltip = attachTooltip(wrap);

  // gridlines
  const steps = 4;
  for (let s = 0; s <= steps; s++) {
    const gy = padT + plotH - (plotH * s) / steps;
    svg.appendChild(svgEl("line", { x1: padL, x2: padL + plotW, y1: gy, y2: gy, stroke: "var(--chart-grid)", "stroke-width": 1 }));
    const val = (maxVal * s) / steps;
    const t = svgEl("text", { x: padL - 8, y: gy + 4, "text-anchor": "end", fill: "var(--chart-axis-text)", "font-size": 10 });
    t.textContent = axisFmt(val);
    svg.appendChild(t);
  }

  const n = items.length;
  const slotW = plotW / n;
  const barW = Math.min(24, slotW * 0.5);

  items.forEach((item, i) => {
    const cx = padL + slotW * i + slotW / 2;
    const barH = maxVal ? (item.value / maxVal) * plotH : 0;
    const x = cx - barW / 2;
    const y = padT + plotH - barH;
    const color = colorVars[i % colorVars.length];

    const path = svgEl("path", { d: roundedTopPath(x, y, barW, barH, 4), fill: color });
    path.style.cursor = "pointer";
    path.addEventListener("mousemove", (e) => tooltip.show(e, `<strong>${item.label}</strong><br/>${formatValue(item.value)}`));
    path.addEventListener("mouseleave", () => tooltip.hide());
    svg.appendChild(path);

    const valueLabel = svgEl("text", { x: cx, y: y - 8, "text-anchor": "middle", fill: "var(--ink-900)", "font-size": 11, "font-weight": 700 });
    valueLabel.textContent = formatValue(item.value);
    svg.appendChild(valueLabel);

    const catLabel = svgEl("text", { x: cx, y: padT + plotH + 18, "text-anchor": "middle", fill: "var(--ink-600)", "font-size": 11 });
    catLabel.textContent = item.label;
    svg.appendChild(catLabel);
  });

  // baseline
  svg.appendChild(svgEl("line", { x1: padL, x2: padL + plotW, y1: padT + plotH, y2: padT + plotH, stroke: "var(--chart-axis-text)", "stroke-width": 1 }));
}

/**
 * Gráfica de dos series agrupadas por categoría (ej. precio en modelo vs
 * valor de mercado, por tipología). Sí requiere leyenda: hay 2 series.
 */
function renderGroupedBarChart(container, { categories, seriesA, seriesB, formatValue, height = 280 }) {
  container.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "chart-wrap";
  container.appendChild(wrap);

  const width = container.clientWidth || 420;
  const padL = 64, padR = 16, padT = 20, padB = 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const allVals = [...seriesA.values, ...seriesB.values];
  const maxVal = niceMax(Math.max(...allVals, 1) * 1.15);

  const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img" });
  wrap.appendChild(svg);
  const tooltip = attachTooltip(wrap);

  const steps = 4;
  for (let s = 0; s <= steps; s++) {
    const gy = padT + plotH - (plotH * s) / steps;
    svg.appendChild(svgEl("line", { x1: padL, x2: padL + plotW, y1: gy, y2: gy, stroke: "var(--chart-grid)", "stroke-width": 1 }));
    const val = (maxVal * s) / steps;
    const t = svgEl("text", { x: padL - 8, y: gy + 4, "text-anchor": "end", fill: "var(--chart-axis-text)", "font-size": 10 });
    t.textContent = fmtMoneyCompact(val);
    svg.appendChild(t);
  }

  const n = categories.length;
  const slotW = plotW / n;
  const barW = Math.min(22, slotW * 0.32);
  const gap = 4;

  categories.forEach((cat, i) => {
    const slotCx = padL + slotW * i + slotW / 2;
    const xA = slotCx - barW - gap / 2;
    const xB = slotCx + gap / 2;

    [
      { x: xA, val: seriesA.values[i], color: "var(--chart-model)", name: seriesA.name },
      { x: xB, val: seriesB.values[i], color: "var(--chart-market)", name: seriesB.name },
    ].forEach((bar) => {
      const barH = maxVal ? (bar.val / maxVal) * plotH : 0;
      const y = padT + plotH - barH;
      const path = svgEl("path", { d: roundedTopPath(bar.x, y, barW, barH, 4), fill: bar.color });
      path.style.cursor = "pointer";
      path.addEventListener("mousemove", (e) => tooltip.show(e, `<strong>${cat}</strong><br/>${bar.name}: ${formatValue(bar.val)}`));
      path.addEventListener("mouseleave", () => tooltip.hide());
      svg.appendChild(path);
    });

    const catLabel = svgEl("text", { x: slotCx, y: padT + plotH + 18, "text-anchor": "middle", fill: "var(--ink-600)", "font-size": 11 });
    catLabel.textContent = cat;
    svg.appendChild(catLabel);
  });

  svg.appendChild(svgEl("line", { x1: padL, x2: padL + plotW, y1: padT + plotH, y2: padT + plotH, stroke: "var(--chart-axis-text)", "stroke-width": 1 }));

  const legend = document.createElement("div");
  legend.className = "chart-legend";
  legend.innerHTML = `
    <span><i class="sw" style="background:var(--chart-model)"></i>${seriesA.name}</span>
    <span><i class="sw" style="background:var(--chart-market)"></i>${seriesB.name}</span>
  `;
  container.appendChild(legend);
}

/**
 * Gantt de solo lectura: una fila por tarea, agrupadas por fase, con una
 * barra posicionada por semana sobre una línea de tiempo fija de N semanas.
 * areaColors: { "ARQUITECTURA": "var(--chart-cat-1)", ... }
 */
function renderGanttChart(container, { tasks, totalWeeks = 48, weeksPerMonth = 4, areaColors }) {
  container.innerHTML = "";
  if (!tasks || !tasks.length) {
    container.innerHTML = '<p style="padding:12px;color:var(--ink-400);font-size:0.85rem;">Sin tareas capturadas todavía.</p>';
    return;
  }

  const wrap = document.createElement("div");
  wrap.className = "gantt-wrap";
  container.appendChild(wrap);
  const tooltip = attachTooltip(wrap);

  const totalMonths = Math.ceil(totalWeeks / weeksPerMonth);
  const header = document.createElement("div");
  header.className = "gantt-row gantt-header-row";
  header.innerHTML = `
    <div class="gantt-label-col"></div>
    <div class="gantt-track-col gantt-months">
      ${Array.from({ length: totalMonths }, (_, i) => `<div class="gantt-month">MES ${i + 1}</div>`).join("")}
    </div>
  `;
  wrap.appendChild(header);

  const body = document.createElement("div");
  body.className = "gantt-body";
  wrap.appendChild(body);

  let lastFase = null;
  tasks.forEach((t) => {
    // fase vacío = vista resumida sin agrupar (una barra por fila, sin encabezado repetido).
    if (t.fase && t.fase !== lastFase) {
      lastFase = t.fase;
      const faseRow = document.createElement("div");
      faseRow.className = "gantt-fase-row";
      faseRow.textContent = t.fase;
      body.appendChild(faseRow);
    }

    const row = document.createElement("div");
    row.className = "gantt-row";

    const label = document.createElement("div");
    label.className = "gantt-label-col";
    label.textContent = t.concepto || "(sin nombre)";
    label.title = t.concepto || "";
    row.appendChild(label);

    const track = document.createElement("div");
    track.className = "gantt-track-col";
    const semanaInicio = Math.max(1, num(t.semanaInicio) || 1);
    const duracion = Math.max(1, num(t.duracionSemanas) || 1);
    const bar = document.createElement("div");
    bar.className = "gantt-bar";
    bar.style.left = `${((semanaInicio - 1) / totalWeeks) * 100}%`;
    bar.style.width = `${(duracion / totalWeeks) * 100}%`;
    bar.style.background = (areaColors && areaColors[t.area]) || "var(--chart-cat-1)";
    bar.addEventListener("mousemove", (e) =>
      tooltip.show(e, `<strong>${t.concepto || "(sin nombre)"}</strong><br/>${t.area || ""}<br/>Semana ${semanaInicio} – ${semanaInicio + duracion - 1}`)
    );
    bar.addEventListener("mouseleave", () => tooltip.hide());
    track.appendChild(bar);
    row.appendChild(track);

    body.appendChild(row);
  });

  if (areaColors) {
    const legend = document.createElement("div");
    legend.className = "chart-legend";
    legend.innerHTML = Object.entries(areaColors)
      .map(([name, color]) => `<span><i class="sw" style="background:${color}"></i>${name}</span>`)
      .join("");
    wrap.appendChild(legend);
  }
}
