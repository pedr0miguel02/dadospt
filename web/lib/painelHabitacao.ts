/**
 * O mercado da habitação num só sítio (/habitacao): os últimos valores oficiais do crédito, dos juros, das
 * prestações, das vendas, dos preços e da construção, arrumados como quem segue o mercado os procura. Cada
 * cartão é um indicador que já existe no site (com página própria, do Banco de Portugal ou do INE): aqui só
 * se juntam, com o valor e a variação que cada página mostra e a ligação para ela. Nada se calcula de novo.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { serieBP, urlIndicadorBP, type CopiaBP } from "./bportugal";
import { catalogoBPortugal } from "./catalogoBPortugal";
import { modeloPagina, paginaPorSlug, resumo, type Resumo } from "./dados";
import { anterior, POR_ANO } from "./periodos";
import type { Ponto, SerieCliente } from "./tipos";
import { variacaoSerie } from "./variacao";

/** Um indicador do painel: de uma página do site, de uma das suas linhas, ou do Banco de Portugal. */
type Fonte =
  | { pagina: string; nome?: string }
  | { pagina: string; linha: RegExp; nome: string }
  | { bportugal: string; nome?: string };

export interface CartaoPainel extends Resumo {
  href: string;
}

/** Um indicador do Banco de Portugal publicado só por região: uma linha por região, sem total do país. */
export interface RegioesPainel {
  nome: string;
  href: string;
  unidade: string;
  casas: number;
  periodo: string;
  freq: CartaoPainel["freq"];
  linhas: { nome: string; valor: number; antes: number | null }[];
}

export interface SeccaoPainel {
  id: string;
  titulo: string;
  texto: string;
  cartoes: CartaoPainel[];
  regioes: RegioesPainel | null;
  /** Outros indicadores do tema para ir mais longe (as páginas do INE com as escolhas por dentro). */
  ligacoes: { href: string; nome: string }[];
}

const SECCOES: { id: string; titulo: string; texto: string; fontes: Fonte[]; regioes?: string; ligacoes?: { href: string; nome: string }[] }[] = [
  {
    id: "h-incumprimento",
    titulo: "Incumprimento e dívidas",
    texto: "O crédito à habitação com prestações em atraso, os créditos que os bancos dão como difíceis de recuperar e o peso das dívidas no rendimento das famílias.",
    regioes: "vencido-habitacao-regiao",
    fontes: [
      { pagina: "credito-malparado" },
      { pagina: "dividas-das-familias" },
    ],
  },
  {
    id: "h-credito",
    titulo: "Crédito à habitação",
    texto: "Quanto os bancos emprestam todos os meses para comprar casa e quanto as famílias ainda devem.",
    fontes: [
      { pagina: "credito-a-habitacao" },
      { bportugal: "12557378" },
      { bportugal: "13201811" },
      { bportugal: "13201812" },
      { bportugal: "12710760", nome: "Amortizações antecipadas totais" },
      { bportugal: "12710761", nome: "Amortizações antecipadas parciais" },
    ],
  },
  {
    id: "h-juros",
    titulo: "Taxas de juro",
    texto: "O juro dos créditos novos, o juro médio de todos os créditos em curso e as taxas de referência.",
    fontes: [
      { pagina: "taxa-credito-habitacao" },
      { pagina: "juro-do-credito-a-habitacao" },
      { pagina: "euribor", linha: /EURIBOR1YD_/, nome: "Euribor a 12 meses" },
      { pagina: "euribor", linha: /EURIBOR6MD_/, nome: "Euribor a 6 meses" },
      { pagina: "taxa-de-juro-do-bce" },
      { bportugal: "13201816" },
    ],
    ligacoes: [
      { href: "/indicadores/custo-do-credito-a-habitacao-na-zona-euro", nome: "O custo dos novos créditos à habitação em Portugal e nos outros países da Zona Euro (BCE)" },
      { href: "/indicadores/bportugal?c=13201814", nome: "Juro dos contratos novos, das renegociações e das transferências de crédito à habitação" },
    ],
  },
  {
    id: "h-taxa",
    titulo: "Taxa fixa, mista ou variável",
    texto: "Que parte do crédito à habitação tem cada tipo de taxa: nos contratos novos de cada mês e em todos os créditos em curso.",
    fontes: [
      { bportugal: "12710766", nome: "Novos créditos a taxa mista" },
      { bportugal: "12710767", nome: "Novos créditos a taxa variável" },
      { bportugal: "12710765", nome: "Novos créditos a taxa fixa" },
      { bportugal: "12710774", nome: "Crédito em curso a taxa variável" },
      { bportugal: "12710773", nome: "Crédito em curso a taxa mista" },
      { bportugal: "12710777", nome: "Crédito em curso indexado à Euribor a 12 meses" },
    ],
  },
  {
    id: "h-prestacoes",
    titulo: "Prestações",
    texto: "Quanto as famílias pagam por mês ao banco pela casa.",
    fontes: [
      { bportugal: "12710797", nome: "Prestação média do crédito à casa própria permanente" },
      { pagina: "prestacao-da-casa" },
      { bportugal: "13201813" },
    ],
  },
  {
    id: "h-vendas",
    titulo: "Vendas e preços",
    texto: "Quantas casas se vendem, a que preço e quanto os bancos as avaliam.",
    fontes: [
      { pagina: "transacoes" },
      { pagina: "preco-das-casas" },
      { pagina: "preco-por-metro-quadrado" },
      { pagina: "avaliacao-bancaria" },
      { pagina: "rendas" },
      { pagina: "precos-das-casas-face-ao-rendimento" },
    ],
    ligacoes: [
      { href: "/indicadores/ver?c=0014769", nome: "Casas compradas por famílias, pelo país de naturalidade do comprador" },
    ],
  },
  {
    id: "h-construcao",
    titulo: "Construção",
    texto: "As casas que começam a ser feitas (licenças), as que ficam prontas e quanto custa construí-las.",
    fontes: [
      { pagina: "licencas-de-construcao" },
      { pagina: "construcao" },
      { pagina: "custo-de-construcao" },
    ],
  },
];

/** Os últimos 10 anos da série, para a pequena linha; o valor e a variação vêm da série toda. */
function deSerie(base: Omit<CartaoPainel, "ultimo" | "variacao" | "serie" | "casas" | "unidade" | "freq">, s: SerieCliente): CartaoPainel | null {
  const ultimo = [...s.pontos].reverse().find((x) => x[1] !== null) as Ponto | undefined;
  if (!ultimo) return null;
  const corte = anterior(ultimo[0], s.freq, POR_ANO[s.freq] * 10);
  return {
    ...base,
    unidade: s.unidade,
    casas: s.casas,
    freq: s.freq,
    ultimo,
    variacao: variacaoSerie(s),
    serie: { ...s, pontos: s.pontos.filter((x) => x[0] > corte) },
  };
}

function cartao(f: Fonte): CartaoPainel | null {
  if ("bportugal" in f) {
    const cat = catalogoBPortugal();
    const ind = cat.indicadores[f.bportugal];
    const ficheiro = path.resolve(process.env.DADOS_DIR ?? path.resolve(process.cwd(), "..", "data"), "bportugal", `${f.bportugal}.json`);
    if (!ind || !existsSync(ficheiro)) return null;
    const copia = JSON.parse(readFileSync(ficheiro, "utf-8")) as CopiaBP;
    const nome = f.nome ?? ind.nome;
    const s = serieBP(copia, ind, cat, nome, nome);
    return deSerie({
      slug: `bp-${f.bportugal}`, id: s.id, nome, pergunta: nome, tema: ind.tema, fonte: "Banco de Portugal",
      proxima: null, publicado: null, atualizado: copia.atualizado ?? null, soEntrou: false, href: urlIndicadorBP(f.bportugal),
    }, s);
  }
  const p = paginaPorSlug(f.pagina);
  if (!p) return null;
  const r = resumo(p);
  if (!("linha" in f)) return { ...r, nome: f.nome ?? r.nome, href: `/indicadores/${p.slug}` };
  const m = modeloPagina(f.pagina);
  const s = m?.vistas[0].grupos.flatMap((g) => g.series).find((x) => f.linha.test(x.id));
  if (!s) return null;
  return deSerie({ ...r, slug: `${p.slug}-${s.id}`, nome: f.nome, pergunta: f.nome, href: `/indicadores/${p.slug}` }, { ...s, nome: f.nome });
}

/** Os membros de um grupo do Banco de Portugal por região, no último período que todos têm. */
function regioes(grupo: string): RegioesPainel | null {
  const cat = catalogoBPortugal();
  const g = cat.grupos[grupo];
  if (!g) return null;
  const pasta = path.resolve(process.env.DADOS_DIR ?? path.resolve(process.cwd(), "..", "data"), "bportugal");
  const membros = g.membros.map((m) => {
    const f = path.resolve(pasta, `${m}.json`);
    return existsSync(f) ? { m, c: JSON.parse(readFileSync(f, "utf-8")) as CopiaBP } : null;
  }).filter((x): x is { m: string; c: CopiaBP } => x !== null);
  if (!membros.length) return null;
  // O período mais recente com valor em todas as regiões (uma região atrasada não fica de fora)
  const ultimos = membros.map(({ c }) => [...c.pontos].reverse().find((p) => p[1] !== null)?.[0] ?? "");
  const periodo = ultimos.reduce((a, b) => (b < a ? b : a));
  const ind = cat.indicadores[membros[0].m];
  const s = serieBP(membros[0].c, ind, cat);
  const linhas = membros.map(({ m, c }) => {
    const i = c.pontos.findIndex((p) => p[0] === periodo);
    const antes = i >= 0 ? c.pontos.find((p) => p[0] === anterior(periodo, c.freq, POR_ANO[c.freq]))?.[1] ?? null : null;
    return { nome: cat.indicadores[m]?.rotulo_grupo ?? m, valor: i >= 0 ? (c.pontos[i][1] as number) : NaN, antes: antes as number | null };
  }).filter((l) => Number.isFinite(l.valor));
  return { nome: g.nome, href: urlIndicadorBP(membros[0].m), unidade: s.unidade, casas: s.casas, periodo, freq: s.freq, linhas };
}

export function painelHabitacao(): SeccaoPainel[] {
  return SECCOES.map((s) => ({
    id: s.id,
    titulo: s.titulo,
    texto: s.texto,
    cartoes: s.fontes.map(cartao).filter((c): c is CartaoPainel => c !== null),
    regioes: s.regioes ? regioes(s.regioes) : null,
    ligacoes: s.ligacoes ?? [],
  })).filter((s) => s.cartoes.length > 0);
}
