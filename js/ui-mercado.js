(function () {
  const { cargarProyecto, guardarProyecto, nuevoComparable } = window.AltaltiumData;
  const { calcularValorMercado, promedio, moda } = window.AltaltiumCalc;

  let project;
  let activeKey;
  let save;

  async function init() {
  const projectId = getProjectIdFromUrl();
  if (!projectId) {
    window.location.href = "proyectos.html";
    return;
  }
  const hideLoading = showLoadingOverlay();
  try {
    project = await cargarProyecto(projectId);
  } catch (e) {
    hideLoading();
    showLoadErrorOverlay("No se pudo cargar el proyecto. Revisa tu conexión e intenta de nuevo.");
    return;
  }
  if (!requireProject(project)) return;
  activeKey = project.tipologias.length ? project.tipologias[0].id : "edificio";

  mountShell("mercado.html", project);
  hideLoading();

  const saveStatus = document.getElementById("saveStatus");
  save = createAutosave(() => guardarProyecto(project), saveStatus);

  function tabLabel(key) {
    if (key === "edificio") return "Edificio completo";
    const t = project.tipologias.find((x) => x.id === key);
    return t ? t.nombre : key;
  }

  function renderTabs() {
    const row = document.getElementById("tabRow");
    row.innerHTML = "";
    const keys = [...project.tipologias.map((t) => t.id), "edificio"];
    keys.forEach((key) => {
      const btn = document.createElement("button");
      btn.className = "tab-btn" + (key === activeKey ? " active" : "");
      btn.textContent = tabLabel(key);
      btn.addEventListener("click", () => {
        activeKey = key;
        renderAll();
      });
      row.appendChild(btn);
    });
  }

  function field(labelText, value, onChange, opts = {}) {
    const wrap = document.createElement("div");
    wrap.className = "field";
    const label = document.createElement("label");
    label.textContent = labelText;
    wrap.appendChild(label);
    let input;
    if (opts.type === "select") {
      input = document.createElement("select");
      opts.options.forEach((o) => {
        const optEl = document.createElement("option");
        optEl.value = o;
        optEl.textContent = o;
        if (o === value) optEl.selected = true;
        input.appendChild(optEl);
      });
    } else {
      input = document.createElement("input");
      input.type = opts.type || "text";
      input.value = value ?? "";
      if (opts.placeholder) input.placeholder = opts.placeholder;
    }
    input.addEventListener("input", () => {
      onChange(opts.type === "number" ? parseNumericInput(input.value) : input.value);
      save();
      renderResultados();
    });
    wrap.appendChild(input);
    return wrap;
  }

  function renderEncabezado() {
    const estudio = project.estudiosMercado[activeKey];
    const cont = document.getElementById("encabezado");
    cont.innerHTML = "";
    cont.appendChild(field("Dirección del inmueble sujeto", estudio.direccionSujeto, (v) => (estudio.direccionSujeto = v)));
    cont.appendChild(
      field("Tipo de vivienda", estudio.tipoVivienda, (v) => (estudio.tipoVivienda = v), {
        type: "select",
        options: ["DEPARTAMENTO", "EDIFICIO"],
      })
    );
    cont.appendChild(field("Antigüedad", estudio.antiguedad, (v) => (estudio.antiguedad = v), { placeholder: "A ESTRENAR / X años de antigüedad" }));
    cont.appendChild(field("Terreno m² (sujeto)", estudio.terrenoM2Sujeto, (v) => (estudio.terrenoM2Sujeto = v), { type: "number" }));
    cont.appendChild(field("Construcción m² (sujeto)", estudio.construccionM2Sujeto, (v) => (estudio.construccionM2Sujeto = v), { type: "number" }));
    cont.appendChild(field("Habitaciones (sujeto)", estudio.habitacionesSujeto, (v) => (estudio.habitacionesSujeto = v), { type: "number" }));
    cont.appendChild(field("Baños (sujeto)", estudio.banosSujeto, (v) => (estudio.banosSujeto = v), { type: "number" }));
    cont.appendChild(field("Estacionamientos (sujeto)", estudio.estacionamientosSujeto, (v) => (estudio.estacionamientosSujeto = v), { type: "number" }));
    cont.appendChild(field("Fecha del comparativo", estudio.fechaComparativo, (v) => (estudio.fechaComparativo = v), { type: "date" }));
  }

  function compField(value, onChange, type) {
    const input = document.createElement("input");
    input.type = type || "text";
    input.value = value ?? "";
    input.addEventListener("input", () => {
      onChange(type === "number" ? parseNumericInput(input.value) : input.value);
      save();
      renderResultados();
    });
    return input;
  }

  function renderComparables() {
    const estudio = project.estudiosMercado[activeKey];
    const tbody = document.getElementById("tbodyComparables");
    tbody.innerHTML = "";
    estudio.comparables.forEach((c, idx) => {
      const tr = document.createElement("tr");

      const tdNum = document.createElement("td");
      tdNum.textContent = idx + 1;
      tr.appendChild(tdNum);

      const cells = [
        ["direccion", "text"],
        ["terrenoM2", "number"],
        ["construccionM2", "number"],
        ["habitaciones", "number"],
        ["banos", "number"],
        ["estacionamientos", "number"],
        ["amenidades", "text"],
        ["valorActual", "number"],
        ["mantenimiento", "number"],
        ["notas", "text"],
        ["enlace", "url"],
      ];
      cells.forEach(([key, type]) => {
        const td = document.createElement("td");
        td.appendChild(compField(c[key], (v) => (c[key] = v), type));
        tr.appendChild(td);
      });

      const tdDel = document.createElement("td");
      const btnDel = document.createElement("button");
      btnDel.className = "btn btn-danger btn-sm";
      btnDel.textContent = "Quitar";
      btnDel.addEventListener("click", () => {
        estudio.comparables.splice(idx, 1);
        save();
        renderComparables();
        renderResultados();
      });
      tdDel.appendChild(btnDel);
      tr.appendChild(tdDel);

      tbody.appendChild(tr);
    });
  }

  function renderResumenTipologias() {
    const tbody = document.getElementById("tbodyResumenTipologias");
    tbody.innerHTML = "";
    project.tipologias.forEach((t) => {
      const estudio = project.estudiosMercado[t.id];
      const { valorM2, valorEstimado } = calcularValorMercado(estudio.comparables, estudio.construccionM2Sujeto);
      const tr = document.createElement("tr");
      if (t.id === activeKey) tr.className = "row-active";
      tr.innerHTML = `
        <td>${t.nombre}</td>
        <td class="num">${fmtMoney(valorM2)}</td>
        <td class="num">${fmtMoney(valorEstimado)}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderResultados() {
    const estudio = project.estudiosMercado[activeKey];
    const comps = estudio.comparables;

    document.getElementById("totalTerrenoM2").textContent = fmtNumber(promedio(comps.map((c) => c.terrenoM2)), 1);
    document.getElementById("totalConstruccionM2").textContent = fmtNumber(promedio(comps.map((c) => c.construccionM2)), 1);
    document.getElementById("totalHabitaciones").textContent = fmtNumber(moda(comps.map((c) => c.habitaciones)) ?? 0);
    document.getElementById("totalBanos").textContent = fmtNumber(moda(comps.map((c) => c.banos)) ?? 0);
    document.getElementById("totalEstacionamientos").textContent = fmtNumber(moda(comps.map((c) => c.estacionamientos)) ?? 0);
    document.getElementById("totalValorActual").textContent = fmtMoney(promedio(comps.map((c) => c.valorActual)));

    const { valorM2, valorEstimado } = calcularValorMercado(estudio.comparables, estudio.construccionM2Sujeto);
    document.getElementById("marketResultTipo").textContent = tabLabel(activeKey);
    document.getElementById("resValorM2").textContent = fmtMoney(valorM2) + " / m²";
    document.getElementById("resValorEstimado").textContent = fmtMoney(valorEstimado);

    renderResumenTipologias();
  }

  document.getElementById("btnAddComp").addEventListener("click", () => {
    project.estudiosMercado[activeKey].comparables.push(nuevoComparable());
    save();
    renderComparables();
    renderResultados();
  });

  function renderAll() {
    renderTabs();
    renderEncabezado();
    renderComparables();
    renderResultados();
  }

  renderAll();
  }

  init();
})();
