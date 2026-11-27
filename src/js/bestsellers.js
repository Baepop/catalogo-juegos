// 🔥 Los más vendidos: tabla best_sellers en Supabase (solo lectura pública).
// Caché fresca 1 h en localStorage; respaldo con la última respuesta aunque vieja.
import { CONFIG } from "./config.js";

const TTL = 3_600_000; // 1 h

/**
 * Interpreta la caché guardada (raw de localStorage).
 * Devuelve { ids: number[]|null, fresh: boolean }.
 */
export function parseCached(raw, now) {
  if (!raw) return { ids: null, fresh: false };
  try {
    const d = JSON.parse(raw);
    if (!Array.isArray(d.ids) || typeof d.t !== "number") return { ids: null, fresh: false };
    return { ids: d.ids, fresh: now - d.t < TTL };
  } catch {
    return { ids: null, fresh: false };
  }
}

function leer(clave, now) {
  try {
    return parseCached(localStorage.getItem(clave), now);
  } catch {
    return { ids: null, fresh: false };
  }
}

/**
 * Top 15 por instalaciones. Devuelve number[] o null si no hay datos.
 * Nunca lanza: con Supabase caído usa el respaldo, y sin respaldo da null.
 */
export async function loadTop() {
  const now = Date.now();
  const fresca = leer("mv-cache", now);
  if (fresca.fresh) return fresca.ids;

  if (!CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY) {
    return leer("mv-fallback", now).ids;
  }

  try {
    // RPC top_instalados(): agregado público sin nombres de clientes.
    const r = await fetch(
      `${CONFIG.SUPABASE_URL}/rest/v1/rpc/top_instalados?n=15`,
      {
        headers: {
          apikey: CONFIG.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${CONFIG.SUPABASE_ANON_KEY}`,
        },
      },
    );
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const ids = (await r.json()).map((fila) => Number(fila.appid));
    const paquete = JSON.stringify({ t: now, ids });
    localStorage.setItem("mv-cache", paquete);
    localStorage.setItem("mv-fallback", paquete);
    return ids;
  } catch (err) {
    console.warn("más vendidos: Supabase no respondió; uso el respaldo:", err.message);
    return leer("mv-fallback", now).ids;
  }
}
