// Bootstrap del catálogo: índice, búsqueda, filtros, grilla y ficha.
import { createGrid } from "./grid.js";
import { normalizeText, matches } from "./search.js";
import { openDetail } from "./detail.js";

const $contador = document.getElementById("contador");
const $grilla = document.getElementById("grilla");
const $buscar = document.getElementById("buscar");
const $tipo = document.getElementById("filtro-tipo");
const $tag = document.getElementById("filtro-tag");
const $orden = document.getElementById("orden");
const $nsfw = document.getElementById("toggle-nsfw");
const $nsfwWrap = document.getElementById("toggle-nsfw-wrap");
const $inst = document.getElementById("toggle-instalacion");
const $instWrap = document.getElementById("toggle-instalacion-wrap");

// Estado compartido entre módulos.
export const estado = {
  filas: [],                  // índice completo [[appid, name, type, nsfw], …]
  posicion: new Map(),        // appid → posición en el índice (→ trozo)
  imgMap: {},                 // appid → URL de imagen no estándar
  manifest: null,
  featured: [],               // number[] (Task 6)
  installRequired: new Set(), // Task 6
};

let grid = null;
let nombresNorm = [];  // nombres normalizados en paralelo a filas
let tagsPos = null;    // Map tag → Set(posiciones), carga diferida
const filtros = { q: "", tipo: "", tag: "", orden: "az", nsfw: false, instalacion: false };

function formatos(n) {
  return n.toLocaleString("es-ES");
}

function construirFiltro() {
  const q = normalizeText(filtros.q);
  return (fila, pos) => {
    const [appid, , type, nsfw] = fila;
    if (!matches(nombresNorm[pos], appid, q)) return false;
    if (filtros.tipo && type !== filtros.tipo) return false;
    if (filtros.tag && !tagsPos?.get(filtros.tag)?.has(pos)) return false;
    if (!filtros.nsfw && nsfw) return false;
    if (filtros.instalacion && !estado.installRequired.has(appid)) return false;
    return true;
  };
}

function aplicar() {
  if (!grid) return;
  const filtro = construirFiltro();
  const filas = estado.filas.filter((fila, pos) => filtro(fila, pos));
  // Coincidencia exacta de appid primero (buscar "620" debe mostrar Portal 2 arriba).
  const q = normalizeText(filtros.q);
  if (q) filas.sort((a, b) => (a[0] === q ? 0 : 1) - (b[0] === q ? 0 : 1));
  if (filtros.orden === "za") filas.reverse();
  grid.setItems(filas);
}

async function asegurarTagIndex() {
  if (tagsPos) return;
  const raw = await fetch("data/tag-index.json").then((r) => r.json());
  tagsPos = new Map(Object.entries(raw).map(([t, posiciones]) => [t, new Set(posiciones)]));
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
    nombresNorm = index.g.map((fila) => normalizeText(fila[1]));

    // Toolbar de tipos: valores reales del catálogo, ordenados por frecuencia.
    const vacioTipo = document.createElement("option");
    vacioTipo.value = "";
    vacioTipo.textContent = "Todos los tipos";
    $tipo.append(vacioTipo);
    const vacioTag = document.createElement("option");
    vacioTag.value = "";
    vacioTag.textContent = "Todas las etiquetas";
    $tag.append(vacioTag);
    const tipos = new Map();
    for (const fila of index.g) tipos.set(fila[2], (tipos.get(fila[2]) ?? 0) + 1);
    for (const [t, n] of [...tipos.entries()].sort((a, b) => b[1] - a[1])) {
      const opt = document.createElement("option");
      opt.value = t;
      opt.textContent = `${t} (${formatos(n)})`;
      $tipo.append(opt);
    }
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

  grid = createGrid($grilla, { imgMap: estado.imgMap });
  grid.setItems(estado.filas);

  // Controles visibles ahora que están cableados.
  $tipo.hidden = false;
  $tag.hidden = false;
  $orden.hidden = false;
  $nsfwWrap.hidden = false;
  $instWrap.hidden = false;

  $buscar.addEventListener("input", debounce(() => {
    filtros.q = $buscar.value;
    aplicar();
  }, 120));

  $tipo.addEventListener("change", () => { filtros.tipo = $tipo.value; aplicar(); });
  $orden.addEventListener("change", () => { filtros.orden = $orden.value; aplicar(); });

  $tag.addEventListener("change", async () => {
    filtros.tag = $tag.value;
    if (filtros.tag) await asegurarTagIndex();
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
      flagged: estado.installRequired,
    });
  });

  // Avisos NSFW tardíos (localStorage) tras el primer render.
  if (filtros.nsfw) avisarNsfw();
}

init();
