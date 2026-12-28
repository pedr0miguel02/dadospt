// Decide se a Vercel deve publicar este commit ("Ignored Build Step", em vercel.json).
//
// A recolha automática dos dados corre de hora a hora nos dias úteis e quase sempre traz algum
// valor novo (câmbios, taxas, uma série europeia revista). Publicar o site a cada uma dessas
// horas enchia o espaço de deployments da Vercel (cerca de 10 GB no plano gratuito), porque cada
// publicação guarda o site inteiro. Por isso:
//
// - mudou código ou o catálogo das séries: publica-se logo;
// - mudaram só ficheiros que não entram no site (documentação, pipeline, workflows): não se publica;
// - mudaram dados: publica-se no máximo uma vez em cada janela (hora de Lisboa: 0h-9h, 9h-13h, 13h-17h e
//   17h-24h), uma para cada recolha (6h17, 11h17, 14h17 e 19h17: ver .github/workflows/dados.yml). Os
//   valores que o INE e o Eurostat publicam de manhã chegam ao site por volta das 11h20 (e, antes disso,
//   ao browser de quem visita, em tempo real);
// - mudaram só as horas de verificação ("ultima_verificacao", "ultima_tentativa", "detalhes_em"):
//   publica-se apenas se a última publicação tiver mais de 24 horas;
// - apareceu um ficheiro novo de valores por território (data/mapas, data/distritos) com valores: é um
//   indicador novo nas páginas Concelhos, Distritos e Regiões, e publica-se logo.
// - mudou um endereço dos ficheiros da Assembleia (data/parlamento/enderecos.json): dados que estavam parados voltaram a
//   ler-se, e publica-se logo.
//
// Na dúvida (sem o commit anterior, erro ao ler o Git, ficheiro ilegível), publica-se.
// Códigos de saída da Vercel (ao contrário do habitual): 0 = não publicar, 1 = publicar.

import { execFileSync } from "node:child_process";

const VOLATEIS = new Set(["ultima_verificacao", "ultima_tentativa", "detalhes_em", "lido", "extraido_em"]);
const MAX_HORAS_SEM_PUBLICAR = 24;
/** Início de cada janela, em horas de Lisboa. */
const JANELAS = [0, 9, 13, 17];

/** Ficheiros que não entram na compilação do site. */
const FORA_DO_SITE = [/^docs\//, /^\.github\//, /^pipeline\//, /^data\/brutos\//, /^data\/recolhas\.json$/, /^README\.md$/, /^atualizar-dados\.bat$/];
/** Valores por concelho, região ou distrito (um ficheiro por indicador). */
const TERRITORIO = /^data\/(mapas|distritos)\/[^/]+\.json$/;
/** Onde estão os ficheiros da Assembleia (pipeline/parlamento_ficheiros.py). */
const ENDERECOS_AR = "data/parlamento/enderecos.json";
/** Ficheiros de dados lidos pelo site (o resto de data/ e catalogo/ conta como código). */
const DADOS = /^data\/(series|distritos|mapas|imi|parlamento|ine|eurostat|bportugal|fontes|transportes|filtros|temas)\/[^/]+\.json$|^data\/estado\.json$|^catalogo\/ine-indicadores\.json$/;

function publicar(motivo) {
  console.log(`Publicar: ${motivo}`);
  process.exit(1);
}
function naoPublicar(motivo) {
  console.log(`Não publicar: ${motivo}`);
  process.exit(0);
}
function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}
function semVolateis(v) {
  if (Array.isArray(v)) return v.map(semVolateis);
  if (v && typeof v === "object") {
    const r = {};
    for (const [k, x] of Object.entries(v)) if (!VOLATEIS.has(k)) r[k] = semVolateis(x);
    return r;
  }
  return v;
}
/** Dia e janela, na hora de Lisboa, de um instante em segundos (ex.: "2026-12-10/2"). */
function janela(segundos) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Lisbon",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(segundos * 1000))
      .map((p) => [p.type, p.value]),
  );
  const n = JANELAS.filter((h) => Number(partes.hour) % 24 >= h).length - 1;
  return `${partes.year}-${partes.month}-${partes.day}/${n}`;
}

try {
  const anterior = process.env.VERCEL_GIT_PREVIOUS_SHA;
  const atual = process.env.VERCEL_GIT_COMMIT_SHA || "HEAD";
  if (!anterior) publicar("sem publicação anterior conhecida");
  try {
    git("cat-file", "-e", `${anterior}^{commit}`);
  } catch {
    publicar("a publicação anterior está fora do histórico disponível");
  }

  const tAtual = Number(git("show", "-s", "--format=%ct", atual).trim());
  const tAnterior = Number(git("show", "-s", "--format=%ct", anterior).trim());
  const horas = (tAtual - tAnterior) / 3600;

  const raiz = git("rev-parse", "--show-toplevel").trim();
  const mudados = git("-C", raiz, "diff", "--name-only", anterior, atual)
    .split("\n")
    .filter(Boolean)
    .filter((f) => !FORA_DO_SITE.some((r) => r.test(f)));
  if (!mudados.length) naoPublicar("só mudaram ficheiros que não entram no site");

  const codigo = mudados.find((f) => !DADOS.test(f));
  if (codigo) publicar(`mudou ${codigo}`);
  if (mudados.includes(ENDERECOS_AR)) publicar(`mudou ${ENDERECOS_AR}`);

  // Um indicador novo nas páginas do território (o pipeline grava um ficheiro curto, sem valores,
  // quando o INE não tem território: esses não contam)
  const novoTerritorio = mudados.find((f) => {
    if (!TERRITORIO.test(f)) return false;
    try {
      execFileSync("git", ["-C", raiz, "cat-file", "-e", `${anterior}:${f}`], { stdio: "ignore" });
      return false;
    } catch {
      try {
        const d = JSON.parse(git("-C", raiz, "show", `${atual}:${f}`));
        return !d.sem_territorio && Array.isArray(d.periodos) && d.periodos.length > 0;
      } catch {
        return false;
      }
    }
  });
  if (novoTerritorio) publicar(`indicador novo por território: ${novoTerritorio}`);

  let dadosNovos = null;
  for (const f of mudados) {
    let antes, depois;
    try {
      antes = JSON.parse(git("-C", raiz, "show", `${anterior}:${f}`));
      depois = JSON.parse(git("-C", raiz, "show", `${atual}:${f}`));
    } catch {
      dadosNovos = `ficheiro novo, apagado ou ilegível: ${f}`;
      break;
    }
    if (JSON.stringify(semVolateis(antes)) !== JSON.stringify(semVolateis(depois))) {
      dadosNovos = `dados novos em ${f}`;
      break;
    }
  }

  if (!(horas < MAX_HORAS_SEM_PUBLICAR)) publicar(`a última publicação tem ${Math.round(horas)} horas`);
  if (!dadosNovos) naoPublicar(`só mudaram as horas de verificação (${mudados.length} ficheiros)`);
  if (janela(tAtual) !== janela(tAnterior)) publicar(`${dadosNovos} (primeira publicação desta janela)`);
  naoPublicar(`${dadosNovos}, mas o site já foi publicado nesta janela; entram na próxima`);
} catch (e) {
  publicar(`erro ao decidir (${e instanceof Error ? e.message : e})`);
}
