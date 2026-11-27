import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeText,
  normalizeGames,
  splitChunks,
  buildIndex,
  countTags,
  filtrarJuegos,
  appidsConFixes,
} from "../build/lib.js";

const STD = (appid) =>
  `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`;

test("normalizeText quita acentos y pasa a minúsculas", () => {
  assert.equal(normalizeText("Pokémon"), "pokemon");
  assert.equal(normalizeText("  Counter-Strike  "), "counter-strike");
});

test("normalizeGames dedupea appids (gana el primero) y baja type a minúsculas", () => {
  const raw = [
    { appid: "70", name: "Half-Life", type: "Game", tags: ["Action"], nsfw: false, dlc: {}, header_image: STD("70") },
    { appid: "70", name: "Half-Life duplicado", type: "game", tags: [], nsfw: false, dlc: {}, header_image: STD("70") },
    { appid: "90", name: "Dedicado", type: "Tool", tags: [], nsfw: false, dlc: {}, header_image: STD("90") },
  ];
  const { games, warnings } = normalizeGames(raw);
  assert.equal(games.length, 2);
  assert.equal(games[0].name, "Half-Life"); // el primero gana
  assert.equal(games[1].type, "tool");
  assert.ok(warnings.some((w) => w.includes("70")));
});

test("normalizeGames normaliza dlc objeto a array ordenado por id", () => {
  const raw = [
    {
      appid: "620",
      name: "Portal 2",
      type: "game",
      tags: ["Action"],
      nsfw: false,
      dlc: {
        "660": { name: "MotionPack", header_image: STD("660") },
        "650": { name: "Gamestop PS3", header_image: STD("650") },
      },
      header_image: STD("620"),
      added_date: "2025-06-27T02:33:46.211730+00:00",
    },
  ];
  const { games } = normalizeGames(raw);
  assert.deepEqual(
    games[0].dlc.map((d) => d.id),
    ["650", "660"],
  );
  assert.deepEqual(games[0].dlc[0], { id: "650", n: "Gamestop PS3", i: STD("650") });
  assert.equal(games[0].added, "2025-06-27");
});

test("normalizeGames: dlc vacío (objeto o array) produce array vacío y added null si falta", () => {
  const raw = [
    { appid: "92", name: "Codename Gordon", type: "advertising", tags: [], nsfw: false, dlc: [] },
  ];
  const { games } = normalizeGames(raw);
  assert.deepEqual(games[0].dlc, []);
  assert.equal(games[0].added, null);
});

test("splitChunks([10 juegos], 4) produce longitudes [4, 4, 2]", () => {
  const games = Array.from({ length: 10 }, (_, i) => ({
    appid: String(i),
    name: `g${i}`,
    type: "game",
    nsfw: false,
    tags: [],
    dlc: [],
    added: null,
    img: null,
  }));
  assert.deepEqual(splitChunks(games, 4).map((c) => c.length), [4, 4, 2]);
});

test("buildIndex: img vacío con imágenes estándar y override cuando difiere", () => {
  const games = [
    { appid: "70", name: "Half-Life", type: "game", nsfw: false, tags: [], dlc: [], added: null, img: null },
    { appid: "92", name: "Codename Gordon", type: "advertising", nsfw: false, tags: [], dlc: [], added: null, img: "https://shared.akamai.steamstatic.com/x.jpg" },
  ];
  const idx = buildIndex(games);
  assert.deepEqual(idx.img, { "92": "https://shared.akamai.steamstatic.com/x.jpg" });
  const row70 = idx.g.find((r) => r[0] === "70");
  assert.equal(row70[2], "game");
  assert.equal(row70[3], 0);
});

test("buildIndex ordena alfabético ignorando acentos y codifica nsfw como 1", () => {
  const games = [
    { appid: "200", name: "Última", type: "game", nsfw: true, tags: [], dlc: [], added: null, img: null },
    { appid: "100", name: "Ánima", type: "game", nsfw: false, tags: [], dlc: [], added: null, img: null },
  ];
  const idx = buildIndex(games);
  assert.deepEqual(
    idx.g.map((row) => row[0]),
    ["100", "200"],
  );
  assert.equal(idx.g[1][3], 1);
});

test("countTags cuenta y ordena desc", () => {
  const mk = (tags) => ({ appid: "1", name: "x", type: "game", nsfw: false, tags, dlc: [], added: null, img: null });
  const out = countTags([mk(["Action", "Indie"]), mk(["Action"])]);
  assert.deepEqual(out, [
    { t: "Action", n: 2 },
    { t: "Indie", n: 1 },
  ]);
});

test("normalizeGames: si un appid repetido cambia de tipo, gana el 'game'", () => {
  const raw = [
    { appid: "70", name: "Half-Life demo", type: "demo", tags: [], nsfw: false, dlc: {} },
    { appid: "70", name: "Half-Life", type: "game", tags: [], nsfw: false, dlc: {} },
  ];
  const { games } = normalizeGames(raw);
  assert.equal(games.length, 1);
  assert.equal(games[0].type, "game");
  assert.equal(games[0].name, "Half-Life");
});

test("filtrarJuegos: deja solo type game y sin el tag Free To Play (insensible a mayúsculas)", () => {
  const mk = (appid, type, tags) => ({ appid, name: "x" + appid, type, tags, nsfw: false, dlc: [], added: null, img: null });
  const games = [
    mk("10", "game", ["Action"]),
    mk("20", "game", ["Free To Play"]),      // fuera por F2P
    mk("30", "game", ["free to play"]),      // fuera (caja distinta)
    mk("40", "demo", []),                    // fuera por tipo
    mk("50", "Game", ["Action"]),            // entra (game con mayúscula)
  ];
  const out = filtrarJuegos(games);
  assert.deepEqual(out.map((g) => g.appid), ["10", "50"]);
});

test("normalizeGames: arrastra el flag drm", () => {
  const raw = [
    { appid: "1900", name: "Earth 2160", type: "game", tags: [], nsfw: false, dlc: {}, drm: true },
    { appid: "220", name: "Half-Life 2", type: "game", tags: [], nsfw: false, dlc: {}, drm: false },
    { appid: "400", name: "Portal", type: "game", tags: [], nsfw: false, dlc: {} },
  ];
  const { games } = normalizeGames(raw);
  assert.equal(games[0].drm, true);
  assert.equal(games[1].drm, false);
  assert.equal(games[2].drm, false); // ausente = false
});

test("appidsConFixes: solo appids presentes en el catálogo", () => {
  const games = [{ appid: "3768760" }, { appid: "220" }];
  const fixesRaw = [
    { appid: "3768760", fixes: [{ href: "x" }] },
    { appid: "9999999", fixes: [{ href: "x" }] }, // fuera del catálogo
  ];
  const r = appidsConFixes(games, fixesRaw);
  assert.deepEqual(r, ["3768760"]);
});
