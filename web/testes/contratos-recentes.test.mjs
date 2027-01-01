// Os concelhos como o Portal BASE os escreve: em dezembro de 2026, cinco concelhos ficavam sem contratos no mapa porque o portal lhes
// abrevia o nome («Vila Real Sto Antonio»). Aqui confirma-se que todos os locais de todos os ficheiros têm um concelho.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { codigoDaCamara, codigoDoLocal, indiceDosConcelhos, SEM_LOCAL } from "../lib/locaisBase.ts";
import { encontrarConcelho } from "../lib/nomesMunicipios.ts";
import { concelhosDe, ehDoConcelho, filtrarContratos } from "../lib/recentesTipos.ts";

const raiz = new URL("../../data/contratos/", import.meta.url);
const ler = (f) => JSON.parse(readFileSync(new URL(f, raiz), "utf8"));
const formas = readFileSync(new URL("../lib/mapaConcelhos.ts", import.meta.url), "utf8");
const concelhos = [...formas.matchAll(/codigo: "(\d+)", nome: "([^"]+)"/g)].map((m) => ({ codigo: m[1], nome: m[2] }));
const indice = indiceDosConcelhos(concelhos);

test("as abreviaturas do portal", () => {
  assert.equal(concelhos.length, 308);
  const casos = { "Faro|Vila Real Sto Antonio": "Vila Real de Santo António", "Vila Real|Sta Marta de Penaguião": "Santa Marta de Penaguião", "Braganca|Freixo Espada a Cinta": "Freixo de Espada à Cinta", "Guarda|Fig. Castelo Rodrigo": "Figueira de Castelo Rodrigo", "Região Autónoma dos Açores|Calheta": "Calheta de São Jorge" };
  for (const [local, nome] of Object.entries(casos)) assert.equal(codigoDoLocal(local, indice), concelhos.find((c) => c.nome === nome)?.codigo, local);
  // Lagoa e Calheta existem em mais do que uma região
  assert.notEqual(codigoDoLocal("Faro|Lagoa", indice), codigoDoLocal("Região Autónoma dos Açores|Lagoa", indice));
  assert.ok(codigoDoLocal("Região Autónoma da Madeira|Calheta", indice).startsWith("3"));
});

test("todos os locais dos ficheiros têm um concelho", () => {
  for (const f of readdirSync(raiz).filter((x) => x.endsWith(".json"))) {
    const locais = ler(f).locais;
    if (Array.isArray(locais)) assert.deepEqual(locais.filter((l) => l !== SEM_LOCAL && !codigoDoLocal(l, indice)), [], f);
  }
});

test("os 308 concelhos têm contratos recentes", () => {
  const d = ler("recentes.json");
  const nomes = d.nomes.map(([k, n]) => [k, n, 0, codigoDaCamara(k, n, indice) ?? undefined]);
  const vistos = new Set(d.contratos.flatMap((c) => concelhosDe([...c.slice(0, 8), c[8].flatMap((i) => codigoDoLocal(d.locais[i], indice) ?? []), c[9]], nomes)));
  assert.deepEqual(concelhos.filter((c) => !vistos.has(c.codigo)).map((c) => c.nome), []);
});

test("as câmaras municipais, pelo nome e pelo NIF", () => {
  const codigo = (nome) => concelhos.find((c) => c.nome === nome)?.codigo;
  assert.equal(codigoDaCamara("506833224", "Municipio de Vila Real de Santo António", indice), codigo("Vila Real de Santo António"));
  assert.equal(codigoDaCamara("512073821", "MUNICÍPIO - HORTA", indice), codigo("Horta"));
  assert.equal(codigoDaCamara("512065837", "MUNICÍPIO - VILA DO CORVO", indice), codigo("Corvo"));
  assert.equal(codigoDaCamara("501383700", "Associação Humanitária dos Bombeiros Voluntários de Vila Real de Santo António", indice), null);
  const nomes = [["506833224", "Município de Vila Real de Santo António", 0, "0816"]], c = ["1", "2026-12-28", "", 0, -1, 1, "a", "", [], "39"];
  assert.ok(ehDoConcelho(c, nomes, "0816") && !ehDoConcelho(c, nomes, "0801"));
  assert.deepEqual(concelhosDe(c, nomes), ["0816"]);
});

test("os filtros das listas de contratos", () => {
  const nomes = [["506833224", "Município de Vila Real de Santo António", 0, "0816"], ["508426936", "Fictícia, Lda.", 2], ["600000000", "Hospital Fictício", 1]];
  const contratos = [
    ["3", "2026-12-30", "2026-12-18", 0, 1, 36000, "a", "Contas", [], "79"], ["2", "2026-12-28", "", 0, -1, 14400, "a", "Limpeza de ruas", [], "90"],
    ["1", "2026-12-28", "2025-11-02", 2, 1, 900000, "p", "Obra no telhado", ["0816"], "45"],
  ];
  const f = (x) => filtrarContratos({ nomes, contratos }, { texto: "", tipo: "", area: "", minimo: "", ordem: "data", ...x }), ids = (x) => f(x).lista.map((c) => c[0]).join("");
  assert.equal(ids({}), "321");
  assert.equal(ids({ camaras: true }), "32");
  assert.equal(ids({ ordem: "valor" }), "132");
  assert.equal(ids({ texto: "ficticia" }), "31"); // sem acentos e no nome da empresa
  assert.equal(ids({ texto: "508426936 telhado" }), "1");
  assert.equal(ids({ ano: "2026" }), "32"); // sem data de assinatura, conta a da publicação
  assert.equal(ids({ ano: "2025" }), "1");
  assert.equal(ids({ minimo: "20" }), "31");
  assert.equal(ids({ dia: "2026-12-28" }), "21");
  // As contas de cada filtro não dependem dele próprio
  assert.deepEqual(f({ tipo: "a" }).contas, { a: 2, p: 1 });
  assert.deepEqual([...f({ area: "45" }).areas.keys()].sort(), ["45", "79", "90"]);
});

test("os contratos de cada câmara", () => {
  const d = ler("camaras-novos.json"), r = ler("recentes.json"), camara = (i) => codigoDaCamara(...r.nomes[i], indice);
  for (const [nif, c] of Object.entries(d.camaras)) assert.ok(codigoDaCamara(nif, c.nome, indice), `${nif} ${c.nome}`);
  // Estão lá todos os contratos de câmaras dos últimos dias, a não ser os que os ficheiros anuais já têm
  const indiceAnos = existsSync(new URL("camaras.json", raiz)) ? ler("camaras.json").anos : {};
  const tem = new Set(Object.values(d.camaras).flatMap((c) => c.contratos.map((x) => x[0])));
  const faltam = r.contratos.filter((c) => c[1] >= d.desde && camara(c[3]) && !tem.has(c[0]) && !(indiceAnos[(c[2] || c[1]).slice(0, 4)]?.ate >= c[1]));
  assert.deepEqual(faltam.map((c) => c[0]), []);
  // Com os ficheiros anuais lidos, o número de contratos de cada ano é o dos totais
  const totais = new Map(ler("contratos.json").anos.map((a) => [a.ano, a.municipios.reduce((t, m) => t + m.n, 0)]));
  for (const [ano, x] of Object.entries(indiceAnos)) assert.ok(Math.abs(x.n - totais.get(Number(ano))) <= totais.get(Number(ano)) * 0.03, `${ano}: ${x.n} e ${totais.get(Number(ano))}`);
});

test("os 308 concelhos têm os contratos da sua câmara", () => {
  // O código começa por 4 nos Açores e por 3 na Madeira; o distrito é o que o site usa para separar as duas Lagoas e as duas Calhetas
  const lista = concelhos.map((c) => ({ ...c, distrito: c.codigo.startsWith("4") ? "20" : c.codigo.startsWith("3") ? "30" : c.codigo.slice(0, 2) }));
  const achados = new Set();
  for (const a of ler("contratos.json").anos) for (const m of a.municipios) { const c = encontrarConcelho(m, lista); assert.ok(c, `${a.ano} ${m.nome} ${m.nuts}`); achados.add(c.codigo); }
  assert.deepEqual(lista.filter((c) => !achados.has(c.codigo)).map((c) => c.nome), []);
});
