// A procura nas propostas do Parlamento Europeu: o índice e o que se escreve têm de se partir em palavras da mesma maneira.
import assert from "node:assert/strict";
import { test } from "node:test";

import { gaveta, palavras, raiz, simples } from "../lib/palavrasProposta.mjs";

test("singular e plural dão a mesma palavra", () => {
  const pares = "país países, mês meses, lei leis, negociação negociações, social sociais, jovem jovens, crise crises, livre livres, setor setores, civil civis, imóvel imóveis, mãe mães, cidadão cidadãos, português portugueses, francês franceses, mulher mulheres, torre torres, azul azuis, fóssil fósseis, interesse interesses, tese teses, criança crianças, juiz juízes, capaz capazes, órgão órgãos, refugiado refugiados";
  for (const par of pares.split(", ")) { const [a, b] = par.split(" ").map((p) => raiz(simples(p))); assert.equal(a, b, par); }
});

test("saem os acentos e as palavras de ligação", () => {
  assert.deepEqual(palavras("Criação do euro digital"), ["criacao", "euro", "digital"]);
  assert.deepEqual(palavras("Regulamento (UE) 2021/1232"), ["regulamento", "ue", "2021", "1232"]);
});

test("cada termo tem sempre a mesma gaveta", () => {
  assert.equal(gaveta("habitacao"), "p-ha");
  assert.match(gaveta("euro digital"), /^s-\d{1,3}$/);
  assert.equal(gaveta("euro digital"), gaveta("euro digital"));
});
