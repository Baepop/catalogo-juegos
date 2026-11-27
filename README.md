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

### 3. Los más vendidos (registro de instalaciones)
Cada vez que un cliente recibe un juego, lo anotas en la tabla `instalaciones`:
1. Supabase → **Table Editor** → tabla `instalaciones` → *Add row*:
   - `cliente`: el nombre con el que lo anotes (ej. "Juan").
   - `appid`: el appid del juego entregado (ej. 620).
   - `creado` se rellena solo con la fecha.
2. La página calcula "Los más vendidos" sola: los appids con más filas
   aparecen primero (top 15, caché 1 h). **Los nombres de clientes nunca
   son públicos** — la página solo lee el conteo agregado vía la función
   `top_instalados()`.
3. La migración completa está en `supabase/migration-best-sellers.sql`
   (idempotente; incluye datos de demo que puedes borrar desde el Table Editor).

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
