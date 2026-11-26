// Bootstrap del catálogo: carga índice, pinta contador y grilla.
import { createGrid } from "./grid.js";

const $contador = document.getElementById("contador");
const $grilla = document.getElementById("grilla");

// Estado compartido entre módulos (app.js lo arma, Task 5/6/8 lo consumen).
export const estado = {
  filas: [],            // índice completo [[appid, name, type, nsfw], …]
  posicion: new Map(),  // appid → posición en el índice (→ trozo)
  imgMap: {},           // appid → URL de imagen no estándar
  manifest: null,
  featured: [],         // number[] resueltos (Task 6)
  installRequired: new Set(), // Task 6
};

function formatos(n) {
  return n.toLocaleString("es-ES");
}

async function init() {
  try {
    [estado.manifest, estado.index] = await Promise.all([
      fetch("data/manifest.json").then((r) => r.json()),
      fetch("data/index.json").then((r) => r.json()),
    ]);
  } catch (err) {
    $contador.textContent = "No se pudo cargar el catálogo. Recarga la página.";
    console.error(err);
    return;
  }
  const { g, img } = estado.index;
  estado.filas = g;
  estado.imgMap = img;
  estado.posicion = new Map(g.map((fila, i) => [fila[0], i]));

  $contador.innerHTML = `<strong>${formatos(g.length)}</strong> juegos disponibles`;

  const grid = createGrid($grilla, { imgMap: estado.imgMap });
  grid.setItems(g);

  // Task 5 conecta aquí la búsqueda/filtros; Task 6 los destacados.
  $grilla.addEventListener("card-open", (e) => {
    console.log("card-open:", e.detail.appid); // Task 5 lo reemplaza por el modal
  });
}

init();
