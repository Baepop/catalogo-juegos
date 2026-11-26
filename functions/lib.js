// Helper puro para /api/featured (testeable sin red).

/**
 * Ids de destacados: categorías de Steam en orden (top sellers,
 * recomendados, novedades) y luego SteamSpy (más jugados), dedupe
 * preservando orden, tope cap.
 */
export function collectIds(steam, spy, cap = 24) {
  const ids = [];
  const seen = new Set();
  const push = (id) => {
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  };

  for (const key of ["top_sellers", "featured_recommendations", "new_releases"]) {
    for (const item of steam?.[key]?.items ?? []) push(String(item?.id ?? ""));
  }
  if (spy && typeof spy === "object") {
    for (const id of Object.keys(spy)) push(String(id));
  }
  return ids.slice(0, cap);
}
