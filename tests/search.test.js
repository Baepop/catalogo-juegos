import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeText, matches } from "../src/js/search.js";

test("normalizeText quita acentos y pasa a minúsculas", () => {
  assert.equal(normalizeText("Pokémon"), "pokemon");
});

test("matches: subcadena en el nombre", () => {
  assert.equal(matches(normalizeText("Counter-Strike"), "730", "strike"), true);
});

test("matches: el appid también encuentra", () => {
  assert.equal(matches(normalizeText("Counter-Strike"), "730", "730"), true);
});

test("matches: consulta que no calza", () => {
  assert.equal(matches(normalizeText("Portal"), "620", "po2"), false);
});
