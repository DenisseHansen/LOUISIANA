/**
 * Helpers de formato y de UI compartidos entre las 3 pantallas.
 * No contiene lógica de negocio (eso vive en calc.js).
 */

function fmtMoney(n) {
  const v = Number.isFinite(n) ? n : 0;
  const abs = Math.round(Math.abs(v)).toLocaleString("en-US");
  return v < 0 ? `($${abs})` : `$${abs}`;
}

function fmtPercent(n) {
  const v = Number.isFinite(n) ? n : 0;
  return `${(v * 100).toFixed(1)}%`;
}

function fmtMultiplier(n) {
  const v = Number.isFinite(n) ? n : 0;
  return `${v.toFixed(2)}x`;
}

function fmtNumber(n, decimals = 0) {
  const v = Number.isFinite(n) ? n : 0;
  return v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function fmtMoneyCompact(n) {
  const v = Number.isFinite(n) ? n : 0;
  const abs = Math.abs(v);
  let out;
  if (abs >= 1_000_000) out = `$${(v / 1_000_000).toFixed(1)}M`;
  else if (abs >= 1_000) out = `$${(v / 1_000).toFixed(0)}K`;
  else out = fmtMoney(v);
  return out;
}

/** Convierte "" -> null y strings numéricos -> number, para inputs. */
function parseNumericInput(raw) {
  if (raw === "" || raw === null || raw === undefined) return null;
  const n = parseFloat(raw);
  return Number.isFinite(n) ? n : null;
}

/** Id del proyecto activo, tomado de ?p=<id> en la URL, o por defecto louisiana-203. */
function getProjectIdFromUrl() {
  return new URLSearchParams(window.location.search).get("p") || "louisiana-203";
}

function projectUrl(href, projectId) {
  return projectId ? `${href}?p=${encodeURIComponent(projectId)}` : href;
}

/** Si la pantalla no tiene un proyecto válido (no existe en Firestore), muestra un error. */
function requireProject(project) {
  if (!project) {
    showLoadErrorOverlay("Proyecto no encontrado en la base de datos.");
    return false;
  }
  return true;
}

/**
 * Overlay de carga mientras se espera la respuesta de Firestore (antes
 * todo era instantáneo con localStorage; ahora depende de la red). Se
 * pone ENCIMA del contenido estático de la página sin tocarlo, para que
 * los `document.getElementById(...)` de cada pantalla sigan funcionando
 * en cuanto los datos lleguen.
 */
function showLoadingOverlay() {
  const overlay = document.createElement("div");
  overlay.id = "loadingOverlay";
  overlay.className = "loading-overlay";
  overlay.innerHTML = '<div class="loading-spinner"></div><div>Cargando…</div>';
  document.body.appendChild(overlay);
  return () => overlay.remove();
}

function showLoadErrorOverlay(message) {
  const overlay = document.createElement("div");
  overlay.className = "loading-overlay";
  overlay.innerHTML = `<div class="load-error-box">⚠️ ${message}</div>`;
  document.body.appendChild(overlay);
}

/**
 * Candado de edición, ahora sobre Firebase Auth. La app sigue siendo de un
 * solo login compartido del equipo (no cuentas individuales) — el correo
 * es fijo, solo se pregunta la contraseña, igual que antes. La diferencia
 * de fondo: antes esto era un freno local (nada que asegurar, cada quien
 * solo tocaba su propio localStorage); ahora hay una base de datos
 * compartida y pública, así que la seguridad real vive en las reglas de
 * Firestore — esto solo evita que alguien entre por accidente sin la
 * contraseña, ya no es "la" seguridad.
 */
const SHARED_EMAIL = "altaltiuminmovalor2025@gmail.com"; // usuario compartido del equipo en Firebase Authentication

function isUnlocked() {
  return !!(window.AltaltiumFirebase && window.AltaltiumFirebase.auth.currentUser);
}

/** Bloquea/desbloquea cada elemento con .lockable-zone (no siempre es toda la página:
 * en Estudio de Mercado solo "Inmueble sujeto" y "Comparables" son editables con candado,
 * las pestañas y el resumen se pueden ver siempre). */
function applyLockState() {
  const zones = document.querySelectorAll(".lockable-zone");
  const unlocked = isUnlocked();
  zones.forEach((zone) => zone.toggleAttribute("inert", !unlocked));
  const btn = document.getElementById("lockToggleBtn");
  if (!btn) return;
  btn.textContent = unlocked ? "🔓 Editando — Bloquear" : "🔒 Bloqueado — Editar";
  btn.classList.toggle("unlocked", unlocked);
}

async function toggleLock() {
  const { auth } = window.AltaltiumFirebase;
  if (isUnlocked()) {
    await auth.signOut();
    applyLockState();
    return;
  }
  const pass = window.prompt("Contraseña del equipo para editar:");
  if (pass === null) return;
  try {
    await auth.signInWithEmailAndPassword(SHARED_EMAIL, pass);
    applyLockState();
    // Sube a Firestore lo que ya hubiera en este navegador de la etapa
    // anterior (localStorage). No bloquea la UI — corre en segundo plano.
    // El pequeño respiro antes de escribir evita una condición de carrera
    // real del SDK de Firestore: el primer escrito justo después de
    // iniciar sesión puede rechazarse con "permission-denied" aunque el
    // token ya sea válido, porque el canal de escritura del SDK todavía
    // no termina de "calentar" con la sesión nueva.
    if (window.AltaltiumData && window.AltaltiumData.migrarLocalANube) {
      setTimeout(() => {
        window.AltaltiumData.migrarLocalANube().catch((e) => console.warn("Migración a la nube incompleta:", e));
      }, 800);
    }
  } catch (e) {
    // Antes esto siempre decía "Contraseña incorrecta" sin importar el
    // error real (usuario no encontrado, cuenta deshabilitada, sin
    // internet, etc.) — mostrar el código/mensaje real de Firebase para
    // poder diagnosticar en vez de adivinar.
    window.alert("No se pudo iniciar sesión (" + (e.code || "error") + "): " + (e.message || e));
  }
}

const NAV_ITEMS = [
  { href: "index.html", label: "Resumen" },
  { href: "formulario.html", label: "Captura del proyecto" },
  { href: "mercado.html", label: "Estudio de mercado" },
  { href: "cronograma.html", label: "Cronograma" },
];

function renderHeader(activeHref, project, lockable) {
  const header = document.createElement("header");
  header.className = "app-header";
  const nombre = (project && project.general && project.general.nombre) || "Altaltium RENOVA";
  const projectId = project && project.id;

  // Sin proyecto activo (la pantalla de "Proyectos"): no tiene caso mostrar
  // las pestañas de un proyecto ni el link "← Proyectos" (ya estamos ahí).
  const nav = projectId
    ? `<nav class="app-nav">
        ${NAV_ITEMS.map(
          (item) =>
            `<a href="${projectUrl(item.href, projectId)}" class="${item.href === activeHref ? "active" : ""}">${item.label}</a>`
        ).join("")}
      </nav>`
    : "";
  const backLink = "";

  header.innerHTML = `
    ${backLink}
    <img class="logo" src="assets/logo/logo-blanco.png" alt="Altaltium" />
    <div>
      <div class="proj-name">${nombre}</div>
      <div class="proj-sub">Prototipo de Análisis Financiero RENOVA</div>
    </div>
    ${nav}
    ${lockable ? '<button type="button" class="lock-btn" id="lockToggleBtn"></button>' : ""}
  `;
  return header;
}

/** opts.lockable (default true): si es false, la pantalla no lleva candado
 * de edición (dashboard: solo lectura, nada que proteger, no se atenúa). */
function mountShell(activeHref, project, opts = {}) {
  const lockable = opts.lockable !== false;
  const shell = document.querySelector(".app-shell");
  shell.prepend(renderHeader(activeHref, project, lockable));
  const footer = document.createElement("footer");
  footer.className = "app-footer";
  footer.textContent = "Altaltium · Prototipo interno — RENOVA. No usar como base de datos definitiva.";
  shell.appendChild(footer);

  if (lockable) {
    document.getElementById("lockToggleBtn").addEventListener("click", toggleLock);
    // El estado de sesión de Firebase se restaura de forma async al cargar
    // la página — applyLockState() aquí pinta el estado inicial (probable-
    // mente "bloqueado"), y se vuelve a pintar solo en cuanto Firebase
    // confirme si ya había sesión.
    window.AltaltiumFirebase.auth.onAuthStateChanged(() => applyLockState());
    applyLockState();
  }
}

function debounce(fn, wait) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

/**
 * Guardado con debounce que solo escribe si de verdad hubo una edición
 * pendiente — no en cada `beforeunload`. Sin esto, "última edición" en
 * Proyectos se actualizaba con solo entrar a ver una pantalla y salir,
 * aunque nadie hubiera tocado nada.
 *
 * `flushFn` ahora es async (escribe en Firestore, no en localStorage), así
 * que `beforeunload` ya no es una red de seguridad confiable — el
 * navegador no espera promesas pendientes al cerrar la pestaña. Por eso
 * también se dispara un guardado inmediato (sin esperar el debounce) en
 * `visibilitychange`, que sí llega de forma confiable antes de que la
 * pestaña se oculte/cierre.
 */
function createAutosave(flushFn, statusEl) {
  let dirty = false;
  function flushNow() {
    dirty = false;
    Promise.resolve(flushFn())
      .then(() => {
        if (statusEl) {
          statusEl.textContent = "Guardado " + new Date().toLocaleTimeString("es-MX");
          statusEl.classList.add("saved");
        }
      })
      .catch((e) => {
        console.warn("No se pudo guardar en Firestore.", e);
        if (statusEl) {
          statusEl.textContent = "No se pudo guardar — revisa tu conexión";
          statusEl.classList.remove("saved");
        }
      });
  }
  const debouncedFlush = debounce(flushNow, 400);
  function save() {
    dirty = true;
    debouncedFlush();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && dirty) flushNow();
  });
  window.addEventListener("beforeunload", () => {
    if (dirty) flushNow(); // mejor esfuerzo — con guardado async no hay garantía total
  });
  return save;
}

/**
 * Construye un <div class="field"> genérico.
 * opts: { type: "number"|"text"|"percent", onChange, calc: bool, pending: bool, suffix }
 */
function makeField(labelText, value, opts = {}) {
  const wrap = document.createElement("div");
  wrap.className = "field" + (opts.calc ? " is-calc" : "") + (opts.pending ? " is-pending" : "");
  const label = document.createElement("label");
  label.textContent = labelText;
  wrap.appendChild(label);

  const input = document.createElement("input");
  input.type = opts.type === "percent" ? "number" : opts.type || "text";
  if (opts.type === "percent") {
    input.step = "0.1";
    input.value = value === null || value === undefined ? "" : (value * 100).toFixed(1);
  } else {
    input.value = value ?? "";
  }
  if (opts.calc) input.readOnly = true;
  if (opts.placeholder) input.placeholder = opts.placeholder;

  if (opts.onChange && !opts.calc) {
    input.addEventListener("input", () => {
      let v;
      if (opts.type === "number") v = parseNumericInput(input.value);
      else if (opts.type === "percent") v = parseNumericInput(input.value) === null ? null : parseNumericInput(input.value) / 100;
      else v = input.value;
      opts.onChange(v);
    });
  }
  wrap.appendChild(input);
  if (opts.help) {
    const help = document.createElement("div");
    help.className = "field-help";
    help.textContent = opts.help;
    wrap.appendChild(help);
  }
  wrap._input = input;
  return wrap;
}

function fieldLegend() {
  const div = document.createElement("div");
  div.className = "field-legend";
  div.innerHTML = `
    <span><i class="dot editable"></i> Editable</span>
    <span><i class="dot calc"></i> Calculado</span>
    <span><i class="dot pending"></i> Pendiente / requiere atención</span>
  `;
  return div;
}
