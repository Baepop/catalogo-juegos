// Configuración del sitio. Los placeholders se completan al desplegar (Task 9).
export const CONFIG = {
  // Proyecto Supabase del catálogo (solo lectura pública vía RLS).
  SUPABASE_URL: "",        // p. ej. "https://xxxxxxxx.supabase.co"
  SUPABASE_ANON_KEY: "",   // clave anon (publishable) — es pública por diseño

  // URL remota de custom.json en raw.githubusercontent.com del repo de este
  // catálogo; se completa al crear el repo. Vacío = usa la copia local.
  CUSTOM_REMOTE: "https://raw.githubusercontent.com/Baepop/catalogo-juegos/main/custom.json",

  // Respaldo por si la lectura remota falla.
  CUSTOM_LOCAL: "data/custom.json",

  // Fallback estático de destacados (snapshot del build).
  FEATURED_SNAPSHOT: "data/featured.json",
};
