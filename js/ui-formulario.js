(function () {
  const { cargarProyecto, guardarProyecto, nuevaTareaGantt, nuevaTipologia, nuevoEstudioMercado } = window.AltaltiumData;
  const { calcularProyecto } = window.AltaltiumCalc;

  let project;
  let results;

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
  results = calcularProyecto(project);
  const calcRefs = {}; // name -> { el, formatter: (results) => string }
  const tipologiaRowRefs = []; // { precioEl, totalEl }

  mountShell("formulario.html", project);
  hideLoading();
  document.getElementById("linkDashboard").href = projectUrl("index.html", project.id);
  document.getElementById("linkEstudioMercado").href = projectUrl("mercado.html", project.id);

  const saveStatus = document.getElementById("saveStatus");
  const save = createAutosave(() => guardarProyecto(project), saveStatus);

  function get(path) {
    return path.split(".").reduce((o, k) => (o ? o[k] : undefined), project);
  }
  function set(path, value) {
    const keys = path.split(".");
    let obj = project;
    for (let i = 0; i < keys.length - 1; i++) obj = obj[keys[i]];
    obj[keys[keys.length - 1]] = value;
  }

  /** Input editable enlazado a una ruta del objeto project. No reconstruye el DOM al escribir. */
  function bound(labelText, path, opts = {}) {
    return makeField(labelText, get(path), {
      ...opts,
      onChange: (v) => {
        set(path, v);
        save();
        recompute();
      },
    });
  }

  /** Campo de solo lectura cuyo valor se refresca desde `results` en cada recálculo. */
  function calcField(labelText, key, formatter, opts = {}) {
    const wrap = makeField(labelText, formatter(results), { ...opts, calc: true });
    calcRefs[key] = { el: wrap._input, formatter };
    return wrap;
  }

  /** Redimensiona y comprime una imagen a JPEG antes de guardarla como base64 (localStorage es limitado). */
  function readImageAsCompressedDataUrl(file, maxWidth, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function renderFotoInmueble() {
    const cont = document.getElementById("fotoInmueble");
    cont.innerHTML = "";

    const img = document.createElement("img");
    img.className = "photo-preview";
    if (project.general.fotoInmueble) img.src = project.general.fotoInmueble;
    cont.appendChild(img);

    const controls = document.createElement("div");
    const inputFile = document.createElement("input");
    inputFile.type = "file";
    inputFile.accept = "image/*";
    inputFile.addEventListener("change", () => {
      const file = inputFile.files[0];
      if (!file) return;
      readImageAsCompressedDataUrl(file, 1200, (dataUrl) => {
        project.general.fotoInmueble = dataUrl;
        img.src = dataUrl;
        save();
      });
    });
    controls.appendChild(inputFile);

    if (project.general.fotoInmueble) {
      const btnQuitar = document.createElement("button");
      btnQuitar.type = "button";
      btnQuitar.className = "btn btn-danger btn-sm";
      btnQuitar.textContent = "Quitar foto";
      btnQuitar.style.marginLeft = "10px";
      btnQuitar.addEventListener("click", () => {
        project.general.fotoInmueble = null;
        save();
        renderFotoInmueble();
      });
      controls.appendChild(btnQuitar);
    }
    cont.appendChild(controls);
  }

  function renderGeneral() {
    const cont = document.getElementById("general");
    cont.innerHTML = "";
    cont.appendChild(bound("Nombre del proyecto", "general.nombre"));
    cont.appendChild(bound("Dirección", "general.direccion"));
    cont.appendChild(bound("Link de ubicación (Google Maps)", "general.mapsUrl", { placeholder: "https://maps.app.goo.gl/..." }));
    cont.appendChild(bound("Uso de suelo", "general.usoSuelo"));
    cont.appendChild(bound("Niveles", "general.niveles", { type: "number", help: "Niveles arriba de planta baja. En el Resumen se muestra como 'PB + N'." }));
    renderFotoInmueble();

    const equipoCont = document.getElementById("equipo");
    equipoCont.innerHTML = "";
    project.general.equipo.forEach((miembro) => {
      const box = document.createElement("div");
      box.className = "field";
      box.appendChild(
        makeField("Puesto", miembro.puesto, {
          onChange: (v) => {
            miembro.puesto = v;
            save();
          },
        })
      );
      box.appendChild(
        makeField("Nombre", miembro.nombre, {
          onChange: (v) => {
            miembro.nombre = v;
            save();
          },
        })
      );
      equipoCont.appendChild(box);
    });
  }

  function renderTipologias() {
    const tbody = document.getElementById("tbodyTipologias");
    tbody.innerHTML = "";
    tipologiaRowRefs.length = 0;

    project.tipologias.forEach((t, idx) => {
      const tr = document.createElement("tr");

      const tdNombre = document.createElement("td");
      const inpNombre = document.createElement("input");
      inpNombre.value = t.nombre;
      inpNombre.addEventListener("input", () => {
        t.nombre = inpNombre.value;
        save();
      });
      tdNombre.appendChild(inpNombre);
      tr.appendChild(tdNombre);

      const tdDeptos = document.createElement("td");
      const inpDeptos = document.createElement("input");
      inpDeptos.type = "number";
      inpDeptos.value = t.noDeptos ?? "";
      inpDeptos.addEventListener("input", () => {
        t.noDeptos = parseNumericInput(inpDeptos.value);
        save();
        recompute();
      });
      tdDeptos.appendChild(inpDeptos);
      tr.appendChild(tdDeptos);

      const tdM2 = document.createElement("td");
      const inpM2 = document.createElement("input");
      inpM2.type = "number";
      inpM2.value = t.m2 ?? "";
      inpM2.addEventListener("input", () => {
        t.m2 = parseNumericInput(inpM2.value);
        save();
        recompute();
      });
      tdM2.appendChild(inpM2);
      tr.appendChild(tdM2);

      const tdPrecioMercado = document.createElement("td");
      tdPrecioMercado.className = "num";
      tdPrecioMercado.title = "Viene del Estudio de Mercado de esta tipología";
      tr.appendChild(tdPrecioMercado);

      const tdPrecioArq = document.createElement("td");
      const inpPrecioArq = document.createElement("input");
      inpPrecioArq.type = "number";
      inpPrecioArq.value = t.precioM2Arquitectura ?? "";
      inpPrecioArq.title = "Segunda opinión de Arquitectura. Si se llena, este precio manda sobre el de Mercado en todos los cálculos.";
      inpPrecioArq.addEventListener("input", () => {
        t.precioM2Arquitectura = parseNumericInput(inpPrecioArq.value);
        save();
        recompute();
      });
      tdPrecioArq.appendChild(inpPrecioArq);
      tr.appendChild(tdPrecioArq);

      const tdTotal = document.createElement("td");
      tdTotal.className = "num";
      tdTotal.title = "Con el precio final: Arquitectura si está capturado, si no, el de Mercado";
      tr.appendChild(tdTotal);

      const tdDel = document.createElement("td");
      const btnDel = document.createElement("button");
      btnDel.className = "btn btn-danger btn-sm";
      btnDel.textContent = "Quitar";
      btnDel.addEventListener("click", () => {
        const tieneComparables = (project.estudiosMercado[t.id] || {}).comparables || [];
        const hayDatos = tieneComparables.some((c) => c.direccion || c.valorActual) || t.noDeptos || t.m2;
        const mensaje = hayDatos
          ? `"${t.nombre}" ya tiene datos capturados (comparables y/o unidades). Si la quitas, se borra también su Estudio de Mercado. ¿Seguro?`
          : `¿Quitar "${t.nombre}"?`;
        if (!window.confirm(mensaje)) return;
        project.tipologias.splice(idx, 1);
        delete project.estudiosMercado[t.id];
        save();
        renderTipologias();
        recompute();
      });
      tdDel.appendChild(btnDel);
      tr.appendChild(tdDel);

      tbody.appendChild(tr);
      tipologiaRowRefs[idx] = { precioEl: tdPrecioMercado, totalEl: tdTotal };
    });

    const resumen = document.getElementById("resumenVentas");
    resumen.innerHTML = "";
    resumen.appendChild(calcField("Valor Esperado de Venta (total)", "valorEsperadoVenta", (r) => fmtMoney(r.valorEsperadoVenta)));
    resumen.appendChild(calcField("Precio Esperado", "precioEsperado", (r) => fmtMoney(r.precioEsperado)));
    resumen.appendChild(calcField("Precio Máximo (+5%)", "precioMaximo", (r) => fmtMoney(r.precioMaximo)));
    resumen.appendChild(calcField("No. total de unidades", "totalUnidades", (r) => fmtNumber(r.totalUnidades)));
  }

  document.getElementById("btnAddTipologia").addEventListener("click", () => {
    const tipologia = nuevaTipologia();
    project.tipologias.push(tipologia);
    project.estudiosMercado[tipologia.id] = nuevoEstudioMercado();
    save();
    renderTipologias();
    recompute();
  });

  function renderCostos() {
    const cont = document.getElementById("costos");
    cont.innerHTML = "";
    cont.appendChild(bound("Costo del Edificio (adquisición)", "costosConstruccion.costoEdificio", { type: "number" }));
    cont.appendChild(bound("M² del Edificio", "costosConstruccion.m2Edificio", { type: "number" }));
    cont.appendChild(calcField("Costo por m² del Edificio", "costoM2Edificio", (r) => fmtMoney(r.costoM2Edificio)));
    cont.appendChild(bound("Costo RENOVA", "costosConstruccion.costoRenova", { type: "number" }));
    cont.appendChild(calcField("Costo RENOVA por m²", "costoRenovaM2", (r) => fmtMoney(r.costoRenovaM2)));
    cont.appendChild(calcField("Costo RENOVA por depto (tipo 1)", "costoRenovaPorDepto", (r) => fmtMoney(r.costoRenovaPorDepto)));
  }

  function renderDesglose() {
    const cont = document.getElementById("desglose");
    cont.innerHTML = "";
    [
      ["Levantamiento", "desgloseGastosOperativos.levantamiento"],
      ["Planos", "desgloseGastosOperativos.planos"],
      ["Renders", "desgloseGastosOperativos.renders"],
      ["Recorridos", "desgloseGastosOperativos.recorridos"],
      ["Residente", "desgloseGastosOperativos.residente"],
      ["Control de Obra", "desgloseGastosOperativos.controlObra"],
      ["DRO", "desgloseGastosOperativos.dro"],
    ].forEach(([label, path]) => cont.appendChild(bound(label, path, { type: "number" })));
    cont.appendChild(calcField("Subtotal desglose", "subtotalDesglose", (r) => fmtMoney(r.subtotalDesglose)));
    cont.appendChild(bound("Factor de ajuste", "desgloseGastosOperativos.factorAjuste", { type: "number", help: "Ej. 1.25 = 25% extra" }));
    cont.appendChild(
      calcField("Gastos Operativos (usado en 4.5)", "gastosOperativosDesglose", (r) => fmtMoney(r.gastosOperativosDesglose), {
        help: "Subtotal × Factor de ajuste",
      })
    );
  }

  function renderGastos() {
    const cont = document.getElementById("gastos");
    cont.innerHTML = "";
    cont.appendChild(bound("Agua", "gastosOperativos.agua", { type: "number" }));
    cont.appendChild(bound("Luz", "gastosOperativos.luz", { type: "number" }));
    cont.appendChild(bound("Predial", "gastosOperativos.predial", { type: "number" }));
    cont.appendChild(bound("Hipoteca", "gastosOperativos.hipoteca", { type: "number" }));

    cont.appendChild(bound("% Comisiones RENOVA", "gastosOperativos.pctComisionesRenova", { type: "percent" }));
    cont.appendChild(calcField("Comisiones RENOVA", "comisionesRenova", (r) => fmtMoney(r.comisionesRenova), { help: "Costo RENOVA × %" }));

    cont.appendChild(bound("% Comisiones Venta", "gastosOperativos.pctComisionesVenta", { type: "percent" }));
    cont.appendChild(calcField("Comisiones Venta", "comisionesVenta", (r) => fmtMoney(r.comisionesVenta), { help: "Precio Esperado × %" }));

    cont.appendChild(bound("% Comisiones Financiamiento", "gastosOperativos.pctComisionesFinanciamiento", { type: "percent" }));
    cont.appendChild(
      calcField("Comisiones Financiamiento", "comisionesFinanciamiento", (r) => fmtMoney(r.comisionesFinanciamiento), {
        help: "Costo del Edificio × %",
      })
    );

    cont.appendChild(bound("Régimen de condominio", "gastosOperativos.regimenCondominio", { type: "number" }));
    cont.appendChild(bound("Desalojo", "gastosOperativos.desalojo", { type: "number" }));
    cont.appendChild(bound("Licencias", "gastosOperativos.licencias", { type: "number" }));
    cont.appendChild(bound("Imprevistos", "gastosOperativos.imprevistos", { type: "number" }));
    cont.appendChild(calcField("Gastos Operativos (desglose 4.6)", "gastosOperativosDesgloseRepeat", (r) => fmtMoney(r.gastosOperativosDesglose)));
    cont.appendChild(bound("Pago sin Anticipo", "gastosOperativos.pagoSinAnticipo", { type: "number" }));
    cont.appendChild(
      bound("ISR (línea heredada del Excel)", "gastosOperativos.isrLegacy", {
        type: "number",
        help: "Casi siempre 0. No confundir con la Tasa ISR de 4.8 (esa es % sobre la ganancia).",
      })
    );
    cont.appendChild(
      calcField("Gastos Operativos (total)", "gastosOperativosTotal", (r) => fmtMoney(r.gastosOperativosTotal), {
        help: "Suma de TODAS las líneas de esta sección",
      })
    );
  }

  function renderCronograma() {
    const cont = document.getElementById("cronograma");
    cont.innerHTML = "";
    cont.appendChild(bound("Plazo de Construcción (meses)", "cronograma.plazoConstruccionMeses", { type: "number" }));
    cont.appendChild(bound("Tiempo de Venta (meses)", "cronograma.tiempoVentaMeses", { type: "number" }));
    cont.appendChild(calcField("Plazo Total del Proyecto (meses)", "plazoTotalMeses", (r) => fmtNumber(r.plazoTotalMeses)));
    cont.appendChild(
      bound("Tasa ISR (%)", "cronograma.tasaISR", {
        type: "percent",
        pending: true,
        help: "Pendiente de confirmar — tasa sobre la ganancia ya calculada, distinta de la línea ISR de 4.5.",
      })
    );
  }

  function ganttCell(value, onChange, opts = {}) {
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
    }
    input.addEventListener("input", () => {
      onChange(opts.type === "number" ? parseNumericInput(input.value) : input.value);
      save();
      renderGanttReadOnlyCells();
    });
    return input;
  }

  const ganttRowRefs = []; // { finEl, tarea }

  function renderGanttReadOnlyCells() {
    ganttRowRefs.forEach(({ finEl, tarea }) => {
      const inicio = num(tarea.semanaInicio);
      const duracion = num(tarea.duracionSemanas);
      finEl.textContent = inicio && duracion ? String(inicio + duracion - 1) : "—";
    });
  }

  function renderGanttTable() {
    const tbody = document.getElementById("tbodyGantt");
    tbody.innerHTML = "";
    ganttRowRefs.length = 0;

    project.cronograma.gantt.forEach((tarea, idx) => {
      const tr = document.createElement("tr");

      const tdFase = document.createElement("td");
      tdFase.appendChild(ganttCell(tarea.fase, (v) => (tarea.fase = v)));
      tr.appendChild(tdFase);

      const tdConcepto = document.createElement("td");
      tdConcepto.appendChild(ganttCell(tarea.concepto, (v) => (tarea.concepto = v)));
      tr.appendChild(tdConcepto);

      const tdArea = document.createElement("td");
      tdArea.appendChild(
        ganttCell(tarea.area, (v) => (tarea.area = v), { type: "select", options: ["ARQUITECTURA", "CONSTRUCCIÓN", "VENTAS"] })
      );
      tr.appendChild(tdArea);

      const tdInicio = document.createElement("td");
      tdInicio.appendChild(ganttCell(tarea.semanaInicio, (v) => (tarea.semanaInicio = v), { type: "number" }));
      tr.appendChild(tdInicio);

      const tdDuracion = document.createElement("td");
      tdDuracion.appendChild(ganttCell(tarea.duracionSemanas, (v) => (tarea.duracionSemanas = v), { type: "number" }));
      tr.appendChild(tdDuracion);

      const tdFin = document.createElement("td");
      tdFin.className = "num";
      tr.appendChild(tdFin);

      const tdDel = document.createElement("td");
      const btnDel = document.createElement("button");
      btnDel.className = "btn btn-danger btn-sm";
      btnDel.textContent = "Quitar";
      btnDel.addEventListener("click", () => {
        project.cronograma.gantt.splice(idx, 1);
        save();
        renderGanttTable();
      });
      tdDel.appendChild(btnDel);
      tr.appendChild(tdDel);

      tbody.appendChild(tr);
      ganttRowRefs.push({ finEl: tdFin, tarea });
    });

    renderGanttReadOnlyCells();
  }

  document.getElementById("btnAddTarea").addEventListener("click", () => {
    project.cronograma.gantt.push(nuevaTareaGantt());
    save();
    renderGanttTable();
  });

  function tile(label, key, formatter) {
    const div = document.createElement("div");
    div.className = "metric-tile";
    div.innerHTML = `<div class="m-label">${label}</div><div class="m-value"></div>`;
    calcRefs[key] = { el: div.querySelector(".m-value"), formatter, isText: true };
    return div;
  }

  function renderResultados() {
    const cont = document.getElementById("resultados");
    cont.innerHTML = "";
    cont.appendChild(tile("Gastos Totales", "gastosTotales", (r) => fmtMoney(r.gastosTotales)));
    cont.appendChild(tile("Costo por Unidad", "costoPorUnidad", (r) => fmtMoney(r.costoPorUnidad)));
    cont.appendChild(tile("Ganancia del Proyecto", "gananciaProyecto", (r) => fmtMoney(r.gananciaProyecto)));
    cont.appendChild(tile("Ganancia por Unidad", "gananciaPorUnidad", (r) => fmtMoney(r.gananciaPorUnidad)));
    cont.appendChild(tile("Inversión Inicial", "inversionInicial", (r) => fmtMoney(r.inversionInicial)));
    cont.appendChild(tile("Margen de Utilidad", "margenUtilidad", (r) => fmtPercent(r.margenUtilidad)));
    cont.appendChild(tile("Rendimiento", "rendimiento", (r) => fmtPercent(r.rendimiento)));
  }

  /** Recalcula y refresca SOLO los campos de solo-lectura, sin reconstruir inputs (no roba el foco). */
  function recompute() {
    results = calcularProyecto(project);
    Object.values(calcRefs).forEach(({ el, formatter, isText }) => {
      const text = formatter(results);
      if (isText) el.textContent = text;
      else el.value = text;
    });
    results.tipologias.forEach((r, idx) => {
      const refs = tipologiaRowRefs[idx];
      if (!refs) return;
      refs.precioEl.textContent = fmtMoney(r.precioM2Mercado);
      refs.totalEl.textContent = fmtMoney(r.valorTotal);
    });
  }

  function buildAll() {
    renderGeneral();
    renderTipologias();
    renderCostos();
    renderDesglose();
    renderGastos();
    renderCronograma();
    renderGanttTable();
    renderResultados();
    document.getElementById("legendHost").appendChild(fieldLegend());
    recompute();
  }

  buildAll();
  }

  init();
})();
