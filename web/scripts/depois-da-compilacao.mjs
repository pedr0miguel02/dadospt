// Limpeza da pasta out/ depois de `next build` (exportação estática).
//
// Para cada página, o Next.js grava os dados da página em <página>.html (para abrir a página), em
// <página>.txt (para navegar até ela sem recarregar) e, outra vez, em ficheiros por segmento,
// <página>/__next.*.txt (para o pré-carregamento das ligações) e <página>/__next._full.txt (nunca
// pedido). O site não pré-carrega ligações (components/Ligacao.tsx): ao clicar, o browser pede só
// <página>.txt. Os ficheiros __next.* nunca são pedidos e apagam-se: cada publicação fica com cerca
// de metade do tamanho (o espaço de deployments do plano gratuito da Vercel é 10 GB).

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import { comprimido } from "../lib/comprimidos.mjs";

const SAIDA = new URL("../out/", import.meta.url).pathname;

let apagados = 0;
let bytes = 0;
function percorrer(pasta) {
  for (const nome of readdirSync(pasta, { withFileTypes: true })) {
    const caminho = join(pasta, nome.name);
    if (nome.isDirectory()) {
      if (nome.name === "_next") continue;
      percorrer(caminho);
      if (!readdirSync(caminho).length) rmdirSync(caminho);
    } else if (nome.name.startsWith("__next.")) {
      bytes += statSync(caminho).size;
      rmSync(caminho);
      apagados++;
    }
  }
}
percorrer(SAIDA);
console.log(`Depois da compilação: ${apagados} ficheiros de pré-carregamento apagados (${Math.round(bytes / 1e6)} MB).`);

// As páginas de cada concelho, distrito e região, das contas de cada câmara e de cada indicador abrem-se por inteiro (components/Ligacao.tsx e
// lib/ligacoes.ts): o ficheiro de navegação <página>.txt não é pedido e apaga-se. São cerca de 180 MB
// por publicação; o plano gratuito da Vercel tem 10 GB para todas as publicações guardadas.
{
  const OUTRAS = new Set(["comparar", "atlas", "encontrar", "bportugal", "eurostat", "fonte", "ver", "rubricas"]);
  let n = 0;
  let b = 0;
  for (const pasta of ["concelhos", "distritos", "regioes", "indicadores", "financas-das-camaras"]) {
    const dir = join(SAIDA, pasta);
    if (!existsSync(dir)) continue;
    for (const nome of readdirSync(dir)) {
      if (!nome.endsWith(".txt") || OUTRAS.has(nome.slice(0, -4))) continue;
      const caminho = join(dir, nome);
      b += statSync(caminho).size;
      rmSync(caminho);
      n++;
    }
  }
  console.log(`Depois da compilação: ${n} ficheiros de navegação de territórios, câmaras e indicadores apagados (${Math.round(b / 1e6)} MB).`);
}

// Os ficheiros de dados mais pesados ficam só comprimidos (lib/comprimidos.mjs): o navegador descomprime-os (lib/pedirJson.ts)
{
  let n = 0, antes = 0, depois = 0;
  const comprimir = (pasta) => {
    for (const nome of readdirSync(pasta, { withFileTypes: true })) {
      const caminho = join(pasta, nome.name);
      if (nome.isDirectory()) { comprimir(caminho); continue; }
      if (nome.name.endsWith(".gz") || !comprimido(`/${caminho.slice(SAIDA.length)}`)) continue;
      const b = readFileSync(caminho), gz = gzipSync(b, { level: 9 });
      writeFileSync(`${caminho}.gz`, gz);
      rmSync(caminho);
      n++; antes += b.length; depois += gz.length;
    }
  };
  comprimir(join(SAIDA, "dados"));
  if (!n) throw new Error("nenhum ficheiro de dados para comprimir: o site pede-os comprimidos (lib/comprimidos.mjs)");
  console.log(`Depois da compilação: ${n} ficheiros de dados comprimidos (de ${Math.round(antes / 1e6)} MB para ${Math.round(depois / 1e6)} MB).`);
}

// Cópias guardadas dos indicadores do INE (pipeline/pipeline/resumos_ine.py): data/ine/<código>.json
// passa a /dados/ine/<código>.json, sem as que o INE recusou. O site lê-as para abrir logo.
const ORIGEM = new URL("../../data/ine/", import.meta.url).pathname;
if (existsSync(ORIGEM)) {
  const destino = join(SAIDA, "dados", "ine");
  mkdirSync(destino, { recursive: true });
  let copiados = 0;
  let total = 0;
  for (const nome of readdirSync(ORIGEM)) {
    if (!/^\d{7}\.json$/.test(nome)) continue;
    const texto = readFileSync(join(ORIGEM, nome), "utf-8");
    let g;
    try {
      g = JSON.parse(texto);
    } catch {
      continue;
    }
    if (g.erro || !g.meta || !g.valores) continue;
    writeFileSync(join(destino, nome), texto);
    copiados++;
    total += texto.length;
  }
  console.log(`Depois da compilação: ${copiados} cópias do INE em /dados/ine (${Math.round(total / 1e6)} MB).`);
}

// Cópias dos indicadores do Eurostat e do Banco de Portugal sem página própria
// (pipeline/pipeline/eurostat_indicadores.py e bportugal_indicadores.py): data/<fonte>/<código>.json
// passa a /dados/<fonte>/<código>.json.
for (const [pasta, nomeFonte] of [["eurostat", "Eurostat"], ["bportugal", "Banco de Portugal"], ["fontes", "BCE, CE, SNS, OCDE e Banco Mundial"]]) {
  const origem = new URL(`../../data/${pasta}/`, import.meta.url).pathname;
  if (!existsSync(origem)) continue;
  const destino = join(SAIDA, "dados", pasta);
  mkdirSync(destino, { recursive: true });
  let copiados = 0;
  let total = 0;
  for (const nome of readdirSync(origem)) {
    if (!/^[a-z0-9_.-]+\.json$/i.test(nome)) continue;
    const texto = readFileSync(join(origem, nome), "utf-8");
    writeFileSync(join(destino, nome), texto);
    copiados++;
    total += texto.length;
  }
  console.log(`Depois da compilação: ${copiados} cópias (${nomeFonte}) em /dados/${pasta} (${(total / 1e6).toFixed(1)} MB).`);
}

// Política de scripts de cada página. O cabeçalho Content-Security-Policy (vercel.json) é igual para todas e tem de aceitar
// scripts escritos na página ('unsafe-inline'), porque o Next.js põe lá os dados de cada uma. Aqui cada página recebe a sua
// lista: só correm os ficheiros do próprio site e os scripts que esta compilação escreveu, reconhecidos pelo resumo SHA-256.
// O browser aplica as duas regras ao mesmo tempo, por isso um script que venha escondido no texto de uma fonte não corre.
{
  const INICIO = /<meta charset="utf-8"\s*\/?>/i;
  const SCRIPT = /<script([^>]*)>([\s\S]*?)<\/script>/g;
  let paginas = 0;
  let maior = 0;
  const proteger = (pasta) => {
    for (const nome of readdirSync(pasta, { withFileTypes: true })) {
      const caminho = join(pasta, nome.name);
      if (nome.isDirectory()) {
        if (nome.name !== "_next") proteger(caminho);
        continue;
      }
      if (!nome.name.endsWith(".html")) continue;
      const texto = readFileSync(caminho, "utf-8");
      const m = INICIO.exec(texto);
      const primeiro = texto.indexOf("<script");
      if (!m || (primeiro >= 0 && primeiro < m.index)) throw new Error(`${caminho}: página sem o início esperado; fica por proteger`);
      const resumos = new Set();
      for (const [, atributos, corpo] of texto.matchAll(SCRIPT)) {
        if (/\ssrc=/.test(atributos) || /type="application\/(ld\+)?json"/.test(atributos)) continue;
        resumos.add(`'sha256-${createHash("sha256").update(corpo).digest("base64")}'`);
      }
      const regra = `<meta http-equiv="Content-Security-Policy" content="script-src 'self' ${[...resumos].join(" ")}"/>`;
      const fim = m.index + m[0].length;
      writeFileSync(caminho, texto.slice(0, fim) + regra + texto.slice(fim));
      paginas++;
      maior = Math.max(maior, resumos.size);
    }
  };
  proteger(SAIDA);
  console.log(`Depois da compilação: ${paginas} páginas só com scripts reconhecidos (no máximo ${maior} por página).`);
}

// Contacto para quem encontrar uma falha de segurança (RFC 9116). A data de validade é obrigatória: um ano a partir de cada publicação.
{
  const pasta = join(SAIDA, ".well-known");
  mkdirSync(pasta, { recursive: true });
  const ate = new Date(Date.now() + 364 * 24 * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
  writeFileSync(join(pasta, "security.txt"), `Contact: mailto:lusometropt@outlook.pt\nExpires: ${ate}\nPreferred-Languages: pt, en\nCanonical: https://www.lusometro.pt/.well-known/security.txt\n`);
}
