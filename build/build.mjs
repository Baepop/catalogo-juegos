// Build del catálogo: games.json → dist/ (index + trozos + tags + featured + custom).
// Sin dependencias. Uso: npm run build
import {
  normalizeGames,
  splitChunks,
  buildIndex,
  countTags,
  sortGames,
  filtrarJuegos,
  appidsConFixes,
} from "./lib.js";
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, cpSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");

const kb = (p) => `${(statSync(p).size / 1024).toFixed(0)} KB`;

// 1. Normalizar catálogo + lista de "requieren instalación" por fixes
const raw = JSON.parse(readFileSync(join(ROOT, "games.json"), "utf8"));
const { games, warnings } = normalizeGames(raw);
// Solo juegos completos (decisión del dueño): type "game" y sin Free To Play.
const juegos = filtrarJuegos(games);
const sorted = sortGames(juegos);
// Los juegos con fixes (generator.ryuu.lol) se catalogan como "requieren
// instalación" y conviven con los que el dueño marque en custom.json.
let fixesRaw = [];
if (existsSync(join(ROOT, "fixes.json"))) {
  fixesRaw = JSON.parse(readFileSync(join(ROOT, "fixes.json"), "utf8"));
} else {
  console.warn("aviso: no hay fixes.json; solo valen los flags de custom.json");
}
const reqPorFixes = appidsConFixes(sorted, fixesRaw);

// 2. Generar dist/
const DIST = join(ROOT, "dist");
rmSync(DIST, { recursive: true, force: true });
const DATA = join(DIST, "data");
mkdirSync(DATA, { recursive: true });

// 3. Índice + tags
const index = buildIndex(sorted);
writeFileSync(join(DATA, "index.json"), JSON.stringify({
  ...index,
  d: sorted.filter((g) => g.drm).map((g) => g.appid),   // con Denuvo
  req: reqPorFixes,                                     // requieren instalación (fixes.json)
}));
writeFileSync(join(DATA, "tags.json"), JSON.stringify(countTags(sorted)));

// 3b. Mapa tag → posiciones del índice (filtro de etiquetas en el cliente)
const tagIndex = {};
sorted.forEach((g, pos) => {
  for (const t of g.tags) (tagIndex[t] ??= []).push(pos);
});
writeFileSync(join(DATA, "tag-index.json"), JSON.stringify(tagIndex));

// 4. Trozos consecutivos del índice (posición / 1500 → games-NNNN.json)
const CHUNK_SIZE = 1500;
const chunks = splitChunks(sorted, CHUNK_SIZE);
writeFileSync(join(DATA, "manifest.json"), JSON.stringify({
  chunkSize: CHUNK_SIZE,
  chunks: chunks.length,
  total: sorted.length,
  generated: new Date().toISOString().slice(0, 10),
}));
chunks.forEach((chunk, i) => {
  const byId = Object.fromEntries(chunk.map((g) => {
    const ficha = {
      appid: g.appid,
      name: g.name,
      type: g.type,
      tags: g.tags,
      dlc: g.dlc,
      added: g.added,
      img: g.img,
    };
    if (g.drm) ficha.drm = true; // ausente = sin Denuvo
    return [g.appid, ficha];
  }));
  writeFileSync(join(DATA, `games-${String(i).padStart(4, "0")}.json`), JSON.stringify(byId));
});

// 5. Snapshot de destacados (solo respaldo; la vía viva es /api/featured)
async function featuredSnapshot() {
  try {
    const res = await fetch("https://store.steampowered.com/api/featuredcategories/", {
      headers: { "User-Agent": "catalogo-juegos/1.0" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const cats = await res.json();
    const ids = [];
    const seen = new Set();
    const inCatalog = new Set(sorted.map((g) => g.appid));
    for (const key of ["top_sellers", "featured_recommendations", "new_releases"]) {
      for (const item of cats?.[key]?.items ?? []) {
        const id = String(item?.id ?? "");
        if (id && inCatalog.has(id) && !seen.has(id)) {
          seen.add(id);
          ids.push(id);
        }
      }
    }
    return ids.slice(0, 24);
  } catch (err) {
    console.warn(`aviso: snapshot de destacados no disponible (${err.message}); featured.json va vacío`);
    return [];
  }
}
const featuredIds = await featuredSnapshot();
writeFileSync(join(DATA, "featured.json"), JSON.stringify(featuredIds));

// 6. custom.json (respaldo local del que el dueño edita en GitHub)
const customPath = join(ROOT, "custom.json");
const custom = existsSync(customPath)
  ? readFileSync(customPath, "utf8")
  : JSON.stringify({ featured: [], installRequired: [] });
JSON.parse(custom); // valida; si está roto, el build falla ruidosamente
writeFileSync(join(DATA, "custom.json"), custom);

// 7. Frontend
if (existsSync(join(ROOT, "src"))) {
  cpSync(join(ROOT, "src"), DIST, { recursive: true });
}

// 8. Resumen
console.log(`juegos: ${sorted.length} (duplicados omitidos: ${warnings.length})`);
console.log(`trozos: ${chunks.length} de ${CHUNK_SIZE}`);
console.log(`index.json: ${kb(join(DATA, "index.json"))}`);
chunks.forEach((_, i) => {
  const p = join(DATA, `games-${String(i).padStart(4, "0")}.json`);
  if (statSync(p).size > 1_500_000) console.error(`ERROR: ${p} supera 1,5 MB`);
});
const conDenuvo = sorted.filter((g) => g.drm).length;
console.log(`featured.json: ${featuredIds.length} ids · tags: ${countTags(sorted).length}`);
console.log(`Denuvo (drm true): ${conDenuvo} · requieren instalación (fixes.json): ${reqPorFixes.length}`);
