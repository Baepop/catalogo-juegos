// Librería pura del build del catálogo. Sin E/S: todo entra por parámetro.
// La consume build/build.mjs (Task 3) y los tests de tests/lib.test.js.

export const STANDARD_IMG = (appid) =>
  `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`;

/** Minúsculas, sin acentos, sin espacios de sobra. */
export function normalizeText(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * Normaliza el array crudo de games.json a Game[].
 * Game = { appid, name, type, nsfw, tags, dlc: [{id, n, i}], added, img }.
 * Dedupe por appid (gana el primero). type en minúsculas.
 * dlc acepta objeto { "<id>": {name, header_image} } o array; sale ordenado por id.
 * added = added_date.slice(0,10) o null.
 * img = header_image solo si difiere del patrón estándar, si no null.
 */
export function normalizeGames(raw) {
  const games = [];
  const warnings = [];
  // Dedupe con preferencia "game": si un appid aparece dos veces con tipos
  // distintos (p. ej. demo → game en un refresco futuro), gana el juego.
  const indicePorAppid = new Map();

  for (const item of raw) {
    const appid = String(item.appid);
    const esGame = String(item.type ?? "").toLowerCase().trim() === "game";
    if (indicePorAppid.has(appid)) {
      const previo = indicePorAppid.get(appid);
      if (previo.type === "game" || !esGame) {
        warnings.push(`appid duplicado omitido: ${appid} (${item.name})`);
        continue;
      }
      // El guardado no era game y este sí: se reemplaza.
      games.splice(games.findIndex((g) => g.appid === appid), 1);
      warnings.push(`appid duplicado con tipos distintos: ${appid} — gana "game" (${item.name})`);
    }
    indicePorAppid.set(appid, { type: esGame ? "game" : String(item.type ?? "").toLowerCase().trim() });

    const dlcRaw = item.dlc ?? {};
    const dlcEntries = Array.isArray(dlcRaw)
      ? dlcRaw.map((d) => ({ id: String(d.id ?? ""), n: d.name ?? "", i: d.header_image ?? "" }))
      : Object.entries(dlcRaw).map(([id, d]) => ({ id: String(id), n: d.name ?? "", i: d.header_image ?? "" }));
    dlcEntries.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));

    const header = item.header_image ?? "";
    games.push({
      appid,
      name: item.name ?? "",
      type: String(item.type ?? "").toLowerCase().trim(),
      nsfw: Boolean(item.nsfw),
      drm: Boolean(item.drm),
      tags: Array.isArray(item.tags) ? item.tags : [],
      dlc: dlcEntries,
      added: typeof item.added_date === "string" && item.added_date.length >= 10
        ? item.added_date.slice(0, 10)
        : null,
      img: header && header !== STANDARD_IMG(appid) ? header : null,
    });
  }

  return { games, warnings };
}

/** Parte games en trozos consecutivos de tamaño size. */
export function splitChunks(games, size) {
  const chunks = [];
  for (let i = 0; i < games.length; i += size) {
    chunks.push(games.slice(i, i + size));
  }
  return chunks;
}

/**
 * Orden alfabético compartido (normalizado) usado por el índice y el troceado.
 */
export function sortGames(games) {
  return [...games].sort((a, b) =>
    normalizeText(a.name).localeCompare(normalizeText(b.name), "es"),
  );
}

/** Solo juegos completos y sin Free To Play (decisión del dueño del catálogo). */
export function filtrarJuegos(games) {
  return games.filter(
    (g) =>
      normalizeText(g.type) === "game" &&
      !g.tags.some((t) => normalizeText(t) === "free to play"),
  );
}

/** Appids (presentes en el catálogo) que tienen fixes en fixes.json. */
export function appidsConFixes(games, fixesRaw) {
  const catalogo = new Set(games.map((g) => g.appid));
  return (Array.isArray(fixesRaw) ? fixesRaw : [])
    .map((e) => String(e?.appid ?? ""))
    .filter((id) => id && catalogo.has(id));
}

/**
 * Índice compacto ordenado alfabético (normalizado): 
 * { g: [[appid, name, type, nsfw(0|1)], ...], img: { appid: url } }.
 */
export function buildIndex(games) {
  const sorted = sortGames(games);
  const img = {};
  const g = sorted.map((game) => {
    if (game.img) img[game.appid] = game.img;
    return [game.appid, game.name, game.type, game.nsfw ? 1 : 0];
  });
  return { g, img };
}

/** Tags con conteo, ordenado desc por n. */
export function countTags(games) {
  const counts = new Map();
  for (const game of games) {
    for (const tag of game.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([t, n]) => ({ t, n }))
    .sort((a, b) => b.n - a.n || a.t.localeCompare(b.t, "es"));
}
