/**
 * As contas das câmaras municipais desde 2003 (DGAL, contas de gerência): junta as contas de 2003 a 2019
 * (contas_historico.json e contas_historico_rubricas.json, em POCAL) com as que há desde 2020 (contas.json e
 * contas_receita/contas_despesa.json, em SNC-AP). A classificação económica é a mesma nas duas épocas (Decreto-Lei
 * n.º 26/2002), por isso cada capítulo e cada rubrica escolhida aqui é uma só série.
 *
 * Também o balanço e os resultados (desde 2020) e as transferências do Orçamento do Estado do ano corrente.
 * «Todas as câmaras» é a soma simples das contas publicadas, rubrica a rubrica.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { dadosContas, type DadosContas } from "./autarquias";
import { NOMES_DESPESAS, NOMES_RECEITAS } from "./contasCamaras";
import type { HistoricoContas, IndiceRubricas, LadoHistorico, LinhaHistorico, RubricaIndice, RubricaTodas } from "./contasLongasTipos";

export const TODAS = "portugal";
type Valores = (number | null)[];

function ler<T>(nome: string): T | null {
  const f = path.join(process.cwd(), "..", "data", "autarquias", nome);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
}
function guardado<T>(fazer: () => T): () => T {
  let v: { x: T } | null = null;
  return () => (v ??= { x: fazer() }).x;
}

interface Rubricas { anos: string[]; camaras: Record<string, Record<string, Valores>> }
const antigas = guardado(() => ler<DadosContas>("contas_historico.json"));
const rubricasAntigas = guardado(() => ler<Rubricas & { desde: Record<string, number>; sem_investimento: Record<string, string[]> }>("contas_historico_rubricas.json"));
const receitaNova = guardado(() => ler<Rubricas>("contas_receita.json"));
const despesaNova = guardado(() => ler<Rubricas>("contas_despesa.json"));

/** Todos os anos com contas, de 2003 até ao mais recente. */
export const anosLongos = guardado(() => [...Object.keys(antigas()?.anos ?? {}), ...Object.keys(dadosContas()?.anos ?? {})].sort());

const contasDoAno = (a: string) => antigas()?.anos[a] ?? dadosContas()?.anos[a];
/** Os códigos das câmaras com contas em algum ano, por ordem. */
export const codigosComContas = guardado(() => Object.keys(dadosContas()?.anos[anosLongos().at(-1)!]?.despesas ?? {}).sort());

/** Um capítulo (ou um dos impostos municipais) de uma câmara, em cada ano. */
function capitulo(codigo: string, lado: "receitas" | "despesas", chave: string): Valores {
  return anosLongos().map((a) => {
    const c = contasDoAno(a);
    const ordem = (antigas()?.anos[a] ? antigas() : dadosContas())![lado];
    return c?.[lado][codigo]?.[ordem.indexOf(chave)] ?? null;
  });
}

/** Uma rubrica pelo código (10 algarismos) de uma câmara, em cada ano: 0 quando a câmara tem contas e não a usou. */
function rubrica(codigo: string, lado: "r" | "d", cod: string): Valores {
  const h = rubricasAntigas();
  const n = lado === "r" ? receitaNova() : despesaNova();
  const chave = lado === "r" ? `r${cod}` : cod;
  const desde = h?.desde[chave];
  // Os tipos de bem (07.01.02, 07.01.03.05…) vêm de um quadro próprio, com todos os anos
  const investimento = lado === "d" && cod.startsWith("07") && !desde;
  return anosLongos().map((a) => {
    const kn = n?.anos.indexOf(a) ?? -1;
    const temContas = Boolean(contasDoAno(a)?.[lado === "r" ? "receitas" : "despesas"][codigo]);
    if (!temContas) return null;
    if (kn >= 0) return n!.camaras[codigo]?.[cod]?.[kn] ?? 0;
    if (investimento ? h?.sem_investimento[a]?.includes(codigo) : !desde || Number(a) < desde) return null;
    return h?.camaras[codigo]?.[chave]?.[h.anos.indexOf(a)] ?? 0;
  });
}

const somar = (vs: Valores[]): Valores => anosLongos().map((_, i) => {
  const com = vs.map((v) => v[i]).filter((x): x is number => x !== null);
  return com.length ? com.reduce((t, x) => t + x, 0) : null;
});

// ---------------------------------------------------------------- o que se mostra em cada lado

/** Uma linha: um capítulo («c:»), uma ou mais rubricas somadas («x:»). */
interface Definicao { chave: string; nome: string; nivel?: 0 | 1; capitulo?: string; rubricas?: string[] }

const cap = (chave: string, nome: string): Definicao => ({ chave, nome, capitulo: chave });
const sub = (nome: string, ...rubricas: string[]): Definicao => ({ chave: rubricas[0], nome, nivel: 1, rubricas });

const RECEITA: Definicao[] = [
  cap("impostos_diretos", NOMES_RECEITAS.impostos_diretos),
  { chave: "imi", nome: "IMI", nivel: 1, capitulo: "imi" },
  { chave: "imt", nome: "IMT", nivel: 1, capitulo: "imt" },
  { chave: "derrama", nome: "Derrama", nivel: 1, capitulo: "derrama" },
  { chave: "iuc", nome: "IUC", nivel: 1, capitulo: "iuc" },
  cap("impostos_indiretos", NOMES_RECEITAS.impostos_indiretos),
  cap("taxas", NOMES_RECEITAS.taxas),
  sub("Taxas", "0401000000"),
  sub("Multas e outras penalidades", "0402000000"),
  cap("rendimentos", NOMES_RECEITAS.rendimentos),
  cap("transf_correntes", NOMES_RECEITAS.transf_correntes),
  sub("Fundo de Equilíbrio Financeiro (corrente)", "0603010100"),
  sub("Fundo Social Municipal", "0603010200"),
  sub("Participação no IRS", "0603010300"),
  cap("vendas", NOMES_RECEITAS.vendas),
  cap("outras_correntes", NOMES_RECEITAS.outras_correntes),
  cap("venda_investimento", NOMES_RECEITAS.venda_investimento),
  cap("transf_capital", NOMES_RECEITAS.transf_capital),
  sub("Fundo de Equilíbrio Financeiro (capital)", "1003010100"),
  sub("Participação comunitária em projetos cofinanciados", "1003070000"),
  cap("ativos", NOMES_RECEITAS.ativos),
  cap("passivos", NOMES_RECEITAS.passivos),
  sub("A curto prazo", "1205000000"),
  sub("A médio e longo prazo", "1206000000"),
  cap("outras_capital", NOMES_RECEITAS.outras_capital),
  cap("reposicoes", NOMES_RECEITAS.reposicoes),
];

const DESPESA: Definicao[] = [
  cap("pessoal", NOMES_DESPESAS.pessoal),
  sub("Remunerações certas e permanentes", "0101000000"),
  sub("Abonos variáveis ou eventuais", "0102000000"),
  sub("Segurança social", "0103000000"),
  cap("bens_servicos", NOMES_DESPESAS.bens_servicos),
  sub("Aquisição de bens", "0201000000"),
  sub("Aquisição de serviços", "0202000000"),
  cap("juros", NOMES_DESPESAS.juros),
  cap("transf_correntes", NOMES_DESPESAS.transf_correntes),
  sub("Administração local", "0405000000"),
  sub("Instituições sem fins lucrativos", "0407000000"),
  sub("Famílias", "0408000000"),
  cap("subsidios", NOMES_DESPESAS.subsidios),
  cap("outras_correntes", NOMES_DESPESAS.outras_correntes),
  cap("investimento", NOMES_DESPESAS.investimento),
  sub("Investimentos", "0701000000"),
  sub("Bens de domínio público", "0703000000"),
  sub("Locação financeira", "0702000000"),
  cap("transf_capital", NOMES_DESPESAS.transf_capital),
  sub("Administração local", "0805000000"),
  sub("Instituições sem fins lucrativos", "0807000000"),
  cap("ativos", NOMES_DESPESAS.ativos),
  cap("passivos", NOMES_DESPESAS.passivos),
  sub("A curto prazo", "1005000000"),
  sub("A médio e longo prazo", "1006000000"),
  cap("outras_capital", NOMES_DESPESAS.outras_capital),
];

/** As rubricas do investimento por tipo de bem: junta a obra em bens da câmara (07.01) e em bens de domínio público (07.03). */
const tipo = (nome: string, ...cs: string[]): Definicao => ({ chave: `t${cs[0]}`, nome, rubricas: cs.map((c) => c.padEnd(10, "0")) });
const INVESTIMENTO: Definicao[] = [
  tipo("Habitação", "070102"),
  tipo("Escolas e creches", "07010305", "07010304", "07030205", "07030204"),
  tipo("Ruas, viadutos e arruamentos", "07010401", "07030301"),
  tipo("Viação rural", "07010408", "07030308"),
  tipo("Instalações desportivas e recreativas", "07010302", "07010406", "07030202", "07030306"),
  tipo("Parques e jardins", "07010405", "07030305"),
  tipo("Abastecimento de água", "07010407", "07030307"),
  tipo("Esgotos e tratamento de águas residuais", "07010402", "07010403", "07030302", "07030303"),
  tipo("Iluminação pública e distribuição de energia", "07010404", "07010410", "07030304", "07030310"),
  tipo("Sinalização e trânsito", "07010409", "07030309"),
  tipo("Instalações de serviços", "07010301", "07030201"),
  tipo("Mercados e lares de terceira idade", "07010303", "07010306", "07030203", "07030206"),
  tipo("Outros edifícios", "07010307", "07030207"),
  tipo("Cemitérios e tratamento de resíduos", "07010412", "07010411", "07030312", "07030311"),
  tipo("Outras construções", "07010413", "07030313", "070105"),
  tipo("Terrenos e recursos naturais", "070101", "070301"),
  tipo("Património histórico, artístico e cultural", "070305", "070112"),
  tipo("Material de transporte", "070106"),
  tipo("Informática", "070107", "070108"),
  tipo("Equipamento básico, administrativo e ferramentas", "070110", "070109", "070111"),
  tipo("Outros investimentos", "070115", "070113", "070114", "070304", "070306"),
  tipo("Locação financeira", "0702"),
];

const NOMES_LADO: Record<LadoHistorico["id"], { nome: string; total: string; defs: Definicao[] }> = {
  r: { nome: "Receita", total: "Receita cobrada", defs: RECEITA },
  d: { nome: "Despesa", total: "Despesa paga", defs: DESPESA },
  i: { nome: "Investimento por tipo", total: "Investimento", defs: INVESTIMENTO },
};

const PARTE_DE_CAPITULO = new Set(["imi", "imt", "iuc", "derrama"]);

function valoresDe(codigo: string, lado: LadoHistorico["id"], d: Definicao): Valores {
  if (codigo === TODAS) return nacionais().get(`${lado}:${d.chave}`) ?? [];
  if (d.capitulo) {
    const v = capitulo(codigo, lado === "r" ? "receitas" : "despesas", d.capitulo);
    // As reposições não estão nos quadros anteriores a 2020
    return d.capitulo === "reposicoes" ? v.map((x, i) => (antigas()?.anos[anosLongos()[i]] ? null : x)) : v;
  }
  const v = somar(d.rubricas!.map((c) => rubrica(codigo, lado === "r" ? "r" : "d", c)));
  // Nos anos em que o quadro do investimento não fecha, a câmara fica sem nenhum dos tipos
  return lado === "i" ? v.map((x, i) => (rubricasAntigas()?.sem_investimento[anosLongos()[i]]?.includes(codigo) ? null : x)) : v;
}

const nacionais = guardado(() => {
  const m = new Map<string, Valores>();
  for (const lado of ["r", "d", "i"] as const) {
    for (const d of NOMES_LADO[lado].defs) m.set(`${lado}:${d.chave}`, somar(codigosComContas().map((c) => valoresDe(c, lado, d))));
  }
  return m;
});

function totalDe(codigo: string, lado: LadoHistorico["id"]): Valores {
  return somar(NOMES_LADO[lado].defs.filter((d) => !d.nivel && !PARTE_DE_CAPITULO.has(d.chave)).map((d) => valoresDe(codigo, lado, d)));
}
const totaisNacionais = guardado(() => ({ r: totalDe(TODAS, "r"), d: totalDe(TODAS, "d"), i: totalDe(TODAS, "i") }));

/** A receita, a despesa e o investimento por tipo de uma câmara (ou de todas), em cada ano desde 2003. */
export function historicoDaCamara(codigo: string): HistoricoContas | null {
  const anos = anosLongos();
  if (anos.length < 2) return null;
  const lados = (["r", "d", "i"] as const).map((id): LadoHistorico => {
    const { nome, total, defs } = NOMES_LADO[id];
    const tn = totaisNacionais()[id];
    const linhas = defs.map((d): LinhaHistorico => {
      const valores = valoresDe(codigo, id, d);
      const nac = nacionais().get(`${id}:${d.chave}`)!;
      return {
        chave: d.chave, nome: d.nome, nivel: d.nivel ?? 0, valores,
        // O peso da rubrica nas contas de todas as câmaras juntas, em décimas de ponto percentual (para comparar)
        ...(codigo === TODAS ? {} : { todas: nac.map((x, i) => (x === null || !tn[i] ? null : Math.round((x / tn[i]!) * 1000))) }),
      };
    });
    return { id, nome, nomeTotal: total, total: totalDe(codigo, id), linhas: linhas.filter((l) => l.valores.some((v) => v)) };
  });
  return { anos, lados };
}

/** O mesmo para um grupo de câmaras (as de um distrito ou de uma região): a soma das contas de cada uma. */
export function historicoDoGrupo(codigos: string[]): HistoricoContas | null {
  const hs = codigos.map(historicoDaCamara).filter((h): h is HistoricoContas => h !== null);
  if (!hs.length) return null;
  const juntar = (vs: (number | null)[][]) => anosLongos().map((_, i) => {
    const com = vs.map((v) => v[i]).filter((x): x is number => x !== null);
    return com.length ? com.reduce((t, x) => t + x, 0) : null;
  });
  return {
    anos: hs[0].anos,
    lados: (["r", "d", "i"] as const).map((id, k): LadoHistorico => {
      const tn = totaisNacionais()[id];
      const seus = hs.map((h) => h.lados[k]);
      return {
        id, nome: NOMES_LADO[id].nome, nomeTotal: NOMES_LADO[id].total, total: juntar(seus.map((l) => l.total)),
        linhas: NOMES_LADO[id].defs.flatMap((d): LinhaHistorico[] => {
          const com = seus.flatMap((l) => l.linhas.filter((x) => x.chave === d.chave));
          if (!com.length) return [];
          const nac = nacionais().get(`${id}:${d.chave}`)!;
          return [{ chave: d.chave, nome: d.nome, nivel: d.nivel ?? 0, valores: juntar(com.map((x) => x.valores)), todas: nac.map((x, i) => (x === null || !tn[i] ? null : Math.round((x / tn[i]!) * 1000))) }];
        }),
      };
    }),
  };
}

/** Os anos em que faltam contas de câmaras (para a nota da soma de todas): {ano: códigos}. */
export function camarasSemContas(): Record<string, string[]> {
  const res: Record<string, string[]> = {};
  for (const a of anosLongos()) {
    const falta = codigosComContas().filter((c) => !contasDoAno(a)?.despesas[c]);
    if (falta.length) res[a] = falta;
  }
  return res;
}
/** Os anos em que faltam os tipos de investimento de câmaras (as rubricas publicadas não somam o total). */
export const camarasSemTipos = () => rubricasAntigas()?.sem_investimento ?? {};

// ---------------------------------------------------------------- uma rubrica em todas as câmaras

/** As rubricas que são um capítulo ou um dos impostos: têm série desde 2003 em contas_historico.json. */
const CAPITULOS: Record<"r" | "d", Record<string, string>> = {
  r: {
    "0100000000": "impostos_diretos", "0102020000": "imi", "0102030000": "iuc", "0102040000": "imt", "0102050000": "derrama", "0200000000": "impostos_indiretos",
    "0400000000": "taxas", "0500000000": "rendimentos", "0600000000": "transf_correntes", "0700000000": "vendas", "0800000000": "outras_correntes",
    "0900000000": "venda_investimento", "1000000000": "transf_capital", "1100000000": "ativos", "1200000000": "passivos", "1300000000": "outras_capital",
  },
  d: {
    "0100000000": "pessoal", "0200000000": "bens_servicos", "0300000000": "juros", "0400000000": "transf_correntes", "0500000000": "subsidios", "0600000000": "outras_correntes",
    "0700000000": "investimento", "0800000000": "transf_capital", "0900000000": "ativos", "1000000000": "passivos", "1100000000": "outras_capital",
  },
};
/** Rubricas que não são receita nem despesa do ano (o saldo da gerência anterior). */
const FORA_DAS_RUBRICAS = new Set(["r1600000000"]);

/** O índice das rubricas que alguma câmara usou, para o comparador: [código, nome, primeiro ano]. */
export const indiceRubricas = guardado((): IndiceRubricas => {
  const de = (lado: "r" | "d") => {
    const n = (lado === "r" ? receitaNova() : despesaNova()) as (Rubricas & { nomes: Record<string, string> }) | null;
    if (!n) return [];
    return Object.entries(n.nomes)
      .filter(([c]) => !FORA_DAS_RUBRICAS.has(`${lado}${c}`))
      .map(([c, nome]): RubricaIndice => [c, nome, CAPITULOS[lado][c] ? 2003 : lado === "d" && /^07(01|03)/.test(c) ? investimentoDesde(c) : rubricasAntigas()?.desde[lado === "r" ? `r${c}` : c] ?? Number(n.anos[0])]);
  };
  const b = dadosBalanco();
  return {
    r: de("r"),
    d: de("d"),
    b: b ? Object.entries(b.nomes).filter(([c]) => Object.values(b.camaras).some((x) => x[c])).map(([c, nome]): RubricaIndice => [c, nome, Number(b.anos[0])]) : [],
  };
});
/** Só os tipos de bem que o quadro antigo separa (até ao quarto nível, sem as alíneas) vêm desde 2003. */
function investimentoDesde(c: string): number {
  const h = rubricasAntigas();
  if (!h) return 2020;
  return Object.values(h.camaras).some((x) => x[c]) ? 2003 : 2020;
}

/** Os valores de uma rubrica (ou de uma linha do balanço) em todas as câmaras: só os diferentes de zero. */
export function rubricaEmTodas(lado: "r" | "d" | "b", codigo: string): RubricaTodas | null {
  const e = indiceRubricas()[lado].find(([c]) => c === codigo);
  if (!e) return null;
  const v: Record<string, Valores> = {};
  if (lado === "b") {
    const b = dadosBalanco()!;
    for (const [c, linhas] of Object.entries(b.camaras)) if (linhas[codigo]?.some((x) => x)) v[c] = linhas[codigo];
    return { anos: b.anos, v };
  }
  const anos = anosLongos().filter((a) => Number(a) >= e[2]);
  const de = anosLongos().length - anos.length;
  const chave = CAPITULOS[lado][codigo];
  for (const c of codigosComContas()) {
    const vs = (chave ? capitulo(c, lado === "r" ? "receitas" : "despesas", chave) : rubrica(c, lado, codigo)).slice(de).map((x) => x || null);
    if (vs.some((x) => x !== null)) v[c] = vs;
  }
  return { anos, v };
}

/** O total da receita, da despesa ou do ativo de cada câmara em cada ano (para o peso de uma rubrica). */
export function totaisEmTodas(lado: "r" | "d" | "b"): RubricaTodas {
  if (lado === "b") return rubricaEmTodas("b", "AT1") ?? { anos: [], v: {} };
  return { anos: anosLongos(), v: Object.fromEntries(codigosComContas().map((c) => [c, totalDe(c, lado)])) };
}

// ---------------------------------------------------------------- balanço e resultados

export interface DadosBalanco { anos: string[]; nomes: Record<string, string>; camaras: Record<string, Record<string, Valores>>; url: string }
export const dadosBalanco = guardado(() => ler<DadosBalanco>("balanco.json"));

/** O balanço e os resultados de uma câmara, ou a soma dos de todas: {linha: [valor em cada ano]}. */
export function balancoDaCamara(codigo: string): { anos: string[]; valores: Record<string, Valores> } | null {
  const d = dadosBalanco();
  if (!d) return null;
  if (codigo !== TODAS) return d.camaras[codigo] ? { anos: d.anos, valores: d.camaras[codigo] } : null;
  const valores: Record<string, Valores> = {};
  for (const c of Object.values(d.camaras)) {
    for (const [k, vs] of Object.entries(c)) {
      const alvo = (valores[k] ??= d.anos.map(() => null));
      vs.forEach((v, i) => { if (v !== null) alvo[i] = (alvo[i] ?? 0) + v; });
    }
  }
  return { anos: d.anos, valores };
}

// ---------------------------------------------------------------- Orçamento do Estado

export interface DadosOE { fundos: string[]; anos: Record<string, Record<string, number[]>>; totais: Record<string, Record<string, number>>; url: string }
export const dadosOE = guardado(() => ler<DadosOE>("transferencias_oe.json"));

/** O que o Orçamento do Estado mais recente destina a uma câmara, fundo a fundo. */
export function oeDaCamara(codigo: string): { ano: string; fundos: Record<string, number>; url: string } | null {
  const d = dadosOE();
  const ano = d && Object.keys(d.anos).sort().at(-1);
  const v = ano ? d.anos[ano][codigo] : null;
  return d && ano && v ? { ano, fundos: Object.fromEntries(d.fundos.map((f, i) => [f, v[i]])), url: d.url } : null;
}
