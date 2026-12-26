// O endereço da página muda no máximo uma vez em cada 700 ms (lib/endereco.ts): o Safari dá erro ao fim de 100 mudanças seguidas.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let mudancas = [], falhar = false;
globalThis.location = { href: "https://site.pt/pagina?x=0", get pathname() { return new URL(this.href).pathname; } };
globalThis.history = { replaceState(_a, _b, u) { mudancas.push(u); if (falhar) throw new Error("SecurityError"); location.href = u; } };
const { enderecoAtual, guardarEndereco } = await import("../lib/endereco.ts");

test("mil mudanças seguidas escrevem a primeira e a última", async () => {
  mudancas = [];
  for (let k = 1; k <= 1000; k++) guardarEndereco(`/pagina?x=${k}`);
  assert.equal(enderecoAtual().search, "?x=1000");
  await espera(800);
  assert.deepEqual(mudancas.map((u) => new URL(u).search), ["?x=1", "?x=1000"]);
});

test("voltar ao valor anterior antes de escrever não deixa o endereço no valor intermédio", async () => {
  await espera(750); guardarEndereco("?x=5"); guardarEndereco("?x=6"); guardarEndereco("?x=5"); await espera(800);
  assert.equal(new URL(location.href).search, "?x=5");
});

test("se o navegador recusar, a página continua; se já se abriu outra, não se escreve", async () => {
  await espera(750); falhar = true; assert.doesNotThrow(() => guardarEndereco("?x=7")); falhar = false;
  mudancas = []; guardarEndereco("?x=8"); location.href = "https://site.pt/outra"; await espera(800);
  assert.deepEqual(mudancas, []);
});

test("nenhum componente muda o endereço por fora desta função", () => {
  const raiz = fileURLToPath(new URL("..", import.meta.url)), l = [];
  const ver = (d) => { for (const f of readdirSync(d)) { const p = `${d}/${f}`; if (statSync(p).isDirectory()) ver(p); else if (/\.tsx?$/.test(f) && /history\.replaceState\(null/.test(readFileSync(p, "utf-8"))) l.push(p.slice(raiz.length)); } };
  for (const d of ["app", "components", "lib"]) ver(raiz + d);
  assert.deepEqual(l.filter((p) => p !== "lib/endereco.ts"), []);
});
