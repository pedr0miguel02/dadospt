// Nenhuma animação com desfoque: fazia falhar o WebKit (o motor do Safari) na página inicial.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const css = (pasta) => readdirSync(pasta, { recursive: true }).filter((f) => f.endsWith(".css")).map((f) => `${pasta}/${f}`);

test("nenhuma animação usa filter: blur()", () => {
  const raiz = new URL("..", import.meta.url).pathname, mas = [];
  for (const f of [...css(`${raiz}app`), ...css(`${raiz}components`)]) for (const parte of readFileSync(f, "utf-8").split("@keyframes ").slice(1)) {
    let nivel = 0, fim = 0;
    for (; fim < parte.length; fim++) { if (parte[fim] === "{") nivel++; else if (parte[fim] === "}" && --nivel === 0) break; }
    if (parte.slice(0, fim).includes("blur(")) mas.push(`${f}: ${parte.split(" ")[0]}`);
  }
  assert.deepEqual(mas, []);
});
