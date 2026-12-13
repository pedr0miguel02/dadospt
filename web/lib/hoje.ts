/**
 * A página "Hoje": o que os dados oficiais dizem sobre o dia de hoje em Portugal.
 *
 * Tudo vem de ficheiros que o site já guarda: a previsão, os avisos, o perigo de incêndio, o índice
 * ultravioleta e os sismos (IPMA), o Sol e a Lua em Lisboa (USNO), os feriados (a lei e as deliberações
 * municipais), os indicadores diários e as datas de publicação (cada fonte) e as votações (Assembleia da
 * República). Não se calcula nenhum indicador: só se escolhe o dia, se contam ocorrências e se ordena.
 *
 * O site compila-se várias vezes por dia, mas a última compilação da noite fica no ar depois da meia-noite.
 * Por isso o pacote leva o dia da compilação e o seguinte, e a página escolhe no navegador o dia de Lisboa.
 */
import "server-only";

import { FERIADOS_MUNICIPAIS } from "./calendarioDados";
import { carnaval, dataDaRegra, feriadosNacionais, feriadosRegionais, hojeLisboa, somar } from "./calendario";
import { lerSerie, paginas } from "./dados";
import { casasPadrao } from "./formato";
import { dadosLua, dadosMeteorologia, dadosTempo, type FaseLua } from "./meteorologia";
import { compararNomes } from "./ordem";
import { dadosAgendaAR } from "./agendaAR";
import { dadosParlamento } from "./parlamento";
import { concelhos } from "./territorio";
import { anterior, periodoLongo } from "./periodos";
import type { Frequencia } from "./tipos";

export interface SolDoDia { crepusculoInicio: string; nasce: string; poe: string; crepusculoFim: string }
export interface LuaDoDia { fase: FaseLua; iluminada: number; nasce?: string; poe?: string }
export interface FeriadoHoje { nome: string; ambito: string }
export interface MunicipalHoje { codigo: string; slug: string | null; concelho: string; nome: string }
export interface CidadeHoje { nome: string; min: number; max: number; prob: number | null; tipo: number; descricao: string }
export interface AvisoHoje { nivel: "amarelo" | "laranja" | "vermelho"; tipo: string; areas: string[] }
export interface PublicacaoHoje { slug: string; nome: string; tema: string; fonte: string; periodo: string }

export interface DiaHoje {
  data: string;
  sol: SolDoDia | null;
  lua: LuaDoDia | null;
  feriados: FeriadoHoje[];
  municipais: MunicipalHoje[];
  proximoFeriado: { data: string; nome: string } | null;
  tempo: CidadeHoje[];
  uv: { valor: number; onde: string } | null;
  avisos: AvisoHoje[];
  /** Concelhos em cada classe de perigo de incêndio rural (1 a 5). */
  incendio: number[] | null;
  esperadas: PublicacaoHoje[];
  publicadas: PublicacaoHoje[];
  /** O próximo dia, depois deste, com publicações esperadas. */
  proximas: { data: string; itens: PublicacaoHoje[] } | null;
}

export interface NumeroDoDia {
  slug: string;
  nome: string;
  unidade: string;
  casas: number;
  freq: Frequencia;
  periodo: string;
  valor: number;
  anterior: { periodo: string; valor: number } | null;
  /** Os últimos valores (para a linha), do mais antigo para o mais recente. */
  serie: number[];
  fonte: string;
}

export interface SismoHoje { hora: string; magnitude: number; onde: string; sentido: boolean; intensidade: string | null }

export interface PacoteHoje {
  base: string;
  dias: Record<string, DiaHoje>;
  fases: { fase: FaseLua; instante: string }[];
  numeros: NumeroDoDia[];
  sismos: SismoHoje[];
  parlamento: { data: string; votacoes: number; aprovadas: number; rejeitadas: number; outras: number; entradas: number } | null;
  /** A agenda da AR: as sessões do Plenário e o número de outras reuniões, por dia. */
  agendaAR: { plenarios: { data: string; inicio: string | null; pontos: string[] }[]; reunioes: Record<string, number> } | null;
  atualizado: { tempo: string | null; avisos: string | null };
}

/** As capitais de distrito e das regiões autónomas, com o nome que o IPMA dá a cada local. */
const CAPITAIS = new Set([
  "Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra", "Évora", "Faro", "Funchal", "Guarda", "Leiria", "Lisboa",
  "Ponta Delgada", "Portalegre", "Porto", "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu",
]);

/** Os indicadores que mudam todos os dias úteis (ou todas as semanas) e servem para "os números do dia". */
const DIARIOS = [
  "pt.banca.euro-dolar", "mercados.cambio-efetivo", "mercados.estr", "pt.banca.taxa-bce", "mercados.ciss",
  "pt.energia.gasolina", "pt.energia.gasoleo", "pt.saude.espera-urgencias",
];

function feriados(d: string, slugs: Map<string, string>): { feriados: FeriadoHoje[]; municipais: MunicipalHoje[] } {
  const ano = Number(d.slice(0, 4));
  const lista: FeriadoHoje[] = [];
  for (const f of feriadosNacionais(ano)) if (f.data === d) lista.push({ nome: f.nome, ambito: "Feriado nacional" });
  const c = carnaval(ano);
  if (c.data === d) lista.push({ nome: c.nome, ambito: "Feriado facultativo" });
  for (const [regiao, nome] of [["acores", "Açores"], ["madeira", "Madeira"]] as const) {
    for (const f of feriadosRegionais(ano, regiao)) if (f.data === d) lista.push({ nome: f.nome, ambito: `Feriado regional (${nome})` });
  }
  const municipais = FERIADOS_MUNICIPAIS
    .filter((m) => dataDaRegra(m.regra, ano) === d)
    .map((m) => ({ codigo: m.codigo, slug: slugs.get(m.codigo) ?? null, concelho: m.concelho, nome: m.nome }))
    .sort((a, b) => compararNomes(a.concelho, b.concelho));
  return { feriados: lista, municipais };
}

function proximoFeriado(d: string): { data: string; nome: string } | null {
  const ano = Number(d.slice(0, 4));
  const todos = [...feriadosNacionais(ano), ...feriadosNacionais(ano + 1)].filter((f) => f.data > d);
  return todos.length ? { data: todos[0].data, nome: todos[0].nome } : null;
}

function tempoDoDia(d: string): Pick<DiaHoje, "tempo" | "uv"> {
  const t = dadosTempo();
  const pv = t?.previsao;
  const tempo: CidadeHoje[] = [];
  const k = pv ? pv.datas.indexOf(d) : -1;
  if (pv && k >= 0) {
    for (const l of pv.locais) {
      if (!CAPITAIS.has(l.nome)) continue;
      const v = pv.valores[l.id]?.[k];
      if (!v || v[0] === null || v[1] === null) continue;
      tempo.push({ nome: l.nome, min: v[0], max: v[1], prob: v[2], tipo: v[3], descricao: t?.tipos[String(v[3])] ?? "" });
    }
    tempo.sort((a, b) => compararNomes(a.nome, b.nome));
  }
  let uv: DiaHoje["uv"] = null;
  const doDia = t?.uv?.dias[d];
  if (doDia && pv) {
    const nomes = new Map(pv.locais.map((l) => [l.id, l.nome]));
    for (const [id, valor] of Object.entries(doDia)) {
      const onde = t?.uv?.locais?.[id]?.nome ?? nomes.get(id);
      if (!onde || typeof valor !== "number") continue;
      if (!uv || valor > uv.valor) uv = { valor, onde };
    }
  }
  return { tempo, uv };
}

function avisosDoDia(d: string): AvisoHoje[] {
  const m = dadosMeteorologia();
  if (!m) return [];
  // O dia de Lisboa, em instantes: no inverno começa às 00:00 UTC, no verão às 23:00 UTC do dia anterior
  const inicio = Date.parse(`${d}T00:00:00Z`) - 3_600_000;
  const fim = Date.parse(`${somar(d, 1)}T00:00:00Z`);
  const grupos = new Map<string, AvisoHoje>();
  for (const a of m.avisos) {
    if (Date.parse(a.inicio) >= fim || Date.parse(a.fim) <= inicio) continue;
    const k = `${a.nivel}|${a.tipo}`;
    const g = grupos.get(k) ?? { nivel: a.nivel, tipo: a.tipo, areas: [] };
    if (!g.areas.includes(a.nome)) g.areas.push(a.nome);
    grupos.set(k, g);
  }
  const ordem = { vermelho: 0, laranja: 1, amarelo: 2 } as const;
  return [...grupos.values()]
    .map((g) => ({ ...g, areas: g.areas.sort(compararNomes) }))
    .sort((a, b) => ordem[a.nivel] - ordem[b.nivel] || compararNomes(a.tipo, b.tipo));
}

function incendioDoDia(d: string): number[] | null {
  const dia = dadosMeteorologia()?.incendio.find((x) => x.data === d);
  if (!dia) return null;
  const n = [0, 0, 0, 0, 0];
  for (const v of Object.values(dia.valores)) if (v >= 1 && v <= 5) n[v - 1] += 1;
  return n;
}

function publicacoes(d: string): Pick<DiaHoje, "esperadas" | "publicadas" | "proximas"> {
  const esperadas: PublicacaoHoje[] = [];
  const publicadas: PublicacaoHoje[] = [];
  const depois = new Map<string, PublicacaoHoje[]>();
  for (const { slug, ficheiro: f } of paginas()) {
    if (f.frequencia === "diaria") continue;
    const freq = f.frequencia as Frequencia;
    const ultimo = f.datas.ultimo_periodo;
    if (!ultimo) continue;
    const base = { slug, nome: f.nome, tema: f.tema, fonte: f.fonte.entidade };
    const prevista = f.datas.proxima_publicacao_esperada?.slice(0, 10);
    if (prevista === d) {
      esperadas.push({ ...base, periodo: periodoLongo(anterior(ultimo, freq, -1), freq) });
    } else if (prevista && prevista > d) {
      depois.set(prevista, [...(depois.get(prevista) ?? []), { ...base, periodo: periodoLongo(anterior(ultimo, freq, -1), freq) }]);
    }
    const ult = f.observacoes.filter((o) => o.valor !== null).at(-1) as { visto_pela_1a_vez?: string | null } | undefined;
    if (f.datas.publicado_pela_fonte?.slice(0, 10) === d || ult?.visto_pela_1a_vez?.slice(0, 10) === d) {
      publicadas.push({ ...base, periodo: periodoLongo(ultimo, freq) });
    }
  }
  const ordem = (a: PublicacaoHoje, b: PublicacaoHoje) => compararNomes(a.nome, b.nome);
  const seguinte = [...depois.keys()].sort()[0];
  return {
    esperadas: esperadas.sort(ordem),
    publicadas: publicadas.sort(ordem),
    proximas: seguinte ? { data: seguinte, itens: depois.get(seguinte)!.sort(ordem) } : null,
  };
}

function solELua(d: string): Pick<DiaHoje, "sol" | "lua"> {
  const l = dadosLua()?.dias.find((x) => x.data === d);
  if (!l) return { sol: null, lua: null };
  const sol = l.sol_nasce && l.sol_poe && l.crepusculo_inicio && l.crepusculo_fim
    ? { crepusculoInicio: l.crepusculo_inicio, nasce: l.sol_nasce, poe: l.sol_poe, crepusculoFim: l.crepusculo_fim }
    : null;
  return { sol, lua: { fase: l.fase, iluminada: l.iluminada, nasce: l.nasce, poe: l.poe } };
}

function numeros(): NumeroDoDia[] {
  const res: NumeroDoDia[] = [];
  const slugs = new Map(paginas().map((p) => [p.ficheiro.id, p.slug]));
  for (const id of DIARIOS) {
    const f = lerSerie(id);
    const slug = slugs.get(id);
    if (!f || !slug) continue;
    const obs = f.observacoes.filter((o) => o.valor !== null) as { periodo: string; valor: number }[];
    if (!obs.length) continue;
    const ult = obs.at(-1)!;
    const ant = obs.at(-2) ?? null;
    res.push({
      slug, nome: f.nome, unidade: f.unidade, casas: casasPadrao(f.unidade, f.tipo_valor, f.casas), freq: f.frequencia as Frequencia,
      periodo: ult.periodo, valor: ult.valor, anterior: ant ? { periodo: ant.periodo, valor: ant.valor } : null,
      serie: obs.slice(-60).map((o) => Number(o.valor.toPrecision(6))), fonte: f.fonte.entidade,
    });
  }
  return res.sort((a, b) => compararNomes(a.nome.replace(/^€/, "E"), b.nome.replace(/^€/, "E")));
}

function sismos(): SismoHoje[] {
  const t = dadosTempo();
  if (!t?.sismos?.length) return [];
  // As 72 horas antes da compilação (a página mostra as 24 horas antes de quem a abre)
  const desde = Date.now() - 72 * 3_600_000;
  return t.sismos
    .filter((s) => Date.parse(`${s.hora}Z`) >= desde)
    .map((s) => ({ hora: `${s.hora}Z`, magnitude: s.magnitude, onde: s.local || s.regiao.replace(/\s+/g, " ").trim(), sentido: s.sentido, intensidade: s.intensidade }));
}

function parlamento(base: string): PacoteHoje["parlamento"] {
  const d = dadosParlamento();
  if (!d) return null;
  let ultima = "";
  for (const i of d.iniciativas) for (const v of i.votos ?? []) if (v.data > ultima && v.data <= base) ultima = v.data;
  if (!ultima) return null;
  let votacoes = 0, aprovadas = 0, rejeitadas = 0;
  for (const i of d.iniciativas) {
    for (const v of i.votos ?? []) {
      if (v.data !== ultima) continue;
      votacoes += 1;
      if (/^aprovad/i.test(v.resultado)) aprovadas += 1;
      else if (/^rejeitad/i.test(v.resultado)) rejeitadas += 1;
    }
  }
  const semana = somar(base, -6);
  const entradas = d.iniciativas.filter((i) => i.entrada && i.entrada >= semana && i.entrada <= base).length;
  return { data: ultima, votacoes, aprovadas, rejeitadas, outras: votacoes - aprovadas - rejeitadas, entradas };
}

function agendaAR(base: string): PacoteHoje["agendaAR"] {
  const a = dadosAgendaAR();
  if (!a) return null;
  const plenarios = a.eventos.filter((e) => e.tipo === "plenario" && e.data >= base).slice(0, 4).map((e) => ({ data: e.data, inicio: e.inicio, pontos: (e.pontos ?? []).slice(0, 8) }));
  const reunioes: Record<string, number> = {};
  for (const e of a.eventos) if (e.data >= base && e.tipo !== "plenario" && e.tipo !== "presidente") reunioes[e.data] = (reunioes[e.data] ?? 0) + 1;
  return { plenarios, reunioes };
}

export async function pacoteHoje(): Promise<PacoteHoje> {
  const base = hojeLisboa();
  const slugs = new Map((await concelhos()).map((c) => [c.codigo, c.slug]));
  const dias: Record<string, DiaHoje> = {};
  for (const d of [base, somar(base, 1)]) {
    dias[d] = {
      data: d,
      ...solELua(d),
      ...feriados(d, slugs),
      proximoFeriado: proximoFeriado(d),
      ...tempoDoDia(d),
      avisos: avisosDoDia(d),
      incendio: incendioDoDia(d),
      ...publicacoes(d),
    };
  }
  const lua = dadosLua();
  return {
    base,
    dias,
    fases: (lua?.fases ?? []).filter((f) => f.instante.slice(0, 10) >= somar(base, -1)).slice(0, 6),
    numeros: numeros(),
    sismos: sismos(),
    parlamento: parlamento(base),
    agendaAR: agendaAR(base),
    atualizado: { tempo: dadosTempo()?.atualizado ?? null, avisos: dadosMeteorologia()?.avisos_lidos ?? null },
  };
}
