import { test } from "node:test";
import assert from "node:assert/strict";
import { collectIds } from "../functions/lib.js";

test("collectIds: categorías de Steam primero, luego SteamSpy, sin duplicados", () => {
  const steam = {
    top_sellers: { items: [{ id: "730" }, { id: "570" }] },
    featured_recommendations: { items: [{ id: "730" }] },
    new_releases: { items: [{ id: "620" }] },
  };
  const spy = { "440": { id: "440" } };
  assert.deepEqual(collectIds(steam, spy), ["730", "570", "620", "440"]);
});

test("collectIds: respeta el cap", () => {
  const steam = { top_sellers: { items: [{ id: "1" }, { id: "2" }, { id: "3" }] } };
  assert.deepEqual(collectIds(steam, null, 2), ["1", "2"]);
});

test("collectIds: steam null usa solo spy", () => {
  const spy = { "440": { id: "440" }, "570": { id: "570" } };
  assert.deepEqual(collectIds(null, spy), ["440", "570"]);
});

test("collectIds: ambos null → vacío", () => {
  assert.deepEqual(collectIds(null, null), []);
});
