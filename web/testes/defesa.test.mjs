/** A página da Defesa: as somas batem certo com os totais publicados e cada meio tem desenho e fonte. Correr com: npm test */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const js = (f) => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(readFileSync(new URL(f, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`);
const { ARMAS, CFE, COMPRAS, DESTACADAS, FONTES, HORAS, HORAS_TOTAL, LPM, LPM_TOTAL, LUGARES, MEIOS, QUEM, TROCAS } = await js("../lib/defesa.ts"), { SILHUETAS } = await js("../components/defesa/silhuetas.ts");
const soma = (l) => Math.round(l.reduce((a, b) => a + b, 0) * 100) / 100;

test("as somas são as que as fontes publicam", () => {
  assert.equal(soma(LUGARES.flatMap((l) => l.m.map((x) => x[2]))), DESTACADAS.militares);
  for (const [q, v] of Object.entries(QUEM)) assert.equal(soma(LUGARES.flatMap((l) => l.m.filter((x) => x[0] === q).map((x) => x[2]))), v.militares, q);
  assert.equal(soma(Object.values(QUEM).map((q) => q.missoes)), DESTACADAS.missoes);
  for (const l of LPM) assert.equal(soma(l.partes.map((p) => p[1])), l.total, l.quem);
  assert.equal(soma(LPM.map((l) => l.total)), LPM_TOTAL);
  assert.equal(soma(HORAS.map((h) => h[2])), HORAS_TOTAL.planeadas);
  assert.equal(soma(HORAS.map((h) => h[3])), HORAS_TOTAL.realizadas);
});

test("cada meio tem um desenho com o comprimento publicado", () => {
  assert.equal(new Set(MEIOS.map((m) => m.id)).size, MEIOS.length);
  for (const m of MEIOS) {
    const s = SILHUETAS[m.id]; assert.ok(s, m.id); assert.ok(m.url.startsWith("https://"), m.id);
    const c = m.factos.find(([t]) => t === "Comprimento")?.[1]; if (!c) continue;
    const metros = Number(c.replace(",", ".").match(/[\d.]+/)[0]), lado = m.ramo === "ar" || m.id === "raven" ? s.h : s.w;
    assert.ok(Math.abs(lado / metros - 1) < 0.13, `${m.id}: ${lado} no desenho, ${metros} publicados`);
  }
});

test("as transferências vêm do ano mais recente para o mais antigo e as fontes são ligações", () => {
  assert.deepEqual(TROCAS.map((t) => t.ano), TROCAS.map((t) => t.ano).toSorted((a, b) => b - a));
  for (const t of TROCAS) for (const [p, q, o] of [...t.sai, ...t.entra]) assert.ok(/^[A-Z]{2}$/.test(p) && q > 0 && o, `${t.ano} ${p}`);
  for (const [nome, v] of CFE.series) assert.equal(v.length, CFE.anos.length, nome);
  for (const u of [...Object.values(FONTES), ...COMPRAS.map((c) => c.url)]) assert.ok(u.startsWith("https://"), u);
  assert.ok(ARMAS.every((a) => a.calibre.endsWith(" mm") && a.desde > 1900));
});
