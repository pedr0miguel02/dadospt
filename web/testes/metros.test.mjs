/** Os metros da União Europeia: cada rede tem fontes, desenho e números possíveis, e os lugares da lista estão certos. Correr com: npm test */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const js = (f) => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(readFileSync(new URL(f, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`);
const { redes } = JSON.parse(readFileSync(new URL("../../data/transportes/metros.json", import.meta.url), "utf8"));
const { redes: desenhos } = JSON.parse(readFileSync(new URL("../public/mapas/metros.json", import.meta.url), "utf8"));
const { escrito, lugar, ordenadas, PAISES_METRO, SEM_METRO } = await js("../lib/metros.ts");

test("cada rede tem um desenho, uma fonte e números possíveis", () => {
  assert.equal(new Set(redes.map((r) => r.id)).size, redes.length);
  assert.deepEqual(redes.map((r) => r.id).toSorted(), Object.keys(desenhos).toSorted());
  for (const r of redes) {
    assert.ok(r.fontes.length > 0 && r.fontes.every(([nome, url]) => nome && url.startsWith("http")), `${r.id}: sem fonte`);
    assert.ok(r.abriu >= 1896 && r.abriu <= 2026 && r.linhas > 0, r.id);
    assert.equal(r.passageiros === null, r.ano === null, `${r.id}: passageiros sem ano`);
    assert.equal(r.estacoes === null, r.contagem === null, `${r.id}: estações sem saber como se contam`);
    // O desenho serve de prova: a extensão medida nele não anda longe da oficial
    if (r.km !== null) assert.ok(Math.abs(desenhos[r.id].c / r.km - 1) < 0.2, `${r.id}: ${desenhos[r.id].c} km no desenho, ${r.km} na fonte`);
  }
});

test("os 27 países estão todos, ou com metro ou sem ele", () => {
  const com = new Set(redes.map((r) => r.pais));
  assert.deepEqual([...com].toSorted(), Object.keys(PAISES_METRO).toSorted());
  assert.equal(com.size + SEM_METRO.length, 27);
  for (const [c] of SEM_METRO) assert.ok(!com.has(c), c);
});

test("a ordem e o lugar: as redes sem o valor ficam no fim e não contam", () => {
  const l = ordenadas(redes, "km"), semKm = redes.filter((r) => r.km === null).length;
  assert.ok(l.slice(-semKm).every((r) => r.km === null) && l[0].km === Math.max(...redes.map((r) => r.km ?? 0)));
  assert.equal(lugar(redes, l[0].id, "km"), 1);
  assert.equal(lugar(redes, l.at(-1).id, "km"), null);
  assert.equal(escrito({ km: null }, "km"), "–");
  assert.equal(escrito({ km: 44.5 }, "km"), "44,5\u00a0km");
});
