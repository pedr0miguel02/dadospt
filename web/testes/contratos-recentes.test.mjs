// Os concelhos como o Portal BASE os escreve: em dezembro de 2026, cinco concelhos ficavam sem contratos no mapa porque o portal lhes
// abrevia o nome («Vila Real Sto Antonio»). Aqui confirma-se que todos os locais de todos os ficheiros têm um concelho.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { codigoDaCamara, codigoDoLocal, indiceDosConcelhos, SEM_LOCAL } from "../lib/locaisBase.ts";
import { concelhosDe, ehDoConcelho } from "../lib/recentesTipos.ts";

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
