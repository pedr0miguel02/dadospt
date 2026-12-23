/** As funções do servidor (web/api): o que recusam, sem chegarem a pedir nada às fontes. Correr com: npm test */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { GET as estacoes } from "../api/estacoes.mjs";
import { GET as ine } from "../api/ine.mjs";
import { GET as tempo } from "../api/tempo.mjs";

const original = globalThis.fetch;
let pedidos = [];
function fingir(corpo) {
  pedidos = [];
  globalThis.fetch = async (url) => { pedidos.push(String(url)); return new Response(corpo, { status: 200 }); };
}
afterEach(() => { globalThis.fetch = original; });
const pedido = (caminho, ip = "192.0.2.1") => new Request(`https://exemplo.pt${caminho}`, { headers: { "x-real-ip": ip } });

test("INE: um pedido normal passa e fica guardado na CDN", async () => {
  fingir('[{"IndicadorCod":"0008273"}]');
  const r = await ine(pedido("/api/ine?tipo=valores&op=2&varcd=0008273&lang=PT&Dim1=S7A2025"));
  assert.equal(r.status, 200);
  assert.match(r.headers.get("CDN-Cache-Control"), /s-maxage=600/);
  assert.equal(pedidos.length, 1);
  assert.ok(pedidos[0].startsWith("https://www.ine.pt/ine/json_indicador/pindica.jsp?"));
});

test("INE: parâmetros estranhos são recusados sem pedir nada ao INE", async () => {
  fingir("[]");
  for (const q of ["tipo=outro&varcd=0008273", "tipo=valores&varcd=abc", "tipo=valores&varcd=0008273&url=https://example.com", "tipo=valores&varcd=0008273&lang=EN", "tipo=valores&varcd=0008273&op=9", "tipo=valores&varcd=0008273&varcd=0008274", "tipo=valores&varcd=0008273&Dim1=%3Cscript%3E"]) {
    assert.equal((await ine(pedido(`/api/ine?${q}`))).status, 400, q);
  }
  assert.equal(pedidos.length, 0);
});

test("INE: acima de 120 pedidos por minuto, o mesmo visitante recebe 429 e os outros continuam", async () => {
  fingir('[{"IndicadorCod":"0008273"}]');
  const estados = [];
  for (let i = 0; i < 130; i++) estados.push((await ine(pedido(`/api/ine?tipo=metadados&varcd=${String(1000000 + i)}&lang=PT`, "192.0.2.77"))).status);
  assert.ok(estados.filter((s) => s === 429).length >= 9);
  assert.equal((await ine(pedido("/api/ine?tipo=metadados&varcd=0008273&lang=PT", "192.0.2.78"))).status, 200);
});

test("Estações e mapas do tempo: nada além do endereço certo", async () => {
  fingir("{}");
  assert.equal((await estacoes(pedido("/api/estacoes?x=1"))).status, 400);
  for (const f of ["f=../../README.md", "f=indice.json&x=1", "f=indice.json&f=indice.json", "", "f=mar-1.bin"]) assert.equal((await tempo(pedido(`/api/tempo?${f}`))).status, 404, f);
  assert.equal(pedidos.length, 0);
  assert.equal((await tempo(pedido("/api/tempo?f=indice.json"))).status, 200);
});
