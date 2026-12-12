// Limpeza da pasta out/ depois de `next build` (exportação estática).
//
// Para cada página, o Next.js grava os dados da página em <página>.html (para abrir a página), em
// <página>.txt (para navegar até ela sem recarregar) e, outra vez, em ficheiros por segmento,
// <página>/__next.*.txt (para o pré-carregamento das ligações) e <página>/__next._full.txt (nunca
// pedido). O site não pré-carrega ligações (components/Ligacao.tsx): ao clicar, o browser pede só
// <página>.txt. Os ficheiros __next.* nunca são pedidos e apagam-se: cada publicação fica com cerca
// de metade do tamanho (o espaço de deployments do plano gratuito da Vercel é 10 GB).

import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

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
