// Prepara os ficheiros do mapa «Em movimento» antes de compilar ou de abrir o site em desenvolvimento.
//
// O mapa de fundo está guardado em seis pacotes (web/mapa-base/*.bin): um índice em JSON e os mosaicos, já comprimidos, uns a
// seguir aos outros. Aqui cada mosaico passa a um ficheiro, para o browser só pedir os que estão à vista. Os ficheiros ficam
// em public/em-movimento/gerado, em pastas com a soma de verificação do conteúdo no nome: assim podem ficar guardados no
// browser para sempre. O índice (public/em-movimento/indice.json) diz que pastas usar e que mosaicos existem.
//
// Os programas que correm à parte da página (o cálculo dos itinerários e a leitura dos mosaicos pelo MapLibre) vão também para
// lá: a política de segurança do site só aceita os que vêm do próprio site.

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const WEB = new URL("../", import.meta.url).pathname;
const DESTINO = join(WEB, "public", "em-movimento"),
  GERADO = join(DESTINO, "gerado");
const soma = (...partes) => {
  const h = createHash("sha256");
  for (const p of partes) h.update(p);
  return h.digest("hex").slice(0, 12);
};

/** Os mosaicos de um pacote: [chave "z/x/y", bytes]. */
export function abrirPacote(bytes) {
  const n = bytes.readUInt32LE(0),
    indice = JSON.parse(bytes.subarray(4, 4 + n).toString("utf8")),
    base = 4 + n;
  return Object.entries(indice).map(([chave, [inicio, tamanho]]) => {
    if (!/^\d+\/\d+\/\d+$/.test(chave) || base + inicio + tamanho > bytes.length) throw new Error(`mosaico inválido: ${chave}`);
    return [chave, bytes.subarray(base + inicio, base + inicio + tamanho)];
  });
}

export function preparar() {
  const nomes = readdirSync(join(WEB, "mapa-base"))
    .filter((f) => f.endsWith(".bin"))
    .sort();
  const pacotes = nomes.map((f) => readFileSync(join(WEB, "mapa-base", f)));
  const motor = readFileSync(join(WEB, "components", "emMovimento", "motor.js"));
  const leitor = readFileSync(join(WEB, "node_modules", "maplibre-gl", "dist", "maplibre-gl-csp-worker.js"));
  const mosaicos = soma(...pacotes),
    programas = soma(motor, leitor);
  rmSync(GERADO, { recursive: true, force: true });
  const existem = { pais: [], reg: [], cid: [] };
  nomes.forEach((nome, i) => {
    const camada = nome.replace(/(-\w+)?\.bin$/, "");
    for (const [chave, dados] of abrirPacote(pacotes[i])) {
      const [z, x, y] = chave.split("/");
      mkdirSync(join(GERADO, mosaicos, camada, z, x), { recursive: true });
      writeFileSync(join(GERADO, mosaicos, camada, z, x, `${y}.bin`), dados);
      existem[camada].push(chave);
    }
  });
  mkdirSync(join(GERADO, programas), { recursive: true });
  writeFileSync(join(GERADO, programas, "motor.js"), motor);
  writeFileSync(join(GERADO, programas, "leitor.js"), leitor);
  writeFileSync(join(DESTINO, "indice.json"), JSON.stringify({ mosaicos, programas, existem }));
  return existem;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const e = preparar();
  console.log(`Mapa «Em movimento»: ${Object.values(e).reduce((s, l) => s + l.length, 0)} mosaicos preparados.`);
}
