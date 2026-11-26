# Diseño — Catálogo de juegos (sitio estático)

Fecha: 2026-11-26 · Estado: borrador para aprobación

## Intención y por qué
Publicar un catálogo de juegos (74.931 títulos) como una página web para que
el cliente navegue, busque y vea qué juegos hay disponibles. El catálogo supera
en ~6.300 títulos a la página de referencia original (68.654).

## Restricción de marca
El sitio es **independiente y de marca neutra**: no menciona ni enlaza a
BaeStim ni a ninguna herramienta. La decisión sobre la distribución de esa
herramienta es ajena a este proyecto; el catálogo funciona por sí solo. Si en
el futuro se quiere asociar, es un cambio menor.

## Objetivos
- Página pública, rápida y en español, sin login.
- Búsqueda instantánea por nombre mientras se escribe.
- **Catálogo limitado a type "game" (64.218 juegos)**: se descartan demos,
  DLCs sueltos, música, tools y otros tipos (decisión del dueño).
- **Orden inicial aleatorio por sesión**; opciones A-Z / Z-A disponibles.
- Filtros: tags, NSFW oculto por defecto, "requiere instalación".
- Sección **⭐ Destacados** automática según popularidad (API de Steam), sin
  mantenimiento; con override manual opcional.
- Marca **⚙ Requiere instalación** por appid, editable en caliente: badge en la
  tarjeta, aviso en la ficha y filtro para ver solo esos juegos.
- Sección **🔥 Los más vendidos** alimentada desde Supabase (tabla mantenida
  por el dueño), top por ventas, con caché y respaldo local.
- Ficha por juego: póster, tags, lista de DLCs con imágenes, fecha de alta.
- Costo $0 y sin pausas de servicio.

## No-objetivos
- No hay login, comentarios ni valoraciones.
- No se alojan imágenes: los pósters salen del CDN de Steam.
- Sin backend tradicional: todo estático salvo una función mínima en el borde
  (Pages Function) para los destacados automáticos.
- No hay búsqueda difusa tipo base de datos (la búsqueda es por subcadena
  insensible a acentos/mayúsculas, suficiente para 75k títulos).

## Enfoques considerados
1. **Estático troceado en Cloudflare Pages** (elegido): cero backend, ancho de
   banda sin límites prácticos, nunca se apaga. Contras: actualizar el catálogo
   requiere regenerar (automatizable).
2. Supabase + frontend estático: búsqueda en servidor, pero el plan gratis
   pausa el proyecto por inactividad y tiene límite de salida. Descartado por
   riesgo de caída para el cliente final.

## Arquitectura
Build (script Node, corre en local o CI):
- Lee `games.json` → normaliza (`type` en minúsculas, quita duplicados de appid).
- Genera:
  - `data/index.json` — {appid, nombre, tipo, nsfw} de los 75k, para búsqueda
    y grilla. La imagen se deriva del appid (URL estándar de Steam) salvo las
    pocas que difieren, que se guardan explícitas.
  - `data/games-NNN.json` — trozos ~2.000 juegos con datos completos
    (tags, DLCs, fecha) para las fichas, cargados bajo demanda al abrir una.
  - `data/tags.json` — lista de tags con conteo, para el filtro.
  - `data/featured.json` — snapshot de destacados del día del build (intenta
    API de Steam; si falla, lista vacía). Es solo respaldo.
  - Copia de respaldo de `custom.json` dentro de `data/` por si falla la
    lectura remota.
- Copia `index.html` + assets y `functions/api/featured.js`.

Frontend (vanilla JS, sin framework):
- Carga `index.json` (~2 MB, comprimido en tránsito) una vez; búsqueda y grilla
  corren sobre él.
- Destacados: llama a `/api/featured` (Pages Function, caché de borde 1 h),
  que consulta la API oficial de Steam (`featuredcategories`: top sellers,
  recomendados, novedades) y SteamSpy (más jugados). La página cruza esos
  appids con el índice local: solo se destacan juegos presentes en el catálogo,
  tope ~15. Fallback: snapshot `data/featured.json` → si tampoco hay, la
  sección no se muestra.
- Los más vendidos: consulta directa a Supabase (REST + anon key pública de
  lectura, RLS solo SELECT) — top 15 por `ventas`. Caché en navegador 1 h y
  última respuesta guardada en localStorage como respaldo; si Supabase falla,
  muestra el respaldo o simplemente se oculta la sección.
- `custom.json` desde `raw.githubusercontent.com` (caché ~5 min): define flags
  de instalación y, si trae `featured` no vacío, anula los automáticos.
- Scroll infinito (IntersectionObserver), imágenes con lazy loading.
- Fila de Destacados arriba, independiente de los filtros.
- Badge "⚙ Requiere instalación" en tarjetas y aviso en la ficha; filtro
  "solo los que requieren instalación".
- Toggle NSFW (oculto por defecto, se recuerda en localStorage).
- Ficha en modal: al abrir carga el trozo que contiene el juego.

## Datos dinámicos
- **Destacados (automáticos):** Pages Function `/api/featured` con caché de
  borde 1 h; rota solo según popularidad de Steam. Sin intervención humana.
- **Requiere instalación (manual):** `custom.json` en la raíz del repo:
```json
{ "featured": [], "installRequired": [620] }
```
  `featured` vacío = modo automático; con appids = override manual. El dueño
  edita el archivo desde la web/app de GitHub y se ve en ~5 min.
- **Los más vendidos (Supabase):** tabla
  `best_sellers(appid bigint pk, ventas int not null default 0)`, política RLS
  de solo lectura para anon. El dueño la actualiza desde el Table Editor de
  Supabase o desde su propio sistema. La URL y la anon key del proyecto van en
  una constante de configuración del frontend (son datos públicos por diseño).
- Los appids inexistentes en el catálogo se ignoran con warning en consola.
- Resumen: Destacados = automático · Más vendidos = Supabase · Requiere
  instalación = manual en GitHub.

## Carpeta y despliegue
- Proyecto nuevo en `D:\Proyectos\catalogo-juegos` (repo git propio, nombre
  neutro; también sirve para alojar `custom.json` vía raw).
- Hosting: Cloudflare Pages (gratis, sin límite de ancho de banda).
  - Vía GitHub (push → Pages lo detecta) o `wrangler pages deploy` directo.
- Actualización de catálogo: reemplazar games.json y correr `npm run build`.
- Supabase: **proyecto propio y separado** para el catálogo (no compartir con
  otros proyectos). El repo incluye `supabase/migration-best-sellers.sql` para
  crear la tabla + RLS en un minuto (SQL Editor de Supabase).
- Anti-pausa de Supabase (plan gratis pausa a ~1 semana de inactividad):
  GitHub Action con cron cada 3 días que hace un ping de lectura a la tabla.

## Queda a decisión del implementador
- Estilo visual exacto (tema oscuro gaming por defecto), paleta y tipografía.
- Detalles de caché/headers del hosting.
- La URL remota de `custom.json` se configura en un solo sitio del build
  (depende del usuario/repo de GitHub que se cree al desplegar).
