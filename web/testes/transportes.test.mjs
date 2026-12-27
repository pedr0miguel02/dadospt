/** O mapa dos transportes: os dados guardados batem uns com os outros e os traçados ficam dentro do mapa. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const ler = (n) => JSON.parse(readFileSync(new URL(`../../data/transportes/${n}.json`, import.meta.url), "utf-8"));
function descodificar(s) {
  const o = []; let x = 0, y = 0, i = 0;
  while (i < s.length) { for (const eixo of [0, 1]) { let r = 0, b = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << b; b += 5; } while (c >= 32); const v = r & 1 ? ~(r >> 1) : r >> 1; if (eixo) y += v; else x += v; } o.push([x, y]); }
  return o;
}
const comprimento = (p) => p.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - p[i][0], y - p[i][1]), 0) / 100;

test("cada estrada tem desenho e cabe no mapa", () => {
  const e = ler("estradas"), m = ler("mapa-portugal"), { detalhe } = ler("estradas-detalhe");
  assert.equal(e.estradas.length, e.geral.length);
  assert.equal(e.estradas.length, detalhe.length);
  assert.ok(e.estradas.length > 700);
  for (const [i, x] of e.estradas.entries()) {
    const ts = [...e.geral[i], ...detalhe[i]].flat().map(descodificar);
    assert.ok(ts.length, `${x.n} sem desenho`);
    for (const t of ts) for (const [a, b] of t) assert.ok(a >= -50 && a <= m.largura + 50 && b >= -50 && b <= m.altura + 50, `${x.n} fora do mapa`);
    assert.ok((x.km > 0 || x.obra || x.projeto) && x.km < 800, `${x.n}: ${x.km} km`);
  }
});

test("o comprimento desenhado é o publicado: duas faixas nas autoestradas, uma nas outras", () => {
  const e = ler("estradas"), { detalhe } = ler("estradas-detalhe");
  for (const [i, x] of e.estradas.entries()) {
    if (x.km < 15) continue;
    const vezes = detalhe[i][0].map(descodificar).reduce((s, t) => s + comprimento(t), 0) / x.km;
    assert.ok(vezes > (x.c === "A" ? 1.85 : 0.9) && vezes < 2.05, `${x.n}: desenho ${vezes.toFixed(2)} vezes a extensão (${x.km} km)`);
  }
});

test("as autoestradas somam o que o IMT publica (mais ou menos 3 %)", () => {
  const soma = ler("estradas").estradas.filter((x) => x.c === "A").reduce((s, x) => s + x.km, 0), oficial = JSON.parse(readFileSync(new URL("../../catalogo/trafego-autoestradas.json", import.meta.url), "utf-8")).rede.autoestradas;
  assert.ok(Math.abs(soma / oficial - 1) < 0.03, `${soma.toFixed(0)} km e ${oficial} km`);
});

test("não há duas estradas com o mesmo endereço no mapa", () => {
  const chave = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const f = ler("ferrovia");
  for (const nomes of [ler("estradas").estradas.map((x) => x.n), f.linhas.map((l) => l[0]), f.estacoes.map((x) => x[0])]) { const vistos = new Map(); for (const n of nomes) { const k = chave(n); assert.ok(!vistos.has(k), `«${n}» e «${vistos.get(k)}» têm o mesmo endereço`); vistos.set(k, n); } }
});

test("cada estrada tem a sua estrada inteira, e as conhecidas têm a extensão certa", () => {
  const { estradas, percursos } = ler("estradas"), P = new Map(percursos.map((p) => [p.n, p]));
  for (const [i, x] of estradas.entries()) assert.ok(percursos[x.p].m.includes(i), x.n);
  // [estrada, quilómetros publicados por entidades oficiais, começo, fim]
  for (const [n, km, a, b] of [["EN2", 738, "Chaves", "Faro"], ["EN125", 155, "Vila do Bispo", "Vila Real de Santo António"], ["A1", 303, "Lisboa", "Porto"], ["A2", 240, "Lisboa", "Albufeira"], ["A22", 133, "Lagos", "Castro Marim"]]) {
    const p = P.get(n);
    assert.ok(Math.abs(p.km - km) <= km * 0.015 + 0.5, `${n}: ${p.km} km e não ${km}`);
    assert.deepEqual([p.de, p.ate], [a, b]);
  }
  // A EN125 e a ER125 são a mesma estrada
  assert.deepEqual(P.get("EN125").m.map((i) => estradas[i].n).sort(), ["EN125", "ER125"]);
  assert.ok(!P.has("ER125"));
  for (const p of percursos) if (p.partes) assert.ok(p.partes.reduce((s, [, v]) => s + v, 0) <= 102, p.n);
});

test("as linhas de comboio têm a extensão do Diretório da Rede", () => {
  const oficial = JSON.parse(readFileSync(new URL("../../catalogo/extensoes-oficiais.json", import.meta.url), "utf-8")).ferrovia, linhas = ler("ferrovia").linhas;
  for (const [nome, km] of linhas) assert.ok(nome in oficial.km ? oficial.km[nome] === km : nome in oficial.por_abrir, `${nome}: ${km} km`);
  assert.ok(!linhas.some(([n]) => oficial.fora_de_exploracao.includes(n)));
});
