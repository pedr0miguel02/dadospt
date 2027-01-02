// Os dados estruturados que o Google lê têm de indicar as condições de reutilização de cada conjunto de dados.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("todos os conjuntos de dados indicam a licença", () => {
  const app = new URL("../app/", import.meta.url), paginas = readdirSync(app, { recursive: true }).filter((f) => f.endsWith("page.tsx"));
  const com = paginas.map((f) => [f, readFileSync(new URL(f.split("/").map(encodeURIComponent).join("/"), app), "utf-8")]).filter(([, t]) => t.includes('"@type": "Dataset"'));
  assert.ok(com.length >= 6);
  for (const [f, t] of com) assert.match(t, /\n {4}license: /, f);
});
