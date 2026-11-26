// Cargador de trozos con caché que solo recuerda ÉXITOS: un fallo de red no
// queda clavado para siempre (el reintento vuelve a fetchear).

/** Devuelve cargar(url) que memoiza promesas cumplidas y expulsa las rechazadas. */
export function crearCargadorTrozos(fetchImpl = fetch) {
  const cache = new Map();
  return (url) => {
    if (!cache.has(url)) {
      const promesa = Promise.resolve()
        .then(() => fetchImpl(url))
        .then(async (r) => {
          if (!r || !r.ok) throw new Error(`HTTP ${r?.status ?? "sin respuesta"}`);
          return r.json();
        })
        .catch((err) => {
          cache.delete(url); // fallo → fuera de la caché; el reintento refetcha
          throw err;
        });
      cache.set(url, promesa);
    }
    return cache.get(url);
  };
}
