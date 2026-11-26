// GET /api/featured → { ids: string[] } con caché de borde de 1 hora.
// Steam + SteamSpy en paralelo; si ambas fallan, sirve el snapshot del build.
import { collectIds } from "../lib.js";

const UA = "catalogo-juegos/1.0";

async function traer(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function construir(request) {
  const url = new URL(request.url);
  const [steamRes, spyRes] = await Promise.allSettled([
    traer("https://store.steampowered.com/api/featuredcategories/"),
    traer("https://steamspy.com/api.php?request=top100in2weeks"),
  ]);
  const steam = steamRes.status === "fulfilled" ? steamRes.value : null;
  const spy = spyRes.status === "fulfilled" ? spyRes.value : null;
  // Pool amplio (60): con más candidatos, más intersecciones con el catálogo.
  let ids = collectIds(steam, spy, 60);

  if (!ids.length) {
    try {
      const snapshot = await fetch(new URL("/data/featured.json", url.origin));
      if (snapshot.ok) ids = await snapshot.json();
    } catch { /* ids queda como estaba */ }
  }

  return new Response(JSON.stringify({ ids }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

export async function onRequest(context) {
  const { request } = context;
  const cache = caches.default;
  const enBorde = await cache.match(request);
  if (enBorde) return enBorde;

  const respuesta = await construir(request);
  context.waitUntil(cache.put(request, respuesta.clone()));
  return respuesta;
}
