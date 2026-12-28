/**
 * Catálogo de todos os indicadores do INE, lido na compilação (catalogo/ine-indicadores.json,
 * gerado pelo pipeline uma vez por semana). Só o servidor o lê; o browser recebe-o como ficheiro
 * estático (/dados/catalogo.json). Ver lib/ine.ts.
 *
 * Aqui também se decide:
 * - em que tema do site entra cada tema/subtema do INE (TEMA_DO_SITE);
 * - que indicadores do INE já têm página no site (codigosNoSite): esses não se repetem nas
 *   listas dos temas, e a página genérica do INE aponta para a página do site.
 */
import "server-only";

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { catalogoEurostat } from "./catalogoEurostat";
import { lerDistritos, lerMapa, lerSerie, paginas } from "./dados";
import { entraNoSite, entraSemContarValores } from "./curadoriaIne";
import { agruparCatalogo, anoDoCodigo, categoriaMostrada, chaveDoNome, continuaAtualizado, metaDaResposta, nomeDoIndicador, nucleoDoNome, unidadeDoTitulo, type CatalogoINE, type EntradaCatalogo, type GrupoINE } from "./ine";

function pastaDados(): string {
  return process.env.DADOS_DIR ? path.resolve(process.env.DADOS_DIR) : path.resolve(process.cwd(), "..", "data");
}

export function caminhoCatalogoINE(): string {
  return path.resolve(pastaDados(), "..", "catalogo", "ine-indicadores.json");
}

/**
 * Número de períodos com valor na cópia guardada do indicador (data/ine/<código>.json, só com a
 * escolha por omissão: Portugal e o total), ou null se não houver cópia. Os períodos em que o INE
 * só publica um sinal ("x", dado não disponível) não contam: um indicador que só tem valores por
 * região, sem o de Portugal, abriria vazio.
 */
function periodosGuardados(codigo: string): number | null {
  const f = path.resolve(pastaDados(), "..", "data", "ine", `${codigo}.json`);
  if (!existsSync(f)) return null;
  try {
    type Blocos = { Dados?: Record<string, { valor?: string }[]> }[];
    const g = JSON.parse(readFileSync(f, "utf-8")) as { erro?: string; meta?: unknown; valores?: Blocos; antes?: { valores: Blocos } };
    if (g.erro || !g.meta || !g.valores) return null;
    const comValor = new Set<string>();
    // Com os períodos anteriores do código que este substituiu, quando a cópia os tem
    for (const bloco of [...(g.antes?.valores ?? []), ...g.valores]) {
      for (const [periodo, linhas] of Object.entries(bloco.Dados ?? {})) if (linhas.some((l) => l.valor !== undefined && l.valor !== "")) comValor.add(periodo);
    }
    return comValor.size;
  } catch {
    return null;
  }
}

let cache: CatalogoINE | null = null;
/**
 * O catálogo do INE sem os indicadores que deixaram de ser atualizados (ver continuaAtualizado em
 * lib/ine.ts), à data da compilação, nem as projeções. Os retirados continuam a abrir pelo código, mas não aparecem
 * em nenhuma lista nem em "Ver por".
 */
export function catalogoINE(): CatalogoINE {
  if (!cache) {
    const f = caminhoCatalogoINE();
    const c = existsSync(f)
      ? (JSON.parse(readFileSync(f, "utf-8")) as CatalogoINE)
      : { fonte: "", extraido_em: "", subtemas: [], periodicidades: [], niveis: [], fontes: [], indicadores: [] };
    const hoje = new Date();
    // Também ficam de fora as projeções (ex.: "Quociente de mortalidade (projeções 2018 - 2080)"):
    // o site só mostra valores observados.
    // Ficam de fora também os valores da Área Euro e da União Europeia que o INE republica (as
    // comparações europeias do site vêm do Eurostat).
    // E os que a curadoria deixa de fora (ver lib/curadoriaIne.ts: poucos valores, pormenor, repetidos).
    const candidatos = c.indicadores.filter(
      (i) => continuaAtualizado(c, i, hoje) && !/proje[cç][õo]es/i.test(i[1]) && !/ na (Área Euro|União Europeia)\b/i.test(i[1]) && entraSemContarValores(c, i),
    );
    const periodos = new Map(candidatos.map((i) => [i[0], periodosGuardados(i[0])]));
    const entram = new Set(candidatos.filter((i) => entraNoSite(c, i, periodos.get(i[0]) ?? null)).map((i) => i[0]));
    // Quando o INE recomeça um indicador com outro código (regiões de 2024, outra base, outra CAE), o antigo deixa de ser
    // atualizado e o novo só tem dois ou três anos: entra mesmo assim, para a página não parar no último ano do antigo
    // (dez. 2026: os hospitais estavam em 2023 e o INE já tinha 2025). Sem cópia, espera por ela.
    const anoDoAntigo = new Map<string, number>();
    const versao = (i: EntradaCatalogo) => `${chaveDoNome(nomeDoIndicador(i[1]))}|${unidadeDoTitulo(i[1]).toLowerCase()}|${i[3]}`;
    for (const i of c.indicadores) if (entram.has(i[0])) anoDoAntigo.set(versao(i), Math.max(anoDoAntigo.get(versao(i)) ?? 0, anoDoCodigo(i[5])));
    const semCopia: string[] = [];
    for (const i of c.indicadores) {
      const antigo = entram.has(i[0]) ? undefined : anoDoAntigo.get(versao(i));
      if (antigo === undefined || anoDoCodigo(i[5]) <= antigo || !continuaAtualizado(c, i, hoje)) continue;
      const n = periodos.get(i[0]) ?? periodosGuardados(i[0]);
      if (n === null) semCopia.push(i[0]);
      else if (n >= MINIMO_SUCESSOR) entram.add(i[0]);
    }
    cache = { ...c, indicadores: c.indicadores.filter((i) => entram.has(i[0])) };
    cachePoucosValores = [...new Set([...candidatos.filter((i) => !entram.has(i[0])).map((i) => i[0]), ...semCopia])].sort();
  }
  return cache;
}

/** Valores que o código novo de um indicador que já está no site tem de ter para tomar o lugar do antigo. */
const MINIMO_SUCESSOR = 2;

let cachePoucosValores: string[] = [];
/**
 * Os códigos que só ficam de fora por terem poucos valores na cópia guardada (ou nenhum). A recolha das
 * cópias continua a renová-los (ver app/dados/ine-codigos.json): se as cópias se apagassem, o indicador
 * voltava às listas no dia seguinte (sem cópia não se sabe quantos valores tem) e saía outra vez depois
 * de copiado, e o número de indicadores do site oscilava de um dia para o outro.
 */
export function codigosComPoucosValores(): string[] {
  catalogoINE();
  return cachePoucosValores;
}

/** Temas do INE com o número de indicadores de cada um, por ordem alfabética portuguesa. */
export function temasINE(): { nome: string; total: number }[] {
  const c = catalogoINE();
  const contagem = new Map<string, number>();
  for (const i of c.indicadores) {
    const tema = c.subtemas[i[2]]?.[0] ?? "Sem tema";
    contagem.set(tema, (contagem.get(tema) ?? 0) + 1);
  }
  return [...contagem]
    .map(([nome, total]) => ({ nome, total }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-PT", { sensitivity: "base" }));
}

// ---------------------------------------------------------------------------------------------
// Temas do INE → temas do site

/** Por tema do INE; "Tema|Subtema" para os subtemas que vão para outro tema do site. */
const TEMA_DO_SITE: Record<string, string | null> = {
  "Administrações públicas": "financas-publicas",
  "Agricultura, floresta e pescas": "agricultura-e-pescas",
  "Ambiente": "energia-e-ambiente",
  "Comércio internacional": "comercio-externo",
  "Comércio interno": "economia",
  "Condições de vida e cidadania": "emprego-e-rendimentos",
  "Condições de vida e cidadania|Agregados domésticos": "populacao",
  "Condições de vida e cidadania|Cidadania": "populacao",
  "Condições de vida e cidadania|Origens, trajetórias e pertença étnica": "populacao",
  "Conjuntura": "economia",
  "Conjuntura|Mercado de trabalho": "emprego-e-rendimentos",
  "Construção e habitação": "habitacao",
  "Contas nacionais e regionais": "economia",
  "Cultura, desporto e lazer": "cultura-e-desporto",
  "Educação, formação e aprendizagem": "educacao",
  "Empresas": "empresas",
  "Empresas|Instituições de crédito e sociedades financeiras": "banca-e-credito",
  "Empresas|Fundos de investimento mobiliário e imobiliário": "banca-e-credito",
  "Empresas|Seguros e resseguros": "banca-e-credito",
  "Indústria e energia": "economia",
  "Indústria e energia|Energia": "energia-e-ambiente",
  "Inovação e conhecimento": "ciencia-e-digital",
  "Justiça": "justica-e-seguranca",
  "Mercado de trabalho": "emprego-e-rendimentos",
  "População": "populacao",
  "Preços": "economia",
  "Proteção social": "protecao-social",
  "Saúde": "saude",
  "Serviços às empresas e outros": "empresas",
  "Território": "energia-e-ambiente",
  "Transportes e comunicações": "transportes",
  "Transportes e comunicações|Comunicações": "ciencia-e-digital",
  "Turismo": "turismo",
  "Sem tema": null,
};

/** Indicadores que o INE não classifica em nenhum tema ("Sem tema"), pelo assunto de cada um. */
export const TEMA_POR_CODIGO: Record<string, string> = {
  "0014375": "educacao", // Taxa de analfabetismo
  "0014759": "habitacao", // Valor mediano das vendas de alojamentos familiares
  "0014760": "habitacao",
  "0014761": "habitacao",
  "0014762": "habitacao",
  "0014763": "habitacao",
  "0014764": "habitacao", // Vendas de alojamentos familiares
};

export function temaDoSite(tema: string, subtema: string): string | null {
  const k = `${tema}|${subtema}`;
  if (k in TEMA_DO_SITE) return TEMA_DO_SITE[k];
  return TEMA_DO_SITE[tema] ?? null;
}

// ---------------------------------------------------------------------------------------------
// Indicadores do INE que já têm página no site

const RE_INE = /ine\.pt|Instituto Nacional de Estat/i;

function codigosEm(fonte: unknown): string[] {
  const texto = typeof fonte === "string" ? fonte : JSON.stringify(fonte ?? "");
  if (!RE_INE.test(texto)) return [];
  return [...texto.matchAll(/(?<!\d)(\d{7})(?!\d)/g)].map((m) => m[1]);
}

let cacheNoSite: Map<string, { slug: string; nome: string }> | null = null;
/**
 * Código do INE → página do site que já o mostra (a série principal, as versões antigas juntas
 * na mesma série, as outras vistas, as comparações, o mapa por concelho ou região e os distritos).
 */
export function codigosNoSite(): Map<string, { slug: string; nome: string }> {
  if (cacheNoSite) return cacheNoSite;
  const r = new Map<string, { slug: string; nome: string }>();
  const ficheirosSeries = existsSync(path.join(pastaDados(), "series")) ? readdirSync(path.join(pastaDados(), "series")) : [];
  const lerJSON = (f: string): Record<string, unknown> | null => {
    try {
      return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  for (const p of paginas()) {
    const f = p.ficheiro;
    const ids = new Set<string>([f.id]);
    for (const v of f.vistas ?? []) ids.add(v.serie);
    for (const g of f.grupos_comparacao ?? []) for (const id of g.ids) ids.add(id);
    for (const nome of ficheirosSeries) if (nome.startsWith(`${f.id}.v`)) ids.add(nome.replace(/\.json$/, ""));
    const codigos: string[] = [];
    for (const id of ids) codigos.push(...codigosEm(lerSerie(id)?.fonte));
    for (const pasta of ["mapas", "distritos"]) {
      const j = lerJSON(path.join(pastaDados(), pasta, `${f.id}.json`));
      if (j) codigos.push(...codigosEm(`${j.fonte ?? ""} ${j.url ?? ""}`));
    }
    for (const c of codigos) if (!r.has(c)) r.set(c, { slug: p.slug, nome: f.nome });
  }
  cacheNoSite = r;
  return r;
}

// ---------------------------------------------------------------------------------------------
// Indicadores com o mesmo nome (ver agruparCatalogo em lib/ine.ts)

let cacheGruposNoSite: Map<string, { slug: string; nome: string }> | null = null;
/**
 * Grupos que pertencem a uma página do site: com o mesmo nome de uma página, ou com uma versão já
 * usada numa página. Não aparecem em nenhuma lista nem na procura: a página do site é esse
 * indicador.
 */
export function gruposNoSite(): Map<string, { slug: string; nome: string }> {
  if (cacheGruposNoSite) return cacheGruposNoSite;
  const c = catalogoINE();
  const noSite = codigosNoSite();
  const porNome = new Map<string, { slug: string; nome: string }>();
  const porNucleo = new Map<string, { slug: string; nome: string }>();
  for (const p of paginas()) {
    const pagina = { slug: p.slug, nome: p.ficheiro.nome };
    if (!porNome.has(chaveDoNome(p.ficheiro.nome))) porNome.set(chaveDoNome(p.ficheiro.nome), pagina);
    if (!porNucleo.has(nucleoDoNome(p.ficheiro.nome))) porNucleo.set(nucleoDoNome(p.ficheiro.nome), pagina);
  }
  // O mesmo indicador com outro nome no INE, em páginas que leem o Eurostat ou outra fonte
  const MESMO_QUE: Record<string, string> = {
    "limiar de risco de pobreza": "Limiar de pobreza",
    "taxa de sobrecarga das despesas em habitacao": "Sobrecarga das despesas com habitação",
    "taxa de risco de pobreza persistente": "Taxa de pobreza persistente",
    "camas dos hospitais": "Camas nos hospitais",
    "residuos urbanos recolhidos por habitante": "Resíduos urbanos por habitante",
    "taxa de reciclagem de residuos urbanos": "Reciclagem dos resíduos urbanos",
    "agua segura": "Água da torneira segura",
    "aprendizagem ao longo de vida": "Aprendizagem ao longo da vida",
    "dependencia energetica nacional": "Dependência energética",
    "emissoes totais de gases com efeito de estufa": "Emissões de gases com efeito de estufa",
    "anos de vida saudavel a nascenca": "Anos de vida saudável",
    "populacao de nacionalidade estrangeira": "População estrangeira",
    "indice de gravidade dos acidentes de viacao com vitimas": "Gravidade dos acidentes de viação",
    "pontos de carregamento": "Pontos de carregamento para automóveis elétricos",
    "indices de precos na producao industrial": "Preços na produção industrial",
    "indice de precos no consumidor": "Inflação",
    "indice harmonizado de precos no consumidor": "Inflação",
    "indices de precos na producao industrial no mercado interno": "Preços na produção industrial",
  };
  // O mesmo indicador num indicador do Eurostat sem página própria (com a comparação europeia):
  // só fica o do Eurostat, e a página do INE abre a do Eurostat. Por código do INE.
  const NO_EUROSTAT: Record<string, string> = {
    "0010121": "cei_pc030", // produtividade dos recursos
    "0014549": "cei_srm030", // taxa de circularidade dos materiais
    "0009205": "ten00137", "0014138": "ten00137", // consumo interno de materiais
    "0002103": "sdg_07_10", // consumo de energia primária
    "0006263": "sdg_10_30", // intensidade da pobreza
    "0014531": "sdg_01_10", // risco de pobreza ou exclusão social
    "0011686": "sdg_01_40", // intensidade laboral per capita muito reduzida
    "0014430": "sdg_11_11", // privação severa das condições da habitação
    "0014717": "tessi292", // casas com infiltrações ou humidade
    "0001191": "teibs070", // utilização da capacidade produtiva na indústria
    "0001213": "teibs020", "0001163": "teibs020", "0000147": "teibs020", // confiança nos serviços, no comércio e na construção
    "0011797": "teilm130", // índice de custo do trabalho
  };
  const eu = catalogoEurostat().indicadores;
  const noEurostat = (codigos: string[]) => {
    const e = codigos.map((x) => NO_EUROSTAT[x]).find((x) => x && eu[x]);
    return e ? { slug: `eurostat?c=${e}`, nome: eu[e].nome } : undefined;
  };
  const r = new Map<string, { slug: string; nome: string }>();
  for (const g of agruparCatalogo(c).lista) {
    // O mesmo nome, o mesmo indicador com outro nome ("Indicador de confiança dos consumidores" e
    // "Confiança dos consumidores") ou uma versão já usada numa página
    const p =
      porNome.get(g.chave) ??
      porNucleo.get(nucleoDoNome(g.nome)) ??
      (MESMO_QUE[g.chave] ? porNome.get(chaveDoNome(MESMO_QUE[g.chave])) : undefined) ??
      g.codigos.map((codigo) => noSite.get(codigo)).find(Boolean) ??
      noEurostat(g.codigos);
    if (p) r.set(g.chave, p);
  }
  cacheGruposNoSite = r;
  return r;
}

/** Indicadores sem página própria nas listas: um por nome, com as versões juntas. */
export function gruposForaDoSite(): GrupoINE[] {
  const ligados = gruposNoSite();
  return agruparCatalogo(catalogoINE()).lista.filter((g) => !ligados.has(g.chave));
}

// ---------------------------------------------------------------------------------------------
// Para as páginas dos temas

export interface ItemINETema {
  /** Código do INE da versão que abre. */
  c: string;
  /** Nome. */
  t: string;
  /** Subtema do INE. */
  s: string;
  /** Último período, em texto curto. */
  u: string;
  /** Ano do último período. */
  a: number;
  /** Texto extra para a procura (as escolhas de cada versão e os códigos). */
  p: string;
}

/** Tema do site de um indicador do catálogo (null: nenhum). */
export function temaDoIndicador(i: EntradaCatalogo): string | null {
  const [tema, sub] = catalogoINE().subtemas[i[2]] ?? ["", ""];
  return TEMA_POR_CODIGO[i[0]] ?? temaDoSite(tema, sub);
}

/** Texto para a procura de um grupo: as escolhas das versões (sem repetir) e os códigos. */
export function textoDoGrupo(g: GrupoINE): string {
  return `${[...new Set(g.versoes.map((i) => i[8]))].join(" ")} ${g.versoes.map((i) => i[0]).join(" ")}`;
}

/**
 * O tema de um indicador sem página própria (um só, mesmo que as versões sejam de subtemas
 * diferentes do INE): o da versão das listas (a 1.ª) ou, sem tema, o da primeira versão que o tem.
 */
export function temaDoGrupo(g: GrupoINE): string | null {
  for (const v of g.versoes) {
    const t = temaDoIndicador(v);
    if (t) return t;
  }
  return null;
}

/**
 * Indicadores sem página própria que entram num tema do site: um por nome, só no seu tema; abre
 * a versão mais recente das que são deste tema.
 */
export function indicadoresINEDoTema(temaSite: string, rotulo: (codigo: string) => string, ano: (codigo: string) => number): ItemINETema[] {
  const c = catalogoINE();
  const r: ItemINETema[] = [];
  for (const g of gruposForaDoSite()) {
    if (temaDoGrupo(g) !== temaSite) continue;
    const i = g.versoes.find((v) => temaDoIndicador(v) === temaSite);
    if (!i) continue;
    r.push({ c: i[0], t: g.nome, s: c.subtemas[i[2]]?.[1] || c.subtemas[i[2]]?.[0] || "", u: rotulo(i[5]), a: ano(i[5]), p: textoDoGrupo(g) });
  }
  return r;
}

/** Número de indicadores sem página própria com tema no site (um por nome). */
export function numeroForaDoSite(): number {
  return gruposForaDoSite().filter((g) => temaDoGrupo(g)).length;
}

/** Quantos indicadores sem página própria entram em cada tema (como nas páginas dos temas). */
export function numeroForaDoSitePorTema(): Record<string, number> {
  const r: Record<string, number> = {};
  for (const g of gruposForaDoSite()) {
    const t = temaDoGrupo(g);
    if (t) r[t] = (r[t] ?? 0) + 1;
  }
  return r;
}

/** Os indicadores sem página própria, um por nome, com a versão das listas (a que tem cópia guardada). */
export function itensINEForaDoSite(): { c: string; t: string; tema: string }[] {
  const r: { c: string; t: string; tema: string }[] = [];
  for (const g of gruposForaDoSite()) {
    const tema = temaDoGrupo(g);
    if (tema) r.push({ c: g.versoes[0][0], t: g.nome, tema });
  }
  return r;
}

let cacheExplicacoes: Record<string, string> | null = null;
/**
 * O que é cada indicador do INE sem página própria, pelo código (catalogo/ine-explicacoes.json). Quando o INE lhe dá um código
 * novo, a explicação do antigo passa para o novo: procura-se pelo nome no catálogo completo, que também tem os que já saíram.
 */
export function explicacoesINE(): Record<string, string> {
  if (cacheExplicacoes) return cacheExplicacoes;
  const f = path.resolve(path.dirname(caminhoCatalogoINE()), "ine-explicacoes.json");
  if (!existsSync(f)) return {};
  const r = { ...((JSON.parse(readFileSync(f, "utf-8")) as { explicacoes?: Record<string, string> }).explicacoes ?? {}) };
  const porNome = new Map<string, string>();
  for (const i of (JSON.parse(readFileSync(caminhoCatalogoINE(), "utf-8")) as CatalogoINE).indicadores) if (r[i[0]]) porNome.set(chaveDoNome(nomeDoIndicador(i[1])), r[i[0]]);
  for (const g of gruposForaDoSite()) {
    const texto = porNome.get(g.chave);
    if (texto) for (const v of g.versoes) r[v[0]] ??= texto;
  }
  return (cacheExplicacoes = r);
}

// ---------------------------------------------------------------------------------------------
// Valores por território (secções Concelhos, Distritos e Regiões)

/** Nível do território mais fino de cada indicador, pelo nível do catálogo do INE. */
const NIVEL_TERRITORIO: Record<string, NivelTerritorioINE> = {
  "Município": "concelho", "Freguesia": "concelho", "Freguesia/Agregação": "concelho",
  "NUTS III": "nuts3", "NUTS 3": "nuts3", "Sub-região": "nuts3",
  "Distrito": "distrito", "Distrito/ilha": "distrito",
  "NUTS II": "nuts2", "NUTS 2": "nuts2",
};
const FINURA: Record<NivelTerritorioINE, number> = { concelho: 4, nuts3: 3, distrito: 2, nuts2: 1 };

export type NivelTerritorioINE = "concelho" | "nuts3" | "distrito" | "nuts2";

export interface ItemTerritorioINE {
  /** Código do INE da versão com o território mais fino. */
  c: string;
  nivel: NivelTerritorioINE;
  /** Nome no site (o da página própria, o do Eurostat ou o do grupo do INE). */
  nome: string;
  /** Nome do indicador no INE (o que os valores por território medem). */
  nomeINE: string;
  tema: string;
  /** Página do indicador no site (sem a secção). */
  href: string;
  /** A página própria, quando o indicador do INE é o de uma página sem valores por território. */
  slug?: string;
  /** O código que o INE lhe deu entretanto, ainda sem os valores por território guardados no site. */
  porCopiar?: string;
}

/**
 * A categoria da cópia guardada de um indicador (data/ine), quando o INE o publica sem total: «Médicas/os especialistas» só existe por
 * especialidade, e a cópia tem a primeira. «Ensino básico», numa taxa do ensino básico, é o total, e a
 * mediana serve para comparar territórios.
 */
function categoriaSemTotal(codigo: string): string | null {
  const f = path.join(pastaDados(), "ine", `${codigo}.json`);
  if (!existsSync(f)) return null;
  try {
    const meta = (JSON.parse(readFileSync(f, "utf-8")) as { meta?: Record<string, unknown> }).meta;
    const c = meta ? categoriaMostrada(metaDaResposta(codigo, meta)) : null;
    return c && !/^(ensino básico$|mediana)/i.test(c) ? c : null;
  } catch {
    return null;
  }
}

/** Os valores por território de um código já estão guardados no site (pipeline/pipeline/mapas_ine.py)? */
function temMapaGuardado(codigo: string): boolean {
  return [["mapas", `ine.${codigo}.json`], ["mapas", `ine.${codigo}.regioes.json`], ["distritos", `ine.${codigo}.json`]].some((p) => existsSync(path.join(pastaDados(), ...p)));
}

let cacheTerritorio: ItemTerritorioINE[] | null = null;
/**
 * Todos os indicadores do INE que o site mostra com valores por concelho, por região NUTS ou por
 * distrito, um por indicador (a versão com o território mais fino; em empate, a mais recente):
 * - os indicadores sem página própria das listas;
 * - os que são o mesmo indicador de uma página própria que ainda não tem valores por território
 *   (a página mostra-os, ver app/indicadores/[slug]/page.tsx);
 * - os que são o mesmo indicador de um do Eurostat sem página própria.
 * Ficam de fora os que o INE publica sem total: um concelho com «Médicas/os especialistas: 41», sem dizer que são só os de uma
 * especialidade, estaria errado.
 * O pipeline (pipeline/pipeline/mapas_ine.py) lê a lista em /dados/ine-codigos.json e grava
 * data/mapas/ine.<código>.json e data/distritos/ine.<código>.json.
 */
export function territorioINE(): ItemTerritorioINE[] {
  if (cacheTerritorio) return cacheTerritorio;
  const c = catalogoINE();
  const ligados = gruposNoSite();
  const porSlug = new Map(paginas().map((p) => [p.slug, p.ficheiro]));
  const eu = catalogoEurostat().indicadores;
  const r: ItemTerritorioINE[] = [];
  const vistos = new Set<string>();
  // Indicadores do INE que já são os mapas e distritos das páginas próprias (pelo endereço da fonte)
  const usados = new Set<string>();
  for (const p of paginas()) {
    for (const u of [lerMapa(p.ficheiro.id)?.url, lerDistritos(p.ficheiro.id)?.url]) {
      const m = u && /\/indx\/(\d{7})\//.exec(u);
      if (m) usados.add(m[1]);
    }
  }
  for (const g of agruparCatalogo(c).lista) {
    if (g.codigos.some((x) => usados.has(x))) continue;
    let melhor: EntradaCatalogo | null = null;
    for (const v of g.versoes) {
      const n = NIVEL_TERRITORIO[c.niveis[v[4]] ?? ""];
      if (n && (!melhor || FINURA[n] > FINURA[NIVEL_TERRITORIO[c.niveis[melhor[4]]]])) melhor = v;
    }
    if (!melhor || vistos.has(melhor[0]) || categoriaSemTotal(melhor[0])) continue;
    // Um código novo do INE só passa para os mapas e para as páginas dos territórios depois de copiado; até lá, ficam os valores do antigo
    const porCopiar = melhor[0], semMapa = !temMapaGuardado(porCopiar);
    const antigo = semMapa ? c.indicadores.filter((i) => g.codigos.includes(i[0]) && NIVEL_TERRITORIO[c.niveis[i[4]] ?? ""] && temMapaGuardado(i[0])).sort((a, b) => anoDoCodigo(b[5]) - anoDoCodigo(a[5]))[0] : undefined;
    if (antigo) melhor = antigo;
    const nivel = NIVEL_TERRITORIO[c.niveis[melhor[4]]];
    const ligado = ligados.get(g.chave);
    let item: ItemTerritorioINE | null = null;
    if (!ligado) {
      const tema = temaDoGrupo(g);
      if (tema) item = { c: melhor[0], nivel, nome: g.nome, nomeINE: g.nome, tema, href: `/indicadores/ver?c=${porCopiar}` };
    } else if (ligado.slug.startsWith("eurostat?c=")) {
      const e = eu[ligado.slug.slice("eurostat?c=".length)];
      if (e) item = { c: melhor[0], nivel, nome: e.nome, nomeINE: g.nome, tema: e.tema, href: `/indicadores/${ligado.slug}` };
    } else {
      const f = porSlug.get(ligado.slug);
      // As páginas com valores por território próprios (catalogo/series.yaml) ficam com os seus
      if (f && !lerMapa(f.id) && !lerDistritos(f.id)) {
        item = { c: melhor[0], nivel, nome: f.nome, nomeINE: g.nome, tema: f.tema, href: `/indicadores/${ligado.slug}`, slug: ligado.slug };
      }
    }
    if (!item) continue;
    if (antigo) item.porCopiar = porCopiar;
    // Vários grupos do INE podem ser a mesma página (ex.: IPC e IHPC na inflação): fica o de
    // território mais fino
    const k = r.findIndex((x) => x.href === item.href);
    if (k < 0) r.push(item);
    else if (FINURA[item.nivel] > FINURA[r[k].nivel]) r[k] = item;
    vistos.add(item.c);
  }
  cacheTerritorio = r.sort((a, b) => (a.c < b.c ? -1 : 1));
  return cacheTerritorio;
}

/** O indicador do INE com valores por território de uma página própria que não os tem. */
export function territorioDaPagina(slug: string): ItemTerritorioINE | null {
  return territorioINE().find((i) => i.slug === slug) ?? null;
}

/** O indicador do INE com valores por território de cada indicador do Eurostat sem página própria. */
export function territorioDoEurostat(): Record<string, { c: string; nome: string }> {
  const r: Record<string, { c: string; nome: string }> = {};
  for (const i of territorioINE()) {
    const m = /^\/indicadores\/eurostat\?c=(.+)$/.exec(i.href);
    if (m) r[m[1]] = { c: i.c, nome: i.nomeINE };
  }
  return r;
}
