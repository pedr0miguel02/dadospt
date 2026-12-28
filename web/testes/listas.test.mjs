// A procura dentro das listas (países, concelhos, hospitais): o que se escreve tem de encontrar a opção certa em primeiro lugar.
import assert from "node:assert/strict";
import { test } from "node:test";

import { filtrarOpcoes, simplificar } from "../lib/filtrarOpcoes.mjs";

const lista = (...nomes) => nomes.map((rotulo) => ({ rotulo }));
const nomes = (o, q) => filtrarOpcoes(o, q).map((x) => x.rotulo);

test("ignora acentos, maiúsculas e espaços a mais", () => {
  assert.equal(simplificar("  Óbidos "), "obidos");
  assert.deepEqual(nomes(lista("Irlanda", "Islândia", "Itália"), " ISLAN "), ["Islândia"]);
});

test("sem nada escrito ficam todas, pela mesma ordem", () => {
  const o = lista("Cuba", "Angola");
  assert.equal(filtrarOpcoes(o, ""), o);
  assert.equal(filtrarOpcoes(o, "   "), o);
});

test("o nome exato vem primeiro e os que o têm a meio no fim", () => {
  assert.deepEqual(nomes(lista("Porto de Mós", "Vila Nova do Porto", "Porto", "Aeroporto"), "porto"), ["Porto", "Porto de Mós", "Vila Nova do Porto", "Aeroporto"]);
});

test("as palavras contam por qualquer ordem", () => {
  assert.deepEqual(nomes(lista("Gasolina 95", "Gasolina 95, sem impostos"), "impostos gasolina"), ["Gasolina 95, sem impostos"]);
});

test("o grupo da melhor correspondência vem primeiro e as suas opções ficam juntas", () => {
  const o = [
    { rotulo: "Porto de Mós", grupo: "Leiria" }, { rotulo: "Leiria", grupo: "Leiria" },
    { rotulo: "Porto", grupo: "Porto" }, { rotulo: "Maia", grupo: "Porto" },
  ];
  assert.deepEqual(nomes(o, "porto"), ["Porto", "Maia", "Porto de Mós"]);
});

test("o que não existe não devolve nada", () => assert.deepEqual(nomes(lista("Portugal"), "xyz"), []));
