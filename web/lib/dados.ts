/**
 * Leitura dos dados gerados pelo pipeline (pasta data/ na raiz do repositório).
 * Corre só no servidor, durante a compilação: cada página leva os seus dados
 * já prontos, numa forma compacta.
 */
import "server-only";

import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { casasPadrao, unidadeCurta } from "./formato";
import { MEDIDA_EUROPA } from "./medidasEuropa";
import { compararNomes } from "./ordem";
import { anterior, dataCurta, POR_ANO } from "./periodos";
import { TEMAS } from "./temas";
import type {
  Agregacao, Comparacao, Frequencia, GrupoCliente, OutraFrequencia, Polaridade, Ponto, Referencia, SerieCliente, TipoValor,
  VistaCliente,
} from "./tipos";
import { prepararTextos, semQuebraNoHifen } from "./texto";
import { variacaoSerie, type Variacao } from "./variacao";
import { FONTES_DOS_INDICADORES } from "./fontesOficiais";

export type Estado = "ok" | "atrasado" | "fonte_indisponivel" | "validacao_falhou" | "sem_dados";

export interface Datas {
  ultimo_periodo: string | null;
  publicado_pela_fonte: string | null;
  recolhido_em: string | null;
  ultima_verificacao: string | null;
  ultima_tentativa: string | null;
  proxima_publicacao_esperada: string | null;
  /** Dia da primeira recolha (o indicador entrou no site); só nos ficheiros criados desde 17 dez. 2026. */
  entrou_no_site?: string | null;
}

export interface Ficheiro {
  id: string;
  slug: string | null;
  nome: string;
  pergunta: string | null;
  tema: string;
  grupos_comparacao?: { titulo: string; ids: string[]; parte_do_total?: boolean }[];
  rotulo?: string;
  rotulo_categoria?: string | null;
  explicacao?: string | null;
  como_ler?: string | null;
  /** Como ler quando o gráfico mostra uma frequência mais baixa do que a publicada. */
  como_ler_agregado?: string | null;
  vistas?: { serie: string; rotulo: string }[];
  unidade: string;
  casas?: number | null;
  agregacao?: Agregacao | null;
  frequencias?: Partial<Record<Frequencia, false | { serie?: string; metodo?: Agregacao }>>;
  rotulo_vista?: string | null;
  taxa_de_variacao?: boolean;
  avaliar_apesar_da_quebra?: boolean;
  /** Quebras documentadas pela fonte e indicadas no catálogo. */
  quebras?: string[];
  referencia?: Referencia | null;
  tipo_valor: TipoValor;
  frequencia: Frequencia;
  ajustada_sazonalidade: boolean;
  comparacao?: Comparacao;
  polaridade: Polaridade;
  alvo: number | null;
  fonte: {
    entidade: string;
    url: string | null;
    citacao?: string | null;
    /** Ligação que abre na fonte só esta série, com o último valor (ver pipeline/modelos.py). */
    url_valor?: string | null;
    /** Fator aplicado ao valor da fonte (ex.: 0.001 de milhões para mil milhões). */
    escala?: number | null;
    codigo?: Record<string, unknown>;
  };
  datas: Datas;
  estado: Estado;
  mensagem_estado: string | null;
  observacoes: { periodo: string; valor: number | null; provisorio: boolean; quebra?: boolean; estimativa?: boolean }[];
  /** Valores que a fonte reviu depois de publicados, registados pelo pipeline. */
  revisoes?: { periodo: string; valor_anterior: number | null; valor_novo: number | null; detetada_em: string }[];
}

export interface LinhaEstado {
  id: string;
  slug: string | null;
  nome: string;
  tema: string;
  fonte: string;
  frequencia: Frequencia;
  por_confirmar: boolean;
  estado: Estado;
  mensagem_estado: string | null;
  datas: Datas | null;
}

export function pastaDados(): string {
  return process.env.DADOS_DIR ? path.resolve(process.env.DADOS_DIR) : path.resolve(process.cwd(), "..", "data");
}

const cache = new Map<string, Ficheiro | null>();
let cacheEstado: LinhaEstado[] | null = null;
let versaoDados = 0;

/**
 * Com o servidor de desenvolvimento a correr (npm run dev), os dados podem mudar por
 * baixo dele (uma recolha nova ou uma cópia de ficheiros). O pipeline reescreve sempre o
 * estado.json: quando a data dele muda, esquecem-se as leituras guardadas. Na compilação
 * para produção não é preciso, porque os dados não mudam a meio.
 */
function verificarDados(): void {
  if (process.env.NODE_ENV !== "development") return;
  const c = path.join(pastaDados(), "estado.json");
  const m = existsSync(c) ? statSync(c).mtimeMs : 0;
  if (m === versaoDados) return;
  versaoDados = m;
  cache.clear();
  cacheEstado = null;
  cacheEuropa = null;
}

export function lerEstado(): LinhaEstado[] {
  verificarDados();
  if (!cacheEstado) {
    const c = path.join(pastaDados(), "estado.json");
    cacheEstado = existsSync(c) ? prepararTextos(JSON.parse(readFileSync(c, "utf-8")).series as LinhaEstado[]) : [];
  }
  return cacheEstado;
}

/** Valores por distrito (data/distritos, gerados pelo pipeline a partir do INE). */
export interface PorDistritoDados {
  id: string;
  /** "direto": publicados por distrito; "soma_concelhos": soma dos concelhos, conferida com o total nacional. */
  metodo: "direto" | "soma_concelhos";
  /** "continente": só os 18 distritos do continente (o valor principal do indicador é o do continente). */
  ambito: "pais" | "continente";
  /** "anual" ou "letivo" (anos letivos: o período 2025 é 2024/25). */
  frequencia?: "anual" | "letivo";
  unidade: string;
  casas: number;
  fonte: string;
  url: string;
  periodos: string[];
  distritos: { codigo: string; nome: string; valores: Record<string, number> }[];
  total: Record<string, number>;
}

const cacheDistritos = new Map<string, PorDistritoDados | null>();
export function lerDistritos(id: string): PorDistritoDados | null {
  if (!cacheDistritos.has(id)) cacheDistritos.set(id, lerDistritosDoDisco(id));
  return cacheDistritos.get(id) ?? null;
}

function lerDistritosDoDisco(id: string): PorDistritoDados | null {
  if (!/^[a-z0-9._-]+$/.test(id)) return null;
  const c = path.join(pastaDados(), "distritos", `${id}.json`);
  if (!existsSync(c)) return null;
  const bruto = JSON.parse(readFileSync(c, "utf-8")) as PorDistritoDados & { sem_territorio?: boolean };
  // Indicador do INE sem valores por distrito (ver pipeline/pipeline/mapas_ine.py)
  if (bruto.sem_territorio || !Array.isArray(bruto.periodos) || !Array.isArray(bruto.distritos)) return null;
  const d = prepararTextos(bruto);
  return { ...d, fonte: semQuebraNoHifen(d.fonte) };
}

/** Valores por concelho ou região NUTS (data/mapas, gerados pelo pipeline a partir do INE). */
export interface MapaDados {
  id: string;
  nivel: "concelho" | "nuts3" | "nuts2";
  /** Versão das NUTS que o INE usa no indicador ("2024" ou "2013"); null nos concelhos. */
  versao: string | null;
  /** O que o mapa mostra, quando não é o próprio indicador (ex.: taxa de crescimento natural). */
  nome: string | null;
  ambito: "pais" | "continente";
  frequencia: Frequencia;
  unidade: string;
  casas: number;
  fonte: string;
  url: string;
  periodos: string[];
  valores: Record<string, Record<string, number>>;
  total: Record<string, number>;
}

const cacheMapas = new Map<string, MapaDados | null>();
export function lerMapa(id: string): MapaDados | null {
  if (!cacheMapas.has(id)) cacheMapas.set(id, lerMapaDoDisco(id));
  return cacheMapas.get(id) ?? null;
}

function lerMapaDoDisco(id: string): MapaDados | null {
  if (!/^[a-z0-9._-]+$/.test(id)) return null;
  const c = path.join(pastaDados(), "mapas", `${id}.json`);
  if (!existsSync(c)) return null;
  const bruto = JSON.parse(readFileSync(c, "utf-8")) as MapaDados & { sem_territorio?: boolean };
  // Indicador do INE sem valores por território (ver pipeline/pipeline/mapas_ine.py)
  if (bruto.sem_territorio || !Array.isArray(bruto.periodos)) return null;
  const d = prepararTextos(bruto);
  return { ...d, fonte: semQuebraNoHifen(d.fonte) };
}

export function lerSerie(id: string): Ficheiro | null {
  if (!/^[a-z0-9._-]+$/.test(id)) return null;
  if (!cache.has(id)) {
    const c = path.join(pastaDados(), "series", `${id}.json`);
    cache.set(id, existsSync(c) ? comVerificacaoDaOrigem(prepararTextos(JSON.parse(readFileSync(c, "utf-8")) as Ficheiro)) : null);
  }
  return cache.get(id) ?? null;
}

/**
 * Uma série encadeada (várias séries da fonte juntas) é refeita em cada execução, mas o pipeline só
 * grava o ficheiro quando os valores mudam; as datas de verificação são as da série mais recente da
 * cadeia, que é a que o pipeline pergunta à fonte.
 */
function comVerificacaoDaOrigem(f: Ficheiro): Ficheiro {
  const cadeia = f.fonte?.codigo?.metodo === "encadear" ? f.fonte.codigo.series : null;
  if (!Array.isArray(cadeia) || typeof cadeia.at(-1) !== "string" || cadeia.at(-1) === f.id) return f;
  const origem = lerSerie(cadeia.at(-1) as string);
  if (!origem?.datas) return f;
  const maior = (a: string | null | undefined, b: string | null | undefined) => (a && b ? (a > b ? a : b) : a ?? b ?? null);
  return {
    ...f,
    datas: {
      ...f.datas,
      ultima_verificacao: maior(f.datas.ultima_verificacao, origem.datas.ultima_verificacao),
      ultima_tentativa: maior(f.datas.ultima_tentativa, origem.datas.ultima_tentativa),
    },
  };
}

function temValores(f: Ficheiro | null): f is Ficheiro {
  return !!f && f.observacoes.some((o) => o.valor !== null);
}

/** Quebras de série depois do primeiro valor (uma quebra no início não separa nada). */
function quebrasDe(f: Ficheiro, desde?: string): string[] {
  const primeiro = f.observacoes.find((o) => o.valor !== null)?.periodo;
  const doCatalogo = new Set(f.quebras ?? []);
  return f.observacoes
    .filter((o) => (o.quebra || doCatalogo.has(o.periodo)) && primeiro !== undefined && o.periodo > primeiro && (!desde || o.periodo >= desde))
    .map((o) => o.periodo);
}

/**
 * As outras frequências da série: a série oficial de cada uma (lida e convertida aqui) ou o
 * método de agregação. Uma série oficial sem valores conta como não disponível.
 */
function outrasFrequencias(f: Ficheiro, desde?: string): SerieCliente["frequencias"] {
  const res: SerieCliente["frequencias"] = {};
  for (const [freq, o] of Object.entries(f.frequencias ?? {}) as [Frequencia, false | { serie?: string; metodo?: Agregacao }][]) {
    if (o === false) { res[freq] = false; continue; }
    if (o.serie) {
      const outra = lerSerie(o.serie);
      if (!temValores(outra)) { res[freq] = false; continue; }
      const corte = desde ? desde.slice(0, 4) : undefined;
      const s: OutraFrequencia = { serie: paraCliente(outra, corte, false), metodo: o.metodo ?? null, comoLer: outra.como_ler ?? null };
      res[freq] = s;
    } else {
      res[freq] = { serie: null, metodo: o.metodo ?? null, comoLer: null };
    }
  }
  return res;
}

export function paraCliente(f: Ficheiro, desde?: string, comOutras = true): SerieCliente {
  const pontos: Ponto[] = [];
  for (const o of f.observacoes) {
    if (desde && o.periodo < desde) continue;
    pontos.push([o.periodo, o.valor === null ? null : Number(o.valor.toPrecision(8)), o.provisorio ? 1 : 0]);
  }
  return {
    id: f.id,
    nome: f.nome,
    rotulo: f.rotulo ?? "Portugal",
    rotuloCategoria: f.rotulo_categoria ?? null,
    unidade: f.unidade,
    casas: casasPadrao(f.unidade, f.tipo_valor, f.casas),
    tipo: f.tipo_valor,
    freq: f.frequencia,
    agregacao: f.agregacao ?? null,
    frequencias: comOutras ? outrasFrequencias(f, desde) : {},
    deTaxa: f.taxa_de_variacao ?? false,
    // A explicação diz com que período a taxa compara (só se escreve quando é o do ano anterior).
    ...(f.taxa_de_variacao && /face ao mesmo (mês|trimestre|semestre) do ano anterior|homóloga|^Variação anual/i.test(f.explicacao ?? "") ? { taxaFace: "homologa" as const } : {}),
    avaliarQuebra: f.avaliar_apesar_da_quebra ?? false,
    ajustada: f.ajustada_sazonalidade,
    comparacao: f.comparacao ?? "periodo_anterior",
    polaridade: f.polaridade,
    alvo: f.alvo,
    referencia: f.referencia ?? null,
    fonte: { entidade: f.fonte.entidade, url: f.fonte.url, citacao: f.fonte.citacao ?? null, urlValor: f.fonte.url_valor ?? null, ...(f.fonte.escala && f.fonte.escala !== 1 ? { escala: f.fonte.escala } : {}) },
    pontos,
    ...(f.observacoes.some((o) => o.estimativa) ? { estimados: f.observacoes.filter((o) => o.estimativa).map((o) => o.periodo) } : {}),
    quebras: quebrasDe(f, desde),
  };
}

function grupos(f: Ficheiro): GrupoCliente[] {
  return (f.grupos_comparacao ?? [])
    .map((g) => ({
      titulo: g.titulo,
      parteDoTotal: !!g.parte_do_total,
      series: g.ids.map((id) => lerSerie(id)).filter(temValores).map((s) => paraCliente(s)),
    }))
    .filter((g) => g.series.length > 0);
}

export function rotuloVistaPrincipal(f: Ficheiro): string {
  if (f.rotulo_vista) return f.rotulo_vista;
  if (f.unidade === "%") return "Variação (%)";
  return unidadeCurta(f.unidade).replace(/^./, (c) => c.toUpperCase());
}

// --- Páginas ------------------------------------------------------------------

export interface Pagina {
  slug: string;
  ficheiro: Ficheiro;
}

/** Indicadores com página própria e dados publicáveis, pela ordem do catálogo. */
export function paginas(): Pagina[] {
  return lerEstado()
    .filter((l) => l.slug && !l.por_confirmar)
    .map((l) => ({ slug: l.slug as string, ficheiro: lerSerie(l.id) }))
    .filter((p): p is Pagina => temValores(p.ficheiro))
    .sort((a, b) => compararNomes(a.ficheiro.nome, b.ficheiro.nome));
}

/**
 * As maneiras de ver um indicador, pela ordem da página ("Ver como"): a série principal e as
 * vistas alternativas que têm valores (ex.: o preço da gasolina com e sem impostos).
 */
export function vistasDe(f: Ficheiro): { rotulo: string; ficheiro: Ficheiro }[] {
  const res = [{ rotulo: rotuloVistaPrincipal(f), ficheiro: f }];
  for (const v of f.vistas ?? []) {
    const outra = lerSerie(v.serie);
    if (temValores(outra)) res.push({ rotulo: v.rotulo, ficheiro: outra });
  }
  return res;
}

/** Onde está a série no quadro da fonte (só INE): as escolhas a fazer em «Alterar condições de
 *  seleção». Gerado por `python -m pipeline na-fonte` em catalogo/na-fonte-ine.json. */
export interface NaFonte {
  indicador: string;
  escolhas: { dimensao: string; categoria: string; codigo: string }[];
}
let cacheNaFonte: Record<string, NaFonte> | null = null;
export function naFonte(id: string): NaFonte | null {
  if (!cacheNaFonte) {
    const c = path.resolve(pastaDados(), "..", "catalogo", "na-fonte-ine.json");
    cacheNaFonte = existsSync(c) ? (JSON.parse(readFileSync(c, "utf-8")) as Record<string, NaFonte>) : {};
  }
  return cacheNaFonte[id] ?? null;
}

export function paginaPorSlug(slug: string): Pagina | null {
  return paginas().find((p) => p.slug === slug) ?? null;
}

export interface ModeloPagina {
  ficheiro: Ficheiro;
  principal: SerieCliente;
  vistas: VistaCliente[];
  /** Valores por unidade (ex.: por ULS), mostrados numa secção própria e não no gráfico principal. */
  unidades: GrupoCliente | null;
  /** Repartições ("Por cada 100 € de despesa pública"): as partes de um todo, numa secção própria. */
  composicoes: ComposicaoCliente[];
  /** Todos os países, com o valor de cada ano (comércio externo): uma secção própria, fora do gráfico. */
  paises: GrupoCliente | null;
  /** Os principais países por mês (e blocos como a UE), que vão para a mesma secção e não para o gráfico de cima. */
  paisesMensal: GrupoCliente | null;
}

export interface ComposicaoCliente {
  titulo: string;
  /** As partes em Portugal. */
  partes: GrupoCliente;
  /** As mesmas partes noutros países ou na média europeia, para comparar. */
  outras: { rotulo: string; grupo: GrupoCliente }[];
}

/** Grupos que são partes de um todo, em percentagem: têm outra unidade, por isso não vão para o gráfico principal. */
const GRUPO_DE_PARTES = /^(Por cada 100 [^(]*?)(?: \((.+)\))?$/;

function composicoes(todos: GrupoCliente[]): ComposicaoCliente[] {
  const res: ComposicaoCliente[] = [];
  for (const g of todos) {
    const m = GRUPO_DE_PARTES.exec(g.titulo);
    if (!m || m[2]) continue;
    const outras = todos
      .map((o) => ({ o, m: GRUPO_DE_PARTES.exec(o.titulo) }))
      .filter((x) => x.m && x.m[1] === m[1] && x.m[2])
      .map((x) => ({ rotulo: x.m![2], grupo: x.o }));
    res.push({ titulo: m[1], partes: g, outras });
  }
  return res;
}

/** Grupos de unidades com escala própria (ULS, hospitais): não se sobrepõem ao total no mesmo gráfico. */
const GRUPOS_DE_UNIDADES = /^(ULS|Hospital)$/;
/** Grupos com todos os países, por ano: demasiadas linhas para o gráfico, por isso vão para uma tabela. */
const GRUPO_TODOS_PAISES = /^Todos os países/;

export function modeloPagina(slug: string): ModeloPagina | null {
  const p = paginaPorSlug(slug);
  if (!p) return null;
  const f = p.ficheiro;
  const principal = paraCliente(f);
  const todos = grupos(f);
  const unidades = todos.find((g) => GRUPOS_DE_UNIDADES.test(g.titulo)) ?? null;
  const comps = composicoes(todos);
  const paises = todos.find((g) => GRUPO_TODOS_PAISES.test(g.titulo)) ?? null;
  // O grupo mensal de países (ex.: "Por destino") reconhece-se por ter os mesmos códigos de país.
  const sufixo = (id: string) => id.slice(id.lastIndexOf(".") + 1);
  const codigosPaises = new Set(paises?.series.map((x) => sufixo(x.id)) ?? []);
  const paisesMensal = paises
    ? todos.find((g) => g !== paises && g.series.filter((x) => codigosPaises.has(sufixo(x.id))).length >= 3) ?? null
    : null;
  const fora = (g: GrupoCliente) => g === unidades || g === paises || g === paisesMensal || GRUPO_DE_PARTES.test(g.titulo);
  const vistas: VistaCliente[] = [{ rotulo: rotuloVistaPrincipal(f), serie: principal, grupos: todos.filter((g) => !fora(g)) }];
  for (const v of f.vistas ?? []) {
    const outra = lerSerie(v.serie);
    if (temValores(outra)) vistas.push({ rotulo: v.rotulo, serie: { ...paraCliente(outra), comoLer: outra.como_ler ?? null }, grupos: grupos(outra) });
  }
  return { ficheiro: f, principal, vistas, unidades, composicoes: comps, paises, paisesMensal };
}

// --- Resumos para listas, página inicial e temas ----------------------------------

export interface Resumo {
  slug: string;
  id: string;
  nome: string;
  pergunta: string;
  tema: string;
  unidade: string;
  casas: number;
  freq: Frequencia;
  ultimo: Ponto;
  variacao: Variacao | null;
  serie: SerieCliente;      // só os últimos anos, para a linha pequena
  fonte: string;
  proxima: string | null;
  publicado: string | null;
  /** O dia em que os valores de Portugal mudaram no site (a regra das Atualizações recentes e da página Hoje). */
  atualizado: string | null;
  /** A última mudança foi a entrada do indicador no site, não uma publicação da fonte. */
  soEntrou: boolean;
}

/** O dia (AAAA-MM-DD) de um instante, na hora de Lisboa. */
function diaEmLisboa(s: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date(s));
}

/**
 * A última mudança do ficheiro foi a entrada do indicador no site (a primeira recolha): os
 * valores chegaram todos de uma vez, sem que a fonte tenha publicado nada nesse dia. Não conta
 * como novidade nas atualizações recentes, na página Hoje nem nos cartões de partilha.
 */
export function soEntrouNoSite(datas: Pick<Datas, "recolhido_em" | "entrou_no_site">): boolean {
  return !!datas.entrou_no_site && !!datas.recolhido_em && diaEmLisboa(datas.entrou_no_site) === diaEmLisboa(datas.recolhido_em);
}

/**
 * A data a mostrar junto ao último valor de Portugal. A data que a fonte indica é a da última
 * atualização da tabela: no Eurostat muda também quando chegam valores de outros países ou revisões
 * dos agregados da UE, sem nada de novo para Portugal. Quando essa data é posterior ao dia em que os
 * valores de Portugal mudaram no site, mostra-se este dia, dito como tal; senão, a data da fonte.
 */
export function dataDosValores(datas: { publicado_pela_fonte: string | null; recolhido_em?: string | null }): {
  texto: string | null;
  /** A fonte atualizou a tabela depois da última mudança dos valores de Portugal. */
  fonteDepois: boolean;
} {
  const pub = datas.publicado_pela_fonte;
  const mud = datas.recolhido_em ?? null;
  const fonteDepois = !!pub && !!mud && diaEmLisboa(pub) > diaEmLisboa(mud);
  if (pub && !fonteDepois) return { texto: `publicado a ${dataCurta(pub)}`, fonteDepois };
  if (mud) return { texto: `valores de Portugal atualizados a ${dataCurta(diaEmLisboa(mud))}`, fonteDepois };
  return { texto: null, fonteDepois };
}

export function resumo(p: Pagina, anos = 10): Resumo {
  const f = p.ficheiro;
  const completa = paraCliente(f, undefined, false);
  const ultimo = [...completa.pontos].reverse().find((x) => x[1] !== null) as Ponto;
  const corte = anterior(ultimo[0], f.frequencia, POR_ANO[f.frequencia] * anos);
  return {
    slug: p.slug,
    id: f.id,
    nome: f.nome,
    pergunta: f.pergunta ?? f.nome,
    tema: f.tema,
    unidade: f.unidade,
    casas: completa.casas,
    freq: f.frequencia,
    ultimo,
    variacao: variacaoSerie(completa),
    serie: { ...completa, pontos: completa.pontos.filter((x) => x[0] > corte) },
    fonte: f.fonte.entidade,
    proxima: f.datas.proxima_publicacao_esperada,
    publicado: f.datas.publicado_pela_fonte,
    // Na entrada no site, o dia da recolha não diz nada sobre a fonte: fica a data que ela indica
    atualizado: soEntrouNoSite(f.datas) ? f.datas.publicado_pela_fonte : f.datas.recolhido_em ?? f.datas.publicado_pela_fonte,
    soEntrou: soEntrouNoSite(f.datas),
  };
}

export function resumosPorTema(): { tema: (typeof TEMAS)[number]; itens: Resumo[] }[] {
  const todos = paginas().map((p) => resumo(p));
  return TEMAS.map((tema) => ({ tema, itens: todos.filter((r) => r.tema === tema.id) })).filter((g) => g.itens.length);
}

// --- Europa, pirâmide e publicações -------------------------------------------------

export interface IndicadorEuropeu {
  slug: string;
  nome: string;
  tema: string;
  unidade: string;
  casas: number;
  freq: Frequencia;
  polaridade: Polaridade;
  periodo: string;
  paises: { codigo: string; nome: string; valor: number }[];
  /** Países sem valor publicado para este período. */
  semValor: string[];
  /** O valor de Portugal é o da série harmonizada do Eurostat, e não o da fonte nacional da página. */
  ptHarmonizado: boolean;
  /** Países comparados: os da União Europeia ou só os da Zona Euro (sem média da UE). */
  ambito: "UE" | "Zona Euro";
  /** A média de referência (da UE ou, na falta dela, da Zona Euro), se existir. */
  referencia: { codigo: string; nome: string; valor: number } | null;
  /** Entidade que publica a comparação (ex.: Eurostat, BCE). */
  fonte: string;
  /** A comparação está numa vista da página (0: no gráfico principal), ex.: o salário médio «Na Europa». */
  vista: number;
  /** A que se refere a percentagem, quando a unidade é só «%» (ver lib/medidasEuropa.ts). */
  medida: string | null;
}

let cacheEuropa: IndicadorEuropeu[] | null = null;
/** Todos os períodos de cada país, por indicador (para as vistas ao longo do tempo da página Europa). */
const mapasEuropa = new Map<string, { codigos: string[]; mapas: Map<string, number>[]; periodo: string }>();

export interface HistoriaEuropeia { periodos: string[]; paises: Record<string, (number | null)[]> }
/**
 * O indicador europeu ano a ano, para trás a partir do período mais recente («2026-10», «2025-10», «2024-10»…): o mesmo mês ou
 * trimestre em todos os anos, para as comparações não apanharem a época do ano. Entram os anos com valor de Portugal e de pelo menos
 * metade dos países.
 */
export function historiaEuropeia(slug: string): HistoriaEuropeia | null {
  indicadoresEuropeus();
  const h = mapasEuropa.get(slug);
  if (!h) return null;
  const pt = h.codigos.indexOf("PT");
  const periodos: string[] = [];
  for (let ano = Number(h.periodo.slice(0, 4)), falhas = 0; ano >= 1960 && falhas < 6; ano--) {
    const p = `${ano}${h.periodo.slice(4)}`;
    if (h.mapas[pt].has(p) && h.mapas.filter((m) => m.has(p)).length >= h.mapas.length / 2) { periodos.unshift(p); falhas = 0; } else falhas++;
  }
  return periodos.length ? { periodos, paises: Object.fromEntries(h.codigos.map((c, i) => [c, periodos.map((p) => h.mapas[i].get(p) ?? null)])) } : null;
}

export function europeuDe(slug: string): IndicadorEuropeu | null {
  return indicadoresEuropeus().find((i) => i.slug === slug) ?? null;
}

/** Todas as comparações europeias de uma página: a do gráfico principal e as das vistas que a têm. */
export function europeusDe(slug: string): IndicadorEuropeu[] {
  const p = paginas().find((x) => x.slug === slug);
  if (!p) return [];
  return candidatosEuropa(p).map((c) => europeuDoCandidato(p, c)).filter((x): x is IndicadorEuropeu => x !== null);
}

// Países da UE que não usam o euro: se algum aparece, a comparação é com a União Europeia
// (mesmo sem a média da UE na série, como nos indicadores em % da média da UE).
const FORA_DO_EURO = new Set(["CZ", "DK", "HU", "PL", "RO", "SE"]);

function candidatosEuropa(p: Pagina): { f: Ficheiro; vista: number }[] {
  // A comparação europeia pode estar no gráfico principal ou numa vista (ex.: o salário médio
  // nacional compara-se com a Europa na vista «Na Europa», com a série do Eurostat).
  const candidatos = [{ f: p.ficheiro, vista: 0 }];
  (p.ficheiro.vistas ?? []).forEach((v, i) => { const o = lerSerie(v.serie); if (o) candidatos.push({ f: o, vista: i + 1 }); });
  return candidatos.filter((c) => (c.f.grupos_comparacao ?? []).some((x) => /europa/i.test(x.titulo)));
}

export function indicadoresEuropeus(): IndicadorEuropeu[] {
  verificarDados();
  if (cacheEuropa) return cacheEuropa;
  const res: IndicadorEuropeu[] = [];
  for (const p of paginas()) {
    // Na página da Europa, cada indicador entra com a primeira comparação que tem
    for (const c of candidatosEuropa(p)) {
      const ind = europeuDoCandidato(p, c, true);
      if (ind) { res.push(ind); break; }
    }
  }
  cacheEuropa = res;
  return res;
}

// --- PIB per capita e desigualdade (página Europa) ----------------------------------------------

export interface PontoDispersao { codigo: string; nome: string; pib: number; topo: number }
/** A média da UE em cada ano; "estimada" quando o Eurostat só a publica como estimativa. */
export interface MediaDispersao { pib: number; topo: number; pibEstimada: boolean; topoEstimada: boolean }
export interface AnoDispersao { ano: string; pontos: PontoDispersao[]; ue: MediaDispersao; semValor: string[] }
export interface DispersaoEuropa { anos: AnoDispersao[]; slugPib: string; slugTopo: string }

/** Os valores de cada país numa série do Eurostat e nas suas variantes, por código (PT, EU27_2020, BE...). */
function valoresPorPais(idPrincipal: string): Map<string, { nome: string; v: Map<string, number>; est: Set<string> }> {
  const res = new Map<string, { nome: string; v: Map<string, number>; est: Set<string> }>();
  const f = lerSerie(idPrincipal);
  if (!f) return res;
  const mapa = (x: Ficheiro) => new Map(x.observacoes.filter((o) => o.valor !== null).map((o) => [o.periodo, o.valor as number]));
  const est = (x: Ficheiro) => new Set(x.observacoes.filter((o) => o.estimativa).map((o) => o.periodo));
  res.set("PT", { nome: "Portugal", v: mapa(f), est: est(f) });
  for (const id of (f.grupos_comparacao ?? []).find((g) => /europa/i.test(g.titulo))?.ids ?? []) {
    const c = id.split(".").pop()!.toUpperCase();
    if (/^EA/.test(c)) continue;
    const s = lerSerie(id);
    if (s) res.set(c, { nome: s.rotulo ?? c, v: mapa(s), est: est(s) });
  }
  return res;
}

/**
 * Cada Estado-membro com o PIB per capita em € PPC e a parte do rendimento dos 10 % mais ricos,
 * no mesmo ano, tal como o Eurostat os publica (nada é calculado). Entram os anos com valor de
 * Portugal, da média da UE e de pelo menos 85 % dos outros países nas duas séries. A média da UE
 * da parte dos 10 % mais ricos só existe desde 2010, e de 2014 a 2018 é uma estimativa do
 * Eurostat (aceite só para esta média e assinalada no gráfico).
 */
export function dispersaoRiquezaDesigualdade(): DispersaoEuropa | null {
  verificarDados();
  const pib = valoresPorPais("pt.europa.pib-per-capita-pps");
  const topo = valoresPorPais("pt.rendimentos.quota-10-mais-ricos");
  const paises = [...pib.keys()].filter((c) => topo.has(c) && c !== "EU27_2020");
  if (!paises.includes("PT") || !pib.has("EU27_2020") || !topo.has("EU27_2020")) return null;
  const minimo = Math.ceil((paises.length - 1) * 0.85);
  const anos = [...pib.get("PT")!.v.keys()].sort().flatMap((ano): AnoDispersao[] => {
    const tem = (c: string) => pib.get(c)!.v.has(ano) && topo.get(c)!.v.has(ano);
    if (!tem("PT") || !tem("EU27_2020")) return [];
    const com = paises.filter(tem);
    if (com.length - 1 < minimo) return [];
    return [{
      ano,
      pontos: com.map((c) => ({ codigo: c, nome: pib.get(c)!.nome, pib: pib.get(c)!.v.get(ano)!, topo: topo.get(c)!.v.get(ano)! })),
      ue: {
        pib: pib.get("EU27_2020")!.v.get(ano)!, topo: topo.get("EU27_2020")!.v.get(ano)!,
        pibEstimada: pib.get("EU27_2020")!.est.has(ano), topoEstimada: topo.get("EU27_2020")!.est.has(ano),
      },
      semValor: paises.filter((c) => !tem(c)).map((c) => pib.get(c)!.nome),
    }];
  });
  if (!anos.length) return null;
  const slug = (id: string) => paginas().find((p) => p.ficheiro.id === id || (p.ficheiro.vistas ?? []).some((v) => v.serie === id));
  const sp = slug("pt.europa.pib-per-capita-pps");
  const st = slug("pt.rendimentos.quota-10-mais-ricos");
  const vista = (p: Pagina | undefined, id: string) => {
    const k = (p?.ficheiro.vistas ?? []).findIndex((v) => v.serie === id);
    return p ? `${p.slug}${k >= 0 ? `?vista=${k + 1}` : ""}` : "";
  };
  return { anos, slugPib: vista(sp, "pt.europa.pib-per-capita-pps"), slugTopo: vista(st, "pt.rendimentos.quota-10-mais-ricos") };
}

function europeuDoCandidato(p: Pagina, escolhido: { f: Ficheiro; vista: number }, guardar = false): IndicadorEuropeu | null {
  {
    const fc = escolhido.f;
    const g = (fc.grupos_comparacao ?? []).find((x) => /europa/i.test(x.titulo))!;
    const series = g.ids.map((id) => lerSerie(id)).filter(temValores).map((s) => paraCliente(s, undefined, false));
    // Para comparar, Portugal tem de vir da mesma fonte que os outros países quando possível.
    const ptMesmaFonte = g.ids.map((id) => lerSerie(id)).find((s) => s && s.id.endsWith(".pt"));
    const harmonizada = ptMesmaFonte && temValores(ptMesmaFonte) ? ptMesmaFonte : null;
    const usaHarmonizada = harmonizada !== null;
    const pt = paraCliente(harmonizada ?? fc, undefined, false);
    if (pt.freq !== series[0]?.freq) return null;
    const todas = [{ codigo: "PT", nome: "Portugal", s: pt }, ...series.filter((s) => !s.id.endsWith(".pt")).map((s) => ({ codigo: s.id.split(".").pop()!.toUpperCase(), nome: s.rotulo, s }))];
    const mapas = todas.map((x) => new Map(x.s.pontos.filter((q) => q[1] !== null).map((q) => [q[0], q[1] as number])));
    // Período mais recente em que Portugal e quase todos os outros têm valor (há países
    // que publicam mais tarde: esses ficam de fora e diz-se quais)
    const periodos = [...mapas[0].keys()].sort().reverse();
    const minimo = Math.max(1, Math.ceil((mapas.length - 1) * 0.85));
    const periodo = periodos.find((per) => mapas.slice(1).filter((m) => m.has(per)).length >= minimo);
    if (!periodo) return null;
    if (guardar) mapasEuropa.set(p.slug, { codigos: todas.map((x) => x.codigo), mapas, periodo });
    const semValor = todas.filter((_, i) => !mapas[i].has(periodo)).map((x) => x.nome);
    const paises = todas.filter((_, i) => mapas[i].has(periodo)).map((x) => ({ codigo: x.codigo, nome: x.nome, valor: mapas[todas.indexOf(x)].get(periodo) as number }));
    const mediaUE = paises.find((x) => x.codigo === "EU27_2020");
    const mediaZE = paises.find((x) => /^EA/.test(x.codigo));
    const daUE = paises.some((x) => FORA_DO_EURO.has(x.codigo));
    return {
      slug: p.slug,
      nome: fc.nome,
      tema: p.ficheiro.tema,
      unidade: pt.unidade,
      casas: pt.casas,
      freq: pt.freq,
      polaridade: fc.polaridade,
      periodo,
      paises,
      semValor,
      ptHarmonizado:
        (usaHarmonizada && p.ficheiro.fonte.entidade !== "Eurostat") ||
        (escolhido.vista > 0 && fc.fonte.entidade === "Eurostat" && p.ficheiro.fonte.entidade !== "Eurostat"),
      ambito: daUE || mediaUE ? "UE" : "Zona Euro",
      referencia: daUE || mediaUE ? mediaUE ?? null : mediaZE ?? null,
      fonte: series[0]?.fonte.entidade ?? fc.fonte.entidade,
      vista: escolhido.vista,
      medida: medidaEuropa(p.slug, escolhido.vista),
    };
  }
}

function medidaEuropa(slug: string, vista: number): string | null {
  // A medida do gráfico principal está na chave do indicador; a de uma vista, em «indicador#n»
  const m = vista === 0 ? MEDIDA_EUROPA[slug] : MEDIDA_EUROPA[`${slug}#${vista}`];
  return m ? semQuebraNoHifen(m) : null;
}

export interface Piramide {
  grupos: string[];
  anos: string[];
  homens: number[][]; // [ano][grupo]
  mulheres: number[][];
}

export function piramide(): Piramide | null {
  const grupos = ["11", "12", "21", "22", "31", "32", "41", "42", "51", "52", "61", "62", "71", "72", "81", "82", "91", "92"];
  const h = grupos.map((g) => lerSerie(`pt.populacao.idades.h.${g}`));
  const m = grupos.map((g) => lerSerie(`pt.populacao.idades.m.${g}`));
  if (h.some((x) => !temValores(x)) || m.some((x) => !temValores(x))) return null;
  const anos = (h[0] as Ficheiro).observacoes.filter((o) => o.valor !== null).map((o) => o.periodo);
  const valor = (f: Ficheiro | null, ano: string) => f?.observacoes.find((o) => o.periodo === ano)?.valor ?? 0;
  return {
    grupos: h.map((f) => (f as Ficheiro).rotulo ?? ""),
    anos,
    homens: anos.map((a) => h.map((f) => valor(f, a))),
    mulheres: anos.map((a) => m.map((f) => valor(f, a))),
  };
}

export interface Publicacao {
  data: string;
  slug: string;
  nome: string;
  tema: string;
  fonte: string;
  periodo: string;
  freq: Frequencia;
  /** Sem período novo: a fonte reviu valores já publicados. */
  revisto: boolean;
}

/** O dia (AAAA-MM-DD) de um instante, na hora de Lisboa. */
const diaLisboa = (s: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date(s));

/**
 * As atualizações mais recentes: o dia em que os valores de Portugal mudaram no site (um período
 * novo, ou valores que a fonte reviu), com a mesma regra da página Hoje («O que as fontes publicaram
 * hoje», em lib/hoje.ts). Não serve a data de atualização que a fonte indica: o Eurostat, por
 * exemplo, atualiza um conjunto de dados quando chegam valores de outros países, sem nada de novo
 * para Portugal.
 */
export function publicacoesRecentes(n = 10): Publicacao[] {
  const lista: Publicacao[] = [];
  for (const p of paginas()) {
    // Os indicadores diários (câmbio do euro, taxa de juro do BCE) mudam todos os dias úteis e
    // ficariam sempre no topo da lista, a tapar as publicações que são mesmo novidade.
    if (p.ficheiro.frequencia === "diaria") continue;
    const mudou = p.ficheiro.datas.recolhido_em;
    const ult = p.ficheiro.datas.ultimo_periodo;
    if (!mudou || !ult || soEntrouNoSite(p.ficheiro.datas)) continue;
    const data = diaLisboa(mudou);
    const ultima = p.ficheiro.observacoes.filter((o) => o.valor !== null).at(-1) as { visto_pela_1a_vez?: string | null } | undefined;
    const novo = !!ultima?.visto_pela_1a_vez && diaLisboa(ultima.visto_pela_1a_vez) === data;
    lista.push({ data, slug: p.slug, nome: p.ficheiro.nome, tema: p.ficheiro.tema, fonte: p.ficheiro.fonte.entidade, periodo: ult, freq: p.ficheiro.frequencia, revisto: !novo });
  }
  return lista.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : a.nome.localeCompare(b.nome))).slice(0, n);
}

/** O indicador anterior e o seguinte na ordem dos temas (o último de um tema liga ao primeiro do seguinte). */
export function vizinhos(slug: string): { anterior: Pagina; seguinte: Pagina } | null {
  const ordem = new Map(TEMAS.map((t, k) => [t.id, k]));
  const lista = [...paginas()].sort((a, b) => (ordem.get(a.ficheiro.tema) ?? 99) - (ordem.get(b.ficheiro.tema) ?? 99));
  const i = lista.findIndex((p) => p.slug === slug);
  if (i < 0 || lista.length < 3) return null;
  return { anterior: lista[(i - 1 + lista.length) % lista.length], seguinte: lista[(i + 1) % lista.length] };
}

/** Data da recolha mais recente (para "dados atualizados a…"). */
export function ultimaRecolha(): string | null {
  let max: string | null = null;
  for (const l of lerEstado()) {
    const v = l.datas?.ultima_verificacao;
    if (v && (!max || v > max)) max = v;
  }
  return max;
}

// --- Números do próprio site (página Sobre) ---------------------------------------------------------

/** As fontes dos indicadores (lib/fontesOficiais.ts); "INE / APA" e semelhantes contam como INE, que os difunde. */
export const FONTES_DO_SITE: { id: string; nome: string; resumo: string }[] = FONTES_DOS_INDICADORES.map((f) => ({ id: f.id, nome: f.nome, resumo: f.texto }));

export interface NumerosSite {
  indicadores: number;
  /** Séries guardadas, incluindo as dos outros países e as vistas alternativas. */
  series: number;
  /** Valores oficiais guardados em todas as séries. */
  valores: number;
  /** Ano do valor mais antigo entre as séries principais dos indicadores, e o indicador que o tem. */
  desde: string | null;
  desdeIndicador: { slug: string; nome: string } | null;
  porFonte: { id: string; nome: string; resumo: string; n: number }[];
  porTema: Record<string, number>;
  /** Indicadores que só aparecem em páginas de comparação (ex.: os do Banco Mundial em Portugal no mundo). */
  comparacao?: { fonte: string; n: number; href: string; pagina: string }[];
}

export function numerosDoSite(): NumerosSite {
  const lista = paginas();
  let series = 0;
  let valores = 0;
  for (const l of lerEstado()) {
    const f = lerSerie(l.id);
    if (!f) continue;
    series++;
    for (const o of f.observacoes) if (o.valor !== null) valores++;
  }
  let desde: string | null = null;
  let desdeIndicador: NumerosSite["desdeIndicador"] = null;
  const contaFonte = new Map<string, number>();
  const porTema: Record<string, number> = {};
  for (const { slug, ficheiro: f } of lista) {
    const ano = f.observacoes.find((o) => o.valor !== null)?.periodo.slice(0, 4) ?? null;
    if (ano && (!desde || ano < desde)) {
      desde = ano;
      desdeIndicador = { slug, nome: f.nome };
    }
    const base = f.fonte.entidade.split("/")[0].trim();
    contaFonte.set(base, (contaFonte.get(base) ?? 0) + 1);
    porTema[f.tema] = (porTema[f.tema] ?? 0) + 1;
  }
  const porFonte = FONTES_DO_SITE.map((x) => ({ ...x, n: contaFonte.get(x.id) ?? 0 }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  return { indicadores: lista.length, series, valores, desde, desdeIndicador, porFonte, porTema };
}

/** Os últimos valores de uma série, os suficientes para a variação (listas com valores em tempo real; ver components/NumerosVivos.tsx). */
export function serieMinima(s: SerieCliente): SerieCliente {
  // A variação face ao ano anterior precisa de um ano de valores; face ao período anterior bastam os
  // últimos (nas séries diárias, isto tira centenas de valores de cada ladrilho da página).
  const n = s.comparacao === "ano_anterior" ? POR_ANO[s.freq] + 2 : Math.min(POR_ANO[s.freq] + 2, 14);
  return { ...s, frequencias: {}, pontos: s.pontos.slice(-n), quebras: s.quebras.filter((q) => s.pontos.length <= n || q >= s.pontos[s.pontos.length - n][0]) };
}

/** A curva de rendimentos da Zona Euro (BCE) em três dias: o mais recente, cerca de um mês antes e cerca de
 * um ano antes (o último dia com valores em cada data). Só valores publicados, sem cálculos. */
export interface CurvaDia { data: string; valores: (number | null)[] }
export const PRAZOS_CURVA: { sufixo: string; rotulo: string }[] = [
  { sufixo: "3m", rotulo: "3 meses" }, { sufixo: "1a", rotulo: "1 ano" }, { sufixo: "2a", rotulo: "2 anos" },
  { sufixo: "5a", rotulo: "5 anos" }, { sufixo: "", rotulo: "10 anos" }, { sufixo: "20a", rotulo: "20 anos" }, { sufixo: "30a", rotulo: "30 anos" },
];
export function curvaRendimentos(): { dias: CurvaDia[]; prazos: string[] } | null {
  const base = "mercados.curva-rendimentos";
  const series = PRAZOS_CURVA.map((p) => lerSerie(p.sufixo ? `${base}.${p.sufixo}` : base));
  if (series.some((s) => !temValores(s))) return null;
  const mapas = series.map((s) => new Map((s as Ficheiro).observacoes.filter((o) => o.valor !== null).map((o) => [o.periodo, o.valor as number])));
  const datas = [...mapas[4].keys()].sort();
  if (!datas.length) return null;
  const ultima = datas[datas.length - 1];
  const antes = (dias: number) => {
    const alvo = new Date(`${ultima}T12:00:00Z`);
    alvo.setUTCDate(alvo.getUTCDate() - dias);
    const iso = alvo.toISOString().slice(0, 10);
    return [...datas].reverse().find((d) => d <= iso) ?? null;
  };
  const escolhidas = [ultima, antes(30), antes(365)].filter((d): d is string => d !== null);
  return {
    prazos: PRAZOS_CURVA.map((p) => p.rotulo),
    dias: escolhidas.map((d) => ({ data: d, valores: mapas.map((m) => m.get(d) ?? null) })),
  };
}
