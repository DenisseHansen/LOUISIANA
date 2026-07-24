/**
 * Motor de cálculo del proyecto. Sin dependencias de UI: recibe el objeto
 * `project` (ver data.js) y regresa resultados planos. Cuando exista
 * multi-proyecto, este mismo módulo se reutiliza sin cambios por proyecto.
 */

function num(v) {
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function safeDiv(a, b) {
  return b ? a / b : 0;
}

/** Promedio simple de una lista de valores, ignorando vacíos/no numéricos. */
function promedio(valores) {
  const nums = (valores || [])
    .filter((v) => v !== null && v !== undefined && v !== "")
    .map(num)
    .filter(Number.isFinite);
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** Moda (valor más frecuente) de una lista de valores, ignorando vacíos/no numéricos. */
function moda(valores) {
  const nums = (valores || [])
    .filter((v) => v !== null && v !== undefined && v !== "")
    .map(num)
    .filter(Number.isFinite);
  if (!nums.length) return null;
  const counts = new Map();
  nums.forEach((n) => counts.set(n, (counts.get(n) || 0) + 1));
  let best = nums[0];
  let bestCount = 0;
  counts.forEach((count, val) => {
    if (count > bestCount) {
      bestCount = count;
      best = val;
    }
  });
  return best;
}

/**
 * Valor $/m² = suma(valor actual) / suma(construcción m²) de los comparables
 * — promedio ponderado por m², no promedio simple de precios por m².
 */
function calcularValorMercado(comparables, m2Sujeto) {
  const lista = Array.isArray(comparables) ? comparables : [];
  const sumaValor = lista.reduce((acc, c) => acc + num(c.valorActual), 0);
  const sumaM2 = lista.reduce((acc, c) => acc + num(c.construccionM2), 0);
  const valorM2 = safeDiv(sumaValor, sumaM2);
  const valorEstimado = valorM2 * num(m2Sujeto);
  return { valorM2, valorEstimado };
}

function calcularEstudiosMercado(project) {
  const out = {};
  Object.keys(project.estudiosMercado || {}).forEach((key) => {
    const estudio = project.estudiosMercado[key];
    out[key] = calcularValorMercado(estudio.comparables, estudio.construccionM2Sujeto);
  });
  return out;
}

function calcularProyecto(project) {
  const estudios = calcularEstudiosMercado(project);

  // 4.3 — Unidades y precio de venta esperado
  // Precio $/m² final: manda el de Arquitectura (segunda opinión, sobre el
  // estudio de mercado); si Arquitectura no lo ha capturado, se usa el de
  // mercado como respaldo para que el cálculo nunca se quede en $0.
  const tipologias = (project.tipologias || []).map((t) => {
    const precioM2Mercado = estudios[t.id] ? estudios[t.id].valorM2 : 0;
    const precioM2Arquitectura = num(t.precioM2Arquitectura);
    const precioM2 = precioM2Arquitectura || precioM2Mercado;
    const valorTotal = num(t.noDeptos) * num(t.m2) * precioM2;
    return { ...t, precioM2Mercado, precioM2, valorTotal };
  });

  const valorEsperadoVenta = tipologias.reduce((acc, t) => acc + t.valorTotal, 0);
  const precioEsperado = valorEsperadoVenta;
  const precioMaximo = precioEsperado * 1.05;
  const totalUnidades = tipologias.reduce((acc, t) => acc + num(t.noDeptos), 0);
  const m2Tipo1 = num(tipologias[0] && tipologias[0].m2);

  // 4.4 — Costos de construcción
  const cc = project.costosConstruccion || {};
  const costoEdificio = num(cc.costoEdificio);
  const m2Edificio = num(cc.m2Edificio);
  const costoRenova = num(cc.costoRenova);
  const costoM2Edificio = safeDiv(costoEdificio, m2Edificio);
  const costoRenovaM2 = safeDiv(costoRenova, m2Edificio);
  const costoRenovaPorDepto = costoRenovaM2 * m2Tipo1;

  // 4.6 — Desglose auxiliar de Gastos Operativos
  const d = project.desgloseGastosOperativos || {};
  const subtotalDesglose =
    num(d.levantamiento) + num(d.planos) + num(d.renders) + num(d.recorridos) +
    num(d.residente) + num(d.controlObra) + num(d.dro);
  const factorAjuste = num(d.factorAjuste) || 1;
  const gastosOperativosDesglose = subtotalDesglose * factorAjuste;

  // 4.5 — Gastos operativos (línea por línea)
  const go = project.gastosOperativos || {};
  const comisionesRenova = costoRenova * num(go.pctComisionesRenova);
  const comisionesVenta = precioEsperado * num(go.pctComisionesVenta);
  const comisionesFinanciamiento = costoEdificio * num(go.pctComisionesFinanciamiento);

  const gastosOperativosTotal =
    num(go.agua) + num(go.luz) + num(go.predial) + num(go.hipoteca) +
    comisionesRenova + comisionesVenta + comisionesFinanciamiento +
    num(go.regimenCondominio) + num(go.desalojo) + num(go.licencias) +
    num(go.imprevistos) + gastosOperativosDesglose + num(go.pagoSinAnticipo) +
    num(go.isrLegacy);

  // 4.7 — Resultados principales
  const gastosTotales = gastosOperativosTotal + costoEdificio + costoRenova;
  const costoPorUnidad = safeDiv(gastosTotales, totalUnidades);
  const gananciaProyecto = precioEsperado - gastosTotales;
  const gananciaPorUnidad = safeDiv(gananciaProyecto, totalUnidades);

  const inversionInicial =
    num(go.hipoteca) + num(go.regimenCondominio) + num(go.desalojo) +
    num(go.licencias) + num(go.imprevistos) + gastosOperativosDesglose + costoRenova;

  const margenUtilidad = safeDiv(gananciaProyecto, precioEsperado);
  const rendimiento = safeDiv(gananciaProyecto, inversionInicial);

  // 4.8 — Cronograma y supuestos
  const cr = project.cronograma || {};
  const plazoConstruccionMeses = num(cr.plazoConstruccionMeses);
  const tiempoVentaMeses = num(cr.tiempoVentaMeses);
  const plazoTotalMeses = plazoConstruccionMeses + tiempoVentaMeses;
  const tasaISR = num(cr.tasaISR);

  // 4.9 — Métricas adicionales de decisión
  const roiCostoTotal = safeDiv(gananciaProyecto, gastosTotales);
  const moic = inversionInicial ? (gananciaProyecto + inversionInicial) / inversionInicial : 0;
  const rendimientoAnualizado = plazoTotalMeses
    ? Math.pow(1 + rendimiento, 12 / plazoTotalMeses) - 1
    : 0;
  const precioEquilibrio = gastosTotales;
  const margenSeguridad = safeDiv(precioEsperado - precioEquilibrio, precioEsperado);
  const gananciaPorM2Construido = safeDiv(gananciaProyecto, m2Edificio);
  const utilidadNetaDespuesISR = gananciaProyecto * (1 - tasaISR);
  const margenNeto = safeDiv(utilidadNetaDespuesISR, precioEsperado);
  const rendimientoNeto = safeDiv(utilidadNetaDespuesISR, inversionInicial);

  return {
    estudiosMercado: estudios,
    tipologias,
    valorEsperadoVenta,
    precioEsperado,
    precioMaximo,
    totalUnidades,
    costoM2Edificio,
    costoRenovaM2,
    costoRenovaPorDepto,
    subtotalDesglose,
    gastosOperativosDesglose,
    comisionesRenova,
    comisionesVenta,
    comisionesFinanciamiento,
    gastosOperativosTotal,
    gastosTotales,
    costoPorUnidad,
    gananciaProyecto,
    gananciaPorUnidad,
    inversionInicial,
    margenUtilidad,
    rendimiento,
    plazoTotalMeses,
    roiCostoTotal,
    moic,
    rendimientoAnualizado,
    precioEquilibrio,
    margenSeguridad,
    gananciaPorM2Construido,
    utilidadNetaDespuesISR,
    margenNeto,
    rendimientoNeto,
  };
}

/**
 * Resume el cronograma detallado (4.9) a una sola barra por fase, con la
 * semana de inicio más temprana y la semana fin más tardía de sus tareas.
 * Para el Resumen ejecutivo: "puntos principales" sin el desglose por tarea.
 */
function resumenGanttPorFase(tasks) {
  const orden = [];
  const porFase = new Map();
  (tasks || []).forEach((t) => {
    const inicio = num(t.semanaInicio) || 1;
    const duracion = Math.max(1, num(t.duracionSemanas) || 1);
    const fin = inicio + duracion - 1;
    const key = t.fase || "Sin fase";
    if (!porFase.has(key)) {
      porFase.set(key, { fase: key, area: t.area, inicio, fin });
      orden.push(key);
    } else {
      const cur = porFase.get(key);
      cur.inicio = Math.min(cur.inicio, inicio);
      cur.fin = Math.max(cur.fin, fin);
    }
  });
  return orden.map((key) => {
    const f = porFase.get(key);
    return { fase: "", concepto: f.fase, area: f.area, semanaInicio: f.inicio, duracionSemanas: f.fin - f.inicio + 1 };
  });
}

window.AltaltiumCalc = {
  calcularValorMercado,
  calcularEstudiosMercado,
  calcularProyecto,
  promedio,
  moda,
  resumenGanttPorFase,
};
