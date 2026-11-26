# Plan de implementación — Catálogo de juegos (sitio estático)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar los 74.931 juegos de `games.json` como catálogo web estático con búsqueda instantánea, destacados automáticos (Steam), "más vendidos" (Supabase) y badges "requiere instalación" (custom.json), hospedado gratis en Cloudflare Pages.

**Architecture:** Build Node sin dependencias que trocea el catálogo en `dist/data/`; frontend vanilla JS (ES modules) que carga un índice ligero y renderiza con scroll infinito; una Pages Function en `functions/` para los destacados con caché de borde 1 h; lectura pública (RLS SELECT) de la tabla `best_sellers` en Supabase con respaldo en localStorage.

**Tech Stack:** Node ≥ 18 (cero dependencias npm), HTML/CSS/JS vanilla, Cloudflare Pages + Functions, Supabase (REST + anon key), GitHub Actions (keep-alive).

**Spec:** `docs/superpowers/specs/2026-11-26-catalogo-diseno.md`

## Global Constraints

- UI 100 % en español. Marca neutra: **prohibido** mencionar o enlazar "BaeStim" u otra herramienta. Título del sitio: "Catálogo de Juegos".
- Cero dependencias npm en `package.json` (solo `"type": "module"` y scripts). Node ≥ 18.
- Pósters desde Steam CDN: `https://cdn.akamai.steamstatic.com/steam/apps/{appid}/header.jpg`, con `onerror` → placeholder; override por juego solo cuando `header_image` difiere del patrón.
- NSFW oculto por defecto; toggle persiste en `localStorage` (clave `nsfw-ok`).
- Destacados: máx. 24 ids desde la Function; caché de borde 3600 s; fallbacks: `/api/featured` → `data/featured.json` → ocultar sección.
- custom.json remoto: URL configurable en `src/js/config.js`; fallback a `data/custom.json`.
- Formatos de datos (fijos, los consumen Task 4-8):
  - `index.json` = `{ "g": [[appid, name, type, nsfw(0|1)], …], "img": { "appid": "url" } }`, orden alfabético por nombre (normalizado).
  - `games-NNNN.json` = trozos de 2.000 juegos consecutivos del índice; cada juego: `{ appid, name, type, tags, dlc: [{id, n, i}], added, img }`.
  - `tags.json` = `[{ "t": tag, "n": conteo }]` ordenado desc.
  - `featured.json` = `[appid, …]` (snapshot del build; `[]` si Steam falla).
  - `custom.json` (raíz del repo, copiado a `dist/data/`) = `{ "featured": [], "installRequired": [] }`.
- Prohibido commitear `dist/` o `node_modules`. `games.json` (49,5 MB) sí se commitea en la raíz.
- Commits en español, formato conventional-commits (`feat:`, `chore:`, `test:`).

## Review Focus

1. **Búsqueda con acentos/mayúsculas:** escribir "pokemon" debe encontrar "Pokémon"; "counter strike" encuentra "Counter-Strike". → test en Task 5.
2. **Appids duplicados en games.json** (existen en los datos reales): dedupe por appid conservando el primero; el total nunca crece. → test en Task 2.
3. **JSON malformado editado a mano** (custom.json remoto roto desde GitHub): la página usa el fallback local y no muere. → verificación manual Task 6.
4. **Steam caído / sin API:** la página carga igual; sección destacados se oculta o usa snapshot. → test Task 7 + smoke Task 6.
5. **Supabase vacío/pausado/credenciales vacías:** sección "más vendidos" oculta, sin excepciones no capturadas. → test Task 8.
6. **Imagen 404 del CDN** (appids raros): la tarjeta muestra placeholder y la grilla no se rompe. → verificación manual Task 4.

---

### Task 1: Scaffold del proyecto

**Files:**
- Create: `package.json`, `.gitignore`, `README.md` (placeholder de 3 líneas)
- Create (copiar): `games.json` desde `C:\Users\Brand\Desktop\games.json`

**Interfaces:**
- Consumes: nada.
- Produces: repo git en `D:\Proyectos\catalogo-juegos` con `games.json` en la raíz; script `npm run build` definido (aún sin implementar).

- [ ] **Step 1: Verificar Node ≥ 18**

Run: `node -v`
Expected: `v18` o mayor. Si es menor, abortar y consultar.

- [ ] **Step 2: Crear `package.json` y `.gitignore`**

`package.json`: nombre `catalogo-juegos`, `"type": "module"`, sin dependencias, scripts: `"build": "node build/build.mjs"` y `"test": "node --test tests/"`. `.gitignore`: `dist/`, `node_modules/`.

- [ ] **Step 3: Copiar games.json y validar**

Run: `Copy-Item "C:\Users\Brand\Desktop\games.json" games.json` y luego `node -e "console.log(JSON.parse(require('fs').readFileSync('games.json','utf8')).length)"`
Expected: `74931`

- [ ] **Step 4: git init + commit**

```bash
git init
git add -A
git commit -m "chore: scaffold del catálogo"
```

### Task 2: Librería pura del build (TDD)

**Files:**
- Create: `build/lib.js`, `tests/lib.test.js`

**Interfaces:**
- Consumes: nada.
- Produces (Task 3 las usa):
  - `normalizeText(s: string): string` — minúsculas, sin acentos, trim.
  - `normalizeGames(raw: object[]): { games: Game[], warnings: string[] }` — dedupe por appid (gana el primero), `type` lowercased/trim, `dlc` normalizado a `[{id, n, i}]` ordenado por id, `added` = `added_date.slice(0,10)` o `null`, `img` = `header_image` si difiere del patrón estándar, si no `null`. `Game = { appid: string, name: string, type: string, nsfw: boolean, tags: string[], dlc: {id: string, n: string, i: string}[], added: string|null, img: string|null }`.
  - `splitChunks(games: Game[], size: number): Game[][]`
  - `buildIndex(games: Game[]): { g: Array<[string, string, string, 0|1]>, img: Record<string, string> }` — orden alfabético por `normalizeText(name)`.
  - `countTags(games: Game[]): Array<{t: string, n: number}>` — desc por n.

- [ ] **Step 1: Escribir tests fallidos en `tests/lib.test.js`**

Casos con fixture mínimo (no cargar games.json real): `normalizeText("Pokémon")` === `"pokemon"`; `normalizeGames` dedupea appids repetidos y baja `type` a minúsculas, y un juego con `dlc` como objeto `{ "650": {name, header_image} }` produce `dlc: [{id:"650", n:name, i:header_image}]`; `splitChunks([10 juegos], 4)` da longitudes `[4,4,2]`; `buildIndex` devuelve `img` vacío cuando todas las imágenes son estándar y captura la que difiere; `countTags` cuenta y ordena desc.

- [ ] **Step 2: Correr y verlos fallar**

Run: `npm test`
Expected: FAIL (módulo no existe)

- [ ] **Step 3: Implementar `build/lib.js`**

Normalización de acentos: `s.normalize("NFD").replace(/\p{M}/gu, "")` + `toLowerCase()`. Orden alfabético: `a.name.localeCompare(b.name, "es")` sobre nombres ya normalizados.

- [ ] **Step 4: Correr y verlos pasar**

Run: `npm test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add build/lib.js tests/lib.test.js
git commit -m "feat: librería de normalización y troceado del catálogo"
```

### Task 3: Script de build

**Files:**
- Create: `build/build.mjs`

**Interfaces:**
- Consumes: `build/lib.js` (Task 2), `games.json`, `custom.json` (raíz), `src/` (si existe aún, copiar lo que haya).
- Produces: `dist/index.html`, `dist/css/`, `dist/js/`, `dist/data/index.json`, `dist/data/games-0000.json`…, `dist/data/tags.json`, `dist/data/featured.json`, `dist/data/custom.json`.

- [ ] **Step 1: Implementar `build/build.mjs`**

Lee `games.json`, ejecuta `normalizeGames` → `buildIndex` → `splitChunks(games, 2000)`; escribe los formatos fijos de Global Constraints; intenta snapshot de destacados con `fetch("https://store.steampowered.com/api/featuredcategories/")` (header `User-Agent`, timeout 10 s, `try/catch` → `[]`); copia `custom.json` de la raíz a `dist/data/custom.json`; copia `src/` a `dist/` (excluyendo nada); imprime resumen por consola: total juegos, duplicados omitidos, nº de trozos, tamaño de cada archivo.

- [ ] **Step 2: Correr build y verificar**

Run: `npm run build`
Expected: consola reporta ~74.931 juegos (menos duplicados), ≥ 30 trozos, `index.json` < 5 MB, ningún trozo > 1,5 MB. Verificar con `node -e` que `dist/data/index.json` contiene `[[\"10\",\"Counter-Strike\",…]]` y que el appid `620` cae en el trozo correcto.

- [ ] **Step 3: Commit**

```bash
git add build/build.mjs
git commit -m "feat: script de build que genera dist/data"
```

### Task 4: Página base + grilla con scroll infinito

**Files:**
- Create: `src/index.html`, `src/css/styles.css`, `src/js/config.js`, `src/js/steam.js`, `src/js/grid.js`, `src/js/app.js`

**Interfaces:**
- Consumes: `dist/data/index.json` (Task 3).
- Produces: `steam.headerUrl(appid: string, override: string|null): string`; `grid.createGrid(container: HTMLElement, opts?: {batch?: number}): { setItems(items: Array<[string,string,string,0|1]>): void, setFilter(fn: (item)=>boolean): void }` — renderiza por tandas de 60 con `IntersectionObserver`; tema oscuro CSS ("gaming": fondo #0f1115, acento cian, tarjetas 16:9 con `loading="lazy"`).

- [ ] **Step 1: Implementar la página base**

`index.html` con: header (título "Catálogo de Juegos" + contador es-ES), toolbar (search, selects type/tag/sort, toggles NSFW y "requiere instalación" ocultos hasta Task 5), filas vacías `#destacados` y `#mas-vendidos` (ocultas, Task 6/8), grilla, modal vacío (Task 5). `config.js` exporta `CONFIG` con `SUPABASE_URL: ""`, `SUPABASE_ANON_KEY: ""`, `CUSTOM_REMOTE: ""` (placeholders documentados). `app.js` carga `data/index.json` (con indicador "Cargando catálogo…"), arma el mapa `appid → posición` y pinta grilla ordenada A-Z. Imagen con `onerror` → placeholder SVG inline (Review Focus 6).

- [ ] **Step 2: Smoke test manual**

Run: `npx serve dist` (o `npm start` con `"start": "npx -y serve dist"`)
Expected: grilla carga con pósters, contador "74.xxx juegos", scroll infinito carga más tandas, búsqueda presente pero aún sin efecto.

- [ ] **Step 3: Commit**

```bash
git add src/
git commit -m "feat: grilla del catálogo con scroll infinito"
```

### Task 5: Búsqueda, filtros y ficha modal

**Files:**
- Create: `src/js/search.js`, `src/js/detail.js`
- Modify: `src/js/app.js` (conecta toolbar), `src/css/styles.css` (modal, badges)

**Interfaces:**
- Consumes: `grid.setItems/setFilter` (Task 4), trozos `data/games-NNNN.json` (Task 3), mapa appid→posición (Task 4).
- Produces: `search.normalizeText(s: string): string` (misma regla que build/lib), `search.matches(normName: string, appid: string, normQuery: string): boolean` (subcadena en nombre o appid); `detail.openDetail(appid: string, ctx: {chunkUrl: string, flagged: Set<string>}): Promise<void>` — modal con póster, tags, tipo, fecha de alta, DLCs con mini-imágenes, alerta "⚙ Este juego requiere instalación" si `flagged`, botón "Ver en Steam" (`https://store.steampowered.com/app/{appid}`) y appid clicable que copia al portapapeles.

- [ ] **Step 1: Escribir test fallido de `search` en `tests/search.test.js`**

`normalizeText("Pokémon")` === `"pokemon"`; `matches("counter-strike", "730", "strike")` === true; `matches("counter-strike", "730", "730")` === true; `matches("portal", "620", "po2")` === false.

- [ ] **Step 2: Correr y ver fallar; luego implementar `src/js/search.js` y ver pasar**

Run: `npm test` (FAIL) → implementar → `npm test` (PASS)

- [ ] **Step 3: Implementar filtros y modal**

Search con debounce 120 ms sobre el índice ya normalizado en memoria; selects de tipo (distintos reales: game/tool/demo/media/advertising/…) y tag (desde `data/tags.json`, cargado diferido); checkbox "⚙ Requiere instalación" (filtra a los de `installRequired`); sort A-Z / Z-A; NSFW oculta `nsfw===1` salvo toggle con aviso de una línea ("Se mostrarán contenidos para adultos"). Modal cierra con Esc/click fuera; título del `document` cambia al abrir/cerrar.

- [ ] **Step 4: Smoke test manual**

Expected: "pokemon" encuentra resultados con tilde; filtro por tag "Action" reduce la grilla; abrir ficha de un juego con DLC (p. ej. appid 620) lista los DLCs; appid clicable copia "620".

- [ ] **Step 5: Commit**

```bash
git add src/ tests/search.test.js
git commit -m "feat: búsqueda instantánea, filtros y ficha de detalle"
```

### Task 6: Destacados + custom.json dinámico

**Files:**
- Create: `src/js/custom.js`, `src/js/sections.js`
- Create: `custom.json` en la raíz = `{ "featured": [], "installRequired": [] }`
- Modify: `src/js/app.js`, `src/css/styles.css` (fila horizontal con tarjetas grandes)

**Interfaces:**
- Consumes: índice en memoria, `steam.headerUrl` (Task 4), `CONFIG.CUSTOM_REMOTE` (Task 4), `data/featured.json` y `data/custom.json` (Task 3).
- Produces: `custom.load(): Promise<{featured: number[], installRequired: Set<string>}>` — fetch `CONFIG.CUSTOM_REMOTE` (raw.githubusercontent) con `Accept: application/vnd.github.raw` implícito y `cache: "no-cache"`; si falla o JSON inválido → `dist/data/custom.json` (Review Focus 3); `sections.renderFeatured(ids: number[])` y `sections.renderBestSellers(ids: number[])` (Task 8 usa esta última). Featured: cruza con el índice (solo existentes, warning en consola por los ausentes), cap 15, `custom.featured` no vacío gana al automático; fallbacks en cadena; sección `hidden` si no hay nada.

- [ ] **Step 1: Implementar `custom.js` y `sections.js`**

`sections.renderFeatured` pinta fila horizontal reutilizando el estilo de tarjeta con clase `card--big`; clic abre `detail.openDetail`.

- [ ] **Step 2: Smoke test manual con server local**

Edita `custom.json` de la raíz con `"installRequired": [620]` y `npm run build`. Expected: la tarjeta de Portal 2 muestra badge ⚙, el filtro "requiere instalación" la aísla, y la sección destacados aparece con el snapshot (o se oculta si el snapshot quedó `[]`), nunca error.

- [ ] **Step 3: Verificar JSON malformado (Review Focus 3)**

Corrompe a mano `dist/data/custom.json`, recarga. Expected: badges usan… (no hay fallback tras este punto en local: la página carga, sin badges, sin excepción en consola). Restaurar archivo.

- [ ] **Step 4: Commit**

```bash
git add src/ custom.json
git commit -m "feat: destacados automáticos y badges de instalación desde custom.json"
```

### Task 7: Pages Function `/api/featured` (TDD del helper)

**Files:**
- Create: `functions/lib.js`, `functions/api/featured.js`, `tests/functions-lib.test.js`
- Modify: `build/build.mjs` (copiar `functions/` a `dist/functions/` NO — Cloudflare lee `functions/` del proyecto; solo asegurar que el build no lo toque)

**Interfaces:**
- Consumes: APIs públicas de Steam/SteamSpy (server-side).
- Produces: `functions/lib.collectIds(steam: object|null, spy: object|null, cap = 24): string[]` — extrae `top_sellers.items[].id`, `featured_recommendations.items[].id` y `new_releases.items[].id` (dedupe preservando orden) + intercala `top100in2weeks` de SteamSpy; `GET /api/featured` → `Response.json({ ids }, { headers: { "Cache-Control": "public, max-age=3600" }, cf: { cacheTtl: 3600, cacheEverything: true } })`; si ambas APIs fallan → devuelve el snapshot fetch-eando `${url.origin}/data/featured.json`.

- [ ] **Step 1: Test fallido de `collectIds`**

Fixtures inline: steam con `top_sellers.items = [{id:"730"},{id:"570"}]` y spy con `{"440": {"id":"440"}}` → `["730","570","440"]`; duplicados y cap: 3 items + cap 2 → longitud 2; steam `null` y spy válido → usa spy; ambos `null` → `[]`.

- [ ] **Step 2: Correr y ver fallar; implementar; ver pasar**

Run: `npm test` → FAIL → implementar `functions/lib.js` → PASS

- [ ] **Step 3: Implementar `functions/api/featured.js`**

`fetch` a Steam y SteamSpy con `Promise.allSettled`, header `User-Agent: catalogo-juegos/1.0`, `AbortSignal.timeout(8000)`; `onRequest` estilo módulo Pages Functions (export async onRequest({ request, fetch })).

- [ ] **Step 4: Smoke con `wrangler pages dev`**

Run: `npx wrangler pages dev dist`
Expected: `curl http://localhost:8788/api/featured` devuelve `{"ids":[…]}` con ≥ 10 ids presentes en el catálogo.

- [ ] **Step 5: Commit**

```bash
git add functions/ tests/functions-lib.test.js
git commit -m "feat: /api/featured con caché de borde y fallback a snapshot"
```

### Task 8: Los más vendidos (Supabase)

**Files:**
- Create: `supabase/migration-best-sellers.sql`, `src/js/bestsellers.js`, `tests/bestsellers.test.js`
- Modify: `src/js/app.js` (conecta sección), `src/css/styles.css`

**Interfaces:**
- Consumes: `CONFIG.SUPABASE_URL`, `CONFIG.SUPABASE_ANON_KEY` (Task 4), `sections.renderBestSellers` (Task 6).
- Produces: `bestsellers.loadTop(): Promise<number[]>` — GET `${URL}/rest/v1/best_sellers?select=appid,ventas&order=ventas.desc&limit=15` con headers `apikey`/`Authorization: Bearer` (anon) y `Range: 0-14`; caché localStorage `mv-cache` = `{t: epoch, ids}` (fresca < 1 h) y `mv-fallback` (última respuesta aunque vieja); SQL:

```sql
create table if not exists best_sellers (
  appid bigint primary key,
  ventas int not null default 0
);
alter table best_sellers enable row level security;
create policy "lectura pública" on best_sellers
  for select to anon using (true);
```

- [ ] **Step 1: Test fallido de `parseCached` en `tests/bestsellers.test.js`**

`parseCached(null, now)` → `{ids: null}`; caché con `t` hace 30 min → `{ids, fresh: true}`; con `t` hace 3 h → `{ids, fresh: false}`; JSON corrupto → `{ids: null}`. Implementar `src/js/bestsellers.js` con `parseCached` exportado y `loadTop` que la usa. Run: `npm test` FAIL → PASS.

- [ ] **Step 2: Implementar la sección en `app.js`**

Si `CONFIG.SUPABASE_URL` vacío o fetch falla → usar `mv-fallback`; si tampoco hay → ocultar sección sin excepción (Review Focus 5). Éxito → actualizar ambas claves de localStorage y llamar `renderBestSellers`.

- [ ] **Step 3: Smoke manual**

Sin credenciales: sección oculta, consola limpia. (La verificación con datos reales queda para el despliegue, tras aplicar la migración.)

- [ ] **Step 4: Commit**

```bash
git add supabase/ src/ tests/bestsellers.test.js
git commit -m "feat: sección los más vendidos desde Supabase con caché local"
```

### Task 9: Keep-alive, README y despliegue

**Files:**
- Create: `.github/workflows/supabase-keepalive.yml`, `README.md` (guía de mantenimiento)
- Modify: `src/js/config.js` (credenciales reales si ya existen)

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: sitio público en Cloudflare Pages + flujo documentado de actualización.

- [ ] **Step 1: Workflow keep-alive**

Cron `0 12 */3 * *` + `workflow_dispatch`; un `curl` de lectura a `${SUPABASE_URL}/rest/v1/best_sellers?select=appid&limit=1` con la anon key pasada como `vars` del repo (placeholder `vars.SUPABASE_URL` / `vars.SUPABASE_ANON_KEY`).

- [ ] **Step 2: README con las 3 operaciones del dueño**

(a) actualizar catálogo: reemplazar `games.json` → `npm run build` → commit+push; (b) marcar "requiere instalación": editar `custom.json` en GitHub; (c) más vendidos: Table Editor de Supabase. Incluir cómo aplicar `migration-best-sellers.sql` y dónde van las credenciales en `config.js`.

- [ ] **Step 3: Publicar en GitHub**

Verificar `gh auth status`; si hay sesión: `gh repo create catalogo-juegos --public --source . --push` (o `--private` si prefiere). Si no hay sesión, `handoff` al usuario con los comandos exactos. **Este repo no revela ninguna herramienta: nombre neutro.**

- [ ] **Step 4: Conectar Cloudflare Pages**

Dashboard → Workers & Pages → Create → Pages → conectar el repo: build command `npm run build`, output `dist/`. (Paso manual del usuario o `npx wrangler pages project create` con login interactivo.) Primera ejecución de build ≈ 2-4 min (procesa 49,5 MB).

- [ ] **Step 5: Verificación en vivo**

Completar `config.js` con Supabase URL/anon key reales (tras aplicar la migración e insertar 2-3 filas de prueba), commit, y verificar en el dominio `*.pages.dev`: catálogo carga, búsqueda con acentos, `/api/featured` devuelve ids, sección "más vendidos" visible, badge de prueba de instalación. Borrar filas de prueba si se desea.

- [ ] **Step 6: Commit final**

```bash
git add -A
git commit -m "chore: despliegue — keep-alive, README y configuración final"
```
