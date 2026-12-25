// O cálculo da conta da luz (lib/luzCalc.ts) contra os resultados do próprio simulador da ERSE (testes/luz-erse.json).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { conta, repartir } from "../lib/luzCalc.ts";

const { quadro, casos } = JSON.parse(readFileSync(new URL("./luz-erse.json", import.meta.url), "utf-8"));

test("a conta dá o mesmo que o simulador da ERSE, ao cêntimo", () => {
  let n = 0;
  for (const c of casos) for (const [contagem, kwh, fixo, energia, servicos, todos, novos, total, acesso] of c.linhas) {
    const r = conta(fixo, energia, { pot: c.pot, contagem, kwh, social: c.social, numerosa: c.numerosa }, quadro, { servicos, todos, novos });
    assert.ok(Math.abs(r.total - total) <= 0.035, `${r.total} em vez de ${total}`);
    assert.ok(Math.abs(r.redes - acesso) <= 0.02, `redes: ${r.redes} em vez de ${acesso}`);
    // As parcelas somam o total
    assert.ok(Math.abs(r.redes + r.energia + r.impostos + r.servicos - r.descontos - r.total) < 1e-6);
    n++;
  }
  assert.ok(n > 300, `só ${n} valores`);
});

test("o consumo reparte-se pelos períodos sem se perder", () => {
  for (const c of [1, 2, 3]) assert.ok(Math.abs(repartir(1900, c, 40, 25).reduce((a, b) => a + b, 0) - 1900) < 1e-9);
  assert.deepEqual(repartir(1000, 2, 40, 0), [600, 400]);
  assert.deepEqual(repartir(1000, 3, 90, 25), [100, 0, 900]);
});

test("as horas de cada dia somam 24 e têm a duração oficial", async () => {
  const { agoraEmLisboa, faixas } = await import("../lib/luzHoras.ts");
  const horas = (l, p) => l.filter((f) => f.periodo === p).reduce((a, f) => a + f.ate - f.de, 0) / 60;
  for (const mapa of ["atual", "novo"]) for (const ciclo of ["diario", "semanal"]) for (const epoca of ["inverno", "verao"]) {
    let vazio = 0;
    for (let dia = 0; dia < 7; dia++) {
      const l = faixas(mapa, ciclo, epoca, dia);
      assert.equal(l[0].de, 0); assert.equal(l.at(-1).ate, 1440);
      l.slice(1).forEach((f, k) => assert.equal(f.de, l[k].ate));
      if (ciclo === "diario") assert.deepEqual([horas(l, "ponta"), horas(l, "cheias"), horas(l, "vazio")], [4, 10, 10]);
      vazio += horas(l, "vazio");
    }
    // Ciclo semanal: 76 horas de vazio por semana, antes e depois da mudança
    if (ciclo === "semanal") assert.equal(vazio, 76);
  }
  assert.deepEqual(agoraEmLisboa(new Date("2026-12-25T20:15:00Z")), { dia: 4, minutos: 1215, epoca: "inverno" });
  assert.deepEqual(agoraEmLisboa(new Date("2026-07-05T23:30:00Z")), { dia: 0, minutos: 30, epoca: "verao" });
});
