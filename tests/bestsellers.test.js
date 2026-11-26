import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCached } from "../src/js/bestsellers.js";

const HORA = 3_600_000;

test("parseCached: sin caché → ids null", () => {
  assert.deepEqual(parseCached(null, Date.now()), { ids: null, fresh: false });
});

test("parseCached: caché de hace 30 min es fresca", () => {
  const raw = JSON.stringify({ t: Date.now() - 30 * 60_000, ids: [620, 730] });
  const r = parseCached(raw, Date.now());
  assert.equal(r.fresh, true);
  assert.deepEqual(r.ids, [620, 730]);
});

test("parseCached: caché de hace 3 h no es fresca pero conserva ids", () => {
  const raw = JSON.stringify({ t: Date.now() - 3 * HORA, ids: [620] });
  const r = parseCached(raw, Date.now());
  assert.equal(r.fresh, false);
  assert.deepEqual(r.ids, [620]);
});

test("parseCached: JSON corrupto → ids null", () => {
  assert.deepEqual(parseCached("{corrupto", Date.now()), { ids: null, fresh: false });
});
