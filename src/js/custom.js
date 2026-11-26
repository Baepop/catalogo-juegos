// custom.json dinámico: remoto (raw.githubusercontent, ~5 min de caché) → local.
// Nunca lanza: si ambas fuentes fallan devuelve valores vacíos.
import { CONFIG } from "./config.js";

function parsear(texto) {
  const d = JSON.parse(texto); // puede lanzar → caller captura
  if (typeof d !== "object" || d === null) throw new Error("custom.json no es un objeto");
  return {
    featured: (Array.isArray(d.featured) ? d.featured : []).map(Number).filter(Number.isFinite),
    installRequired: new Set((Array.isArray(d.installRequired) ? d.installRequired : []).map(String)),
  };
}

export async function load() {
  if (CONFIG.CUSTOM_REMOTE) {
    try {
      const r = await fetch(CONFIG.CUSTOM_REMOTE, { cache: "no-cache" });
      if (r.ok) return parsear(await r.text());
      console.warn(`custom.json remoto: HTTP ${r.status}; uso la copia local`);
    } catch (err) {
      console.warn("custom.json remoto falló; uso la copia local:", err.message);
    }
  }
  try {
    const r = await fetch(CONFIG.CUSTOM_LOCAL);
    if (r.ok) return parsear(await r.text());
  } catch (err) {
    console.warn("custom.json local corrupto o ausente; sin flags:", err.message);
  }
  return { featured: [], installRequired: new Set() };
}
