// Configuración del sitio. Los placeholders se completan al desplegar (Task 9).
export const CONFIG = {
  // Proyecto Supabase del catálogo (reutiliza el proyecto BaeStim; la tabla
  // best_sellers es de lectura pública vía RLS, las otras siguen deny-all).
  SUPABASE_URL: "https://qxvqskpeetroifxrioqr.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_2m9lEEaPuH8GiyfO8WjGog_9wmn_Y9D",

  // URL remota de custom.json en raw.githubusercontent.com del repo de este
  // catálogo; se completa al crear el repo. Vacío = usa la copia local.
  CUSTOM_REMOTE: "https://raw.githubusercontent.com/Baepop/catalogo-juegos/main/custom.json",

  // Respaldo por si la lectura remota falla.
  CUSTOM_LOCAL: "data/custom.json",

  // Fallback estático de destacados (snapshot del build).
  FEATURED_SNAPSHOT: "data/featured.json",
};
