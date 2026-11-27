// Filas horizontales (Destacados, Los más vendidos). Tarjetas grandes reutilizables.
import { headerUrl, PLACEHOLDER_IMG } from "./steam.js";
import { openDetail } from "./detail.js";
import { icono } from "./iconos.js";

/**
 * Pinta ids (appids) en la fila del section cuyo contenedor es containerEl.
 * ctx = { filas, posicion, imgMap, chunkSize, installRequired, denuvo, conFixes, generos }.
 * Devuelve true si pintó algo; false si la sección debe ocultarse.
 */
export function renderRow(containerEl, ids, ctx) {
  const seccion = containerEl.closest("section");
  if (!ids.length) {
    seccion.hidden = true;
    return false;
  }
  containerEl.replaceChildren();
  for (const id of ids) {
    const pos = ctx.posicion.get(String(id));
    if (pos === undefined) {
      console.warn(`secciones: appid ${id} no está en el catálogo; omitido`);
      continue;
    }
    const [appid, name, , nsfw] = ctx.filas[pos];
    const card = crearTarjetaGrande(appid, name, nsfw, ctx);
    containerEl.append(card);
  }
  seccion.hidden = containerEl.children.length === 0;
  return containerEl.children.length > 0;
}

function crearTarjetaGrande(appid, name, nsfw, ctx) {
  const btn = document.createElement("button");
  btn.className = "card card--big";
  btn.type = "button";

  const img = document.createElement("img");
  img.className = "card__img";
  img.loading = "lazy";
  img.decoding = "async";
  img.alt = `Portada de ${name}`;
  img.src = headerUrl(appid, ctx.imgMap[appid]);
  img.addEventListener("error", () => { if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG; });

  const cuerpo = document.createElement("span");
  cuerpo.className = "card__cuerpo";

  const nombre = document.createElement("span");
  nombre.className = "card__nombre";
  nombre.textContent = name;

  const meta = document.createElement("span");
  meta.className = "card__meta";
  for (const g of (ctx.generos?.(appid) ?? []).slice(0, 3)) {
    const chipGenero = document.createElement("span");
    chipGenero.className = "chip";
    chipGenero.textContent = g;
    meta.append(chipGenero);
  }
  if (ctx.denuvo?.has(appid)) {
    const chip = document.createElement("span");
    chip.className = "chip chip--denuvo";
    chip.append(icono("escudo"), "Denuvo");
    meta.append(chip);
  }
  if (nsfw) {
    const chip = document.createElement("span");
    chip.className = "chip chip--nsfw";
    chip.textContent = "NSFW";
    meta.append(chip);
  }
  if (ctx.installRequired?.has(appid)) {
    const chip = document.createElement("span");
    chip.className = "chip chip--instalacion";
    chip.append(icono("herramienta"), "Requiere instalación");
    meta.append(chip);
  }

  cuerpo.append(nombre, meta);
  btn.append(img, cuerpo);
  btn.addEventListener("click", () => {
    openDetail(appid, {
      posicion: ctx.posicion.get(appid),
      chunkSize: ctx.chunkSize,
      imgMap: ctx.imgMap,
      flagged: ctx.installRequired,
    });
  });
  return btn;
}
