// Nas listas só se pergunta ao INE por um indicador que já pode ter um período novo
import assert from "node:assert/strict";
import { test } from "node:test";

import { podeTerValorNovo } from "../lib/ritmoIne.ts";

const hoje = Date.parse("2026-12-28T12:00:00Z");

test("um anual atualizado há dois meses fica com a cópia", () => {
  assert.equal(podeTerValorNovo({ periodicidade: "Anual", atualizado: "2026-10-20" }, hoje), false);
  assert.equal(podeTerValorNovo({ periodicidade: "Anual", atualizado: "2026-01-20" }, hoje), true);
});

test("um mensal volta a perguntar ao fim de vinte dias", () => {
  assert.equal(podeTerValorNovo({ periodicidade: "Mensal", atualizado: "2026-12-14" }, hoje), false);
  assert.equal(podeTerValorNovo({ periodicidade: "Mensal", atualizado: "2026-12-05" }, hoje), true);
});

test("sem data ou com outra periodicidade, pergunta", () => {
  assert.equal(podeTerValorNovo({ periodicidade: "Anual", atualizado: null }, hoje), true);
  assert.equal(podeTerValorNovo({ periodicidade: "Não periódica", atualizado: "2026-12-20" }, hoje), true);
});
