/**
 * Páginas do território (Concelhos, Distritos, Regiões): que indicadores têm valores por concelho,
 * por distrito ou por região NUTS, e os valores de cada concelho e de cada distrito. Tudo vem dos
 * ficheiros data/mapas e data/distritos, tal como o pipeline os grava a partir do INE.
 */
import { territorioINE } from "./catalogoIne";
import { lerDistritos, lerMapa, paginas, type MapaDados, type PorDistritoDados } from "./dados";
import { compararNomes } from "./ordem";
import { NOME_TEMA, TEMAS } from "./temas";
import type { Frequencia } from "./tipos";

export type TipoTerritorio = "concelhos" | "distritos" | "regioes";

/** Um indicador na lista de uma página do território. */
export interface IndicadorTerritorio {
  /** Identificador da série (e dos ficheiros em /dados/mapa e /dados/distrito). */
  id: string;
  /** Identificador curto (endereço da página própria, ou ine-<código>), usado na morada (#…). */
  slug: string;
  /** Endereço da página do indicador. */
  href: string;
  /** O que o mapa mostra (às vezes diferente do nome da página, ex.: taxa de crescimento natural). */
  nome: string;
  tema: string;
  temaNome: string;
}

const ORDEM_TEMA = new Map(TEMAS.map((t, k) => [t.id, k]));

export { DISTRITOS, distritoDoConcelho, paraSlug } from "./distritos";
import { DISTRITOS, distritoDoConcelho, paraSlug } from "./distritos";

/** O distrito, ou a região autónoma, para os filtros das listas de concelhos. */
export const zonaDoConcelho = (c: { distrito: string }) => DISTRITOS.find((d) => d.codigo === c.distrito)?.nome.replace("Região Autónoma dos ", "").replace("Região Autónoma da ", "") ?? "";

export interface Concelho { codigo: string; nome: string; slug: string; distrito: string }

/** Os 308 concelhos, com um endereço próprio (os dois concelhos chamados Lagoa levam a região). */
export async function concelhos(): Promise<Concelho[]> {
  const { FORMAS_CONCELHOS } = await import("./mapaConcelhos");
  const repetidos = new Set(
    FORMAS_CONCELHOS.map((f) => f.nome).filter((n, i, xs) => xs.indexOf(n) !== i),
  );
  return FORMAS_CONCELHOS.map((f) => {
    const distrito = distritoDoConcelho(f.codigo);
    const dn = DISTRITOS.find((x) => x.codigo === distrito)!;
    const nome = repetidos.has(f.nome) ? `${f.nome} (${distrito === "20" ? "Açores" : distrito === "30" ? "Madeira" : dn.nome})` : f.nome;
    return { codigo: f.codigo, nome, slug: paraSlug(nome), distrito };
  }).sort((a, b) => compararNomes(a.nome, b.nome));
}

function ordenar(xs: IndicadorTerritorio[]): IndicadorTerritorio[] {
  return xs.sort((a, b) => (ORDEM_TEMA.get(a.tema) ?? 99) - (ORDEM_TEMA.get(b.tema) ?? 99) || compararNomes(a.nome, b.nome));
}

/** O ficheiro de valores de um indicador para cada página do território (null se não tiver). */
function mapaPara(tipo: Exclude<TipoTerritorio, "distritos">, id: string): { id: string; m: MapaDados } | null {
  const m = lerMapa(id);
  if (m && (tipo === "concelhos") === (m.nivel === "concelho")) return { id, m };
  // Nas regiões, um indicador por concelho tem também o ficheiro das regiões NUTS (pipeline: .regioes)
  if (tipo === "regioes" && m?.nivel === "concelho") {
    const r = lerMapa(`${id}.regioes`);
    if (r) return { id: `${id}.regioes`, m: r };
  }
  return null;
}

/**
 * Secção da página de um indicador do site com os valores por território: "Por distrito", ou o
 * mapa da página ("Por concelho" ou "Por região"; os ficheiros .regioes não têm secção própria).
 */
function seccao(tipo: TipoTerritorio, idMapa: string): string {
  if (tipo === "distritos") return "#distritos";
  return lerMapa(idMapa)?.nivel === "concelho" ? "#concelhos" : "#regioes";
}

/** Meses, depois do fim do período, até o valor de um território deixar de ser atual (os mesmos das listas do INE, ver continuaAtualizado). */
const MESES_ATUAL: Partial<Record<Frequencia, number>> = { anual: 36, letivo: 36, semestral: 18, trimestral: 15, mensal: 12 };
const HOJE = new Date();
/** false quando o último valor por território é antigo, mesmo que o do país seja recente (ex.: os formadores das escolas profissionais só têm concelhos até 2018/19). */
function periodoAtual(periodo: string, frequencia: Frequencia): boolean {
  const m = /^(\d{4})(?:-(?:Q([1-4])|S([12])|(\d{2})))?/.exec(periodo);
  if (!m) return true;
  const mes = m[2] ? Number(m[2]) * 3 : m[3] ? Number(m[3]) * 6 : m[4] ? Number(m[4]) : 12;
  return HOJE.getFullYear() * 12 + HOJE.getMonth() + 1 - (Number(m[1]) * 12 + mes) <= (MESES_ATUAL[frequencia] ?? 36);
}

const cacheIndicadores = new Map<TipoTerritorio, IndicadorTerritorio[]>();
/**
 * Indicadores com valores por concelho, por distrito ou por região: os das páginas do site com
 * valores por território próprios e todos os indicadores do INE do site que os têm (ver
 * territorioINE em lib/catalogoIne.ts). Quando duas páginas mostram o mesmo mapa (ex.: o ganho
 * médio mensal no salário médio e no ganho médio), fica uma só: a página com o nome da medida.
 */
export function indicadoresTerritorio(tipo: TipoTerritorio): IndicadorTerritorio[] {
  const ja = cacheIndicadores.get(tipo);
  if (ja) return ja;
  const vistos = new Map<string, IndicadorTerritorio>();
  for (const p of paginas()) {
    const f = p.ficheiro;
    let chave: string | null = null;
    let nome = f.nome;
    let id = f.id;
    if (tipo === "distritos") {
      const d = lerDistritos(f.id);
      if (!d || !periodoAtual(d.periodos[d.periodos.length - 1], d.frequencia ?? "anual")) continue;
      chave = `${d.url}|${JSON.stringify(d.distritos.map((x) => x.valores[d.periodos[d.periodos.length - 1]]))}`;
    } else {
      const x = mapaPara(tipo, f.id);
      if (!x || !periodoAtual(x.m.periodos[x.m.periodos.length - 1], x.m.frequencia)) continue;
      id = x.id;
      // O mesmo indicador do INE com os mesmos valores é o mesmo mapa, mesmo com outro nome ou unidade
      chave = `${x.m.url}|${JSON.stringify(x.m.valores[x.m.periodos[x.m.periodos.length - 1]])}`;
      nome = x.m.nome ?? f.nome;
    }
    const item: IndicadorTerritorio = { id, slug: p.slug, href: `/indicadores/${p.slug}${seccao(tipo, f.id)}`, nome, tema: f.tema, temaNome: NOME_TEMA[f.tema] ?? f.tema };
    const antes = vistos.get(chave);
    if (!antes || (antes.nome !== lerNomePagina(antes.slug) && f.nome === nome)) vistos.set(chave, item);
  }
  // Os indicadores do INE do site com valores por território (pipeline/pipeline/mapas_ine.py)
  for (const i of territorioINE()) {
    let id = `ine.${i.c}`;
    if (tipo === "distritos") {
      const d = lerDistritos(id);
      if (!d || !periodoAtual(d.periodos[d.periodos.length - 1], d.frequencia ?? "anual")) continue;
    } else {
      const x = mapaPara(tipo, id);
      if (!x || !periodoAtual(x.m.periodos[x.m.periodos.length - 1], x.m.frequencia)) continue;
      id = x.id;
    }
    // As páginas próprias mostram os valores na secção de cada território; as outras, na secção
    // "Por concelho" / "Por região" da página do indicador do INE ou do Eurostat
    const href = i.slug ? `${i.href}${seccao(tipo, `ine.${i.c}`)}` : `${i.href}#territorio`;
    vistos.set(id, { id, slug: i.slug ?? `ine-${i.c}`, href, nome: i.nome, tema: i.tema, temaNome: NOME_TEMA[i.tema] ?? i.tema });
  }
  const r = ordenar([...vistos.values()]);
  cacheIndicadores.set(tipo, r);
  return r;
}

function lerNomePagina(slug: string): string {
  return paginas().find((p) => p.slug === slug)?.ficheiro.nome ?? "";
}

/** Um valor de um concelho ou distrito, com a posição entre todos no mesmo período. */
export interface ValorTerritorio {
  indicador: IndicadorTerritorio;
  valor: number;
  periodo: string;
  frequencia: Frequencia;
  unidade: string;
  casas: number;
  /** 1 = o valor mais alto. */
  posicao: number;
  de: number;
  /** Valor do país (ou do continente) no mesmo período, quando publicado. */
  total: number | null;
  continente: boolean;
  /** Distritos: soma dos concelhos, calculada pelo Lusómetro (agregação exata, conferida com o total). */
  soma: boolean;
  /**
   * Os valores deste território nos períodos dos dados, até ao mais recente, para a linha de evolução:
   * [posição do período na lista completa, período, valor]. A posição mantém o espaço dos períodos sem valor.
   */
  evolucao: [number, string, number][];
}

function valorEm(
  indicador: IndicadorTerritorio,
  periodos: string[],
  valores: (p: string) => Record<string, number>,
  codigo: string,
  extra: { frequencia: Frequencia; unidade: string; casas: number; total: Record<string, number>; continente: boolean; soma?: boolean },
): ValorTerritorio | null {
  // O período mais recente em que este território tem valor
  for (let k = periodos.length - 1; k >= 0; k--) {
    const p = periodos[k];
    const doPeriodo = valores(p);
    const v = doPeriodo[codigo];
    if (v === undefined) continue;
    // O último valor deste território é antigo (ex.: um concelho que só teve hotéis em 2015): não é um valor atual
    if (!periodoAtual(p, extra.frequencia)) return null;
    const todos = Object.values(doPeriodo);
    const evolucao: [number, string, number][] = [];
    for (let j = Math.max(0, k - 40); j <= k; j++) {
      const x = j === k ? v : valores(periodos[j])[codigo];
      if (x !== undefined && Number.isFinite(x)) evolucao.push([j, periodos[j], x]);
    }
    return {
      indicador, valor: v, periodo: p, frequencia: extra.frequencia, unidade: extra.unidade, casas: extra.casas,
      posicao: 1 + todos.filter((x) => x > v).length, de: todos.length,
      total: extra.total[p] ?? null, continente: extra.continente, soma: !!extra.soma, evolucao,
    };
  }
  return null;
}

/** Todos os valores de um concelho, um por indicador. */
export function valoresDoConcelho(codigo: string): ValorTerritorio[] {
  const res: ValorTerritorio[] = [];
  for (const ind of indicadoresTerritorio("concelhos")) {
    const m = lerMapa(ind.id) as MapaDados;
    const v = valorEm(ind, m.periodos, (p) => m.valores[p] ?? {}, codigo, {
      frequencia: m.frequencia, unidade: m.unidade, casas: m.casas, total: m.total, continente: m.ambito === "continente",
    });
    if (v) res.push(v);
  }
  return res;
}

/** Todos os valores de um distrito (ou região autónoma), um por indicador. */
export function valoresDoDistrito(codigo: string): ValorTerritorio[] {
  const res: ValorTerritorio[] = [];
  for (const ind of indicadoresTerritorio("distritos")) {
    const d = lerDistritos(ind.id) as PorDistritoDados;
    const porPeriodo = (p: string) => Object.fromEntries(d.distritos.filter((x) => x.valores[p] !== undefined).map((x) => [x.codigo, x.valores[p]]));
    const v = valorEm(ind, d.periodos, porPeriodo, codigo, {
      frequencia: d.frequencia ?? "anual", unidade: d.unidade, casas: d.casas, total: d.total, continente: d.ambito === "continente",
      soma: d.metodo === "soma_concelhos",
    });
    if (v) res.push(v);
  }
  return res;
}

/** As sub-regiões NUTS III da divisão de 2024 (com as regiões autónomas), para comparar regiões. */
export async function regioesNuts3(): Promise<{ codigo: string; nome: string; slug: string; grupo: string }[]> {
  const { FORMAS_NUTS3_2024 } = await import("./mapaNuts");
  const continente = FORMAS_NUTS3_2024.map((f) => ({ codigo: f.codigo, nome: f.nome, slug: paraSlug(f.nome), grupo: "Continente" }));
  const ilhas = [
    { codigo: "200", nome: "Região Autónoma dos Açores", slug: "acores", grupo: "Regiões autónomas" },
    { codigo: "300", nome: "Região Autónoma da Madeira", slug: "madeira", grupo: "Regiões autónomas" },
  ];
  return [...continente.sort((a, b) => compararNomes(a.nome, b.nome)), ...ilhas];
}

/** Todos os valores de uma sub-região NUTS III ou de uma região NUTS II (só os indicadores com a divisão de 2024), um por indicador. */
export function valoresDaRegiao(codigo: string, nivel: "nuts3" | "nuts2" = "nuts3"): ValorTerritorio[] {
  const res: ValorTerritorio[] = [];
  for (const ind of indicadoresTerritorio("regioes")) {
    const m = lerMapa(ind.id);
    if (!m || m.nivel !== nivel || m.versao === "2013") continue;
    const v = valorEm(ind, m.periodos, (p) => m.valores[p] ?? {}, codigo, {
      frequencia: m.frequencia, unidade: m.unidade, casas: m.casas, total: m.total, continente: m.ambito === "continente",
    });
    if (v) res.push(v);
  }
  return res;
}

/** Os valores agrupados por tema, pela ordem dos temas. */
export function porTema<T extends { indicador: IndicadorTerritorio }>(xs: T[]): { tema: string; temaNome: string; itens: T[] }[] {
  const g = new Map<string, T[]>();
  for (const x of xs) g.set(x.indicador.tema, [...(g.get(x.indicador.tema) ?? []), x]);
  return [...g.entries()]
    .sort(([a], [b]) => (ORDEM_TEMA.get(a) ?? 99) - (ORDEM_TEMA.get(b) ?? 99))
    .map(([tema, itens]) => ({ tema, temaNome: NOME_TEMA[tema] ?? tema, itens }));
}
