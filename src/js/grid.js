// Grilla/lista del catálogo: render por tandas con scroll infinito.
// Modo "cuadricula" (tarjetas) o "lista" (filas compactas). Ambos disparan
// 'card-open' con detail.appid al hacer clic.
import { headerUrl, PLACEHOLDER_IMG } from "./steam.js";
import { icono } from "./iconos.js";

/**
 * createGrid(container, opts) → { setItems, setFilter, setModo }
 * items = filas del índice [appid, name, type, nsfw].
 * opts.imgMap = { appid: urlOverride } · opts.generos = (appid) => string[]
 * opts.isFlagged = (appid) => bool · opts.batch = tamaño de tanda (60).
 */
export function createGrid(container, opts = {}) {
  const batch = opts.batch ?? 60;
  const imgMap = opts.imgMap ?? {};
  const flagged = opts.isFlagged ?? (() => false);
  const generos = opts.generos ?? (() => []);
  const denuvo = opts.esDenuvo ?? (() => false);
  const vacioEl = document.getElementById("sin-resultados");

  let modo = "cuadricula";
  let todas = [];   // filas visibles (ya filtradas por app.js)
  let mostradas = 0;

  const sentinel = document.createElement("div");
  sentinel.setAttribute("aria-hidden", "true");
  container.after(sentinel);

  const io = new IntersectionObserver(
    (entries) => { if (entries.some((e) => e.isIntersecting)) renderMas(); },
    { rootMargin: "600px 0px" },
  );
  io.observe(sentinel);

  function renderMas() {
    const fin = Math.min(mostradas + batch, todas.length);
    const frag = document.createDocumentFragment();
    for (let i = mostradas; i < fin; i++) {
      frag.append(modo === "lista" ? crearFila(todas[i]) : crearTarjeta(todas[i]));
    }
    container.append(frag);
    mostradas = fin;
    if (vacioEl) vacioEl.hidden = todas.length > 0;
  }

  function chip(texto, clase = "chip") {
    const c = document.createElement("span");
    c.className = clase;
    c.textContent = texto;
    return c;
  }

  function imagen(appid, name, alt) {
    const img = document.createElement("img");
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = alt;
    img.src = headerUrl(appid, imgMap[appid]);
    img.addEventListener("error", () => { if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG; });
    return img;
  }

  function metaDe(appid, nsfw) {
    const meta = document.createElement("span");
    meta.className = "card__meta";
    for (const g of generos(appid).slice(0, 3)) meta.append(chip(g));
    if (denuvo(appid)) {
      const c = document.createElement("span");
      c.className = "chip chip--denuvo";
      c.append(icono("escudo"), "Denuvo");
      meta.append(c);
    }
    if (nsfw) meta.append(chip("NSFW", "chip chip--nsfw"));
    if (flagged(appid)) {
      const c = document.createElement("span");
      c.className = "chip chip--instalacion";
      c.append(icono("herramienta"), "Requiere instalación");
      meta.append(c);
    }
    return meta;
  }

  function crearTarjeta([appid, name, , nsfw]) {
    const btn = document.createElement("button");
    btn.className = "card";
    btn.type = "button";
    btn.dataset.appid = appid;

    const img = imagen(appid, name, `Portada de ${name}`);
    img.className = "card__img";

    const cuerpo = document.createElement("span");
    cuerpo.className = "card__cuerpo";

    const nombre = document.createElement("span");
    nombre.className = "card__nombre";
    nombre.textContent = name;

    cuerpo.append(nombre, metaDe(appid, nsfw));
    btn.append(img, cuerpo);
    btn.addEventListener("click", () => {
      container.dispatchEvent(new CustomEvent("card-open", { detail: { appid } }));
    });
    return btn;
  }

  function crearFila([appid, name, , nsfw]) {
    const btn = document.createElement("button");
    btn.className = "fila";
    btn.type = "button";
    btn.dataset.appid = appid;

    const img = imagen(appid, name, `Portada de ${name}`);
    img.className = "fila__img";

    const cuerpo = document.createElement("span");
    cuerpo.className = "fila__cuerpo";

    const nombre = document.createElement("span");
    nombre.className = "fila__nombre";
    nombre.textContent = name;
    cuerpo.append(nombre, metaDe(appid, nsfw));

    btn.append(img, cuerpo);
    btn.addEventListener("click", () => {
      container.dispatchEvent(new CustomEvent("card-open", { detail: { appid } }));
    });
    return btn;
  }

  let filtro = null;
  let todasBase = [];

  function aplicar() {
    todas = filtro ? todasBase.filter(filtro) : todasBase.slice();
    container.replaceChildren();
    mostradas = 0;
    renderMas();
  }

  return {
    setItems(items) {
      todasBase = items;
      aplicar();
    },
    setFilter(fn) {
      filtro = fn;
      aplicar();
    },
    /** "cuadricula" | "lista" */
    setModo(nuevo) {
      if (nuevo === modo) return;
      modo = nuevo;
      container.classList.toggle("grid", modo === "cuadricula");
      container.classList.toggle("lista", modo === "lista");
      aplicar();
    },
  };
}
