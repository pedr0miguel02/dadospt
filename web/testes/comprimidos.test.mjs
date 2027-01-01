// Os ficheiros de dados publicados comprimidos (lib/comprimidos.mjs): quem os comprime e quem os pede têm de estar de acordo.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { comprimido } from "../lib/comprimidos.mjs";

const fontes = ["app", "components", "lib"].flatMap((p) => readdirSync(new URL(`../${p}/`, import.meta.url), { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(p, f)));

test("os ficheiros pesados são comprimidos e os outros não", () => {
  for (const c of ["/dados/contratos/camara-1106.json", "/dados/contratos/camara-1106-antes.json", "/dados/contratos/e-3.json", "/dados/contratos/m-12.json", "/dados/contratos/provas-m-4.json", "/dados/contratos/recentes.json", "/dados/eleicoes/autarquicas/2025", "/dados/eleicoes/freguesias/legislativas/2025/11"]) assert.ok(comprimido(c), c);
  for (const c of ["/dados/contratos/indice.json", "/dados/contratos/concursos.json", "/dados/contratos/natal.json", "/dados/parlamento/votacoes.json", "/contratos/camara-1106.json"]) assert.ok(!comprimido(c), c);
});

test("nenhum deles é pedido sem ser por pedirJson", () => {
  for (const f of fontes) for (const [, , url] of readFileSync(new URL(`../${f}`, import.meta.url), "utf8").matchAll(/fetch\((["`])(\/dados\/[^"`]+)\1/g)) assert.ok(!comprimido(url.replace(/\$\{[^}]*\}/g, "x")), `${f}: ${url}`);
});
