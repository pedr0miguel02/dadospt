// As marcas do eixo do tempo: num telemóvel os anos não se podem tocar (o analfabetismo tem valores desde 1878)
import assert from "node:assert/strict";
import { test } from "node:test";

import { marcasTempo } from "../lib/eixos.ts";

const dia = (ano) => Date.UTC(ano, 0, 1);

test("num telemóvel cabem todos os anos do eixo", () => {
  for (let de = 1860; de <= 2020; de += 3) {
    const n = marcasTempo(dia(de), dia(2027), true, "anual").length;
    assert.ok(n >= 1 && n <= 9, `${de}–2027: ${n} marcas`);
  }
});

test("num ecrã largo também", () => {
  for (let de = 1560; de <= 2020; de += 7) {
    const n = marcasTempo(dia(de), dia(2027), false, "anual").length;
    assert.ok(n >= 1 && n <= 21, `${de}–2027: ${n} marcas`);
  }
});
