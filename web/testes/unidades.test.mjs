// As unidades do INE por extenso e as correções de escala (lib/ine.ts e lib/ine-correcoes.json).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const ts = readFileSync(new URL("../lib/ine.ts", import.meta.url), "utf-8"), py = readFileSync(new URL("../../pipeline/pipeline/mapas_ine.py", import.meta.url), "utf-8");
const pares = (texto, nome) => Object.fromEntries([...(new RegExp(`(?:^|const )${nome}[^=\\n]*= \\{([^}]*)\\}`, "ms").exec(texto)[1]).matchAll(/"?([^",:{\s][^",:]*?)"?: "([^"]*)"/g)].map((m) => [m[1].trim(), m[2]]));

test("as abreviaturas do site e da recolha são as mesmas", () => {
  assert.ok(Object.keys(pares(py, "UNIDADES")).length > 8);
  assert.deepEqual(pares(ts, "UNIDADES"), pares(py, "UNIDADES"));
  assert.deepEqual(pares(ts, "POR"), pares(py, "POR"));
});
