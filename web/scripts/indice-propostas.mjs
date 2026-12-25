// O índice da procura nas propostas votadas no Parlamento Europeu (data/parlamento/propostas/, ver pipeline/pipeline/propostas_europeias.py).
//
// De cada palavra, e de cada par de palavras seguidas, guarda em que propostas aparece e quantas vezes. O índice fica repartido por muitos
// ficheiros pequenos (lib/palavrasProposta.mjs, `gaveta`): quem procura pede só os das palavras que escreveu. Vão também os textos,
// comprimidos, para mostrar as frases onde a palavra aparece.
//
// Uso: node scripts/indice-propostas.mjs [pasta de destino]   (por omissão, out/; em desenvolvimento, public/)

import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";

import { gaveta, palavras } from "../lib/palavrasProposta.mjs";

const ORIGEM = new URL("../../data/parlamento/propostas/", import.meta.url).pathname;
const DESTINO = join(resolve(process.argv[2] ?? new URL("../out/", import.meta.url).pathname), "dados", "parlamento", "propostas");

if (existsSync(ORIGEM)) {
  const ficheiros = readdirSync(ORIGEM).filter((f) => f.endsWith(".txt.gz")).sort();
  mkdirSync(join(DESTINO, "i"), { recursive: true });
  /** Por gaveta, cada termo com as propostas onde aparece: «12*5 40» (cinco vezes na proposta 12, uma na 40). */
  const gavetas = new Map();
  const marca = createHash("sha256");
  ficheiros.forEach((f, d) => {
    const cru = readFileSync(join(ORIGEM, f));
    marca.update(f).update(cru);
    copyFileSync(join(ORIGEM, f), join(DESTINO, f));
    const vezes = new Map();
    for (const linha of gunzipSync(cru).toString("utf8").split("\n")) {
      const ps = palavras(linha);
      ps.forEach((p, i) => {
        if (!/^\d+$/.test(p)) vezes.set(p, (vezes.get(p) ?? 0) + 1);
        if (i) vezes.set(`${ps[i - 1]} ${p}`, (vezes.get(`${ps[i - 1]} ${p}`) ?? 0) + 1);
      });
    }
    for (const [termo, n] of vezes) {
      const g = gaveta(termo);
      let m = gavetas.get(g);
      if (!m) gavetas.set(g, (m = new Map()));
      const onde = n > 1 ? `${d}*${n}` : `${d}`;
      m.set(termo, m.has(termo) ? `${m.get(termo)} ${onde}` : onde);
    }
  });
  let bytes = 0;
  for (const [g, m] of gavetas) {
    const t = `\n${[...m].map(([termo, onde]) => `${termo}\t${onde}`).sort().join("\n")}\n`;
    bytes += t.length;
    writeFileSync(join(DESTINO, "i", `${g}.txt`), t);
  }
  // A primeira linha identifica esta versão do índice, a segunda diz que gavetas existem e as outras são as propostas, por ordem
  writeFileSync(join(DESTINO, "i", "lista.txt"), `${marca.digest("hex").slice(0, 12)}\n${[...gavetas.keys()].sort().join(" ")}\n${ficheiros.map((f) => f.replace(/-(\d{4})\.txt\.gz$/, "/$1")).join("\n")}\n`);
  console.log(`Procura nas propostas do Parlamento Europeu: ${ficheiros.length} textos, ${gavetas.size} ficheiros de índice (${Math.round(bytes / 1e6)} MB).`);
}
