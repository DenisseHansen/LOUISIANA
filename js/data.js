/**
 * Modelo de datos + persistencia multi-proyecto.
 *
 * Cada proyecto es UN objeto JSON serializable (`project`), igual que antes.
 * Ahora puede haber varios: un índice liviano (`PROJECTS_INDEX_KEY`) lista
 * los proyectos existentes, y cada uno vive completo bajo su propia llave
 * (`projectStorageKey(id)`). `proyectos.html` es la puerta de entrada.
 */

const PROJECTS_INDEX_KEY = "altaltium.projects";
const LEGACY_STORAGE_KEY = "altaltium.louisiana203.project";
const LEGACY_MIGRATION_FLAG = "altaltium.migrated.louisiana203";

function projectStorageKey(id) {
  return `altaltium.project.${id}`;
}

function generarId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function nuevoComparable() {
  return {
    direccion: "",
    terrenoM2: null,
    construccionM2: null,
    habitaciones: null,
    banos: null,
    estacionamientos: null,
    amenidades: "",
    valorActual: null,
    mantenimiento: null,
    notas: "",
    enlace: "",
  };
}

function nuevoEstudioMercado() {
  return {
    direccionSujeto: "",
    tipoVivienda: "DEPARTAMENTO",
    antiguedad: "A ESTRENAR",
    terrenoM2Sujeto: null,
    construccionM2Sujeto: null,
    habitacionesSujeto: null,
    banosSujeto: null,
    estacionamientosSujeto: null,
    fechaComparativo: "",
    comparables: [nuevoComparable(), nuevoComparable(), nuevoComparable()],
  };
}

function nuevaTareaGantt() {
  return { fase: "", concepto: "", area: "ARQUITECTURA", semanaInicio: null, duracionSemanas: null };
}

function nuevaTipologia() {
  return { id: generarId(), nombre: "Nueva tipología", noDeptos: null, m2: null, precioM2Arquitectura: null };
}

/**
 * Transcripción del cronograma en PDF que subió la usuaria (Louisiana 203).
 * Es un punto de partida editable: las semanas se estimaron a partir del
 * orden y la cantidad de marcas "x" de cada tarea en el PDF original, no
 * son pixel-perfect. Se revisan y ajustan a mano en Captura del proyecto.
 * Específico de Louisiana 203 — los proyectos nuevos arrancan con [] vacío.
 */
function cronogramaSeedLouisiana203() {
  const ARQ = "ARQUITECTURA";
  const CON = "CONSTRUCCIÓN";
  const VTA = "VENTAS";
  const rows = [
    ["1 · Arranque", "Levantamiento", ARQ, 1, 2],
    ["1 · Arranque", "Proyecto ejecutivo", ARQ, 2, 3],
    ["1 · Arranque", "Artículo 62", ARQ, 1, 24],
    ["1 · Arranque", "Licencia de construcción especial para andamios", ARQ, 1, 14],
    ["1 · Arranque", "Memoria descriptiva para Régimen en Condominio", ARQ, 3, 2],
    ["1 · Arranque", "Presupuesto paramétrico", ARQ, 1, 3],

    ["2 · Compras", "Presupuesto y catálogo de conceptos", CON, 5, 1],
    ["2 · Compras", "Cotizaciones", CON, 6, 2],
    ["2 · Compras", "Aprobación de presupuesto y proveedores", ARQ, 7, 1],
    ["2 · Compras", "Logística de compras y entregas", CON, 8, 1],

    ["3 · Obra gris", "Demoliciones generales niveles 1-2", CON, 9, 2],
    ["3 · Obra gris", "Instalaciones sanitarias niveles 1-2", CON, 10, 2],
    ["3 · Obra gris", "Instalaciones hidráulicas niveles 1-2", CON, 10, 2],
    ["3 · Obra gris", "Demoliciones generales niveles 3-4", CON, 12, 2],
    ["3 · Obra gris", "Instalaciones sanitarias niveles 3-4", CON, 13, 2],
    ["3 · Obra gris", "Instalaciones hidráulicas niveles 3-4", CON, 13, 2],
    ["3 · Obra gris", "Demoliciones generales niveles 5-6", CON, 15, 2],
    ["3 · Obra gris", "Instalaciones sanitarias niveles 5-6", CON, 16, 2],
    ["3 · Obra gris", "Instalaciones hidráulicas niveles 5-6", CON, 16, 2],
    ["3 · Obra gris", "Demoliciones generales niveles 7-8", CON, 18, 2],
    ["3 · Obra gris", "Instalaciones sanitarias niveles 7-8", CON, 19, 2],
    ["3 · Obra gris", "Instalaciones hidráulicas niveles 7-8", CON, 19, 2],
    ["3 · Obra gris", "Demoliciones generales Azotea", CON, 21, 2],
    ["3 · Obra gris", "Instalaciones sanitarias Azotea", CON, 22, 2],
    ["3 · Obra gris", "Instalaciones hidráulicas Azotea", CON, 22, 2],
    ["3 · Obra gris", "Instalación de gas natural", CON, 23, 1],
    ["3 · Obra gris", "Pruebas de instalaciones", CON, 24, 1],

    ["4 · Obra blanca", "Aplanados niveles 1-2", CON, 17, 3],
    ["4 · Obra blanca", "Pisos niveles 1-2", CON, 18, 3],
    ["4 · Obra blanca", "Cancelería niveles 1-2", CON, 19, 2],
    ["4 · Obra blanca", "Instalación cocinas y carpinterías niveles 1-2", CON, 19, 3],
    ["4 · Obra blanca", "Colocación de accesorios y muebles sanitarios niveles 1-2", CON, 21, 1],
    ["4 · Obra blanca", "Aplanados niveles 3-4", CON, 20, 3],
    ["4 · Obra blanca", "Pisos niveles 3-4", CON, 21, 3],
    ["4 · Obra blanca", "Cancelería niveles 3-4", CON, 22, 2],
    ["4 · Obra blanca", "Instalación cocinas y carpinterías niveles 3-4", CON, 22, 3],
    ["4 · Obra blanca", "Colocación de accesorios y muebles sanitarios niveles 3-4", CON, 24, 1],
    ["4 · Obra blanca", "Aplanados niveles 5-6", CON, 23, 3],
    ["4 · Obra blanca", "Pisos niveles 5-6", CON, 24, 3],
    ["4 · Obra blanca", "Cancelería niveles 5-6", CON, 25, 2],
    ["4 · Obra blanca", "Instalación cocinas y carpinterías niveles 5-6", CON, 25, 3],
    ["4 · Obra blanca", "Colocación de accesorios y muebles sanitarios niveles 5-6", CON, 27, 1],
    ["4 · Obra blanca", "Aplanados niveles 7-8", CON, 26, 3],
    ["4 · Obra blanca", "Pisos niveles 7-8", CON, 27, 3],
    ["4 · Obra blanca", "Cancelería niveles 7-8", CON, 28, 2],
    ["4 · Obra blanca", "Instalación cocinas y carpinterías niveles 7-8", CON, 28, 3],
    ["4 · Obra blanca", "Colocación de accesorios y muebles sanitarios niveles 7-8", CON, 30, 1],
    ["4 · Obra blanca", "Aplanados Azotea", CON, 29, 2],
    ["4 · Obra blanca", "Impermeabilización y pisos Azotea", CON, 30, 1],
    ["4 · Obra blanca", "Cancelerías y herrerías Azotea", CON, 30, 2],
    ["4 · Obra blanca", "Pulido y restauración de escalera", CON, 31, 1],
    ["4 · Obra blanca", "Reacondicionamiento de barandal", CON, 31, 1],
    ["4 · Obra blanca", "Cancelerías de escaleras", CON, 32, 1],
    ["4 · Obra blanca", "Elevador", CON, 30, 3],

    ["5 · Depto muestra (showroom)", "Obra gris (aplanados)", CON, 9, 3],
    ["5 · Depto muestra (showroom)", "Acabados", CON, 12, 3],
    ["5 · Depto muestra (showroom)", "Cocina + closets + canceles", CON, 13, 4],

    ["6 · Fachada", "Aplanados y pintura", CON, 17, 4],
    ["6 · Fachada", "Integración de elementos nuevos", CON, 17, 4],
    ["6 · Fachada", "Balcones y marquesina", CON, 18, 5],
    ["6 · Fachada", "Reacondicionamiento de acabados y guarniciones de cubo de iluminación", CON, 18, 5],

    ["Ventas", "Preventa", VTA, 1, 32],
    ["Ventas", "Venta directa · Escrituración", VTA, 28, 20],
  ];
  return rows.map(([fase, concepto, area, semanaInicio, duracionSemanas]) => ({
    fase,
    concepto,
    area,
    semanaInicio,
    duracionSemanas,
  }));
}

function tipologiasDefault() {
  return [
    { id: "tipo1", nombre: "Tipo 1", noDeptos: null, m2: null, precioM2Arquitectura: null },
    { id: "tipo2", nombre: "Tipo 2", noDeptos: null, m2: null, precioM2Arquitectura: null },
    { id: "tipo3", nombre: "Tipo 3", noDeptos: null, m2: null, precioM2Arquitectura: null },
    { id: "tipo4", nombre: "Tipo 4", noDeptos: null, m2: null, precioM2Arquitectura: null },
  ];
}

/**
 * @param {string} id identificador único del proyecto
 * @param {string} nombre
 * @param {string} direccion
 * @param {object} [opts] { gantt: [] } — para el proyecto heredado de Louisiana 203,
 *   que arranca con el seed transcrito del PDF; los proyectos nuevos van vacíos.
 */
function proyectoDefault(id, nombre, direccion, opts = {}) {
  const tipologias = tipologiasDefault();
  const estudiosMercado = {};
  tipologias.forEach((t) => {
    estudiosMercado[t.id] = nuevoEstudioMercado();
  });
  estudiosMercado.edificio = nuevoEstudioMercado();
  estudiosMercado.edificio.tipoVivienda = "EDIFICIO";
  estudiosMercado.edificio.antiguedad = "10 AÑOS DE ANTIGÜEDAD";

  return {
    id,
    general: {
      nombre: nombre || "Nuevo proyecto",
      direccion: direccion || "",
      mapsUrl: "",
      usoSuelo: "Normatividad Uso de Suelo",
      niveles: null,
      fotoInmueble: null,
      equipo: [
        { nombre: "", puesto: "Director General" },
        { nombre: "", puesto: "Director Financiero" },
        { nombre: "", puesto: "Dirección Comercial" },
        { nombre: "", puesto: "Gerente Arquitectura" },
      ],
    },
    tipologias,
    estudiosMercado,
    costosConstruccion: {
      costoEdificio: null,
      m2Edificio: null,
      costoRenova: null,
    },
    gastosOperativos: {
      agua: null,
      luz: null,
      predial: null,
      hipoteca: null,
      pctComisionesRenova: 0.10,
      pctComisionesVenta: 0.06,
      pctComisionesFinanciamiento: 0.15,
      regimenCondominio: null,
      desalojo: null,
      licencias: null,
      imprevistos: null,
      pagoSinAnticipo: null,
      isrLegacy: 0,
    },
    desgloseGastosOperativos: {
      levantamiento: null,
      planos: null,
      renders: null,
      recorridos: null,
      residente: null,
      controlObra: null,
      dro: null,
      factorAjuste: 1.25,
    },
    cronograma: {
      plazoConstruccionMeses: null,
      tiempoVentaMeses: null,
      tasaISR: null,
      gantt: opts.gantt || [],
    },
    meta: {
      updatedAt: null,
    },
  };
}

/**
 * Migra nombres de campo viejos a los nuevos en datos ya guardados
 * (ej. Flipping → RENOVA, Finalidad → Antigüedad). Sin esto, deepMerge
 * deja el valor viejo huérfano bajo la llave vieja y el cálculo lee la
 * llave nueva como vacía.
 */
function migrarClavesLegacy(parsed) {
  if (!parsed || typeof parsed !== "object") return parsed;

  if (parsed.costosConstruccion && "costoFlipping" in parsed.costosConstruccion) {
    if (parsed.costosConstruccion.costoRenova == null) {
      parsed.costosConstruccion.costoRenova = parsed.costosConstruccion.costoFlipping;
    }
    delete parsed.costosConstruccion.costoFlipping;
  }

  if (parsed.gastosOperativos && "pctComisionesFlipping" in parsed.gastosOperativos) {
    if (parsed.gastosOperativos.pctComisionesRenova == null) {
      parsed.gastosOperativos.pctComisionesRenova = parsed.gastosOperativos.pctComisionesFlipping;
    }
    delete parsed.gastosOperativos.pctComisionesFlipping;
  }

  if (parsed.estudiosMercado) {
    Object.values(parsed.estudiosMercado).forEach((estudio) => {
      if (estudio && "finalidad" in estudio) {
        if (estudio.antiguedad == null) estudio.antiguedad = estudio.finalidad;
        delete estudio.finalidad;
      }
    });
  }

  return parsed;
}

// ---------------------------------------------------------------------
// Lectura del esquema viejo (localStorage, de la etapa "multi-proyecto
// sin backend"). Ya NO se escribe aquí — solo se lee, una sola vez por
// navegador, para subir esos proyectos a Firestore. Ver migrarLocalANube().
// ---------------------------------------------------------------------
function leerIndiceLocal() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROJECTS_INDEX_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    return [];
  }
}

function escribirIndiceLocal(index) {
  const vistos = new Set();
  const limpio = index.filter((p) => {
    if (!p || vistos.has(p.id)) return false;
    vistos.add(p.id);
    return true;
  });
  localStorage.setItem(PROJECTS_INDEX_KEY, JSON.stringify(limpio));
  return limpio;
}

function actualizarEntradaIndiceLocal(project) {
  const index = leerIndiceLocal();
  const idx = index.findIndex((p) => p.id === project.id);
  const entrada = {
    id: project.id,
    nombre: project.general.nombre,
    direccion: project.general.direccion,
    updatedAt: project.meta.updatedAt,
  };
  if (idx >= 0) index[idx] = entrada;
  else index.push(entrada);
  escribirIndiceLocal(index);
}

/**
 * Migración única (local→local), segura de reintentar, del proyecto
 * Louisiana 203 que vivía en la llave vieja de un solo proyecto hacia el
 * esquema multi-proyecto de localStorage. Se conserva tal cual de la etapa
 * anterior: es el paso previo a migrarLocalANube(), que es la que de
 * verdad sube todo a Firestore.
 */
function migrarProyectoLegadoSiHaceFalta() {
  if (localStorage.getItem(LEGACY_MIGRATION_FLAG) === "1") return;

  const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!legacyRaw) {
    localStorage.setItem(LEGACY_MIGRATION_FLAG, "1");
    return;
  }

  try {
    const legacy = migrarClavesLegacy(JSON.parse(legacyRaw));
    const base = proyectoDefault("louisiana-203", "LOUISIANA 203", "Louisiana 203, Nápoles, Benito Juárez, 03810 CDMX", {
      gantt: cronogramaSeedLouisiana203(),
    });
    const merged = deepMerge(base, legacy);
    merged.id = "louisiana-203";
    localStorage.setItem(projectStorageKey("louisiana-203"), JSON.stringify(merged));
    actualizarEntradaIndiceLocal(merged);
  } catch (e) {
    console.warn("No se pudo migrar el proyecto heredado de Louisiana 203.", e);
  }
  localStorage.setItem(LEGACY_MIGRATION_FLAG, "1");
}

/**
 * Sube a Firestore lo que ya haya en el localStorage de ESTE navegador,
 * una sola vez por proyecto (no una bandera global optimista): si la red
 * se cae a medias, la próxima vez solo reintenta lo que falte, y nunca
 * pisa un proyecto que ya exista en la nube (podría ser una versión más
 * nueva que la local). Se llama justo después de iniciar sesión — no se
 * puede escribir en Firestore sin estar autenticado.
 */
async function migrarLocalANube() {
  migrarProyectoLegadoSiHaceFalta();
  const localIndex = leerIndiceLocal();
  if (!localIndex.length) return;

  const { db } = window.AltaltiumFirebase;
  for (const entry of localIndex) {
    const doneKey = `altaltium.pushedToCloud.${entry.id}`;
    if (localStorage.getItem(doneKey) === "1") continue;

    const raw = localStorage.getItem(projectStorageKey(entry.id));
    if (!raw) continue;

    try {
      const existing = await db.collection("projects").doc(entry.id).get();
      if (!existing.exists) {
        await db.collection("projects").doc(entry.id).set(JSON.parse(raw));
      }
      localStorage.setItem(doneKey, "1");
    } catch (e) {
      console.warn(`No se pudo migrar el proyecto ${entry.id} a la nube (se reintenta en el próximo login).`, e);
    }
  }
}

// ---------------------------------------------------------------------
// Persistencia real: Firestore. Todas async — la app ahora depende de
// la red para leer/escribir, algo que nunca pasaba con localStorage.
// ---------------------------------------------------------------------
function coleccionProyectos() {
  return window.AltaltiumFirebase.db.collection("projects");
}

async function listarProyectos() {
  const snap = await coleccionProyectos().get();
  return snap.docs
    .map((doc) => doc.data())
    .sort((a, b) => ((b.meta && b.meta.updatedAt) || "").localeCompare((a.meta && a.meta.updatedAt) || ""));
}

async function crearProyecto({ nombre, direccion }) {
  const id = generarId();
  const project = proyectoDefault(id, nombre, direccion);
  project.meta.updatedAt = new Date().toISOString();
  await coleccionProyectos().doc(id).set(project);
  return id;
}

async function eliminarProyecto(id) {
  await coleccionProyectos().doc(id).delete();
}

async function cargarProyecto(id) {
  if (!id) return null;
  try {
    const doc = await coleccionProyectos().doc(id).get();
    if (!doc.exists) return null;
    const parsed = migrarClavesLegacy(doc.data());
    // Merge superficial contra el default para tolerar campos nuevos
    // agregados al modelo después de que alguien ya guardó datos.
    const base = proyectoDefault(id, parsed.general && parsed.general.nombre, parsed.general && parsed.general.direccion);
    const merged = deepMerge(base, parsed);
    merged.id = id;
    return merged;
  } catch (e) {
    console.warn("No se pudo leer el proyecto desde Firestore.", e);
    throw e;
  }
}

async function guardarProyecto(project) {
  project.meta.updatedAt = new Date().toISOString();
  await coleccionProyectos().doc(project.id).set(project);
}

function deepMerge(base, override) {
  if (Array.isArray(base)) {
    return Array.isArray(override) && override.length ? override : base;
  }
  if (base && typeof base === "object") {
    const out = { ...base };
    if (override && typeof override === "object") {
      Object.keys(override).forEach((k) => {
        out[k] = k in base ? deepMerge(base[k], override[k]) : override[k];
      });
    }
    return out;
  }
  return override !== undefined ? override : base;
}

window.AltaltiumData = {
  proyectoDefault,
  nuevoComparable,
  nuevoEstudioMercado,
  nuevaTareaGantt,
  nuevaTipologia,
  listarProyectos,
  crearProyecto,
  eliminarProyecto,
  cargarProyecto,
  guardarProyecto,
  migrarLocalANube,
};
