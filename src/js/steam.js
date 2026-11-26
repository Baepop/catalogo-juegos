// URLs de imágenes de Steam. Los pósters salen del CDN de Steam, no se alojan aquí.

/** URL estándar del póster por appid. */
export function standardUrl(appid) {
  return `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`;
}

/**
 * URL del póster: usa el override si existe (imágenes con URL nueva del
 * CDN), si no el patrón estándar derivado del appid.
 */
export function headerUrl(appid, override = null) {
  return override || standardUrl(appid);
}

/** Placeholder inline para imágenes rotas (appids raros del CDN). */
export const PLACEHOLDER_IMG =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215">` +
      `<rect width="100%" height="100%" fill="#1e222b"/>` +
      `<text x="50%" y="50%" fill="#9aa3af" font-family="sans-serif" ` +
      `font-size="20" text-anchor="middle" dominant-baseline="middle">sin imagen</text>` +
    `</svg>`,
  );
