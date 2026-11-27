// Bootstrap del catálogo: índice, búsqueda, filtros, grilla y ficha.
import { createGrid } from "./grid.js";
import { normalizeText, matches } from "./search.js";
import { openDetail } from "./detail.js";
import { load as cargarCustom } from "./custom.js";
import { loadTop } from "./bestsellers.js";
import { renderRow } from "./sections.js";
import { CONFIG } from "./config.js";

const $contador = document.getElementById("contador");
const $grilla = document.getElementById("grilla");
const $buscar = document.getElementById("buscar");
const $tag = document.getElementById("filtro-tag");
const $orden = document.getElementById("orden");
const $nsfw = document.getElementById("toggle-nsfw");
const $nsfwWrap = document.getElementById("toggle-nsfw-wrap");
const $inst = document.getElementById("toggle-instalacion");
const $instWrap = document.getElementById("toggle-instalacion-wrap");
const $vistaToggle = document.getElementById("vista-toggle");

// Estado compartido entre módulos.
export const estado = {
  filas: [],                  // índice completo [[appid, name, type, nsfw], …]
  posicion: new Map(),        // appid → posición en el índice (→ trozo)
  imgMap: {},                 // appid → URL de imagen no estándar
  manifest: null,
  featured: [],               // number[] (custom.json o Steam)
  denuvo: new Set(),          // appids con drm true
  requieren: new Set(),       // requieren instalación: fixes.json ∪ custom.json
};

let grid = null;
let nombresNorm = [];  // nombres normalizados en paralelo a filas
let ordenAleatorio = null; // barajado una vez por sesión
let cargandoGeneros = null; // promesa del tag-index (diferido)
const filtros = { q: "", tag: "", nsfw: false, instalacion: false };

function formatos(n) {
  return n.toLocaleString("es-ES");
}

function construirFiltro() {
  const q = normalizeText(filtros.q);
  return (fila, pos) => {
    const [appid, , , nsfw] = fila;
    if (!matches(nombresNorm[pos], appid, q)) return false;
    if (filtros.tag && !estado.tagsPorPos[pos]?.includes(filtros.tag)) return false;
    if (!filtros.nsfw && nsfw) return false;
    if (filtros.instalacion && !estado.requieren.has(appid)) return false;
    return true;
  };
}

/** ¿Hay algún filtro o búsqueda activa? Con filtro → A-Z; sin → aleatorio. */
function hayFiltroActivo() {
  return Boolean(filtros.q || filtros.tag || filtros.nsfw || filtros.instalacion);
}

/** Fisher-Yates sobre las posiciones del índice; una vez por sesión. */
function barajar(n) {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

function aplicar() {
  if (!grid) return;
  const filtro = construirFiltro();
  // Con filtro o búsqueda → A-Z; sin nada → aleatorio por sesión.
  const posiciones = hayFiltroActivo() ? [...estado.filas.keys()] : ordenAleatorio;
  const filas = [...posiciones]
    .filter((pos) => filtro(estado.filas[pos], pos))
    .map((pos) => estado.filas[pos]);
  // Coincidencia exacta de appid primero (buscar "620" debe mostrar Portal 2 arriba).
  const q = normalizeText(filtros.q);
  if (q) filas.sort((a, b) => (a[0] === q ? 0 : 1) - (b[0] === q ? 0 : 1));
  grid.setItems(filas);
}

function debounce(fn, ms) {
  let id;
  return (...args) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...args), ms);
  };
}

function avisarNsfw() {
  if (filtros.nsfw) {
    $contador.textContent = "Se mostrarán contenidos para adultos.";
  } else {
    $contador.innerHTML = `<strong>${formatos(estado.filas.length)}</strong> juegos disponibles`;
  }
}

async function init() {
  try {
    const [manifest, index, tags] = await Promise.all([
      fetch("data/manifest.json").then((r) => r.json()),
      fetch("data/index.json").then((r) => r.json()),
      fetch("data/tags.json").then((r) => r.json()),
    ]);
    estado.manifest = manifest;
    estado.filas = index.g;
    estado.imgMap = index.img;
    estado.posicion = new Map(index.g.map((fila, i) => [fila[0], i]));
    // Denuvo (drm true) y "requieren instalación" según fixes.json del build.
    estado.denuvo = new Set(index.d ?? []);
    for (const id of index.req ?? []) estado.requieren.add(id);
    // Orden aleatorio por sesión (se baraja una vez).
    ordenAleatorio = barajar(index.g.length);
    nombresNorm = index.g.map((fila) => normalizeText(fila[1]));
    // Géneros por posición, en diferido: el póster manda en el primer pintado
    // (móvil); los chips llegan un momento después.
    cargandoGeneros = fetch("data/tag-index.json")
      .then((r) => r.json())
      .then((tagIndex) => {
        const tagsPorPos = new Array(index.g.length);
        for (const [t, posiciones] of Object.entries(tagIndex)) {
          for (const p of posiciones) (tagsPorPos[p] ??= []).push(t);
        }
        estado.tagsPorPos = tagsPorPos;
        if (grid) aplicar(); // re-pinta con chips de género
      })
      .catch((err) => console.warn("índice de géneros no disponible:", err.message));

    const vacioTag = document.createElement("option");
    vacioTag.value = "";
    vacioTag.textContent = "Todas las etiquetas";
    $tag.append(vacioTag);
    for (const { t, n } of tags) {
      const opt = document.createElement("option");
      opt.value = t;
      opt.textContent = `${t} (${formatos(n)})`;
      $tag.append(opt);
    }

    $contador.innerHTML = `<strong>${formatos(index.g.length)}</strong> juegos disponibles`;
  } catch (err) {
    $contador.textContent = "No se pudo cargar el catálogo. Recarga la página.";
    console.error(err);
    return;
  }

  grid = createGrid($grilla, {
    imgMap: estado.imgMap,
    isFlagged: (appid) => estado.requieren.has(appid),
    generos: (appid) => estado.tagsPorPos?.[estado.posicion.get(appid)] ?? [],
    esDenuvo: (appid) => estado.denuvo.has(appid),
  });
  aplicar(); // primer render YA en orden aleatorio (I-2)

  // Controles visibles ahora que están cableados.
  $tag.hidden = false;
  $nsfwWrap.hidden = false;
  $instWrap.hidden = false;
  $vistaToggle.hidden = false;

  $buscar.addEventListener("input", debounce(() => {
    filtros.q = $buscar.value;
    aplicar();
  }, 120));

  // Cuadrícula ↔ lista (se recuerda entre visitas).
  const vistaGuardada = localStorage.getItem("vista");
  if (vistaGuardada === "lista") grid.setModo("lista");
  for (const btn of $vistaToggle.querySelectorAll("button")) {
    btn.addEventListener("click", () => {
      grid.setModo(btn.dataset.vista);
      localStorage.setItem("vista", btn.dataset.vista);
      $vistaToggle.querySelectorAll("button").forEach((b) => b.classList.toggle("activo", b === btn));
    });
    btn.classList.toggle("activo", btn.dataset.vista === (vistaGuardada ?? "cuadricula"));
  }

  $tag.addEventListener("change", async () => {
    filtros.tag = $tag.value;
    if (filtros.tag) await cargandoGeneros; // el filtro necesita el índice de géneros
    aplicar();
  });

  $nsfw.addEventListener("change", () => {
    filtros.nsfw = $nsfw.checked;
    if (filtros.nsfw) localStorage.setItem("nsfw-ok", "1");
    else localStorage.removeItem("nsfw-ok");
    avisarNsfw();
    aplicar();
  });
  if (localStorage.getItem("nsfw-ok")) {
    $nsfw.checked = true;
    filtros.nsfw = true;
  }

  $inst.addEventListener("change", () => {
    filtros.instalacion = $inst.checked;
    aplicar();
  });

  $grilla.addEventListener("card-open", async (e) => {
    const appid = e.detail.appid;
    const pos = estado.posicion.get(appid);
    await openDetail(appid, {
      posicion: pos,
      chunkSize: estado.manifest.chunkSize,
      imgMap: estado.imgMap,
      flagged: estado.requieren,
    });
  });

  // custom.json (remoto → local): se fusiona con los fixes.json del build en
  // el set de "requieren instalación".
  const custom = await cargarCustom();
  for (const id of custom.installRequired) estado.requieren.add(id);

  // Destacados: manual > /api/featured > snapshot del build. Solo existentes.
  let idsDestacados = custom.featured.map(String);
  if (!idsDestacados.length) {
    try {
      const r = await fetch("api/featured");
      if (r.ok) idsDestacados = ((await r.json()).ids ?? []).map(String);
    } catch { /* sin función en dev: cae al snapshot */ }
  }
  if (!idsDestacados.length) {
    try {
      idsDestacados = (await fetch(CONFIG.FEATURED_SNAPSHOT).then((r) => r.json())).map(String);
    } catch { idsDestacados = []; }
  }
  const enCatalogo = idsDestacados.filter((id) => estado.posicion.has(id));
  for (const id of idsDestacados) {
    if (!estado.posicion.has(id)) console.warn(`destacados: appid ${id} no está en el catálogo; omitido`);
  }
  estado.featured = enCatalogo.slice(0, 15).map(Number);
  renderRow(document.getElementById("destacados"), estado.featured, contextoSecciones());

  // 🔥 Los más vendidos (Supabase): si no hay datos, la sección queda oculta.
  const idsVendidos = await loadTop();
  if (idsVendidos?.length) {
    renderRow(document.getElementById("mas-vendidos"), idsVendidos, contextoSecciones());
  } else {
    document.getElementById("seccion-mas-vendidos").hidden = true;
  }

  // Re-render: los badges ⚙ y el filtro requieren instalación ya están vivos.
  aplicar();

  // Avisos NSFW tardíos (localStorage) tras el primer render.
  if (filtros.nsfw) avisarNsfw();
}

function contextoSecciones() {
  return {
    filas: estado.filas,
    posicion: estado.posicion,
    imgMap: estado.imgMap,
    chunkSize: estado.manifest.chunkSize,
    installRequired: estado.requieren,
    denuvo: estado.denuvo,
    generos: (appid) => estado.tagsPorPos[estado.posicion.get(appid)] ?? [],
  };
}

init();
