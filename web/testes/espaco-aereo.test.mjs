/** O radar do espaço aéreo: o que a função do servidor aceita e as contas do mapa. Correr com: npm test */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import ts from "typescript";

import { GET, dentro, juntar } from "../api/avioes.mjs";
import { REGIOES } from "../lib/regioesVoo.mjs";

const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });
const pedido = (q = "") => new Request(`https://exemplo.pt/api/avioes${q}`);
const TAP = { hex: "4951d3", flight: "TAP1234 ", r: "CS-TVA", t: "A20N", alt_baro: 11000, gs: 402.4, track: 187.6, baro_rate: -640, lat: 39.5, lon: -8.6, seen_pos: 1.4, category: "A3" };
const ler = (extra, agora = 1000) => { const m = new Map(); juntar({ now: agora, ac: [{ ...TAP, ...extra }] }, agora, m); return [...m.values()]; };

test("as regiões: Lisboa tem o continente e a Madeira, Santa Maria tem os Açores", () => {
  const onde = (x, y) => Object.keys(REGIOES).filter((r) => dentro(REGIOES[r], x, y));
  assert.deepEqual(onde(-9.14, 38.72), ["lisboa"]);
  assert.deepEqual(onde(-16.9, 32.65), ["lisboa"]);
  assert.deepEqual(onde(-25.67, 37.74), ["santaMaria"]);
  assert.deepEqual(onde(-31.1, 39.45), ["santaMaria"]);
  for (const [x, y] of [[-3.7, 40.4], [-8.4, 43.3], [-15.4, 28.1], [-6, 37.4]]) assert.deepEqual(onde(x, y), []);
});

test("cada avião leva só o que o mapa usa", () => {
  assert.deepEqual(ler({}), [["4951d3", "TAP1234", "CS-TVA", "A20N", 11000, 402, 188, -640, -86000, 395000, 1, "A3", 0]]);
});

test("ficam de fora os que estão no chão, os veículos dos aeroportos, as posições antigas e quem voa longe", () => {
  for (const x of [{ alt_baro: "ground" }, { category: "C2" }, { t: "TWR" }, { seen_pos: 61 }, { hex: "~4951d3" }, { lat: undefined }, { lat: 48.8, lon: 2.3 }]) assert.deepEqual(ler(x), [], JSON.stringify(x));
  assert.equal(ler({ lon: -6.7, lat: 38.9 }).length, 1, "a menos de meio grau da fronteira entra");
});

test("quem pediu para não ser identificado não é", () => {
  for (const marca of [4, 8, 12]) {
    const [a] = ler({ dbFlags: marca });
    assert.match(a[0], /^r[0-9a-f]{8}$/); assert.deepEqual(a.slice(1, 4), ["", "", ""]); assert.equal(a[12], 1);
    assert.equal(ler({ dbFlags: marca })[0][0], a[0], "o código não muda entre pedidos");
  }
  assert.equal(ler({ dbFlags: 1 })[0][12], 0);
});

test("a função pede os três círculos, junta os repetidos e passa à segunda fonte quando a primeira falha", async () => {
  let pedidos = [];
  const boa = () => new Response(JSON.stringify({ now: Date.now(), ac: [TAP] }));
  globalThis.fetch = async (u) => { pedidos.push(String(u)); return boa(); };
  let r = await GET(pedido(), 0), d = await r.json();
  assert.equal(d.v.length, 1); assert.equal(pedidos.length, 3); assert.ok(pedidos.every((u) => u.startsWith("https://opendata.adsb.fi/")));
  assert.match(r.headers.get("CDN-Cache-Control"), /s-maxage=15/);

  pedidos = [];
  globalThis.fetch = async (u) => { pedidos.push(String(u)); return String(u).includes("adsb.fi") ? new Response("não", { status: 429 }) : boa(); };
  d = await (await GET(pedido(), 0)).json();
  assert.equal(d.v.length, 1); assert.equal(d.falha, undefined); assert.equal(pedidos.length, 4);

  globalThis.fetch = async () => new Response("não", { status: 500 });
  r = await GET(pedido(), 0); d = await r.json();
  assert.deepEqual([r.status, d.falha, d.v], [200, true, []]);
  assert.match(r.headers.get("CDN-Cache-Control"), /s-maxage/, "a falha fica guardada, para não insistir");
});

test("não aceita parâmetros", async () => {
  globalThis.fetch = async () => { throw new Error("não devia pedir nada"); };
  assert.equal((await GET(pedido("?x=1"))).status, 404);
});

test("país de registo, companhia e movimento", async () => {
  const js = (f, troca = (s) => s) => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(troca(readFileSync(new URL(f, import.meta.url), "utf8")), { compilerOptions: { module: 99, target: 9 } }).outputText).toString("base64")}`);
  const { paisDoEndereco, companhiaDoVoo } = await js("../lib/avioes.ts"), { avancar, paraLat, paraY } = await js("../components/espacoAereo/geo.ts");
  assert.deepEqual(["4951d3", "345218", "a12345", "3c6444", "zz"].map(paisDoEndereco), ["PT", "ES", "US", "DE", null]);
  assert.deepEqual(["TAP1234", "RYR9XK", "CSDXY", "XQZ12"].map(companhiaDoVoo), ["TAP Air Portugal", "Ryanair", null, null]);
  // A 360 nós para norte, num minuto são seis milhas: um décimo de grau
  const [lon, lat] = avancar(-9, 39, 0, 360, 60);
  assert.ok(Math.abs(lon + 9) < 1e-9 && Math.abs(lat - 39.1) < 1e-9);
  assert.ok(Math.abs(avancar(-9, 60, 90, 360, 60)[0] + 8.8) < 1e-9, "a sessenta graus de latitude, um grau de longitude vale metade");
  assert.ok(Math.abs(paraLat(paraY(38.7)) - 38.7) < 1e-9);
});
