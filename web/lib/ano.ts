/**
 * "2026 em números": o ano nos dados oficiais que o site guarda.
 *
 * Nada se estima nem se calcula de novo: escolhem-se os valores que as fontes publicaram para o ano, põem-se
 * ao lado dos do ano anterior, contam-se ocorrências e ordenam-se valores (o mais alto e o mais baixo de
 * uma série, o lugar de Portugal entre os países da UE).
 */
import "server-only";

import { hojeLisboa } from "./calendario";
import { indicadoresEuropeus, paginaPorSlug, paginas, type Pagina } from "./dados";
import { nacionais, type TipoNacional } from "./eleicoes";
import { candidaturas, participacao, sobreValidos } from "./eleicoesCalc";
import { arredondar, casasPadrao } from "./formato";
import { compararNomes } from "./ordem";
import { PAISES_UE } from "./paisesUE";
import { dadosParlamento } from "./parlamento";
import { emPeriodo, periodoLongo } from "./periodos";
import type { Frequencia, Polaridade } from "./tipos";

export { anosComPagina, PRIMEIRO_ANO } from "./anos";

/** Os indicadores que abrem a página, com o ano posto ao lado do anterior. */
const DO_ANO = [
  "confianca-dos-consumidores", "credito-a-habitacao", "crescimento-do-pib", "desemprego", "divida-publica", "emprego", "euribor",
  "exportacoes-de-bens", "inflacao", "nascimentos", "preco-das-casas", "precos-dos-alimentos", "rendas", "salario-medio", "transacoes", "turismo",
];

export interface LadoALado {
  slug: string;
  nome: string;
  tema: string;
  unidade: string;
  casas: number;
  freq: Frequencia;
  polaridade: Polaridade;
  /** Um valor por mês (12) ou trimestre (4), ou null. */
  ano: (number | null)[];
  anterior: (number | null)[];
  /** O último período do ano com valor (índice em `ano`). */
  ultimo: number;
  periodo: string;
  quandoAnterior: string;
  provisorio: boolean;
  fonte: string;
}

export interface Recorde {
  slug: string;
  nome: string;
  tema: string;
  unidade: string;
  casas: number;
  polaridade: Polaridade;
  valor: number;
  periodo: string;
  /** O ano em que a série (ou o troço comparável, depois de uma quebra) começa. */
  desde: string;
  /** O recorde anterior e quando foi. */
  antes: { valor: number; periodo: string };
}

export interface Podio {
  slug: string;
  nome: string;
  tema: string;
  unidade: string;
  casas: number;
  lugar: number;
  de: number;
  valor: number;
  periodo: string;
  medida: string | null;
}

export interface EleicaoDoAno {
  tipo: string;
  titulo: string;
  data: string;
  href: string;
  /** As candidaturas mais votadas: nome, percentagem e, se houver, mandatos. */
  primeiros: { nome: string; pct: number; mandatos: number; partidos: string[]; cores: string[] }[];
  sobreValidos: boolean;
  participacao: number | null;
}

export interface Ano {
  ano: number;
  ate: string;
  completo: boolean;
  valores: number;
  indicadores: number;
  fontes: number;
  ladoALado: LadoALado[];
  maximos: Recorde[];
  minimos: Recorde[];
  melhores: Podio[];
  piores: Podio[];
  eleicoes: EleicaoDoAno[];
  parlamento: { votacoes: number; aprovadas: number; rejeitadas: number; unanimes: number; entradas: number } | null;
}

type Obs = { periodo: string; valor: number; provisorio?: boolean };

function observacoes(p: Pagina): Obs[] {
  return p.ficheiro.observacoes.filter((o) => o.valor !== null) as Obs[];
}

function ladoALado(slug: string, ano: number): LadoALado | null {
  const p = paginaPorSlug(slug);
  if (!p) return null;
  const f = p.ficheiro;
  const freq = f.frequencia as Frequencia;
  if (freq !== "mensal" && freq !== "trimestral") return null;
  const n = freq === "mensal" ? 12 : 4;
  const chave = (a: number, k: number) => (freq === "mensal" ? `${a}-${String(k + 1).padStart(2, "0")}` : `${a}-Q${k + 1}`);
  const mapa = new Map(observacoes(p).map((o) => [o.periodo, o]));
  const deAno = (a: number) => Array.from({ length: n }, (_, k) => mapa.get(chave(a, k))?.valor ?? null);
  const atual = deAno(ano);
  const anterior = deAno(ano - 1);
  let ultimo = -1;
  for (let k = n - 1; k >= 0; k--) if (atual[k] !== null) { ultimo = k; break; }
  if (ultimo < 0 || anterior[ultimo] === null) return null;
  return {
    slug, nome: f.nome, tema: f.tema, unidade: f.unidade, casas: casasPadrao(f.unidade, f.tipo_valor, f.casas), freq, polaridade: f.polaridade,
    ano: atual, anterior, ultimo, periodo: periodoLongo(chave(ano, ultimo), freq), quandoAnterior: emPeriodo(chave(ano - 1, ultimo), freq),
    provisorio: !!mapa.get(chave(ano, ultimo))?.provisorio, fonte: f.fonte.entidade,
  };
}

/** Os máximos e mínimos de cada série atingidos no ano, comparando só com o troço depois da última quebra. */
function recordes(ano: number): { maximos: Recorde[]; minimos: Recorde[] } {
  const maximos: Recorde[] = [];
  const minimos: Recorde[] = [];
  const a = String(ano);
  for (const p of paginas()) {
    const f = p.ficheiro;
    if (f.frequencia === "diaria" || f.frequencia === "semanal") continue;
    const freq = f.frequencia as Frequencia;
    const quebras = [...(f.quebras ?? []), ...f.observacoes.filter((o) => o.quebra).map((o) => o.periodo)].sort();
    const desdeQuebra = quebras.filter((q) => q <= `${a}~`).at(-1);
    const obs = observacoes(p).filter((o) => !desdeQuebra || o.periodo >= desdeQuebra);
    const antes = obs.filter((o) => o.periodo < a);
    const doAno = obs.filter((o) => o.periodo.startsWith(a));
    // Só séries com pelo menos dez anos de valores antes do ano (e algum valor no ano)
    if (!doAno.length || !antes.length || Number(antes[0].periodo.slice(0, 4)) > ano - 10) continue;
    const base = { slug: p.slug, nome: f.nome, tema: f.tema, unidade: f.unidade, casas: casasPadrao(f.unidade, f.tipo_valor, f.casas), polaridade: f.polaridade, desde: antes[0].periodo.slice(0, 4) };
    const maxAntes = antes.reduce((x, y) => (y.valor >= x.valor ? y : x));
    const minAntes = antes.reduce((x, y) => (y.valor <= x.valor ? y : x));
    const maxAno = doAno.reduce((x, y) => (y.valor > x.valor ? y : x));
    const minAno = doAno.reduce((x, y) => (y.valor < x.valor ? y : x));
    const casas = base.casas;
    // Diferenças que desaparecem no arredondamento do site não contam como recorde
    const r = (v: number) => arredondar(v, casas);
    if (r(maxAno.valor) > r(maxAntes.valor)) {
      maximos.push({ ...base, valor: maxAno.valor, periodo: periodoLongo(maxAno.periodo, freq), antes: { valor: maxAntes.valor, periodo: periodoLongo(maxAntes.periodo, freq) } });
    }
    if (r(minAno.valor) < r(minAntes.valor)) {
      minimos.push({ ...base, valor: minAno.valor, periodo: periodoLongo(minAno.periodo, freq), antes: { valor: minAntes.valor, periodo: periodoLongo(minAntes.periodo, freq) } });
    }
  }
  const ordem = (x: Recorde, y: Recorde) => compararNomes(x.nome, y.nome);
  return { maximos: maximos.sort(ordem), minimos: minimos.sort(ordem) };
}

/** Onde Portugal fica entre os três primeiros ou os três últimos da UE, nos valores mais recentes até ao ano. */
function podios(ano: number): { melhores: Podio[]; piores: Podio[] } {
  const melhores: Podio[] = [];
  const piores: Podio[] = [];
  const ue = new Set(PAISES_UE.map((p) => p.codigo));
  for (const ind of indicadoresEuropeus()) {
    if (ind.ambito !== "UE" || ind.polaridade === "neutra") continue;
    const a = Number(ind.periodo.slice(0, 4));
    if (a < ano - 1 || a > ano) continue;
    // Só os países da UE (algumas comparações do Eurostat incluem a Noruega, a Islândia ou a Suíça)
    const i = { ...ind, paises: ind.paises.filter((p) => ue.has(p.codigo)) };
    const pt = i.paises.find((p) => p.codigo === "PT");
    if (!pt || i.paises.length < 20) continue;
    const melhor = (v: number) => (i.polaridade === "mais_melhor" ? v > pt.valor : v < pt.valor);
    const pior = (v: number) => (i.polaridade === "mais_melhor" ? v < pt.valor : v > pt.valor);
    const lugar = 1 + i.paises.filter((p) => melhor(p.valor)).length;
    const lugarDoFim = 1 + i.paises.filter((p) => pior(p.valor)).length;
    const base = { slug: i.slug, nome: i.nome, tema: i.tema, unidade: i.unidade, casas: i.casas, de: i.paises.length, valor: pt.valor, periodo: periodoLongo(i.periodo, i.freq), medida: i.medida };
    if (lugar <= 3) melhores.push({ ...base, lugar });
    else if (lugarDoFim <= 3) piores.push({ ...base, lugar: i.paises.length - lugarDoFim + 1 });
  }
  const ordem = (x: Podio, y: Podio) => x.lugar - y.lugar || compararNomes(x.nome, y.nome);
  return { melhores: melhores.sort(ordem), piores: piores.sort((x, y) => y.lugar - x.lugar || compararNomes(x.nome, y.nome)) };
}

const TITULOS: Record<TipoNacional, string> = { legislativas: "Eleições legislativas", presidenciais: "Eleições presidenciais", europeias: "Eleições europeias" };

function eleicoes(ano: number): EleicaoDoAno[] {
  const res: EleicaoDoAno[] = [];
  for (const tipo of ["legislativas", "presidenciais", "europeias"] as TipoNacional[]) {
    const lista = nacionais(tipo).eleicoes.filter((e) => e.data.startsWith(String(ano)));
    for (const e of lista) {
      const pr = tipo === "presidenciais" ? e.id : undefined;
      const volta = /-(\d)$/.exec(e.id)?.[1];
      const cs = candidaturas(e.total, pr);
      res.push({
        tipo,
        titulo: `${TITULOS[tipo]}${volta ? `, ${volta}.ª volta` : ""}`,
        data: e.data,
        href: `/eleicoes/${tipo}`,
        primeiros: cs.slice(0, tipo === "presidenciais" ? 2 : 3).map((c) => ({ nome: pr ? c.sigla : c.nome, pct: c.pct, mandatos: c.mandatos, partidos: pr ? [] : c.partidos.map((q) => q.id), cores: c.cores })),
        sobreValidos: sobreValidos(pr),
        participacao: participacao(e.total),
      });
    }
  }
  return res.sort((a, b) => (a.data < b.data ? -1 : 1));
}

function parlamento(ano: number): Ano["parlamento"] {
  const d = dadosParlamento();
  if (!d) return null;
  const a = String(ano);
  let votacoes = 0, aprovadas = 0, rejeitadas = 0, unanimes = 0;
  for (const i of d.iniciativas) {
    for (const v of i.votos ?? []) {
      if (!v.data.startsWith(a)) continue;
      votacoes += 1;
      if (/^aprovad/i.test(v.resultado)) aprovadas += 1;
      else if (/^rejeitad/i.test(v.resultado)) rejeitadas += 1;
      if (v.unanime) unanimes += 1;
    }
  }
  const entradas = d.iniciativas.filter((i) => i.entrada?.startsWith(a)).length;
  // A legislatura guardada pode ter começado a meio do ano: sem votações, não há nada a mostrar
  return votacoes ? { votacoes, aprovadas, rejeitadas, unanimes, entradas } : null;
}

export function dadosDoAno(ano: number): Ano {
  const hoje = hojeLisboa();
  const a = String(ano);
  let valores = 0;
  const indicadores = new Set<string>();
  const fontes = new Set<string>();
  for (const p of paginas()) {
    const n = p.ficheiro.observacoes.filter((o) => o.valor !== null && o.periodo.startsWith(a)).length;
    if (!n) continue;
    valores += n;
    indicadores.add(p.slug);
    fontes.add(p.ficheiro.fonte.entidade);
  }
  return {
    ano,
    ate: hoje,
    completo: Number(hoje.slice(0, 4)) > ano,
    valores,
    indicadores: indicadores.size,
    fontes: fontes.size,
    ladoALado: DO_ANO.map((s) => ladoALado(s, ano)).filter((x): x is LadoALado => x !== null).sort((x, y) => compararNomes(x.nome, y.nome)),
    ...recordes(ano),
    ...podios(ano),
    eleicoes: eleicoes(ano),
    parlamento: parlamento(ano),
  };
}
