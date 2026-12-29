// Prepara os ficheiros do mapa «Em movimento» antes de compilar ou de abrir o site em desenvolvimento.
//
// O mapa de fundo está guardado em seis pacotes (web/mapa-base/*.bin): um índice em JSON e os mosaicos, já comprimidos, uns a
// seguir aos outros. Aqui cada mosaico passa a um ficheiro, para o browser só pedir os que estão à vista. Os ficheiros ficam
// em public/em-movimento/gerado, em pastas com a soma de verificação do conteúdo no nome: assim podem ficar guardados no
// browser para sempre. O índice (public/em-movimento/indice.json) diz que pastas usar e que mosaicos existem.
//
// O mesmo se faz às ruas: os nomes, para a pesquisa, ficam num ficheiro por zona; e por onde se pode andar a pé, para os
// itinerários, em quadrados de cerca de sete quilómetros. Cada visita só descarrega os da zona que usa.
//
// Os programas que correm à parte da página (o cálculo dos itinerários e a leitura dos mosaicos pelo MapLibre) vão também para
// lá: a política de segurança do site só aceita os que vêm do próprio site.

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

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

/** As zonas com ruas: oeste, sul, leste e norte. São as mesmas de components/emMovimento/motor.js. */
export const ZONAS = { lx: [-9.55, 38.4, -8.6, 39.08], po: [-8.88, 40.93, -8.28, 41.46], ma: [-17.27, 32.62, -16.68, 32.88], at: [-7.95, 41.27, -7.2, 41.86] };

/** Os nomes das ruas e dos sítios, separados por zona. As coordenadas são diferenças para o sítio anterior. O ficheiro «destaques» traz
 *  as localidades, os aeroportos, os terminais e os cais de todas as zonas, para se encontrarem a partir de qualquer uma. */
export function dividirSitios(bytes) {
  const d = JSON.parse(gunzipSync(bytes).toString("utf8")),
    nomes = d.n.split("\n"),
    chaves = Object.keys(ZONAS),
    Z = {};
  let x = 0,
    y = 0;
  const poe = (ficheiro, i, z) => {
    const s = (Z[ficheiro] ??= { f: [], n: [], t: "", r: "", l: [], x: [], y: [], z: "", a: 0, o: 0, de: new Map() });
    if (!s.de.has(d.l[i])) s.de.set(d.l[i], s.f.push(d.f[d.l[i]]) - 1);
    s.n.push(nomes[i]);
    s.t += d.t[i];
    s.r += d.r[i];
    s.l.push(s.de.get(d.l[i]));
    s.x.push(x - s.a);
    s.y.push(y - s.o);
    if (ficheiro === "destaques") s.z += chaves.indexOf(z);
    s.a = x;
    s.o = y;
  };
  for (let i = 0; i < nomes.length; i++) {
    x += d.x[i];
    y += d.y[i];
    // Alguns sítios ficam mesmo à beira de uma zona: vão com a mais próxima
    const fora = (k) => Math.max(ZONAS[k][0] - x / 1e5, 0, x / 1e5 - ZONAS[k][2]) + Math.max(ZONAS[k][1] - y / 1e5, 0, y / 1e5 - ZONAS[k][3]),
      z = chaves.reduce((p, k) => (fora(k) < fora(p) ? k : p));
    if (fora(z) > 0.2) throw new Error(`sítio fora das zonas: ${nomes[i]}`);
    poe(z, i, z);
    if ("apb".includes(d.t[i]) || (d.t[i] === "z" && d.r[i] <= 2)) poe("destaques", i, z);
  }
  return Object.entries(Z).map(([z, { f, n, t, r, l, x: X, y: Y, z: quais }]) => [
    z,
    gzipSync(JSON.stringify({ f, n: n.join("\n"), t, r, l, x: X, y: Y, ...(quais ? { z: quais } : {}) }), { level: 9 }),
  ]);
}

/** Lado de um quadro, em quadrículas de cerca de dez metros, e quantos quadros tem de lado cada ficheiro. */
const QUADRO = 192,
  LADO = 4;
/** Por onde se anda a pé: junta os quadros em quadrados de 4 × 4. Dois bytes dizem que quadros existem; seguem-se os quadros, um bit por quadrícula. */
export function dividirRuas(bytes) {
  const b = gunzipSync(bytes),
    n = b.readUInt32LE(0),
    { q } = JSON.parse(b.subarray(4, 4 + n).toString("utf8")),
    tamanho = (QUADRO * QUADRO) / 8,
    J = new Map();
  if (4 + n + q.length * tamanho !== b.length) throw new Error("ruas cortadas");
  q.forEach(([x, y], i) => {
    const k = `${Math.floor(x / LADO)}/${Math.floor(y / LADO)}`,
      o = 4 + n + i * tamanho;
    (J.get(k) ?? J.set(k, new Map()).get(k)).set((y % LADO) * LADO + (x % LADO), b.subarray(o, o + tamanho));
  });
  return [...J].map(([k, m]) => {
    const quais = [...m.keys()].sort((a, c) => a - c),
      cab = Buffer.alloc(2);
    cab.writeUInt16LE(quais.reduce((s, i) => s | (1 << i), 0));
    return [k, gzipSync(Buffer.concat([cab, ...quais.map((i) => m.get(i))]), { level: 9 })];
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
  const existem = { pais: [], reg: [], cid: [] },
    ruas = [];
  const grava = (caminho, dados) => {
    const f = join(GERADO, mosaicos, caminho);
    mkdirSync(join(f, ".."), { recursive: true });
    writeFileSync(f, dados);
  };
  nomes.forEach((nome, i) => {
    if (nome === "sitios.bin") {
      for (const [z, dados] of dividirSitios(pacotes[i])) grava(`sitios-${z}.bin`, dados);
      return;
    }
    if (nome.startsWith("ape-")) {
      for (const [k, dados] of dividirRuas(pacotes[i])) {
        // Dois quadrados de zonas diferentes nunca coincidem: as zonas estão longe umas das outras
        if (ruas.includes(k)) throw new Error(`quadrado repetido: ${k}`);
        grava(`ape/${k}.bin`, dados);
        ruas.push(k);
      }
      return;
    }
    const camada = nome.replace(/(-\w+)?\.bin$/, "");
    for (const [chave, dados] of abrirPacote(pacotes[i])) {
      grava(`${camada}/${chave}.bin`, dados);
      existem[camada].push(chave);
    }
  });
  mkdirSync(join(GERADO, programas), { recursive: true });
  writeFileSync(join(GERADO, programas, "motor.js"), motor);
  writeFileSync(join(GERADO, programas, "leitor.js"), leitor);
  writeFileSync(join(DESTINO, "indice.json"), JSON.stringify({ mosaicos, programas, existem, ruas }));
  return { ...existem, ruas };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { ruas, ...e } = preparar();
  console.log(`Mapa «Em movimento»: ${Object.values(e).reduce((s, l) => s + l.length, 0)} mosaicos e ${ruas.length} quadrados de ruas preparados.`);
}
