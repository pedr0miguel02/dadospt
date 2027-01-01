// A análise dos contratos públicos: as contas por partido (lib/mandatosCalc.ts) e o que está publicado em data/contratos.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { assinalado, diferencaDeMedianas, esperadasPeloAcaso, inclinacao, mediana, mercadoPorRegiao, pesoDoPartido, regiaoDe } from "../lib/mandatosCalc.ts";
import { desdeOutubro, periodos } from "../lib/limites.ts";
import { ANTES, comparar, contasEleicoes, DEPOIS, inteiros, lado } from "../lib/voltaCamara.ts";
import { identidade } from "../lib/partidos.ts";
import { AREAS, sinaisDe } from "../lib/sinaisTipos.ts";

const raiz = new URL("../../data/", import.meta.url);
const ler = (f) => JSON.parse(readFileSync(new URL(f, raiz), "utf8"));
/** A lista mais votada para a câmara em cada concelho e em cada eleição. */
const vencedores = new Map();
for (const e of ler("eleicoes/autarquicas.json").eleicoes) for (const [c, r] of Object.entries(e.orgaos.CM.concelhos)) {
  if (!r.votos) continue;
  const [s] = Object.entries(r.votos).sort((a, b) => b[1] - a[1])[0];
  vencedores.set(`${c}|${e.data.slice(0, 4)}`, identidade(s, r.tipos?.[s]).id);
}
const vencedor = (c, a) => vencedores.get(`${c}|${a}`);

test("o esperado é a distribuição das câmaras da mesma região que compram o mesmo", () => {
  // Três câmaras no distrito 08: duas do partido A (com 30 contratos) e uma do B (com 10). Outra região e outro tipo de compra não contam
  const mercado = { "2021|45": { "0801": 10, "0802": 20, "0803": 10, "1101": 500 }, "2021|30": { "0803": 900 } }, de = (c) => ({ "0801": "a", "0802": "a", "0803": "b", "1101": "b" })[c];
  const regioes = mercadoPorRegiao(mercado, de), r = inclinacao([["0801", 2021, 5, 1000, "45"], ["0803", 2021, 1, 10, "45"]], regioes, de);
  assert.deepEqual([r.get("a").observado, r.get("a").esperado, r.get("b").observado, r.get("b").esperado], [1, 1.5, 1, 0.5]);
  assert.equal(regiaoDe("4301"), regiaoDe("4901"));
  assert.notEqual(regiaoDe("0801"), regiaoDe("1101"));
});

test("uma câmara com o mesmo partido em vários mandatos não conta como vários casos independentes", () => {
  const de = (c) => (Number(c) % 2 ? "a" : "b"), mercado = {};
  for (const a of [2013, 2017, 2021]) mercado[`${a}|45`] = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`08${String(i + 1).padStart(2, "0")}`, 10]));
  const regioes = mercadoPorRegiao(mercado, de), impares = Array.from({ length: 8 }, (_, i) => `08${String(2 * i + 1).padStart(2, "0")}`);
  const um = inclinacao(impares.map((c) => [c, 2021, 1, 1, "45"]), regioes, de).get("a"), tres = inclinacao([2013, 2017, 2021].flatMap((a) => impares.map((c) => [c, a, 1, 1, "45"])), regioes, de).get("a");
  assert.equal(tres.observado, 24);
  assert.ok(Math.abs(tres.z - um.z) < 1e-9);
});

test("os grupos de cidadãos nunca ficam assinalados, e são precisas dez câmaras e cinco do partido", () => {
  const i = { observado: 20, camaras: 8, esperado: 5, z: 4 };
  assert.equal(assinalado(i, 12, "ps"), true);
  assert.equal(assinalado(i, 12, "gce"), false);
  assert.equal(assinalado(i, 9, "ps"), false);
  assert.equal(assinalado({ ...i, camaras: 4 }, 12, "ps"), false);
});

test("medianas e intervalo de confiança", () => {
  assert.equal(mediana([3, 1, 2]), 2);
  assert.equal(mediana([4, 1, 2, 3]), 2.5);
  const a = Array.from({ length: 200 }, (_, i) => 50 + (i % 20)), b = Array.from({ length: 200 }, (_, i) => 40 + (i % 20)), d = diferencaDeMedianas(a, b, 400);
  assert.equal(d.dif, 10);
  assert.ok(d.de > 5 && d.ate < 15 && d.de <= d.dif && d.dif <= d.ate);
  assert.deepEqual(diferencaDeMedianas(a, b, 50), diferencaDeMedianas(a, b, 50));
});

test("quanto explica o partido", () => {
  const v = [10, 20, 30, 40, 50];
  assert.equal(pesoDoPartido([...v.map((x) => [0, x]), ...v.map((x) => [1, x])]), 0);
  assert.equal(pesoDoPartido([...v.map(() => [0, 10]), ...v.map(() => [1, 90])]), 1);
  // Um partido com menos de cinco câmaras não entra
  assert.equal(pesoDoPartido([...v.map((x) => [0, x]), ...v.map((x) => [1, x]), [2, 1000]]), 0);
});

test("no país, as empresas assinaladas não são mais do que o texto da página diz", () => {
  const { empresas } = ler("contratos/empresas-camaras.json"), regioes = mercadoPorRegiao(ler("contratos/mercado-camaras.json").mercado, vencedor);
  const grandes = Object.values(empresas).filter((l) => new Set(l.map((x) => x[0])).size >= 10);
  assert.ok(grandes.length > 2000);
  const altas = grandes.filter((l) => [...inclinacao(l, regioes, vencedor)].some(([p, i]) => assinalado(i, new Set(l.map((x) => x[0])).size, p)));
  const acaso = esperadasPeloAcaso(grandes, regioes, vencedor, 5);
  assert.ok(acaso > 0 && altas.length < 60, `${altas.length} assinaladas, ${acaso} esperadas`);
});

test("todos os concelhos com contratos têm um partido em cada mandato", () => {
  const { mandatos, calendario } = ler("contratos/mudancas.json");
  assert.equal(Object.keys(mandatos).length, 308);
  for (const [c, ms] of Object.entries(mandatos)) for (const a of Object.keys(ms)) assert.ok(vencedor(c, a), `${c} em ${a}`);
  // «menos de metade dos contratos», nos 30 dias depois de cada eleição; nos outros anos, nunca
  for (const [a, x] of Object.entries(calendario.eleicoes)) assert.ok(x.n[6] < 50, `${a}: ${x.n[6]}`);
  for (const [a, x] of Object.entries(calendario.outros)) assert.ok(x.n[6] > 70, `${a}: ${x.n[6]}`);
});

test("cada sinal calculado tem texto, e cada sinal assinalado tem os contratos", () => {
  const s = ler("contratos/sinais.json"), p = ler("contratos/provas.json"), f = ler("contratos/fundo.json"), prazos = ler("contratos/prazos.json").casos, textos = sinaisDe("2024", "2026");
  for (const x of Object.values(textos)) assert.ok(AREAS.includes(x.area) && x.mede && x.explica);
  for (const [k, x] of Object.entries(s.e)) for (const [sinal, v] of Object.entries(x.s)) {
    assert.ok(textos[sinal], sinal);
    if (!v[4] || ["au", "a5"].includes(sinal)) continue;
    const tem = ["mc", "nr"].includes(sinal) ? f.e[k][sinal].length : sinal === "pq" ? prazos[k]?.length : p.e[k]?.[sinal]?.length;
    assert.ok(tem > 0, `${k} ${sinal}`);
    if (["rp", "sg", "mc", "nr"].includes(sinal)) assert.ok(v[0] >= tem || tem <= 8, `${k} ${sinal}: ${v[0]} e ${tem}`);
  }
});

test("os sinais são só das entidades públicas e não dizem o nome de nenhuma empresa", () => {
  const s = ler("contratos/sinais.json"), p = ler("contratos/provas.json"), lupa = ler("contratos/lupa.json");
  assert.equal(s.m, undefined);
  assert.equal(p.m, undefined);
  for (const lista of [lupa.janela.pares, lupa.janela.repetidos.lista, lupa.janela.seguidos.lista, lupa.janela.acima]) for (const x of lista) assert.equal(x.empresa, undefined);
});

test("o limite do ajuste direto em cada ano, também nos anos novos", () => {
  const v = (x) => ({ bens: [x, 0], obras: [x, 0] }), de = (ano, limites, limites_nova) => periodos({ ano, limites, limites_nova }).map((p) => [p.nota, p.bens[0], p.limite.bens]);
  assert.deepEqual(de(2017, v(3)), [["", 3, 75000]]);
  assert.deepEqual(de(2025, v(3)), [["", 3, 20000]]);
  assert.deepEqual(de(2026, v(3), v(4)), [["até set.", 3, 20000], ["desde out.", 4, 75000]]);
  // Em 2027, os contratos vêm todos em limites_nova
  assert.deepEqual(de(2027, v(0), v(4)), [["", 4, 75000]]);
  assert.deepEqual(desdeOutubro([{}, { limites_nova: v(4) }, { limites_nova: v(5) }]), [9, 0]);
});

test("os contratos guardados não têm nomes de pessoas singulares", () => {
  const pasta = new URL("contratos/", raiz), nomes = readdirSync(pasta).filter((f) => /^(base-20\d\d-1[0-2]b|dia-)/.test(f));
  assert.ok(nomes.length > 2);
  for (const f of nomes) {
    const d = JSON.parse(readFileSync(new URL(f, pasta), "utf8"));
    for (const [nif] of d.nomes) assert.ok(!/^[1234]/.test(nif), `${f}: ${nif}`);
    for (const r of d.contratos ?? d.fichas) if (r[11].includes(-1)) assert.equal(r[18], "", `${f}: ${r[0]}`);
  }
});

test("os contratos de uma câmara antes e depois da eleição comparam-se com os dos anos sem eleições", () => {
  // Nos anos sem eleições a câmara assina 10 por mês e, no mês antes de outubro, entre 8 e 14. No ano da eleição assina 20 por mês: o dobro
  const ano = (ritmo, antes, depois) => [ritmo, ritmo, ritmo, ritmo, ritmo, antes, depois, ritmo, ritmo, ritmo, ritmo, ritmo];
  const anos = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2026], t = [ano(10, 8, 9), ano(10, 9, 9), ano(10, 10, 9), ano(20, 29, 5), ano(10, 11, 9), ano(10, 12, 9), ano(10, 13, 9), ano(10, 14, 9)];
  const d = { anos, eleicoes: { 2021: "2021-09-26" }, x: { t, s: t.map((v) => v.map(() => 1)) } };
  const c = comparar(d, "t", 2021);
  assert.deepEqual([c.outros, c.faixa[ANTES], lado(c, ANTES), lado(c, DEPOIS), lado(c, 0)], [7, [16, 22, 28], 1, -1, 0]);
  assert.equal(comparar(d, "s", 2021).faixa, null);
  assert.deepEqual([inteiros([7.2, 9, 20.9]), inteiros([20.2, 20.4, 20.8])], [[8, 20], [20, 20]]);
  assert.deepEqual(contasEleicoes({ ...d, camaras: { "0101": d.x } }, "t"), [{ ano: 2021, camaras: 1, acima: [["0101", 29, 16, 28]], depois: 1, acaso: 0.1, desvio: 0.33 }]);
});

test("nas câmaras que o site assinala, o número de contratos fica mesmo fora do intervalo que mostra", () => {
  const d = ler("contratos/eleicoes-camaras.json");
  assert.equal(Object.keys(d.camaras).length, 308);
  for (const t of ["t", "s"]) for (const c of contasEleicoes(d, t)) {
    assert.ok(c.camaras > 100 && c.acaso > 5);
    for (const [k, n, de, ate] of c.acima) assert.ok(n > ate && ate >= de, `${k} ${c.ano}`);
  }
});
