// Os milhares da fonte escritos como se dizem, com o eixo do gráfico na mesma escala (lib/formato.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

import { arredondar, numero, rotuloEixo, valorComUnidade } from "../lib/formato.ts";

const simples = (t) => t.replace(/[\u00a0\u202f\u2009]/g, " ");

test("milhares de euros e milhares de pessoas", () => {
  const casos = [[30.655, "milhares de euros", 3, "30 655 €"], [67192, "milhares de euros", 1, "67,2 milhões de €"], [5020167, "milhares de euros", 1, "5,02 mil milhões de €"], [13.1, "milhares", 1, "13,1 mil"], [5431, "milhares", 0, "5,43 milhões"], [10460.5, "milhares de m³ normais", 1, "10,46 milhões de m³ normais"]];
  for (const [v, u, c, esperado] of casos) assert.equal(simples(valorComUnidade(v, u, c)), esperado);
});

test("o eixo usa a escala do valor em destaque", () => {
  const casos = [[4500000, "milhares de euros", 500000, "4,5 mM€"], [28, "milhares de euros", 2, "28 000 €"], [4580, "milhares", 20, "4 580 mil"], [0, "milhares", 20, "0"]];
  for (const [v, u, p, esperado] of casos) assert.equal(simples(rotuloEixo(v, u, p)), esperado);
});

test("arredondar dá o mesmo número que aparece escrito", () => {
  // Em binário, 0,2375 e 1,005 ficam um pouco abaixo da metade: toFixed arredonda-os para baixo e a página escreve-os para cima
  for (const [v, c, certo] of [[0.2375, 3, 0.238], [1.005, 2, 1.01], [-0.2375, 3, -0.238], [0.2367, 3, 0.237], [-0.04, 1, 0], [1e-9, 2, 0], [14476, 0, 14476]]) {
    assert.equal(arredondar(v, c), certo, `${v} com ${c} casas`);
    assert.equal(Number(simples(numero(Math.abs(v), c)).replace(/ /g, "").replace(",", ".")), Math.abs(certo));
  }
  for (let k = 1; k < 4000; k++) { const v = k / 1600; assert.equal(arredondar(v, 3), Number(numero(v, 3).replace(",", "."))); }
});
