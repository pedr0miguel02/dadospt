/**
 * Base de dados do INE no browser: catálogo de todos os indicadores e valores pedidos ao INE na
 * hora, por quem visita a página.
 *
 * Os pedidos vão pelo próprio domínio (/fonte/ine/..., que a Vercel passa à função api/ine.mjs; a
 * CDN guarda cada resposta 10 minutos e serve-a até uma hora enquanto a renova). Se o INE demorar,
 * a página mostra entretanto a cópia guardada pelo site (data/ine, renovada todos os dias por
 * pipeline/pipeline/resumos_ine.py) e troca-a pela resposta do INE quando chega.
 * A API do INE (ver também pipeline/pipeline/adapters/ine.py):
 *
 * - metadados: pindicaMeta.jsp?varcd=<código>&lang=PT — nome, unidade, casas decimais, notas e
 *   as dimensões com todas as categorias (a 1.ª é sempre o período, a 2.ª o território);
 * - valores: pindica.jsp?op=2&varcd=<código>&lang=PT&Dim1=…&Dim2=… — sem Dim1 só vem o último
 *   período, por isso pedem-se os períodos em lotes (listas longas dão erro no INE);
 * - os erros chegam com HTTP 200 e "Sucesso": {"Falso": [{"Msg": …}]}.
 */
import { podeTerValorNovo } from "./ritmoIne";
import correcoes from "./ine-correcoes.json";
import type { Frequencia, Polaridade, Ponto, SerieCliente } from "./tipos";

// ---------------------------------------------------------------------------------------------
// Catálogo (gerado pelo pipeline: catalogo/ine-indicadores.json; servido em /dados/catalogo.json)

/** [código, título, subtema, periodicidade, nível geográfico, último período, última atualização, fonte, dimensões] */
export type EntradaCatalogo = [string, string, number, number, number, string, string, number, string];

export interface CatalogoINE {
  fonte: string;
  extraido_em: string;
  subtemas: [string, string][];
  periodicidades: string[];
  niveis: string[];
  fontes: string[];
  indicadores: EntradaCatalogo[];
  /** Tema do site de cada subtema (pela mesma ordem de `subtemas`; null: nenhum). */
  temasSite?: (string | null)[];
  /** Indicadores com o mesmo nome de uma página do site (ou com uma versão já nela): chave do nome → [slug, nome]. */
  gruposNoSite?: Record<string, [string, string]>;
  /** Tema do site dos indicadores que o INE não classifica em nenhum tema: código → tema. */
  temasCodigo?: Record<string, string>;
  /** Indicadores do INE que já têm página no site: código → [slug, nome]. */
  noSite?: Record<string, [string, string]>;
  /** Indicadores do Eurostat sem página própria, um por grupo (ver lib/catalogoEurostat.ts). */
  eurostat?: { c: string; t: string; tema: string; s: string; p: string }[];
  /** Indicadores do Banco de Portugal sem página própria, um por grupo (ver lib/catalogoBPortugal.ts). */
  bportugal?: { c: string; t: string; tema: string; s: string; p: string }[];
  /** O que é cada indicador sem página própria (pelo código da versão das listas). */
  explicacoes?: Record<string, string>;
  /** Indicadores de outras fontes sem página própria (BCE, CE, SNS, OCDE, Banco Mundial). */
  outras?: { c: string; t: string; tema: string; s: string; p: string }[];
}

/** Tema do site de um indicador do catálogo (null: nenhum). */
export function temaSiteDe(c: CatalogoINE, i: EntradaCatalogo): string | null {
  return c.temasCodigo?.[i[0]] ?? c.temasSite?.[i[2]] ?? null;
}

export const URL_CATALOGO = "/dados/catalogo.json";

let pedidoCatalogo: Promise<CatalogoINE> | null = null;
export function carregarCatalogo(): Promise<CatalogoINE> {
  pedidoCatalogo ??= fetch(URL_CATALOGO)
    .then((r) => (r.ok ? (r.json() as Promise<CatalogoINE>) : Promise.reject(new Error(`HTTP ${r.status}`))))
    .catch((e) => {
      pedidoCatalogo = null;
      throw e;
    });
  return pedidoCatalogo;
}

export const urlIndicador = (codigo: string) => `/indicadores/ver?c=${codigo}`;
export const urlNoINE = (codigo: string) => `https://www.ine.pt/xurl/indx/${codigo}`;
export const urlMetainformacao = (codigo: string) => `https://www.ine.pt/xurl/metax/${codigo}`;

const MESES = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

/** Código de período do INE, como vem no catálogo, em texto curto ("S3A202610" → "out. 2026"). */
export function rotuloCodigoPeriodo(codigo: string): string {
  let m: RegExpExecArray | null;
  if ((m = /^S7A(\d{4})$/.exec(codigo))) return m[1];
  if ((m = /^S3A(\d{4})(\d{2})$/.exec(codigo))) return `${MESES[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
  if ((m = /^S5A(\d{4})([1-4])$/.exec(codigo))) return `${m[2]}.º trim. ${m[1]}`;
  if ((m = /^S6A(\d{4})([12])$/.exec(codigo))) return `${m[2]}.º sem. ${m[1]}`;
  if ((m = /^S18A(\d{4})(\d{2})$/.exec(codigo))) return `até ${MESES[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
  if ((m = /^S13A(\d{4})(\d{2})(\d{2})$/.exec(codigo))) return `${Number(m[3])} ${MESES[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
  if ((m = /^1A(\d{4})(\d{2})/.exec(codigo))) return `semana ${Number(m[2])} de ${m[1]}`;
  if ((m = /^(?:S1[126]A|S11A|10A)(\d{4})(\d{4})$/.exec(codigo))) return `${m[1]}–${m[2]}`;
  if ((m = /(\d{4})/.exec(codigo))) return m[1];
  return codigo;
}

/** Ano do último período (para ordenar e filtrar por "dados recentes"). */
export function anoDoCodigo(codigo: string): number {
  const anos = [...codigo.matchAll(/(?:19|20|21)\d{2}/g)].map((m) => Number(m[0]));
  return anos.length ? Math.max(...anos.filter((a) => a <= 2100)) : 0;
}

// ---------------------------------------------------------------------------------------------
// Pedidos ao INE

export class ErroINE extends Error {
  /** true: o INE respondeu, mas recusou o pedido (código errado, seleção grande demais). */
  constructor(mensagem: string, readonly recusado = false) {
    super(mensagem);
  }
}

/** O pedido vai pelo próprio domínio (a Vercel reencaminha para o INE; ver vercel.json). */
const VIAS = {
  metadados: "/fonte/ine/metadados",
  valores: "/fonte/ine/valores",
} as const;

/** Avarias passageiras do lado do INE (o pipeline vê-as às vezes): vale a pena repetir. */
const SINAIS_AVARIA = ["jdbc", "conexao", "connection", "timeout"];
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Segundos à espera de uma resposta do INE antes de desistir (o INE às vezes leva minutos). */
const TEMPO_LIMITE = 20;

class SemResposta extends Error {}

const cache = new Map<string, Promise<Record<string, unknown>>>();

async function obterJSON(url: string, sinal?: AbortSignal): Promise<unknown> {
  // Desiste ao fim de TEMPO_LIMITE segundos, ou quando quem pediu desiste (mudou de escolha)
  const ac = new AbortController();
  const relogio = setTimeout(() => ac.abort(new SemResposta()), TEMPO_LIMITE * 1000);
  const parar = () => ac.abort(sinal?.reason);
  sinal?.addEventListener("abort", parar);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { Accept: "application/json" } });
    if (!r.ok) throw new ErroINE(`HTTP ${r.status}`);
    const texto = await r.text();
    if (!texto.trim()) throw new ErroINE("resposta vazia");
    try {
      return JSON.parse(texto);
    } catch {
      throw new ErroINE("o INE não devolveu dados");
    }
  } catch (e) {
    if (ac.signal.reason instanceof SemResposta) throw new ErroINE("o INE não respondeu a tempo");
    throw e;
  } finally {
    clearTimeout(relogio);
    sinal?.removeEventListener("abort", parar);
  }
}

function primeiroObjeto(doc: unknown): Record<string, unknown> {
  const o = Array.isArray(doc) ? doc[0] : doc;
  if (!o || typeof o !== "object") throw new ErroINE("resposta do INE vazia");
  const indicador = o as Record<string, unknown>;
  const sucesso = indicador.Sucesso as Record<string, { Msg?: string }[]> | undefined;
  if (sucesso && "Falso" in sucesso) {
    const msg = String(sucesso.Falso?.[0]?.Msg ?? "pedido recusado");
    const avaria = SINAIS_AVARIA.some((s) => msg.toLowerCase().includes(s));
    throw new ErroINE(msg, !avaria);
  }
  return indicador;
}

/** Espera pela promessa, mas desiste quando quem pediu desiste (sem cancelar o pedido partilhado). */
function esperarCom<T>(p: Promise<T>, sinal?: AbortSignal): Promise<T> {
  if (!sinal) return p;
  if (sinal.aborted) return Promise.reject(sinal.reason ?? new DOMException("Pedido cancelado", "AbortError"));
  return new Promise<T>((resolver, rejeitar) => {
    const desistir = () => rejeitar(sinal.reason ?? new DOMException("Pedido cancelado", "AbortError"));
    sinal.addEventListener("abort", desistir, { once: true });
    p.then(
      (v) => { sinal.removeEventListener("abort", desistir); resolver(v); },
      (e) => { sinal.removeEventListener("abort", desistir); rejeitar(e); },
    );
  });
}

/**
 * Um pedido à API do INE, com uma nova tentativa nas avarias passageiras (não quando o INE não
 * responde a tempo: seriam mais 20 segundos à espera). O mesmo pedido feito por duas partes da
 * página (ou depois de mudar de escolha e voltar) é um só; quem desiste deixa de esperar por ele,
 * mas não o cancela para os outros.
 */
async function pedir(tipo: keyof typeof VIAS, params: Record<string, string>, sinal?: AbortSignal): Promise<Record<string, unknown>> {
  const qs = new URLSearchParams(params).toString();
  const chave = `${tipo}?${qs}`;
  let p = cache.get(chave);
  if (!p) {
    p = (async () => {
      let ultimo: unknown = null;
      for (const tentativa of [0, 1]) {
        if (tentativa) await esperar(2000);
        try {
          return primeiroObjeto(await obterJSON(`${VIAS[tipo]}?${qs}`));
        } catch (e) {
          ultimo = e;
          // Recusas, tempo esgotado e "espere" do INE (a função já tentou de novo): não se insiste
          if (e instanceof ErroINE && (e.recusado || e.message.includes("a tempo") || /HTTP (429|503|504)/.test(e.message))) throw e;
        }
      }
      throw ultimo instanceof Error ? ultimo : new ErroINE("o INE não respondeu");
    })();
    cache.set(chave, p);
    p.catch(() => cache.delete(chave));
  }
  return esperarCom(p, sinal);
}

/** Pedido à API de valores do INE com os parâmetros dados (as ligações "url_valor" dos indicadores do site). */
export function pedirValoresINE(params: Record<string, string>, sinal?: AbortSignal): Promise<Record<string, unknown>> {
  return pedir("valores", params, sinal);
}

// ---------------------------------------------------------------------------------------------
// Metadados

export interface Categoria {
  cod: string;
  nome: string;
  ordem: number;
  nivel: number;
}

export interface Dimensao {
  num: number;
  nome: string;
  nota: string | null;
  categorias: Categoria[];
}

export interface MetaINE {
  codigo: string;
  /** Nome completo do INE ("Taxa … por Sexo e Grupo etário; Anual - INE, Inquérito …"). */
  nomeCompleto: string;
  /** Só o que se mede, sem as dimensões, a periodicidade e a fonte. */
  titulo: string;
  periodicidade: string;
  fonte: string;
  unidadeINE: string;
  /** Unidade em texto do site (ver unidadeDoSite). */
  unidade: string;
  casas: number;
  nota: string | null;
  atualizado: string | null;
  /** A 1.ª dimensão é o período; a 2.ª, quase sempre, o território. */
  dims: Dimensao[];
}

/** Texto das notas do INE sem HTML (vêm com <br> e, às vezes, outras marcas). */
export function semHTML(t: string | null | undefined): string | null {
  if (!t) return null;
  const s = t
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
  return s || null;
}

/** "Sexo, Idade e Filiação" (como o INE escreve a lista de dimensões no nome do indicador). */
function listaPT(itens: string[]): string {
  return itens.length <= 1 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * Unidade do INE ("Percentagem (%)", "Euro (€)", "Número (N.º)", com a potência de 10) na forma
 * que o resto do site usa nos gráficos ("%", "euros", "milhões de euros", "").
 */
export function unidadeDoSite(unidadeINE: string, potencia: number, codigo?: string): string {
  const correcao = codigo ? correcaoINE(codigo) : undefined;
  if (correcao?.unidade) return correcao.unidade;
  const simbolo = (/\(([^()]*)\)\s*$/.exec(unidadeINE)?.[1] ?? unidadeINE).trim().replace(/\/ /g, "/").replace(/\.$/, "");
  if (simbolo === "%" || simbolo === "‰") return simbolo; // a escala dos milhares numa percentagem é um engano dos metadados do INE
  const p = correcao?.potencia ?? potencia, escala = p === 3 ? "milhares" : p === 6 ? "milhões" : p === 9 ? "mil milhões" : "";
  if (simbolo === "N.º" || simbolo === "-" || simbolo === "") return escala;
  const [cima, baixo] = simbolo.split("/"), nome = UNIDADES[cima] ?? cima;
  const extenso = baixo === undefined ? nome : `${nome} por ${POR[baixo] ?? baixo}`.trim();
  return escala ? `${escala} de ${extenso}` : extenso;
}
/** As abreviaturas do INE por extenso. Têm de ser iguais às de pipeline/pipeline/mapas_ine.py. */
const UNIDADES: Record<string, string> = { "€": "euros", Ano: "anos", Dia: "dias", h: "horas", min: "minutos", t: "toneladas", pp: "pontos percentuais", "1000 t": "milhares de toneladas", "Nm³": "m³ normais", Kg: "kg", "N.º": "" };
const POR: Record<string, string> = { hab: "habitante", cons: "consumidor", "€": "euro", "N.º": "beneficiário", ETC: "trabalhador a tempo completo" };

/** Indicadores em que o INE indica uma unidade ou uma escala que não corresponde aos valores (lib/ine-correcoes.json, também usado pelo pipeline). */
export function correcaoINE(codigo: string): { potencia?: number; unidade?: string; porque: string } | undefined {
  return (correcoes as Record<string, { potencia?: number; unidade?: string; porque: string }>)[codigo];
}

export async function lerMetadados(codigo: string, sinal?: AbortSignal): Promise<MetaINE> {
  return metaDaResposta(codigo, await pedir("metadados", { varcd: codigo, lang: "PT" }, sinal));
}

/** «HM», «H» e «M», como o INE abrevia o sexo, por extenso, e o 2.º quartil pelo nome por que é conhecido. */
export const nomeCategoriaINE = (n: string) => (n === "HM" ? "Total" : n === "H" ? "Homens" : n === "M" ? "Mulheres" : n === "2.º quartil" ? "Mediana (2.º quartil)" : n);

/** Metadados a partir da resposta do INE (pindicaMeta.jsp), pedida agora ou guardada pelo pipeline. */
export function metaDaResposta(codigo: string, o: Record<string, unknown>): MetaINE {
  const dimsObj = (o.Dimensoes ?? {}) as { Descricao_Dim?: Record<string, string>[]; Categoria_Dim?: Record<string, Record<string, string>[]>[] };
  const descricoes = new Map<number, { nome: string; bruto: string; nota: string | null }>();
  for (const d of dimsObj.Descricao_Dim ?? []) {
    const bruto = String(d.abrv ?? `Dimensão ${d.dim_num}`).trim();
    descricoes.set(Number(d.dim_num), { nome: nomeNUTS(bruto), bruto, nota: semHTML(d.nota_dsg) });
  }
  const porDim = new Map<number, Map<string, Categoria>>();
  for (const grupo of dimsObj.Categoria_Dim ?? []) {
    for (const [chave, lista] of Object.entries(grupo ?? {})) {
      // O INE às vezes escreve o código com pontos nos metadados («7112.1») e só aceita nos pedidos de
      // valores o código sem eles, que é o que vai no nome do grupo («Dim_Num3_71121»): usa-se esse.
      const doGrupo = /^Dim_Num\d+_(.+)$/.exec(chave)?.[1];
      for (const c of lista ?? []) {
        const num = Number(c.dim_num);
        const bruto = String(c.categ_cod ?? "").trim();
        const cod = doGrupo && doGrupo !== bruto && doGrupo === bruto.replace(/[.\s]/g, "") ? doGrupo : bruto;
        if (!num || !cod) continue;
        if (!porDim.has(num)) porDim.set(num, new Map());
        const m = porDim.get(num)!;
        if (!m.has(cod)) {
          m.set(cod, { cod, nome: nomeCategoriaINE(String(c.categ_dsg ?? cod).trim()), ordem: Number(c.categ_ord ?? 0) || 0, nivel: Number(c.categ_nivel ?? 1) || 1 });
        }
      }
    }
  }
  const nums = [...new Set([...descricoes.keys(), ...porDim.keys()])].sort((a, b) => a - b);
  const dims: Dimensao[] = nums.map((num) => ({
    num,
    nome: descricoes.get(num)?.nome ?? `Dimensão ${num}`,
    nota: descricoes.get(num)?.nota ?? null,
    categorias: [...(porDim.get(num)?.values() ?? [])].sort((a, b) => a.ordem - b.ordem || a.cod.localeCompare(b.cod)),
  }));
  if (!dims.length || dims[0].num !== 1 || !dims[0].categorias.length) throw new ErroINE("metadados do INE sem a lista de períodos");

  const nomeCompleto = String(o.IndicadorNome ?? "").trim();
  const [antes, ...depois] = nomeCompleto.split("; ");
  const sufixo = ` por ${listaPT(dims.slice(1).map((d) => descricoes.get(d.num)?.bruto ?? d.nome))}`;
  const titulo = dims.length > 1 && antes.endsWith(sufixo) ? antes.slice(0, -sufixo.length) : antes;
  const resto = depois.join("; ");
  const fonte = resto.includes(" - ") ? resto.slice(resto.indexOf(" - ") + 3) : "INE";
  const unidadeINE = String(o.UnidadeMedida ?? "").trim();
  const potencia = Number(o.Potencia10 ?? 0) || 0;
  return {
    codigo,
    nomeCompleto,
    titulo: titulo || nomeCompleto || `Indicador ${codigo}`,
    periodicidade: String(o.Periodic ?? "").trim(),
    fonte,
    unidadeINE,
    unidade: unidadeDoSite(unidadeINE, potencia, codigo),
    casas: Math.min(6, Math.max(0, Number(o.PrecisaoDecimal ?? 1) || 0)),
    nota: semHTML(o.Nota as string | undefined),
    atualizado: (String(o.DataUltimaAtualizacao ?? o.DataUltimoAtualizacao ?? "").trim() || null),
    dims,
  };
}

// ---------------------------------------------------------------------------------------------
// Valores

export interface LinhaINE {
  /** Código do período (Dim1). */
  periodo: string;
  /** Código da categoria escolhida em cada dimensão (2, 3, …). */
  cats: Record<number, string>;
  valor: number | null;
  /** O valor como o INE o escreve ("3,30"). */
  texto: string;
  /** Sinal convencional ("&" provisório, "x" não disponível, "§" pouco fiável, …) e a descrição. */
  sinal: string;
  sinalDesc: string;
}

/** Períodos por pedido: listas maiores fazem o INE recusar (o pipeline usa 200). */
const PERIODOS_POR_PEDIDO = 150;
/** Mais valores do que isto num só pedido ficam lentos para o leitor e pesados para o INE. */
export const MAX_VALORES_POR_PEDIDO = 30_000;

function numeroINE(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(",", ".");
  if (!s || !/^-?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/**
 * Valores para as escolhas dadas (por dimensão, uma ou várias categorias; uma dimensão sem
 * escolha leva todas) e para os períodos dados (por omissão, todos). Pedidos em lotes de
 * períodos, sempre nos mesmos cortes da lista completa, para a cópia de uma hora servir a todos.
 */
export async function lerValores(
  meta: MetaINE,
  escolhas: Record<number, string[]>,
  periodos?: string[],
  sinal?: AbortSignal,
  progresso?: (feitos: number, total: number) => void,
): Promise<LinhaINE[]> {
  const todos = meta.dims[0].categorias.map((c) => c.cod);
  const pedidos = periodos ?? todos;
  const lotes: string[][] = [];
  for (let i = 0; i < todos.length; i += PERIODOS_POR_PEDIDO) {
    const lote = todos.slice(i, i + PERIODOS_POR_PEDIDO).filter((p) => pedidos.includes(p));
    if (lote.length) lotes.push(periodos ? lote : todos.slice(i, i + PERIODOS_POR_PEDIDO));
  }
  const dimsParams: Record<string, string> = {};
  for (const d of meta.dims.slice(1)) {
    const e = escolhas[d.num];
    if (e?.length) dimsParams[`Dim${d.num}`] = e.join(",");
  }
  let feitos = 0;
  progresso?.(0, lotes.length);
  // Até três pedidos ao mesmo tempo (uma série mensal desde 1949 são sete lotes).
  const respostas: Record<string, unknown>[] = new Array(lotes.length);
  let proximo = 0;
  const trabalhador = async () => {
    while (proximo < lotes.length) {
      const i = proximo++;
      respostas[i] = await pedir("valores", { op: "2", varcd: meta.codigo, lang: "PT", Dim1: lotes[i].join(","), ...dimsParams }, sinal);
      progresso?.(++feitos, lotes.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, lotes.length) }, trabalhador));
  return linhasDasRespostas(meta, respostas);
}

/** As linhas de valores a partir das respostas do INE (pindica.jsp), pedidas agora ou guardadas pelo pipeline. */
export function linhasDasRespostas(meta: MetaINE, respostas: Record<string, unknown>[]): LinhaINE[] {
  const rotuloParaCodigo = new Map(meta.dims[0].categorias.map((c) => [c.nome, c.cod]));
  const linhas: LinhaINE[] = [];
  for (const o of respostas) {
    const dados = o.Dados as Record<string, Record<string, unknown>[]> | undefined;
    if (dados && typeof dados === "object") {
      for (const [rotulo, registos] of Object.entries(dados)) {
        const periodo = rotuloParaCodigo.get(rotulo.trim()) ?? rotulo.trim();
        for (const reg of registos ?? []) {
          const cats: Record<number, string> = {};
          for (const [k, v] of Object.entries(reg)) {
            if (k === "geocod") cats[2] = String(v);
            else {
              const m = /^dim_(\d+)$/.exec(k);
              if (m) cats[Number(m[1])] = String(v);
            }
          }
          const sinalConv = String(reg.sinal_conv ?? "").trim();
          linhas.push({
            periodo,
            cats,
            valor: numeroINE(reg.valor),
            texto: String(reg.ind_string ?? reg.valor ?? "").trim(),
            sinal: sinalConv,
            sinalDesc: String(reg.sinal_conv_desc ?? "").trim(),
          });
        }
      }
    }
  }
  return linhas;
}

// ---------------------------------------------------------------------------------------------
// Para os gráficos do site

const SINAIS_PROVISORIOS = new Set(["&", "Po", "Pe", "Pr"]);
const SINAIS_ESTIMATIVA = new Set(["e", "Es", "Est"]);

export function provisorio(l: LinhaINE): boolean {
  const d = l.sinalDesc.toLowerCase();
  return SINAIS_PROVISORIOS.has(l.sinal) || d.includes("provis") || d.includes("prelimin");
}
export function estimativa(l: LinhaINE): boolean {
  return SINAIS_ESTIMATIVA.has(l.sinal) || l.sinalDesc.toLowerCase().includes("estimad");
}

/**
 * Período do INE no formato do site ("2026-10", "2026-Q3", "2025"), a partir do código e do
 * rótulo; null quando a periodicidade não cabe nos gráficos (bienal, semanal, acumulada…).
 */
export function periodoDoSite(cod: string, rotulo: string): { freq: Frequencia; periodo: string } | null {
  let m: RegExpExecArray | null;
  if ((m = /^S7A(\d{4})$/.exec(cod))) return { freq: "anual", periodo: m[1] };
  if ((m = /^S3A(\d{4})(\d{2})$/.exec(cod)) && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { freq: "mensal", periodo: `${m[1]}-${m[2]}` };
  if ((m = /^S5A(\d{4})([1-4])$/.exec(cod))) return { freq: "trimestral", periodo: `${m[1]}-Q${m[2]}` };
  if ((m = /^S6A(\d{4})([12])$/.exec(cod))) return { freq: "semestral", periodo: `${m[1]}-S${m[2]}` };
  if ((m = /^(\d{4})\s*\/\s*(\d{4})$/.exec(rotulo.trim())) && Number(m[2]) === Number(m[1]) + 1) return { freq: "letivo", periodo: m[2] };
  return null;
}

/** A frequência comum a todos os períodos, ou null se algum não couber nos gráficos. */
export function frequenciaDe(meta: MetaINE): Frequencia | null {
  let freq: Frequencia | null = null;
  for (const c of meta.dims[0].categorias) {
    const p = periodoDoSite(c.cod, c.nome);
    if (!p || (freq && p.freq !== freq)) return null;
    freq = p.freq;
  }
  return freq;
}

// ---------------------------------------------------------------------------------------------
// Melhorou ou piorou: pelo que o indicador mede, só quando o sentido é claro

/**
 * Regras pelo nome do indicador (sem acentos nem maiúsculas), pela ordem: a primeira que se aplica
 * decide. Seguem os critérios das páginas do site: desemprego, pobreza, mortalidade, crime,
 * acidentes, preços, rendas, dívida e envelhecimento a subir é pior; emprego, rendimentos, PIB,
 * esperança de vida, escolaridade, exportações, investigação, nascimentos e turismo a subir é
 * melhor. Os outros (beneficiários, importações, despesa, casamentos...) não têm juízo.
 */
const REGRAS_POLARIDADE: [RegExp, Polaridade][] = [
  // Casos particulares, antes das regras gerais
  [/genericos?\b/, "mais_melhor"],
  [/consum(iu|o) (de )?(bebidas alcoolicas|tabaco|alcool|drogas)|fumador|fumam/, "menos_melhor"],
  [/fecundidade na adolescencia|maes adolescentes|nados-mortos|fetos-mortos/, "menos_melhor"],
  [/reciclage|recolha seletiva|valoriza[cd]|renovave/, "mais_melhor"],
  [/despesa.*(investigacao|i ?& ?d|inovacao)|formacao bruta de capital/, "mais_melhor"],
  [/pendentes|duracao media dos processos|tempo de acesso|tempo de espera|lista de espera|em espera/, "menos_melhor"],
  // Sem juízo, mesmo que contenham palavras das regras seguintes
  [/perspetiva|apreciacao|opiniao|paridade|gastos e rendimentos|investimentos em gestao|reclus|condenad|beneficiari|pensionist|subsidio|importac|casamento|divorci|nupcialidade|migra|estrangeir|nacionalidade|entrou em portugal|saldo de respostas|fluxos|limiar|valor unitario|impost|despesa|receita (fiscal|das administracoes)|juros e custos|arguid|processos|tabua|idades exatas|\bndx\b|peso d|proporcao d|distribuicao d|estrutura d|precos? (na producao|no produtor|de produtos agricolas)|taxa (bruta )?de mortalidade( \(|$)/, "neutra"],
  [/^populacao residente (com|de|que|em|segundo|por)\b/, "neutra"],
  // A subir é pior
  [/desempreg|subutilizac|pobreza|privacao|exclusao social|desigualdade|gini|s80|s90|sem-abrigo/, "menos_melhor"],
  [/mortalidade|obitos|mortes|mortos|vitimas|feridos|acidentes|sinistralidade/, "menos_melhor"],
  [/crime|criminalidade|furto|roubo|homicid|violencia|agress|burla|vandalismo/, "menos_melhor"],
  [/incendio|area ardida|emissoes|poluic|particulas|residuos|aterro/, "menos_melhor"],
  [/abandono|retencao|desistencia|reprovac|analfabet/, "menos_melhor"],
  [/sobrelotac|sem aquecimento|taxa de esforco|sobrecarga|endividamento|divida|incumprimento|insolvenc|falenc|dissoluc|encerrad/, "menos_melhor"],
  [/preco|inflac|custo de construcao|\brendas?\b|valor mediano das vendas|avaliacao bancaria/, "menos_melhor"],
  [/indice de envelhecimento|dependencia de idosos|dependencia total/, "menos_melhor"],
  [/doenca|incidencia|prevalencia|tuberculose|sida\b|\bvih\b/, "menos_melhor"],
  // A subir é melhor
  [/^taxa de emprego|^populacao empregada( \(|$)|taxa de variacao da populacao empregada|^taxa de atividade|^populacao ativa( \(|$)|ofertas de emprego/, "mais_melhor"],
  [/produto interno bruto|\bpib\b|valor acrescentado|produtividade|volume de negocios|exportac/, "mais_melhor"],
  [/rendimento|ganho medio|salario|remuneracao (media|base)|poupanca/, "mais_melhor"],
  [/esperanca de vida|anos de vida saudavel|saude boa|satisfacao/, "mais_melhor"],
  [/escolarizac|diplomad|ensino superior|conclusao|taxa de transicao|aprendizagem ao longo|doutorad/, "mais_melhor"],
  [/investigac|investigadores|i ?& ?d|patente|internet|comercio eletronico|banda larga/, "mais_melhor"],
  [/nados-vivos|nascimentos|natalidade|fecundidade|saldo natural|^populacao residente( \(|$)|taxa de variacao da populacao residente/, "mais_melhor"],
  [/dormidas|hospedes|proveitos|receitas do turismo|visitantes|espetadores|praticantes|museus|livros/, "mais_melhor"],
  [/medicos|enfermeiros|dentistas|farmacias|vacinac|agua segura|agua controlada/, "mais_melhor"],
  [/confianca|clima economico|empresas constituidas|nascimentos de empresas|^passageiros|passageiros (transportados|embarcados|desembarcados)|movimento de passageiros|mercadorias/, "mais_melhor"],
];

/** "mais_melhor", "menos_melhor" ou "neutra", pelo nome do indicador. */
export function polaridadeDoTitulo(titulo: string): Polaridade {
  // "a preços correntes" não fala de preços: tira-se antes de aplicar as regras
  const t = titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/a precos (correntes|constantes|de mercado|de base)|precos (correntes|constantes|do ano anterior)/g, "");
  for (const [re, p] of REGRAS_POLARIDADE) if (re.test(t)) return p;
  return "neutra";
}

/** Série no formato dos gráficos do site, a partir das linhas de uma combinação de categorias. */
export function serieDoSite(
  meta: MetaINE,
  linhas: LinhaINE[],
  id: string,
  rotulo: string,
  freq: Frequencia,
): SerieCliente {
  const porPeriodo = new Map(meta.dims[0].categorias.map((c) => [c.cod, c.nome]));
  const pontos: Ponto[] = [];
  const estimados: string[] = [];
  const vistos = new Set<string>();
  for (const l of linhas) {
    const p = periodoDoSite(l.periodo, porPeriodo.get(l.periodo) ?? "");
    if (!p || vistos.has(p.periodo)) continue;
    vistos.add(p.periodo);
    pontos.push([p.periodo, l.valor, provisorio(l) ? 1 : 0]);
    if (estimativa(l) && l.valor !== null) estimados.push(p.periodo);
  }
  pontos.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  // Taxas de variação ("Taxa de variação homóloga do índice de preços..."): o valor já é uma comparação
  const deTaxa = /taxa de varia[cç][aã]o|varia[cç][aã]o (homóloga|em cadeia|média)/i.test(meta.titulo);
  return {
    id,
    nome: meta.titulo,
    rotulo,
    rotuloCategoria: null,
    unidade: meta.unidade,
    casas: meta.casas,
    // Percentagens e permilagens comparam-se pela diferença (pontos), as outras pela variação em %
    tipo: meta.unidade === "%" || meta.unidade === "‰" ? "taxa" : "nivel",
    freq,
    agregacao: null,
    frequencias: {},
    ajustada: false,
    // Numa taxa de variação compara-se a taxa com a do período anterior; nos outros, mensais e
    // trimestrais comparam-se com o mesmo período do ano anterior.
    comparacao: !deTaxa && (freq === "mensal" || freq === "trimestral") ? "ano_anterior" : "periodo_anterior",
    polaridade: polaridadeDoTitulo(meta.titulo),
    alvo: null,
    referencia: null,
    fonte: { entidade: "INE", url: urlNoINE(meta.codigo), citacao: meta.fonte, urlValor: null },
    pontos,
    estimados,
    quebras: [],
    deTaxa,
    ...(deTaxa && /homolog/i.test(meta.titulo) ? { taxaFace: "homologa" as const } : {}),
    avaliarQuebra: false,
  };
}

/** Categoria por omissão de uma dimensão: Portugal no território, o total nas outras. */
export function categoriaPorOmissao(d: Dimensao): string {
  const cods = new Set(d.categorias.map((c) => c.cod));
  if (d.num === 2 && cods.has("PT")) return "PT";
  const nivelMinimo = Math.min(...d.categorias.map((c) => c.nivel));
  // O código «T» é o total, exceto nas atividades económicas (CAE), em que é a secção T e o total é «TOT»:
  // só conta quando está no nível mais largo
  if (d.categorias.some((c) => c.cod === "T" && c.nivel === nivelMinimo)) return "T";
  // Nos quartis, a mediana; nas outras, a primeira do nível mais largo
  const largas = d.categorias.filter((c) => c.nivel === nivelMinimo);
  return (largas.find((c) => /^mediana/i.test(c.nome)) ?? largas[0] ?? d.categorias[0]).cod;
}

/**
 * As categorias escolhidas que não são o total («Homens, 1.º quartil»), para se escreverem junto ao valor: há indicadores que o INE
 * publica sem total, e o valor tem de dizer a que se refere. O território só aparece quando não é o país. Null quando são todas o total.
 */
export function categoriaMostrada(m: MetaINE, escolhas?: Record<number, string>): string | null {
  const nomes = m.dims
    .filter((d) => d.num > 1 && d.categorias.length)
    .map((d) => d.categorias.find((c) => c.cod === (escolhas?.[d.num] ?? categoriaPorOmissao(d)))?.nome ?? "")
    .filter((n) => n && n !== "Portugal" && !/\btotal\b|^(todos|todas|homens e mulheres)\b/i.test(n));
  return nomes.length ? nomes.join(", ") : null;
}

// ---------------------------------------------------------------------------------------------
// Títulos, resumos (listas dos temas) e mapas

/**
 * Parênteses numa só camada: "Dias secos (Número de Dia (s))" → "Dias secos (Número de dias)";
 * "Transações (Taxa de variação trimestral (número) - %)" → "Transações (Taxa de variação
 * trimestral, número - %)".
 */
function parentesesSimples(t: string): string {
  let r = t.replace(/\bDia \(s\)/g, "dias");
  for (let i = 0; i < 3; i++) r = r.replace(/\(([^()]*)\(([^()]*)\)([^()]*)\)/g, (_, a: string, b: string, c: string) => `(${a.trim()}, ${b.trim()}${c})`);
  return r;
}

/** Unidades entre parênteses no meio do nome ("Carga embarcada (t) nos aeroportos"). */
const UNIDADE_NO_NOME =
  /^(%|‰|€|n\.º|t|ha|min|h|m|m²|m³|km|km²|gt|tpb|nm³|kwh|mwh|gwh|kw|mm|mb|gb|hl|l|pp|tkm|pkm|kg|kt|tep|°c|ºc|dia|mês|ano|número de dias)$/i;

/** A unidade escrita no título ("€", "N.º", "t"), para distinguir versões que só nisso diferem. */
export function unidadeDoTitulo(titulo: string): string {
  for (const m of parentesesSimples(titulo).matchAll(/\(([^()]*)\)/g)) {
    const u = m[1]
      .split(/\s+-\s+/)
      .map((p) => p.trim())
      .reverse()
      .find((p) => UNIDADE_NO_NOME.test(p) || /^(€|n\.º)\//i.test(p));
    if (u) return u;
  }
  return "";
}

/**
 * Título sem a unidade no fim, como nos outros indicadores do site ("Taxa de desemprego (%)" →
 * "Taxa de desemprego"; "População ativa (Série 2021 - N.º)" → "População ativa (Série 2021)").
 */
export function tituloCurto(t: string): string {
  const UNIDADE = /^(?:-|%|‰|N\.º|€|t|ha|kg|km|km²|m|m²|m³|l|hl|kWh|MWh|GWh|°C|ºC|dias?|anos?|meses|horas?|€\/[^()]{1,20}|N\.º\/[^()]{1,20}|[^()]{0,12}\/ ?[^()]{1,12})$/i;
  let r = parentesesSimples(t.trim());
  const m = /\s*\(([^()]*)\)$/.exec(r);
  if (m) {
    const dentro = m[1].trim();
    const partes = dentro.split(/\s+-\s+/);
    if (partes.length > 1 && UNIDADE.test(partes[partes.length - 1].trim())) r = `${r.slice(0, m.index)} (${partes.slice(0, -1).join(" - ")})`;
    else if (UNIDADE.test(dentro)) r = r.slice(0, m.index);
  }
  return r.trim() || t;
}

/**
 * As escolhas de um indicador, para o distinguir de outros com o mesmo título ("Local de residência
 * e Sexo" → "por local de residência e sexo"). Siglas e nomes em maiúsculas ficam como estão.
 */
export function porDimensoes(texto: string | null | undefined): string {
  const t = (texto ?? "").trim();
  if (!t) return "";
  return `por ${t.replace(/(^|, | e )([A-ZÀ-Ý])(?=[a-zà-ÿ])/g, (_m, antes: string, letra: string) => antes + letra.toLowerCase())}`;
}

// ---------------------------------------------------------------------------------------------
// Indicadores que deixaram de ser atualizados (ficam fora do site)

/** Ano e mês em que acaba o último período de um código do catálogo ("S5A20263" → [2026, 9]). */
export function fimDoPeriodo(codigo: string): [number, number] | null {
  let m: RegExpExecArray | null;
  if ((m = /^S3A(\d{4})(\d{2})$/.exec(codigo)) || (m = /^S18A(\d{4})(\d{2})$/.exec(codigo))) return [Number(m[1]), Number(m[2])];
  if ((m = /^S5A(\d{4})([1-4])$/.exec(codigo))) return [Number(m[1]), Number(m[2]) * 3];
  if ((m = /^S6A(\d{4})([12])$/.exec(codigo))) return [Number(m[1]), Number(m[2]) * 6];
  if ((m = /^S13A(\d{4})(\d{2})(\d{2})$/.exec(codigo))) return [Number(m[1]), Number(m[2])];
  if ((m = /^1A(\d{4})(\d{2})/.exec(codigo))) return [Number(m[1]), Math.min(12, Math.ceil(Number(m[2]) / 4.35))];
  const anos = [...codigo.matchAll(/(?:19|20)\d{2}/g)].map((x) => Number(x[0]));
  return anos.length ? [Math.max(...anos), 12] : null;
}

/**
 * Meses, depois do fim do último período, até um indicador contar como deixado de atualizar: uma
 * periodicidade e meia, mais o atraso habitual da publicação (ex.: um indicador anual cujo último
 * valor é de 2022 já não aparece em 2026; os Censos de 2021 ficam até ao fim de 2033).
 */
const MESES_SEM_ATUALIZAR: Record<string, number> = {
  Mensal: 12, "Mensal acumulado": 12, Semanal: 12, Trimestral: 15, Semestral: 18, Anual: 36, Bienal: 48, Trienal: 60,
  Quadrienal: 72, Quinquenal: 84, Sexenal: 96, Decenal: 144, "Não periódica": 72,
};

/** true se o indicador continua a ser atualizado (o último período não está atrasado para a periodicidade). */
export function continuaAtualizado(c: CatalogoINE, i: EntradaCatalogo, hoje = new Date()): boolean {
  const f = fimDoPeriodo(i[5]);
  if (!f) return false;
  const meses = hoje.getFullYear() * 12 + hoje.getMonth() + 1 - (f[0] * 12 + f[1]);
  return meses <= (MESES_SEM_ATUALIZAR[c.periodicidades[i[3]]] ?? 36);
}

// ---------------------------------------------------------------------------------------------
// Indicadores com o mesmo nome: um só indicador nas listas, com as versões em "Ver por"

/**
 * Parênteses que dizem a série, o método, o ajustamento, a base ou a unidade (e não de quem se
 * trata): "(Série 2021)", "(Ajustada de sazonalidade)", "(Taxa de variação homóloga - Base 2021)",
 * "(Após transferências sociais)". Indicadores que só diferem nisto são o mesmo indicador.
 */
const QUALIFICADOR = /s[ée]rie|metodologia|ajustad|corrigid|sazonalidade|saldo de respostas|mm3m|taxa de varia|\bbase\b|transfer[eê]ncia|€|\bkg\b|\bkt\b|\btep\b|co₂ ?eq|n\.º|%|‰/i;
const RE_PARENTESES = /\s*\(([^()]*)\)/g;
/** O ajustamento escrito depois de um traço ("Índice de produção industrial - bruto (Base - 2021)"). */
const RE_TRACO =
  /\s+-\s+((?:total\s+-\s+)?(?:bruto|ajustado de efeitos de calend[áa]rio(?: e de sazonalidade)?)(?:\s+deflacionado)?|ap[óo]s transfer[êe]ncias sociais|antes de transfer[êe]ncias sociais)\s*(?=\(|$)/i;

/** A janela no fim do nome ("Valor mediano das vendas de alojamentos familiares nos últimos 12 meses"). */
const RE_JANELA = /\s+(nos [úu]ltimos \d+ meses)\s*(?=\(|$)/i;

/** "deflacionado" antes do traço ("Índice de volume de negócios nos serviços deflacionado - ajustado ..."). */
const RE_DEFLACIONADO = /\s+deflacionado(?=\s+-\s+)/i;

function qualificadorDoTraco(titulo: string): string {
  const m = RE_TRACO.exec(titulo);
  if (!m) return "";
  if (RE_DEFLACIONADO.test(titulo)) return `${m[1].replace(/^total\s+-\s+/i, "")}, deflacionado`;
  return m[1]
    .replace(/^total\s+-\s+/i, "")
    .replace(/^bruto deflacionado$/i, "valores brutos deflacionados")
    .replace(/^bruto$/i, "valores brutos");
}

/** Os qualificadores entre parênteses do título ("Ajustada de sazonalidade", "Série 2021"). */
export function qualificadores(titulo: string): string[] {
  // Sem as unidades ("Ajustada de sazonalidade - %" → "Ajustada de sazonalidade"; "(%)" sai)
  const unidade = /^(%|‰|€|n\.º|kg|t|ha|km|tep|m²|m³|h|anos?|dias?|meses|horas?|€\/.*|n\.º\/.*|[^()]{0,12}\/ ?[^()]{1,12})$/i;
  const doTraco = [qualificadorDoTraco(titulo), RE_JANELA.exec(tituloCurto(titulo))?.[1] ?? ""].filter(Boolean).join(", ");
  const entreParenteses = [...parentesesSimples(titulo).matchAll(RE_PARENTESES)]
    .map((m) => m[1].trim())
    .filter((q) => QUALIFICADOR.test(q))
    .map((q) =>
      q
        .replace(/\bbase\s*-\s*(\d{4})/gi, "base $1")
        .split(/\s+-\s+/)
        .map((parte) => parte.trim())
        .filter((parte) => parte && !unidade.test(parte))
        // "Base 2021" → "base 2021"; as siglas ficam ("NUTS")
        .map((parte) => (/^[A-ZÀ-Ý][a-zà-ÿ]/.test(parte) ? parte.charAt(0).toLowerCase() + parte.slice(1) : parte))
        .join(", "),
    )
    .filter(Boolean);
  return doTraco ? [doTraco, ...entreParenteses] : entreParenteses;
}

/** O nome que se lê: sem os códigos das contas nacionais («(B.1*g)») e sem as duas formas do género («Alunas/os inscritas/os»). */
export function nomeLegivel(nome: string): string {
  return nome
    .replace(/\s*\([A-Z]\.\d+\*?[a-z]?\)/g, "")
    .replace(/(\p{L})oras\/es(?!\p{L})/gu, "$1ores")
    .replace(/(\p{L})as\/os(?!\p{L})/gu, "$1os")
    .replace(/(\p{L}[oe]s)\/as(?!\p{L})/gu, "$1")
    .replace(/(\p{L})a\/o(?!\p{L})/gu, "$1o")
    .replace(/(\p{L})\/ (?=\p{L})/gu, "$1/")
    .replace(/(\d)([ºª])/g, "$1.$2");
}

/** Nome nas listas: o título curto, sem os qualificadores ("População ativa (Série 2021)" → "População ativa"). */
export const nomeDoIndicador = (titulo: string) => nomeLegivel(nomeBase(titulo));

/** O mesmo nome, tal como o INE o escreve: é a chave que junta as versões do mesmo indicador. */
export function nomeBase(titulo: string): string {
  const t = tituloCurto(titulo).replace(RE_DEFLACIONADO, "").replace(RE_TRACO, " ").replace(RE_JANELA, " ");
  const nome = t.replace(RE_PARENTESES, (todo, dentro: string) => (QUALIFICADOR.test(dentro) || UNIDADE_NO_NOME.test(dentro.trim()) ? "" : todo)).replace(/\s{2,}/g, " ")
    // «Despesa em investigação (I&D) - (€) das instituições»: sem a unidade, o traço ficava solto
    .replace(/ - (?=(?:d|n)[aeo]s? )/g, " ").trim() || t;
  return NOME_CLARO[nome] ?? nome;
}

/** Nomes que o INE deixa incompletos: o que se mede só está no nome da dimensão. */
const NOME_CLARO: Record<string, string> = {
  "Proporção da população residente": "População sem capacidade para pagar cada item da privação material e social",
};

/** "Localização geográfica (NUTS - 2024)" → "Localização geográfica (regiões NUTS de 2024)". */
export function nomeNUTS(t: string): string {
  return t
    .replace(/NUTS\s*-\s*(\d{4})\s*-\s*geografia\s*(\d{4})/g, "regiões NUTS de $1, geografia de $2").replace(/\(NUTS\s*-\s*(\d{4})\)/g, "(regiões NUTS de $1)").replace(/NUTS\s*-\s*(\d{4})/g, "regiões NUTS de $1");
}

/** Uma idade escrita no nome ("com 16 e mais anos de idade", "com idade entre 20 e 64 anos"). */
const RE_IDADE = / (com \d+ e mais anos(?: de idade)?|com idade entre \d+ e \d+ anos(?: de idade)?|com menos de \d+ anos(?: de idade)?)(?= |$)/i;

/** Chave para juntar indicadores com o mesmo nome (sem acentos, maiúsculas nem espaços a mais). */
export function chaveDoNome(nome: string): string {
  return (
    nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      // A grafia anterior ao Acordo Ortográfico ("Efectivo" e "Efetivo") conta como a mesma
      .replace(/([aeiou])c([tç])/g, "$1$2")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/**
 * O essencial do nome, para reconhecer o mesmo indicador com outro nome: sem acentos, sem o que está
 * entre parênteses e sem "Indicador de", "Taxa de", "Taxa bruta de", "Índice de" no início nem "da
 * segurança social" no fim ("Indicador de confiança dos consumidores (Saldo de respostas extremas)"
 * → "confianca dos consumidores").
 */
export function nucleoDoNome(nome: string): string {
  // Só saem os parênteses que dizem a unidade, a série, o método ou o ajustamento; os que dizem
  // de quem se trata ("População residente (Portuguesa nascida no estrangeiro)") ficam.
  const qualificador = /serie|metodologia|ajustad|corrigid|sazonalidade|saldo de respostas|mm3m|taxa de variacao|base|transferencia|€|\bkg\b|\btep\b|n\.º|%|‰/;
  return chaveDoNome(nome)
    .replace(/\s*\(([^()]*)\)/g, (todo, dentro: string) => (qualificador.test(dentro) ? "" : todo))
    .replace(/^(indicador|taxa bruta|taxa|indice) de /, "")
    .replace(/ da seguranca social$/, "")
    .trim();
}

export interface GrupoINE {
  chave: string;
  nome: string;
  /** As versões, da mais recente para a mais antiga; a primeira é a que abre nas listas. */
  versoes: EntradaCatalogo[];
  /** Todos os códigos do grupo, também os das versões que saíram por estarem nas regiões antigas. */
  codigos: string[];
}

/** Mais recente primeiro: ano do último período, depois a data de atualização. */
function maisRecente(a: EntradaCatalogo, b: EntradaCatalogo): number {
  return anoDoCodigo(b[5]) - anoDoCodigo(a[5]) || (a[6] < b[6] ? 1 : a[6] > b[6] ? -1 : 0) || (a[0] < b[0] ? -1 : 1);
}

const cacheGrupos = new WeakMap<CatalogoINE, { lista: GrupoINE[]; doCodigo: Map<string, GrupoINE> }>();
/** Junta os indicadores do catálogo com o mesmo nome (ex.: nove "Taxa de analfabetismo (%)"). */
export function agruparCatalogo(c: CatalogoINE): { lista: GrupoINE[]; doCodigo: Map<string, GrupoINE> } {
  const feito = cacheGrupos.get(c);
  if (feito) return feito;
  const porChave = new Map<string, GrupoINE>();
  for (const i of c.indicadores) {
    const nome = nomeBase(i[1]);
    const chave = chaveDoNome(nome);
    let g = porChave.get(chave);
    if (!g) porChave.set(chave, (g = { chave, nome, versoes: [], codigos: [] }));
    g.versoes.push(i);
  }
  // O mesmo indicador para uma parte da população é uma versão dele: "Taxa de desemprego da
  // população com idade entre 20 e 64 anos" entra em "Taxa de desemprego", com essa versão no "Ver por".
  const PARTE = /^(.+?) (da|das|do|dos) (populacao|agregados|pessoas|individuos|trabalhadores|familias|mulheres|homens|jovens|criancas|idosos)\b/;
  for (const [chave, g] of [...porChave]) {
    const m = PARTE.exec(chave);
    // ...ou com a idade no meio do nome: "Proporção da população residente com 16 e mais anos de
    // idade em risco de pobreza" entra em "Proporção da população residente em risco de pobreza"
    const semIdade = chave.replace(RE_IDADE, "");
    const base = (m ? porChave.get(m[1]) : undefined) ?? (semIdade !== chave ? porChave.get(semIdade) : undefined);
    if (base && base !== g) {
      base.versoes.push(...g.versoes);
      porChave.delete(chave);
    }
  }
  const doCodigo = new Map<string, GrupoINE>();
  for (const g of porChave.values()) {
    // A mesma versão nas regiões NUTS de 2013 e de 2024: fica só a de 2024 (a de 2013 é a antiga)
    // (e a das regiões de 2024 com a geografia de 2025 passa à frente da de 2024)
    const RE_NUTS = /NUTS\s*-\s*(\d{4})(?:\s*-\s*geografia\s*(\d{4}))?/i;
    g.codigos = g.versoes.map((i) => i[0]);
    const chaveNUTS = (i: EntradaCatalogo) => `${chaveDoNome(i[1])}|${i[3]}|${chaveDoNome(i[8].replace(RE_NUTS, "NUTS"))}`;
    const ordemNUTS = (i: EntradaCatalogo) => {
      const m = RE_NUTS.exec(i[8]);
      return m && (m[1] === "2013" || m[1] === "2024") ? Number(m[1]) * 10000 + Number(m[2] ?? 0) : null;
    };
    const melhor = new Map<string, number>();
    for (const i of g.versoes) {
      const o = ordemNUTS(i);
      if (o !== null) melhor.set(chaveNUTS(i), Math.max(melhor.get(chaveNUTS(i)) ?? 0, o));
    }
    g.versoes = g.versoes.filter((i) => {
      const o = ordemNUTS(i);
      return o === null || o === melhor.get(chaveNUTS(i));
    });
    g.versoes.sort(maisRecente);
    // O nome do grupo é o da versão mais recente com esse nome (não o de uma parte da população)
    const doNome = g.versoes.find((i) => chaveDoNome(nomeBase(i[1])) === g.chave) ?? g.versoes[0];
    g.nome = nomeDoIndicador(doNome[1]);
    for (const c of g.codigos) doCodigo.set(c, g);
  }
  const r = { lista: [...porChave.values()], doCodigo };
  cacheGrupos.set(c, r);
  return r;
}

/** Página do site a que o grupo pertence (mesmo nome, ou uma versão já usada nela). */
export function paginaDoGrupo(c: CatalogoINE, g: GrupoINE): [string, string] | null {
  return c.gruposNoSite?.[g.chave] ?? null;
}

export interface VersaoINE {
  codigo: string;
  /** As escolhas ("Local de residência e sexo"). */
  rotulo: string;
  /** Série, periodicidade e último período (e, se preciso para distinguir, a operação estatística). */
  detalhe: string;
}

/** As versões de um grupo para o "Ver por", pela ordem do grupo. */
export function versoesDoGrupo(c: CatalogoINE, g: GrupoINE): VersaoINE[] {
  // Versões em unidades diferentes (toneladas e euros, por exemplo): a unidade entra no nome da versão
  const unidades = new Set(g.versoes.map((i) => unidadeDoTitulo(i[1]).toLowerCase()).filter(Boolean));
  const EM: Record<string, string> = {
    "n.º": "número", "%": "percentagem", "€": "euros", "‰": "permilagem", t: "toneladas", kg: "quilogramas", ha: "hectares",
    m: "metros", km: "quilómetros", h: "horas", min: "minutos", l: "litros", hl: "hectolitros", pp: "pontos percentuais",
  };
  const l = g.versoes.map((i) => {
    const quais = qualificadores(i[1]);
    const u = unidades.size > 1 ? unidadeDoTitulo(i[1]) : "";
    if (u && !quais.some((q) => q.includes(u))) quais.push(`em ${EM[u.toLowerCase()] ?? u}`);
    const por = porDimensoes(nomeNUTS(i[8])).replace(/^por /, "");
    // Uma parte da população ("da população com idade entre 20 e 64 anos") vem primeiro
    const nome = nomeBase(i[1]);
    const idade = chaveDoNome(nome) !== g.chave ? RE_IDADE.exec(nome)?.[1] : undefined;
    const parte = chaveDoNome(nome).startsWith(`${g.chave} `)
      ? nomeLegivel(nome).slice(g.nome.length).trim().replace(/^(da|das|do|dos)\s+/i, "")
      : idade && chaveDoNome(nome.replace(RE_IDADE, "")) === g.chave
        ? idade
        : "";
    const base = parte
      ? `${parte.charAt(0).toUpperCase()}${parte.slice(1)}${por ? `, por ${por}` : ""}`
      : por ? por.charAt(0).toUpperCase() + por.slice(1) : "Total";
    const per = c.periodicidades[i[3]];
    const partes = [per ? per.charAt(0).toLowerCase() + per.slice(1) : "", `último período: ${rotuloCodigoPeriodo(i[5])}`].filter(Boolean);
    const detalhe = partes.join(", ");
    return {
      codigo: i[0],
      rotulo: quais.length ? `${base}, ${quais.join(", ")}` : base,
      detalhe: detalhe.charAt(0).toUpperCase() + detalhe.slice(1),
      fonte: (c.fontes[i[7]] ?? "").replace(/^INE,\s*/, ""),
    };
  });
  // Versões ainda iguais: junta-se a operação estatística e, no fim, o código do INE
  const contar = () => {
    const n = new Map<string, number>();
    for (const v of l) n.set(`${v.rotulo}|${v.detalhe}`, (n.get(`${v.rotulo}|${v.detalhe}`) ?? 0) + 1);
    return n;
  };
  let n = contar();
  for (const v of l) if ((n.get(`${v.rotulo}|${v.detalhe}`) ?? 0) > 1 && v.fonte) v.detalhe += `, ${v.fonte}`;
  n = contar();
  for (const v of l) if ((n.get(`${v.rotulo}|${v.detalhe}`) ?? 0) > 1) v.detalhe += `, indicador ${v.codigo}`;
  return l.map(({ codigo, rotulo, detalhe }) => ({ codigo, rotulo, detalhe }));
}

/** No máximo três resumos a pedir ao INE ao mesmo tempo (as listas dos temas), para não exceder os limites do INE. */
const fila: (() => void)[] = [];
let ativos = 0;
async function naFila<T>(f: () => Promise<T>): Promise<T> {
  if (ativos >= 3) await new Promise<void>((r) => fila.push(r));
  ativos++;
  try {
    return await f();
  } finally {
    ativos--;
    fila.shift()?.();
  }
}

const PONTOS_NO_RESUMO: Record<Frequencia, number> = { mensal: 25, trimestral: 9, semestral: 5, anual: 11, letivo: 11, diaria: 30, semanal: 30 };

export interface ResumoINE {
  meta: MetaINE;
  /** Série da escolha por omissão (Portugal, totais), com os últimos períodos; null sem periodicidade dos gráficos. */
  serie: SerieCliente | null;
  /** Último valor publicado, como o INE o escreve. */
  ultimo: { texto: string; periodo: string; provisorio: boolean } | null;
}

// ---------------------------------------------------------------------------------------------
// Cópia guardada (pipeline/pipeline/resumos_ine.py): a escolha por omissão de cada indicador, com
// todos os períodos, para a página abrir logo, sem esperar pelo INE

export interface Guardado {
  /** Metadados com todos os períodos, mas só a categoria por omissão de cada outra dimensão. */
  meta: MetaINE;
  linhas: LinhaINE[];
  /** Quando o pipeline leu estes valores no INE. */
  lido: Date;
  /**
   * Os períodos anteriores do código que este substituiu (o INE recomeça os indicadores quando mudam as regiões, a base ou a CAE), só
   * na escolha por omissão. Nos períodos em comum, os valores são os mesmos (ver encadear em pipeline/pipeline/resumos_ine.py).
   */
  antes: { codigo: string; periodos: Categoria[]; linhas: LinhaINE[] } | null;
}

/** Os metadados com os períodos herdados do código antigo, para o gráfico, a tabela e as listas. */
export function comPeriodosAntes(meta: MetaINE, antes: Guardado["antes"]): MetaINE {
  if (!antes) return meta;
  const [tempo, ...outras] = meta.dims, proprios = new Set(tempo.categorias.map((c) => c.cod));
  return { ...meta, dims: [{ ...tempo, categorias: [...antes.periodos.filter((c) => !proprios.has(c.cod)), ...tempo.categorias] }, ...outras] };
}

const guardados = new Map<string, Promise<Guardado | null>>();
/** A cópia guardada de um indicador, ou null se ainda não houver. */
export function lerGuardado(codigo: string): Promise<Guardado | null> {
  const existente = guardados.get(codigo);
  if (existente) return existente;
  const p = (async () => {
    const r = await fetch(`/dados/ine/${codigo}.json`);
    if (!r.ok) return null;
    const g = (await r.json()) as {
      lido?: string; meta?: Record<string, unknown>; valores?: Record<string, unknown>[];
      antes?: { codigo: string; periodos: Record<string, string>[]; valores: Record<string, unknown>[] };
    };
    if (!g.meta || !g.valores) return null;
    const meta = metaDaResposta(codigo, g.meta);
    const antes = g.antes && {
      codigo: g.antes.codigo,
      periodos: g.antes.periodos.map((c) => ({ cod: c.categ_cod.trim(), nome: nomeCategoriaINE(c.categ_dsg.trim()), ordem: Number(c.categ_ord) || 0, nivel: 1 })),
      linhas: [] as LinhaINE[],
    };
    if (antes) antes.linhas = linhasDasRespostas(comPeriodosAntes(meta, antes), g.antes!.valores);
    return { meta, linhas: linhasDasRespostas(meta, g.valores), lido: new Date(g.lido ?? 0), antes: antes ?? null };
  })().catch(() => null);
  guardados.set(codigo, p);
  return p;
}

function resumoDe(codigo: string, meta: MetaINE, linhas: LinhaINE[]): ResumoINE {
  const freq = frequenciaDe(meta);
  const ordem = new Map(meta.dims[0].categorias.map((c) => [c.cod, c]));
  const comValor = linhas.filter((l) => l.valor !== null).sort((a, b) => (ordem.get(a.periodo)?.ordem ?? 0) - (ordem.get(b.periodo)?.ordem ?? 0));
  const u = comValor[comValor.length - 1];
  // Nas listas, só os últimos períodos (a evolução recente)
  const n = freq ? PONTOS_NO_RESUMO[freq] : 2;
  const recentes = new Set(meta.dims[0].categorias.slice(-n).map((c) => c.cod));
  const ultimas = linhas.filter((l) => recentes.has(l.periodo));
  return {
    meta,
    serie: freq && comValor.length ? serieDoSite(meta, ultimas, `ine.${codigo}.resumo`, "Portugal", freq) : null,
    ultimo: u ? { texto: u.texto, periodo: ordem.get(u.periodo)?.nome ?? u.periodo, provisorio: provisorio(u) } : null,
  };
}

const resumos = new Map<string, Promise<ResumoINE>>();
/** O último valor e os períodos anteriores de um indicador, na escolha por omissão, pedidos ao INE (para as listas). */
export function resumoINE(codigo: string): Promise<ResumoINE> {
  const existente = resumos.get(codigo);
  if (existente) return existente;
  const p = naFila(async () => {
    const meta = await lerMetadados(codigo);
    const escolhas: Record<number, string[]> = {};
    for (const d of meta.dims.slice(1)) escolhas[d.num] = [categoriaPorOmissao(d)];
    const freq = frequenciaDe(meta);
    const todos = meta.dims[0].categorias.map((c) => c.cod);
    const ultimos = todos.slice(-(freq ? PONTOS_NO_RESUMO[freq] : 2));
    return resumoDe(codigo, meta, await lerValores(meta, escolhas, ultimos));
  });
  resumos.set(codigo, p);
  p.catch(() => resumos.delete(codigo));
  return p;
}

/** O mesmo resumo, a partir da cópia guardada (null se não houver). */
export async function resumoGuardado(codigo: string): Promise<ResumoINE | null> {
  const g = await lerGuardado(codigo);
  return g ? resumoDe(codigo, comPeriodosAntes(g.meta, g.antes), [...(g.antes?.linhas ?? []), ...g.linhas]) : null;
}

const atualizados = new Map<string, Promise<ResumoINE>>();
/**
 * A cópia guardada com o último período tal como o INE o tem agora: um só pedido ao INE (os valores
 * do último período, sem metadados). Se o INE já tiver um período que a cópia não tem, pede-se o
 * resumo completo (resumoINE). Poupa pedidos ao INE nas listas, que têm dezenas de indicadores: se ainda
 * não pode haver um período novo (lib/ritmoIne.ts), nem se pergunta.
 */
export function resumoAtualizado(codigo: string, g: Guardado): Promise<ResumoINE> {
  const existente = atualizados.get(codigo);
  if (existente) return existente;
  const p = (async () => {
    const meta = comPeriodosAntes(g.meta, g.antes), antigas = g.antes?.linhas ?? [];
    if (!podeTerValorNovo(g.meta)) return resumoDe(codigo, meta, [...antigas, ...g.linhas]);
    const dims: Record<string, string> = {};
    for (const d of g.meta.dims.slice(1)) dims[`Dim${d.num}`] = categoriaPorOmissao(d);
    const resposta = await naFila(() => pedir("valores", { op: "2", varcd: codigo, lang: "PT", ...dims }));
    const ultimo = String(resposta.UltimoPref ?? "").trim();
    if (!ultimo || !g.meta.dims[0].categorias.some((c) => c.nome === ultimo)) return resumoINE(codigo);
    const chave = (l: LinhaINE) => `${l.periodo}|${JSON.stringify(l.cats)}`;
    const juntas = new Map(g.linhas.map((l) => [chave(l), l]));
    for (const l of linhasDasRespostas(g.meta, [resposta])) juntas.set(chave(l), l);
    return resumoDe(codigo, meta, [...antigas, ...juntas.values()]);
  })();
  atualizados.set(codigo, p);
  p.catch(() => atualizados.delete(codigo));
  return p;
}

/** Níveis das NUTS do INE com mapa no site. */
export type NivelMapa = "concelho" | "nuts3" | "nuts2";
const NUTS2013 = ["16", "17", "18"];
const NUTS2024 = ["19", "1A", "1B", "1C", "1D"];

/** Código da área no mapa do site (ver pipeline/pipeline/mapas.py), ou null se não for deste nível. */
export function codigoNoMapa(geocod: string, nivel: NivelMapa): string | null {
  // «0000» e «9999» são residência ignorada e estrangeiro: não são concelhos
  if (nivel === "concelho") return (geocod.length === 4 || geocod.length === 7) && /^(0[1-9]|1[0-8]|3[12]|4[1-9])\d{2}$/.test(geocod.slice(-4)) ? geocod.slice(-4) : null;
  if (nivel === "nuts3") return geocod.length === 3 ? geocod : null;
  return geocod.length === 2 && geocod !== "PT" ? geocod : null;
}

/** Níveis com mapa que a dimensão do território tem (do mais fino para o mais largo). */
export function niveisComMapa(d: Dimensao): NivelMapa[] {
  const cods = d.categorias.map((c) => c.cod);
  const r: NivelMapa[] = [];
  const n = (nivel: NivelMapa) => cods.filter((c) => codigoNoMapa(c, nivel)).length;
  if (n("concelho") >= 250) r.push("concelho");
  if (n("nuts3") >= 20) r.push("nuts3");
  if (n("nuts2") >= 5) r.push("nuts2");
  return r;
}

/** Dados para o mapa do site (secção "Por concelho" / "Por região"), pedidos ao INE: os últimos períodos de todas as áreas. */
export async function mapaINE(
  meta: MetaINE,
  escolhas: Record<number, string>,
  nivel: NivelMapa,
  freq: Frequencia,
  sinal?: AbortSignal,
): Promise<import("./dados").MapaDados | null> {
  const dTerritorio = meta.dims.find((d) => d.num === 2);
  if (!dTerritorio) return null;
  const areas = dTerritorio.categorias.map((c) => c.cod).filter((c) => codigoNoMapa(c, nivel));
  if (!areas.length) return null;
  const periodos = meta.dims[0].categorias.map((c) => c.cod).slice(-5);
  const outras: Record<number, string[]> = {};
  for (const d of meta.dims.slice(2)) outras[d.num] = [escolhas[d.num]];
  // Sem a lista de áreas no pedido: o INE devolve todas de uma vez (uma lista comprida de códigos
  // dá o erro "ORA-06502 ... buffer too small"); as que não entram no mapa ficam de fora abaixo.
  const linhas = await lerValores(meta, outras, periodos, sinal);
  const nomePeriodo = new Map(meta.dims[0].categorias.map((c) => [c.cod, c.nome]));
  const valores: Record<string, Record<string, number>> = {};
  const total: Record<string, number> = {};
  for (const l of linhas) {
    if (l.valor === null || estimativa(l)) continue;
    const p = periodoDoSite(l.periodo, nomePeriodo.get(l.periodo) ?? "");
    if (!p || p.freq !== freq) continue;
    if (!meta.dims.slice(2).every((d) => l.cats[d.num] === undefined || l.cats[d.num] === escolhas[d.num])) continue;
    const geo = l.cats[2] ?? "";
    if (geo === "PT") { total[p.periodo] = l.valor; continue; }
    const cod = codigoNoMapa(geo, nivel);
    if (!cod) continue;
    (valores[p.periodo] ??= {})[cod] = l.valor;
  }
  const comValores = Object.keys(valores).filter((p) => Object.keys(valores[p]).length >= (nivel === "concelho" ? 100 : nivel === "nuts3" ? 10 : 4)).sort();
  if (!comValores.length) return null;
  const cods = new Set(comValores.flatMap((p) => Object.keys(valores[p])));
  const versao = nivel === "concelho" ? null : [...cods].some((c) => NUTS2024.includes(c.slice(0, 2))) ? "2024" : [...cods].some((c) => NUTS2013.includes(c.slice(0, 2))) ? "2013" : null;
  return {
    id: `ine.${meta.codigo}.mapa`,
    nivel,
    versao,
    nome: null,
    ambito: "pais",
    frequencia: freq,
    unidade: meta.unidade,
    casas: meta.casas,
    fonte: `${meta.fonte} (indicador ${meta.codigo})`,
    url: urlNoINE(meta.codigo),
    periodos: comValores,
    valores: Object.fromEntries(comValores.map((p) => [p, valores[p]])),
    total: Object.fromEntries(comValores.filter((p) => p in total).map((p) => [p, total[p]])),
  };
}

/** A explicação de um indicador sem página própria: a do grupo (versão das listas) ou a da versão aberta. */
export function explicacaoINE(catalogo: CatalogoINE | null, codigo: string, codigoGrupo: string | null): string | null {
  const e = catalogo?.explicacoes;
  return (codigoGrupo && e?.[codigoGrupo]) || e?.[codigo] || null;
}
