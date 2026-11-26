// Búsqueda: subcadena insensible a acentos/mayúsculas sobre el nombre,
// o coincidencia exacta por appid.

/** Misma regla que build/lib.normalizeText (se duplica a propósito: un módulo corre en Node y otro en el navegador). */
export function normalizeText(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

/** ¿El nombre normalizado o el appid calzan con la consulta normalizada? */
export function matches(normName, appid, normQuery) {
  if (!normQuery) return true;
  return normName.includes(normQuery) || String(appid).includes(normQuery);
}
