// A vitrina das medalhas olímpicas (lib/medalhasArrumacao.ts): em todas as larguras, nenhum disco tapa outro nem sai do varão.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { arrumar, listar } from "../lib/medalhasArrumacao.ts";

const d = JSON.parse(readFileSync(new URL("../../data/temas/medalhas-olimpicas.json", import.meta.url), "utf-8"));

test("os discos não se tapam e cabem na vitrina", () => {
  const n = listar(d).length;
  for (const modo of ["edicao", "metal", "modalidade"]) for (let W = 240; W <= 1200; W += 7) {
    const v = arrumar(d, modo, W), c = v.lugares.map((p) => [p.x, p.y + p.fita + v.D / 2]);
    assert.equal(c.filter(Boolean).length, n, `${modo} ${W}`);
    c.forEach(([x, y], i) => {
      assert.ok(x - v.D / 2 >= -1 && x + v.D / 2 <= W + 1, `${modo} ${W}: a medalha ${i} sai do varão (${x})`);
      assert.ok(y + v.D / 2 <= v.H, `${modo} ${W}: a medalha ${i} sai por baixo`);
      for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(x - c[j][0], y - c[j][1]) >= v.D * 1.0 - 0.6, `${modo} ${W}: ${i} e ${j} tapam-se`);
    });
  }
});

test("as placas dos anos não se sobrepõem", () => {
  for (let W = 240; W <= 1200; W += 7) {
    const p = arrumar(d, "edicao", W).placas;
    p.forEach((a, i) => p.slice(i + 1).forEach((b) => { if (a.y === b.y) assert.ok(Math.abs(a.x - b.x) >= 33, `${W}: ${a.titulo} e ${b.titulo}, ${Math.abs(a.x - b.x)}`); }));
  }
});
