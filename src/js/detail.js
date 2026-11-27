// Ficha de detalle en modal. Carga el trozo que contiene el juego bajo demanda.
import { headerUrl, PLACEHOLDER_IMG, standardUrl } from "./steam.js";
import { crearCargadorTrozos } from "./chunk-cache.js";
import { icono } from "./iconos.js";

const $modal = document.getElementById("modal");
const $contenido = document.getElementById("modal-contenido");

let tituloAnterior = null;
const cargarTrozo = crearCargadorTrozos((url) => fetch(url));

function filaEtiqueta(etiqueta, valor) {
  const p = document.createElement("p");
  p.innerHTML = `<strong>${etiqueta}:</strong> `;
  p.append(valor);
  return p;
}

function imagenDlc(id, n, i) {
  const img = document.createElement("img");
  img.loading = "lazy";
  img.alt = `DLC: ${n}`;
  img.src = headerUrl(id, i);
  img.addEventListener("error", () => { if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG; });
  const fig = document.createElement("figure");
  fig.className = "ficha__dlc";
  fig.append(img, `${n} (appid ${id})`);
  return fig;
}

/**
 * Abre el modal con la ficha del juego.
 * ctx.posicion = posición del appid en el índice; ctx.chunkSize y
 * ctx.chunkCount del manifest; ctx.imgMap overrides; ctx.flagged Set<string>.
 */
export async function openDetail(appid, ctx) {
  $contenido.replaceChildren("Cargando ficha…");
  $modal.hidden = false;
  tituloAnterior = document.title;
  document.title = "Cargando…";

  let datos = null;
  try {
    const n = Math.floor(ctx.posicion / ctx.chunkSize);
    const url = `data/games-${String(n).padStart(4, "0")}.json`;
    const trozo = await cargarTrozo(url);
    datos = trozo[appid] ?? null;
  } catch (err) {
    console.error("ficha: no se pudo cargar el trozo", err);
  }

  document.title = datos ? `${datos.name} — Catálogo de Juegos` : tituloAnterior;

  const caja = document.createElement("div");
  if (!datos) {
    caja.textContent = "No se pudo cargar la ficha de este juego.";
    $contenido.replaceChildren(caja);
    return;
  }

  const img = document.createElement("img");
  img.className = "ficha__img";
  img.alt = `Portada de ${datos.name}`;
  img.src = headerUrl(datos.appid, datos.img);
  img.addEventListener("error", () => { if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG; });

  const h2 = document.createElement("h2");
  h2.textContent = datos.name;

  const appidEl = document.createElement("button");
  appidEl.className = "ficha__appid";
  appidEl.title = "Copiar appid";
  appidEl.textContent = `appid ${datos.appid}`;
  appidEl.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(datos.appid); appidEl.textContent = "¡copiado!"; }
    catch { appidEl.textContent = datos.appid; }
    setTimeout(() => { appidEl.textContent = `appid ${datos.appid}`; }, 1500);
  });

  caja.append(img, h2, appidEl);

  if (ctx.flagged?.has(datos.appid)) {
    const alerta = document.createElement("div");
    alerta.className = "ficha__alerta";
    alerta.append(icono("herramienta"), "Este juego requiere instalación");
    caja.append(alerta);
  }

  if (datos.drm) {
    const denuvo = document.createElement("div");
    denuvo.className = "ficha__alerta ficha__alerta--denuvo";
    denuvo.append(icono("escudo"), "Este juego usa DRM Denuvo");
    caja.append(denuvo);
  }

  if (datos.added) caja.append(filaEtiqueta("En el catálogo desde", datos.added));
  if (datos.tags?.length) caja.append(filaEtiqueta("Géneros", datos.tags.join(", ")));

  if (datos.dlc?.length) {
    const h3 = document.createElement("h3");
    h3.textContent = `DLCs (${datos.dlc.length})`;
    const dlcs = document.createElement("div");
    dlcs.className = "ficha__dlcs";
    for (const d of datos.dlc) dlcs.append(imagenDlc(d.id, d.n, d.i));
    caja.append(h3, dlcs);
  }

  const link = document.createElement("a");
  link.className = "boton-steam";
  link.href = `https://store.steampowered.com/app/${datos.appid}`;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Ver en Steam";
  caja.append(link);

  $contenido.replaceChildren(caja);
}

export function closeDetail() {
  $modal.hidden = true;
  if (tituloAnterior) document.title = tituloAnterior;
}

$modal.addEventListener("click", (e) => {
  if (e.target.hasAttribute?.("data-cierra-modal")) closeDetail();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$modal.hidden) closeDetail();
});
