// Prepara os ficheiros do mapa «Em movimento» antes de compilar ou de abrir o site em desenvolvimento.
//
// O mapa de fundo está guardado em seis pacotes (web/mapa-base/*.bin): um índice em JSON e os mosaicos, já comprimidos, uns a
// seguir aos outros. Aqui juntam-se em blocos de mosaicos vizinhos: com um ficheiro por mosaico, cada visita fazia dezenas de
// pedidos, e o alojamento tem um limite mensal de pedidos. Os ficheiros ficam em public/em-movimento/gerado, em pastas com a
// soma de verificação do conteúdo no nome: assim podem ficar guardados no browser para sempre. O índice
// (public/em-movimento/indice.json) diz que pastas usar e em que bloco está cada mosaico, e traz as redes de metro e de comboio.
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

/** O que o mapa mostra ao abrir em Lisboa e no Porto (VISTAS, em components/emMovimento/nucleo.js): primeiro o que cabe num telemóvel e
 *  depois o que os ecrãs largos veem dos lados. [bloco, camada, zoom, x de–a, y de–a] */
const ABERTURAS = [
  ["abertura-lx", "pais", 8, 121, 121, 98, 98],
  ["abertura-lx", "reg", 12, 1943, 1944, 1568, 1570],
  ["abertura-lx-lados", "reg", 12, 1941, 1946, 1567, 1571],
  ["abertura-po", "pais", 8, 121, 121, 95, 95],
  ["abertura-po", "reg", 12, 1949, 1950, 1532, 1534],
  ["abertura-po-lados", "reg", 12, 1947, 1952, 1531, 1535],
];
/** Tamanho máximo de um bloco e quantos níveis de zoom acima começa: três níveis são 8 × 8 mosaicos. */
const LIMITE = 4e5,
  NIVEIS = 3;
/** Junta os mosaicos ("camada/z/x/y" → bytes) em blocos de vizinhos do mesmo zoom. Um bloco grande de mais divide-se em quatro. */
export function juntarMosaicos(mosaicos, limite = LIMITE) {
  const blocos = new Map(),
    livres = new Map([...mosaicos].map(([chave, dados]) => [chave, { chave, dados, l: chave.split("/")[0], n: chave.split("/").slice(1).map(Number) }]));
  const poe = (nome, L) => blocos.set(nome, [...(blocos.get(nome) ?? []), ...L]);
  for (const [nome, l, z, x0, x1, y0, y1] of ABERTURAS) {
    const L = [...livres.values()].filter((m) => m.l === l && m.n[0] === z && m.n[1] >= x0 && m.n[1] <= x1 && m.n[2] >= y0 && m.n[2] <= y1);
    for (const m of L) livres.delete(m.chave);
    if (L.length) poe(nome, L);
  }
  const divide = (L, z, nivel) => {
    for (const g of Object.values(Object.groupBy(L, (m) => `${m.n[1] >> (z - nivel)}-${m.n[2] >> (z - nivel)}`))) {
      if (nivel < z && g.reduce((s, m) => s + m.dados.length, 0) > limite) divide(g, z, nivel + 1);
      else poe(`${g[0].l}-${z}-${nivel}-${g[0].n[1] >> (z - nivel)}-${g[0].n[2] >> (z - nivel)}`, g);
    }
  };
  for (const g of Object.values(Object.groupBy(livres.values(), (m) => `${m.l}/${m.n[0]}`))) divide(g, g[0].n[0], Math.max(0, g[0].n[0] - NIVEIS));
  return [...blocos].map(([nome, L]) => {
    const onde = {};
    let o = 0;
    for (const m of L) {
      onde[m.chave] = [o, m.dados.length];
      o += m.dados.length;
    }
    const cab = Buffer.from(JSON.stringify(onde)),
      n = Buffer.alloc(4);
    n.writeUInt32LE(cab.length);
    return [nome, L.map((m) => m.chave), Buffer.concat([n, cab, ...L.map((m) => m.dados)])];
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
  const mosaicos = soma(...pacotes, readFileSync(new URL(import.meta.url))),
    programas = soma(motor, leitor);
  rmSync(GERADO, { recursive: true, force: true });
  const todos = new Map(),
    blocos = {},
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
    for (const [chave, dados] of abrirPacote(pacotes[i])) todos.set(`${camada}/${chave}`, dados);
  });
  for (const [nome, chaves, dados] of juntarMosaicos(todos)) {
    grava(`${nome}.bin`, dados);
    blocos[nome] = chaves;
  }
  mkdirSync(join(GERADO, programas), { recursive: true });
  writeFileSync(join(GERADO, programas, "motor.js"), motor);
  writeFileSync(join(GERADO, programas, "leitor.js"), leitor);
  const redes = JSON.parse(readFileSync(join(WEB, "mapa-base", "redes.json"), "utf8"));
  writeFileSync(join(DESTINO, "indice.json"), JSON.stringify({ mosaicos, programas, blocos, ruas, redes }));
  return { mosaicos: todos.size, blocos: Object.keys(blocos).length, ruas: ruas.length };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { mosaicos, blocos, ruas } = preparar();
  console.log(`Mapa «Em movimento»: ${mosaicos} mosaicos em ${blocos} blocos e ${ruas} quadrados de ruas preparados.`);
}
