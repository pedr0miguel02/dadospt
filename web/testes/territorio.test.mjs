import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const pasta = path.join(import.meta.dirname, "..", "..", "data", "mapas");

test("os mapas por concelho só têm concelhos", () => {
  for (const f of readdirSync(pasta)) {
    const d = JSON.parse(readFileSync(path.join(pasta, f), "utf-8"));
    if (d.nivel !== "concelho" || !d.valores) continue;
    for (const p of Object.keys(d.valores)) for (const c of Object.keys(d.valores[p])) assert.match(c, /^(0[1-9]|1[0-8]|3[12]|4[1-9])\d{2}$/, `${f} ${p} ${c}`);
  }
});
