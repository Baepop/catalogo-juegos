// Build del catálogo: games.json → dist/ (index + trozos + tags + featured + custom).
// Sin dependencias. Uso: npm run build
import {
  normalizeGames,
  splitChunks,
  buildIndex,
  countTags,
  sortGames,
  filtrarJuegos,
} from "./lib.js";
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, cpSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");

const kb = (p) => `${(statSync(p).size / 1024).toFixed(0)} KB`;

// 1. Normalizar catálogo
const raw = JSON.parse(readFileSync(join(ROOT, "games.json"), "utf8"));
const { games, warnings } = normalizeGames(raw);
// Solo juegos completos (decisión del dueño): type "game" y sin Free To Play.
const juegos = filtrarJuegos(games);
const sorted = sortGames(juegos);

// 2. Generar dist/
const DIST = join(ROOT, "dist");
rmSync(DIST, { recursive: true, force: true });
const DATA = join(DIST, "data");
mkdirSync(DATA, { recursive: true });

// 3. Índice + tags
const index = buildIndex(sorted);
writeFileSync(join(DATA, "index.json"), JSON.stringify(index));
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
  const byId = Object.fromEntries(chunk.map((g) => [g.appid, {
    appid: g.appid,
    name: g.name,
    type: g.type,
    tags: g.tags,
    dlc: g.dlc,
    added: g.added,
    img: g.img,
  }]));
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
console.log(`featured.json: ${featuredIds.length} ids · tags: ${countTags(sorted).length}`);
