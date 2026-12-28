// O script que recarrega a página quando falta um ficheiro da versão anterior: uma vez, e só para ficheiros do site
import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

import { SCRIPT_FICHEIROS } from "../lib/recarregarFicheiro.ts";

function pagina({ ligada = true } = {}) {
  const guardado = new Map(); let ouvir, vezes = 0;
  runInNewContext(SCRIPT_FICHEIROS, {
    addEventListener: (_, f) => { ouvir = f; }, navigator: { onLine: ligada }, location: { reload: () => { vezes++; } }, Date, Number,
    sessionStorage: { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v) },
  });
  return { falha: (tagName, src) => ouvir({ target: { tagName, src } }), vezes: () => vezes };
}

test("recarrega uma vez quando falta um ficheiro do site", () => {
  const p = pagina();
  p.falha("SCRIPT", "https://www.lusometro.pt/_next/static/chunks/a.js");
  p.falha("SCRIPT", "https://www.lusometro.pt/_next/static/chunks/b.js");
  assert.equal(p.vezes(), 1);
});

test("não recarrega por uma imagem, por um ficheiro de fora nem sem rede", () => {
  const p = pagina(); p.falha("IMG", "https://www.lusometro.pt/_next/static/media/x.png"); p.falha("SCRIPT", "https://exemplo.pt/a.js"); assert.equal(p.vezes(), 0);
  const q = pagina({ ligada: false }); q.falha("SCRIPT", "https://www.lusometro.pt/_next/static/chunks/a.js"); assert.equal(q.vezes(), 0);
});
