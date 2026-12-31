/** Os filtros dos indicadores: os escalões de consumo pela ordem certa. */
import assert from "node:assert/strict";
import { test } from "node:test";

import { porEscalao } from "../lib/filtrosTipos.ts";

test("escalões de consumo do menor para o maior, com o conjunto de todos no fim", () => {
  const c = ["De 2500 a 4999 kWh por ano", "Todos os escalões", "15 000 kWh por ano ou mais", "Menos de 1000 kWh por ano", "De 5000 a 14 999 kWh por ano", "De 1000 a 2499 kWh por ano"].map((nome) => ({ nome }));
  assert.deepEqual(porEscalao({ id: "nrg_cons" }, c).map((x) => x.nome), ["Menos de 1000 kWh por ano", "De 1000 a 2499 kWh por ano", "De 2500 a 4999 kWh por ano", "De 5000 a 14 999 kWh por ano", "15 000 kWh por ano ou mais", "Todos os escalões"]);
  assert.equal(porEscalao({ id: "sex" }, c), c);
});
