/**
 * A página "Hoje": o que os dados oficiais dizem sobre o dia de hoje em Portugal.
 *
 * Tudo vem de ficheiros que o site já guarda: a previsão, os avisos, o perigo de incêndio, o índice
 * ultravioleta e os sismos (IPMA), o Sol e a Lua em Lisboa (USNO), os feriados (a lei e as deliberações
 * municipais), os indicadores diários e as datas de publicação (cada fonte) e as votações (Assembleia da
 * República), os preços nos postos (DGEG), as albufeiras e a qualidade do ar (APA) e o tempo medido nas
 * estações (IPMA). Não se calcula nenhum indicador: só se escolhe o dia, se contam ocorrências e se ordena.
 *
 * O site compila-se várias vezes por dia, mas a última compilação da noite fica no ar depois da meia-noite.
 * Por isso o pacote leva o dia da compilação e o seguinte, e a página escolhe no navegador o dia de Lisboa.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { dadosAgendaAR } from "./agendaAR";
import { analiseHoje } from "./analiseDia";
import { classesOrdenadas, dadosAguas } from "./aguasBalneares";
import { boletimHaUmAno, dadosAlbufeiras } from "./albufeiras";
import { carnaval, dataDaRegra, feriadosNacionais, feriadosRegionais, hojeLisboa, somar } from "./calendario";
import { FERIADOS_MUNICIPAIS } from "./calendarioDados";
import { itensBPortugal } from "./catalogoBPortugal";
import { itensEurostat } from "./catalogoEurostat";
import { catalogoINE, gruposForaDoSite, temaDoGrupo } from "./catalogoIne";
import { dadosCombustiveis } from "./combustiveis";
import { lerSerie, paginas, pastaDados, soEntrouNoSite } from "./dados";
import { dadosDemocracia } from "./democracia";
import { dadosDR, grupoDe } from "./diarioRepublica";
import { casasPadrao } from "./formato";
import type { GrupoINE } from "./ine";
import { dadosLua, dadosMeteorologia, dadosObservacoes, dadosTempo, type FaseLua } from "./meteorologia";
import { compararNomes } from "./ordem";
import { dadosParlamento } from "./parlamento";
import { anterior, periodoLongo } from "./periodos";
import { dadosAr } from "./qualidadeAr";
import { POLUENTES } from "./qualidadeArTipos";
import { concelhos } from "./territorio";
import type { Frequencia } from "./tipos";

export interface SolDoDia { crepusculoInicio: string; nasce: string; poe: string; crepusculoFim: string }
export interface LuaDoDia { fase: FaseLua; iluminada: number; nasce?: string; poe?: string }
export interface FeriadoHoje { nome: string; ambito: string }
export interface MunicipalHoje { codigo: string; slug: string | null; concelho: string; nome: string }
export interface CidadeHoje { nome: string; min: number; max: number; prob: number | null; tipo: number; descricao: string }
export interface AvisoHoje { nivel: "amarelo" | "laranja" | "vermelho"; tipo: string; areas: string[] }
export interface PublicacaoHoje { slug: string; nome: string; tema: string; fonte: string; periodo: string }
/** Um indicador com valores novos (ou revistos) no dia, com o último valor e a linha dos anteriores. */
export interface PublicadaHoje extends PublicacaoHoje {
  /** "novo": um período novo; "revisto": a fonte mudou valores já publicados. */
  tipo: "novo" | "revisto";
  valor: number;
  unidade: string;
  casas: number;
  freq: Frequencia;
  /** O valor do período anterior (para a variação). */
  anterior: number | null;
  serie: number[];
}
/** Os indicadores sem página própria (cópias da base de dados de cada fonte) atualizados no dia. */
export interface BaseHoje { fonte: string; n: number; itens: { href: string; nome: string; tema: string }[] }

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
  publicadas: PublicadaHoje[];
  /** Nas bases de dados das fontes (INE, Eurostat, Banco de Portugal): o que foi atualizado no dia. */
  bases: BaseHoje[];
  /** O dia em frases, escritas por regras (lib/analiseDia.ts). */
  frases: Achado[];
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
  /** O último dia do Diário da República (1.ª série): quantos atos de cada tipo e os mais importantes. */
  diario: { data: string; total: number; grupos: { id: string; nome: string; n: number }[]; destaques: { tipo: string; numero: string; sumario: string; url: string }[] } | null;
  /** As águas balneares pela classe de qualidade da última época (para o cartão do verão). */
  aguas: { ano: string; total: number; excelentes: number; classes: { nome: string; tipo: string; n: number }[] } | null;
  /** O tempo medido agora: a última hora com observações e a estação mais quente e a mais fria. */
  agora: { hora: string; estacoes: number; quente: { nome: string; valor: number }; fria: { nome: string; valor: number } } | null;
  /** Os combustíveis mais procurados nos postos (DGEG): o intervalo de preços, os mais baratos e quantos postos em cada cêntimo. */
  combustiveis: { atualizado: string; tipos: CombustivelHoje[] } | null;
  /** O último boletim das albufeiras (APA). */
  albufeiras: { data: string; percentagem: number; haUmAno: number | null; variacao: number | null; acimaDaMedia: number; bacias: number; url: string } | null;
  /** A qualidade do ar nas últimas 24 horas (APA): estações e ultrapassagens dos limiares horários legais. */
  ar: { estacoes: number; hora: string; acima: { poluente: string; nome: string; limite: string; limiteValor: number; n: number; max: { valor: number; estacao: string } | null }[] } | null;
  /** Neste dia, noutros anos: posses e eleições desde o 25 de Abril. */
  nesteDia: { data: string; titulo: string; texto: string }[];
  /** Quando o site leu o catálogo do INE (as datas da última atualização de cada indicador). */
  catalogoIne: string | null;
  atualizado: { tempo: string | null; avisos: string | null };
}

export interface CombustivelHoje {
  id: string;
  nome: string;
  postos: number;
  min: number;
  max: number;
  /** Quantos postos em cada cêntimo, a começar no cêntimo do mais barato. */
  contagens: number[];
  baratos: { nome: string; concelho: string; preco: number; data: string }[];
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

/** O dia de Lisboa de uma data da fonte ("AAAA-MM-DD" fica como está; um instante passa para a hora de Lisboa). */
function diaDe(s: string | null | undefined): string {
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const t = Date.parse(s);
  return Number.isNaN(t) ? s.slice(0, 10) : hojeLisboa(new Date(t));
}

function publicacoes(d: string): Pick<DiaHoje, "esperadas" | "publicadas" | "proximas"> {
  const esperadas: PublicacaoHoje[] = [];
  const publicadas: PublicadaHoje[] = [];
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
    // Entrou hoje: um período novo (visto pela primeira vez hoje, ou com a data de publicação de
    // hoje), ou valores que a fonte reviu (a recolha de hoje mudou o ficheiro sem período novo).
    const obs = f.observacoes.filter((o) => o.valor !== null) as { periodo: string; valor: number; visto_pela_1a_vez?: string | null }[];
    const ult = obs.at(-1);
    // Um indicador que entrou hoje no site não foi publicado hoje pela fonte
    if (!ult || soEntrouNoSite(f.datas)) continue;
    const novo = diaDe(ult.visto_pela_1a_vez) === d || (diaDe(f.datas.publicado_pela_fonte) === d && diaDe(f.datas.recolhido_em) === d);
    const revisto = !novo && (diaDe(f.datas.recolhido_em) === d || (f.revisoes ?? []).some((r) => diaDe(r.detetada_em) === d));
    if (!novo && !revisto) continue;
    publicadas.push({
      ...base, periodo: periodoLongo(ultimo, freq), tipo: novo ? "novo" : "revisto",
      valor: ult.valor, unidade: f.unidade, casas: casasPadrao(f.unidade, f.tipo_valor, f.casas), freq,
      anterior: obs.at(-2)?.valor ?? null, serie: obs.slice(-24).map((o) => Number(o.valor.toPrecision(6))),
    });
  }
  const ordem = (a: PublicacaoHoje, b: PublicacaoHoje) => compararNomes(a.nome, b.nome);
  const seguinte = [...depois.keys()].sort()[0];
  return {
    esperadas: esperadas.sort(ordem),
    publicadas: publicadas.sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === "novo" ? -1 : 1) || ordem(a, b)),
    proximas: seguinte ? { data: seguinte, itens: depois.get(seguinte)!.sort(ordem) } : null,
  };
}

/** Lê a data de atualização (na fonte) da cópia guardada de um indicador sem página própria. */
function dataDaCopia(pasta: "eurostat" | "bportugal", codigo: string): string {
  if (!/^[A-Za-z0-9._-]+$/.test(codigo)) return "";
  const f = path.join(pastaDados(), pasta, `${codigo}.json`);
  if (!existsSync(f)) return "";
  try {
    return diaDe((JSON.parse(readFileSync(f, "utf-8")) as { atualizado?: string }).atualizado);
  } catch {
    return "";
  }
}

let cacheBases: { ine: { g: GrupoINE; dias: Set<string> }[]; eurostat: { c: string; t: string; tema: string; dia: string }[]; bportugal: { c: string; t: string; tema: string; dia: string }[] } | null = null;
/**
 * Os indicadores das bases de dados atualizados no dia d: no INE, a data da última atualização do
 * catálogo (que o site lê de madrugada); no Eurostat e no Banco de Portugal, a data da tabela na
 * cópia guardada. Um por nome, como nas listas.
 */
function bases(d: string): BaseHoje[] {
  if (!cacheBases) {
    cacheBases = {
      ine: gruposForaDoSite().filter((g) => temaDoGrupo(g)).map((g) => ({ g, dias: new Set(g.versoes.map((v) => v[6])) })),
      eurostat: itensEurostat().map((i) => ({ c: i.c, t: i.t, tema: i.tema, dia: dataDaCopia("eurostat", i.c) })),
      bportugal: itensBPortugal().map((i) => ({ c: i.c, t: i.t, tema: i.tema, dia: dataDaCopia("bportugal", i.c) })),
    };
  }
  const r: BaseHoje[] = [];
  const ine = cacheBases.ine.filter((x) => x.dias.has(d)).map(({ g }) => {
    const v = g.versoes.find((x) => x[6] === d) ?? g.versoes[0];
    return { href: `/indicadores/ver?c=${v[0]}`, nome: g.nome, tema: temaDoGrupo(g) ?? "" };
  });
  if (ine.length) r.push({ fonte: "INE", n: ine.length, itens: ine.sort((a, b) => compararNomes(a.nome, b.nome)) });
  for (const [fonte, lista, rota] of [["Eurostat", cacheBases.eurostat, "eurostat"], ["Banco de Portugal", cacheBases.bportugal, "bportugal"]] as const) {
    const itens = lista.filter((x) => x.dia === d).map((x) => ({ href: `/indicadores/${rota}?c=${encodeURIComponent(x.c)}`, nome: x.t, tema: x.tema }));
    if (itens.length) r.push({ fonte, n: itens.length, itens: itens.sort((a, b) => compararNomes(a.nome, b.nome)) });
  }
  return r;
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


/** A última hora com observações na maior parte das estações, e os extremos da temperatura nessa hora. */
function agora(): PacoteHoje["agora"] {
  const o = dadosObservacoes();
  const t = o?.valores.temperatura;
  if (!o || !t) return null;
  const ids = Object.keys(t);
  for (let h = o.horas.length - 1; h >= 0; h--) {
    const comValor = ids.filter((id) => typeof t[id]?.[h] === "number");
    if (comValor.length < ids.length * 0.6) continue;
    let quente = comValor[0], fria = comValor[0];
    for (const id of comValor) {
      if (t[id][h]! > t[quente][h]!) quente = id;
      if (t[id][h]! < t[fria][h]!) fria = id;
    }
    return {
      hora: o.horas[h], estacoes: comValor.length,
      quente: { nome: o.estacoes[quente]?.nome ?? quente, valor: t[quente][h]! },
      fria: { nome: o.estacoes[fria]?.nome ?? fria, valor: t[fria][h]! },
    };
  }
  return null;
}

const COMBUSTIVEIS_HOJE = ["gasoleo", "gasolina95"];
/** Os preços nos postos: ordenar e contar (nenhuma média). Só entram os preços dos últimos 30 dias. */
function combustiveis(): PacoteHoje["combustiveis"] {
  const d = dadosCombustiveis();
  if (!d) return null;
  const limite = new Date(Date.parse(d.atualizado) - 30 * 86_400_000).toISOString().slice(0, 10);
  const tipos: CombustivelHoje[] = [];
  for (const id of COMBUSTIVEIS_HOJE) {
    const lista = d.postos
      .filter((p) => p.p[id] && p.p[id][0] > 0 && p.p[id][1].slice(0, 10) >= limite)
      .map((p) => ({ nome: p.n, concelho: p.mun, preco: p.p[id][0], data: p.p[id][1] }))
      .sort((a, b) => a.preco - b.preco || compararNomes(a.concelho, b.concelho));
    if (lista.length < 10) continue;
    const c0 = Math.round(lista[0].preco * 100), c1 = Math.round(lista.at(-1)!.preco * 100);
    const contagens = Array.from({ length: c1 - c0 + 1 }, () => 0);
    for (const p of lista) contagens[Math.round(p.preco * 100) - c0] += 1;
    tipos.push({ id, nome: d.combustiveis[id] ?? id, postos: lista.length, min: lista[0].preco, max: lista.at(-1)!.preco, contagens, baratos: lista.slice(0, 3) });
  }
  return tipos.length ? { atualizado: d.atualizado, tipos } : null;
}

function albufeiras(): PacoteHoje["albufeiras"] {
  const d = dadosAlbufeiras();
  const b = d?.boletins.at(-1);
  if (!d || !b) return null;
  const antes = boletimHaUmAno(d, b);
  const bacias = Object.values(b.bacias).filter((x) => x.atual !== null);
  return {
    data: b.data, percentagem: b.percentagem, haUmAno: antes?.percentagem ?? null, variacao: b.variacao_pct, url: b.url,
    bacias: bacias.length, acimaDaMedia: bacias.filter((x) => x.atual! >= x.media).length,
  };
}

/** Ultrapassagens dos limiares horários legais (NO₂ e ozono) nas últimas 24 horas: contam-se estações. */
function ar(): PacoteHoje["ar"] {
  const d = dadosAr();
  if (!d) return null;
  const comDados = new Set<string>();
  for (const pol of Object.values(d.valores)) for (const [id, v] of Object.entries(pol)) if (v.some((x) => x !== null)) comDados.add(id);
  const acima = POLUENTES.filter((p) => p.limite !== null).map((p) => {
    let max: { valor: number; estacao: string } | null = null;
    for (const [id, v] of Object.entries(d.valores[p.id] ?? {})) {
      for (const x of v) if (x !== null && (!max || x > max.valor)) max = { valor: x, estacao: d.estacoes[id]?.nome ?? id };
    }
    return {
      poluente: p.formula, nome: p.nome, limite: p.limiteNome!, limiteValor: p.limite!, max,
      n: Object.values(d.valores[p.id] ?? {}).filter((v) => v.some((x) => x !== null && x > p.limite!)).length,
    };
  });
  return { estacoes: comDados.size, hora: d.horas.at(-1) ?? d.atualizado, acima };
}

/** Os acontecimentos da democracia (posses, eleições) que fazem anos no dia. */
function nesteDia(d: string): PacoteHoje["nesteDia"] {
  try {
    return dadosDemocracia().eventos
      .filter((e) => e.data.slice(5) === d.slice(5) && e.data < d)
      .map((e) => ({ data: e.data, titulo: e.titulo, texto: e.texto }));
  } catch {
    return [];
  }
}

export async function pacoteHoje(): Promise<PacoteHoje> {
  const base = hojeLisboa();
  const slugs = new Map((await concelhos()).map((c) => [c.codigo, c.slug]));
  const dias: Record<string, DiaHoje> = {};
  for (const d of [base, somar(base, 1)]) {
    const dia = {
      data: d,
      ...solELua(d),
      ...feriados(d, slugs),
      proximoFeriado: proximoFeriado(d),
      ...tempoDoDia(d),
      avisos: avisosDoDia(d),
      incendio: incendioDoDia(d),
      ...publicacoes(d),
      bases: bases(d),
    };
    dias[d] = { ...dia, frases: analiseHoje(dia, { combustiveis: combustiveis(), albufeiras: albufeiras() }) };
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
    diario: diario(),
    aguas: aguas(),
    agora: agora(),
    combustiveis: combustiveis(),
    albufeiras: albufeiras(),
    ar: ar(),
    nesteDia: nesteDia(base),
    catalogoIne: catalogoINE().extraido_em || null,
    atualizado: { tempo: dadosTempo()?.atualizado ?? null, avisos: dadosMeteorologia()?.avisos_lidos ?? null },
  };
}

const NOMES_GRUPOS: Record<string, [string, string]> = {
  leis: ["lei", "leis"], "decretos-lei": ["decreto-lei", "decretos-leis"], "resolucoes-cm": ["resolução do Conselho de Ministros", "resoluções do Conselho de Ministros"],
  "resolucoes-ar": ["resolução da Assembleia", "resoluções da Assembleia"], portarias: ["portaria", "portarias"],
  presidente: ["decreto do Presidente", "decretos do Presidente"], regioes: ["ato das regiões autónomas", "atos das regiões autónomas"], outros: ["outro ato", "outros atos"],
};
/** Os atos do último dia do Diário da República: as leis e os decretos-leis primeiro. */
function diario(): PacoteHoje["diario"] {
  const d = dadosDR();
  if (!d) return null;
  const data = d.atos[0].data;
  const atos = d.atos.filter((a) => a.data === data);
  const conta = new Map<string, number>();
  for (const a of atos) conta.set(grupoDe(a.tipo), (conta.get(grupoDe(a.tipo)) ?? 0) + 1);
  const ordem = Object.keys(NOMES_GRUPOS);
  const grupos = [...conta.entries()].sort((a, b) => ordem.indexOf(a[0]) - ordem.indexOf(b[0]))
    .map(([id, n]) => ({ id, n, nome: NOMES_GRUPOS[id][n === 1 ? 0 : 1] }));
  const peso = (t: string) => ["leis", "decretos-lei", "resolucoes-cm", "portarias", "resolucoes-ar", "regioes", "outros", "presidente"].indexOf(grupoDe(t));
  const destaques = [...atos].sort((a, b) => peso(a.tipo) - peso(b.tipo)).slice(0, 3)
    .map((a) => ({ tipo: a.tipo, numero: a.numero, sumario: a.sumario, url: a.url }));
  return { data, total: atos.length, grupos, destaques };
}

/** As águas balneares do país pela classe da última época avaliada. */
function aguas(): PacoteHoje["aguas"] {
  const d = dadosAguas();
  if (!d) return null;
  const classes = classesOrdenadas(d).map((c) => ({ nome: c.n, tipo: c.tipo, n: d.pais[c.c] ?? 0 })).filter((c) => c.n > 0);
  const total = d.pais[d.total] ?? classes.reduce((t, c) => t + c.n, 0);
  return { ano: d.ano, total, excelentes: classes.find((c) => c.tipo === "excelente")?.n ?? 0, classes };
}
