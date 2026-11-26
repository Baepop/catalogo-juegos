import { test } from "node:test";
import assert from "node:assert/strict";
import { crearCargadorTrozos } from "../src/js/chunk-cache.js";

const respuesta = (datos) => ({ ok: true, json: async () => datos });

test("carga cada trozo una sola vez aunque se pida varias veces", async () => {
  let llamadas = 0;
  const cargar = crearCargadorTrozos(async (url) => {
    llamadas++;
    return respuesta({ [url]: "datos" });
  });
  const [a, b] = await Promise.all([cargar("games-0001.json"), cargar("games-0001.json")]);
  assert.equal(llamadas, 1);
  assert.deepEqual(a, b);
});

test("un fallo de red NO queda cacheado: el reintento vuelve a fetchear", async () => {
  let llamadas = 0;
  const cargar = crearCargadorTrozos(async () => {
    llamadas++;
    if (llamadas === 1) throw new Error("red caída"); // el fetch mismo falla
    return respuesta({ ok: true });
  });
  await assert.rejects(() => cargar("games-0002.json"), /red caída/);
  const segundo = await cargar("games-0002.json");
  assert.deepEqual(segundo, { ok: true });
  assert.equal(llamadas, 2);
});
