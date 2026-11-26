// Grilla del catálogo: render por tandas con scroll infinito.
import { headerUrl, PLACEHOLDER_IMG } from "./steam.js";

/**
 * createGrid(container, opts) → { setItems, setFilter }
 * items = filas del índice [appid, name, type, nsfw].
 * opts.imgMap = { appid: urlOverride }.
 * opts.batch = tamaño de tanda (60).
 * Dispara 'card-open' (CustomEvent con detail.appid) al hacer clic en una tarjeta.
 */
export function createGrid(container, opts = {}) {
  const batch = opts.batch ?? 60;
  const imgMap = opts.imgMap ?? {};
  const flagged = opts.isFlagged ?? (() => false);
  const generos = opts.generos ?? (() => []);
  const vacioEl = document.getElementById("sin-resultados");

  let todas = [];   // filas tras aplicar filtro
  let mostradas = 0;

  const sentinel = document.createElement("div");
  sentinel.setAttribute("aria-hidden", "true");
  container.after(sentinel);

  function renderMas() {
    const fin = Math.min(mostradas + batch, todas.length);
    const frag = document.createDocumentFragment();
    for (let i = mostradas; i < fin; i++) {
      frag.appendChild(crearTarjeta(todas[i]));
    }
    container.appendChild(frag);
    mostradas = fin;
    if (vacioEl) vacioEl.hidden = todas.length > 0;
  }

  function crearTarjeta([appid, name, , nsfw]) {
    const btn = document.createElement("button");
    btn.className = "card";
    btn.type = "button";
    btn.dataset.appid = appid;

    const img = document.createElement("img");
    img.className = "card__img";
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = `Portada de ${name}`;
    img.src = headerUrl(appid, imgMap[appid]);
    img.addEventListener("error", () => {
      if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG;
    });

    const cuerpo = document.createElement("span");
    cuerpo.className = "card__cuerpo";

    const nombre = document.createElement("span");
    nombre.className = "card__nombre";
    nombre.textContent = name;

    const meta = document.createElement("span");
    meta.className = "card__meta";
    for (const g of generos(appid).slice(0, 3)) {
      const chipGenero = document.createElement("span");
      chipGenero.className = "chip";
      chipGenero.textContent = g;
      meta.append(chipGenero);
    }
    if (nsfw) {
      const chipNsfw = document.createElement("span");
      chipNsfw.className = "chip chip--nsfw";
      chipNsfw.textContent = "NSFW";
      meta.appendChild(chipNsfw);
    }
    if (flagged(appid)) {
      const chip = document.createElement("span");
      chip.className = "chip chip--instalacion";
      chip.textContent = "⚙ Requiere instalación";
      meta.append(chip);
    }

    cuerpo.append(nombre, meta);
    btn.append(img, cuerpo);
    btn.addEventListener("click", () => {
      container.dispatchEvent(new CustomEvent("card-open", { detail: { appid } }));
    });
    return btn;
  }

  let filtro = null;

  function aplicar() {
    todas = filtro ? todasBase.filter(filtro) : todasBase.slice();
    container.replaceChildren();
    mostradas = 0;
    renderMas();
  }

  let todasBase = [];
  const io = new IntersectionObserver(
    (entries) => { if (entries.some((e) => e.isIntersecting)) renderMas(); },
    { rootMargin: "600px 0px" },
  );
  io.observe(sentinel);

  return {
    /** Reemplaza el listado completo (filas del índice). */
    setItems(items) {
      todasBase = items;
      aplicar();
    },
    /** Filtro sobre filas; null = sin filtro. */
    setFilter(fn) {
      filtro = fn;
      aplicar();
    },
  };
}
