/** O ficheiro dos ícones tem de corresponder aos desenhos: quem muda um desenho corre «npm run icones». */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { juntar } from "../scripts/icones.mjs";

test("o ficheiro dos ícones está em dia", async () => {
  const web = new URL("../", import.meta.url), { svg, indice, ficheiro } = await juntar();
  assert.equal(readFileSync(new URL("lib/icones.json", web), "utf8"), indice, "correr «npm run icones»");
  assert.equal(readFileSync(new URL(`public${ficheiro}`, web), "utf8"), svg);
  assert.deepEqual(readdirSync(new URL("public/desenhos/", web)), [ficheiro.split("/").pop()]);
});
