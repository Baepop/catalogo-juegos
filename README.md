# Catálogo de Juegos

Catálogo web estático con los juegos disponibles: búsqueda instantánea, filtros
por género, destacados automáticos (Steam), sección de los más vendidos
(Supabase) y marca de "requiere instalación". Hospedado gratis en Cloudflare
Pages.

## Operaciones del dueño

### 1. Actualizar el catálogo (agregar/quitar juegos)
1. Reemplaza `games.json` en la raíz del repo (mismo formato).
2. Corre el build: `npm run build` (Node ≥ 18, sin dependencias).
3. Commit + push. Cloudflare Pages recompila y publica solo.

### 2. Marcar "⚙ Requiere instalación"
1. Abre `custom.json` en GitHub (web o app móvil) y agrega los appids:
   ```json
   { "featured": [], "installRequired": [620, 730] }
   ```
2. Commit. En ~5 minutos la página lo refleja (lectura remota con caché).
   Si traes appids en `featured`, anulan los destacados automáticos.

### 3. Los más vendidos (Supabase)
1. Crea un proyecto gratis en [supabase.com](https://supabase.com).
2. SQL Editor → pega el contenido de `supabase/migration-best-sellers.sql` y ejecútalo.
3. Table Editor → tabla `best_sellers`: agrega filas (appid, ventas) o hazlo
   por SQL. La página muestra el top 15 por `ventas` (caché de 1 h).
4. Copia la URL y la anon key del proyecto a `src/js/config.js`
   (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) — son públicas por diseño (RLS solo
   permite SELECT) — y haz commit.

### 4. Anti-pausa de Supabase
El plan gratis pausa proyectos sin actividad (~1 semana). El workflow
`.github/workflows/supabase-keepalive.yml` hace un ping cada 3 días; configura
`SUPABASE_URL` y `SUPABASE_ANON_KEY` como **variables** del repo en
Settings → Secrets and variables → Actions → Variables.

## Desarrollo

```bash
npm run build   # games.json → dist/ (índice + trozos + featured + custom)
npm test        # tests unitarios (node --test, sin dependencias)
npm start       # sirve dist/ en http://localhost:3000
```

Con `npx wrangler pages dev dist --port 8788` pruebas también la función
`/api/featured` en local.

## Despliegue (Cloudflare Pages)
1. Push de este repo a GitHub.
2. Cloudflare Dashboard → Workers & Pages → Create → Pages → conecta el repo.
3. Build command: `npm run build` · Output: `dist`.
4. La función `functions/api/featured.js` se despliega sola como `/api/featured`.
