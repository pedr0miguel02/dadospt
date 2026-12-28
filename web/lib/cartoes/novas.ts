/** Os cartões para partilhar das empresas do Estado, dos rendimentos, das greves, dos casamentos, dos bombeiros, dos hábitos de saúde e da cultura. */
import type { CartaoPartilha } from "@/lib/cartaoPartilha";
import type { DadosBombeiros } from "@/lib/bombeiros";
import type { DadosCasamentos } from "@/lib/casamentos";
import { type DadosCultura, PLATEIA } from "@/lib/cultura";
import { type DadosEmpresasEstado, type EmpresaEstado, num } from "@/lib/empresasEstado";
import { euros, eurosExtenso } from "@/lib/euros";
import { type DadosGreves, MES } from "@/lib/greves";
import { chaveDe, type DadosHabitos, f1, HABITOS } from "@/lib/habitos";
import { partesDoValor } from "@/lib/formato";
import { type DadosMes, dizerVariacao, MESES_ANO, variacao } from "@/lib/mesTipos";
import { type DadosRendimentos, e0 } from "@/lib/rendimentos";

const AZUL = "#1764f2", VERMELHO = "#e5482d";

export function cartaoEmpresasEstado(d: DadosEmpresasEstado): CartaoPartilha {
  const u = d.anos.length - 1, todas = d.empresas.filter((e) => e.v.rl[u] !== null), l = todas.filter((e) => !e.financeira).sort((a, b) => b.v.rl[u]! - a.v.rl[u]!), cgd = todas.find((e) => e.id === "caixa-geral-de-depositos"), itens = [...l.slice(0, 6), ...l.slice(-6)];
  return {
    titulo: `Empresas do Estado com mais lucro e mais prejuízo em ${d.anos[u]}`,
    subtitulo: `Tiveram lucro (azul) ${todas.filter((e) => e.v.rl[u]! > 0).length} empresas e prejuízo (vermelho) ${todas.filter((e) => e.v.rl[u]! < 0).length}. O gráfico não inclui as financeiras${cgd ? `: a Caixa Geral de Depósitos teve um lucro de ${eurosExtenso(cgd.v.rl[u]!)}` : ""}.`,
    fonte: "Fonte: Conselho das Finanças Públicas",
    endereco: "lusometro.pt/empresas-do-estado",
    ficheiro: "empresas-do-estado",
    visual: { tipo: "barras", itens: itens.map((e) => ({ nome: e.curto, valor: Math.abs(e.v.rl[u]!), texto: euros(e.v.rl[u]!), cor: e.v.rl[u]! < 0 ? VERMELHO : AZUL })) },
  };
}

export function cartaoEmpresaEstado(d: DadosEmpresasEstado, e: EmpresaEstado, setor: string): CartaoPartilha {
  const k = e.v.rl.findLastIndex((v) => v !== null), r = e.v.rl[k] ?? 0, serie = (c: "rl" | "vn" | "trab") => e.v[c].filter((v): v is number => v !== null), t = (v: number) => { const x = euros(v), i = x.search(/\s/); return { valor: x.slice(0, i), sufixo: x.slice(i + 1) }; }, com = (["vn", "trab", "cp"] as const).filter((c) => e.v[c][k] !== null);
  return {
    titulo: `${e.curto}: contas de ${d.anos[k]}`,
    logotipo: e.id,
    subtitulo: `${setor}. ${e.faz} ${r < 0 ? "Prejuízo" : "Lucro"} de ${eurosExtenso(Math.abs(r))} em ${d.anos[k]}.`,
    fonte: "Fonte: Conselho das Finanças Públicas",
    endereco: `lusometro.pt/empresas-do-estado/${e.id}`,
    ficheiro: `empresa-${e.id}`,
    visual: { tipo: "numeros", colunas: 2, itens: [{ rotulo: r < 0 ? "Prejuízo" : "Lucro", ...t(Math.abs(r)), detalhe: String(d.anos[k]), cor: r < 0 ? VERMELHO : AZUL, serie: serie("rl") }, ...com.map((c) => ({ rotulo: { vn: "Volume de negócios", trab: "Trabalhadores", cp: "Capital próprio" }[c], ...(c === "trab" ? { valor: num(e.v[c][k]!) } : t(e.v[c][k]!)), detalhe: String(d.anos[k]), serie: e.v[c].filter((v): v is number => v !== null) }))] },
  };
}

export function cartaoRendimentos(d: DadosRendimentos, nomes: Record<string, string>): CartaoPartilha {
  const u = d.anos.length - 1;
  return {
    titulo: `Rendimento mediano em cada concelho em ${d.anos[u]}`,
    subtitulo: `Metade dos contribuintes declarou mais do que este valor de rendimento bruto anual. No país foram ${e0(d.pais.med[u]!)}.`,
    fonte: "Fonte: INE, com dados da Autoridade Tributária",
    endereco: "lusometro.pt/rendimentos-e-irs",
    ficheiro: "rendimentos-e-irs",
    visual: { tipo: "mapa", nivel: "concelho", linhas: Object.entries(d.concelhos).flatMap(([c, x]) => (x.med[u] === null ? [] : [{ codigo: c, nome: nomes[c], valor: x.med[u]! }])), unidade: "€", casas: 0, coluna: "Rendimento bruto mediano" },
  };
}

export function cartaoGreves(d: DadosGreves): CartaoPartilha {
  const l = d.anos.filter((a) => a.ano >= 2010), u = d.anos.at(-1)!;
  return {
    titulo: "Avisos prévios de greve em cada ano",
    subtitulo: `Número de avisos prévios de greve comunicados ao Ministério do Trabalho.${u.ate ? ` Em ${u.ano}, até ${MES[u.ate - 1]}.` : ""}`,
    fonte: "Fonte: Direção-Geral do Emprego e das Relações de Trabalho",
    endereco: "lusometro.pt/greves",
    ficheiro: "greves",
    visual: { tipo: "barras", itens: l.map((a) => ({ nome: a.ate ? `${a.ano} (até ${MES[a.ate - 1]})` : String(a.ano), valor: a.avisos, texto: num(a.avisos), realce: a === u })) },
  };
}

export function cartaoCasamentos(d: DadosCasamentos): CartaoPartilha {
  const v = d.meses[String(d.ano)], t = v.reduce<number>((s, x) => s + (x ?? 0), 0);
  return {
    titulo: `Casamentos em cada mês de ${d.ano}`,
    subtitulo: `Houve ${num(t)} casamentos em Portugal em ${d.ano}. Idade média no primeiro casamento: ${String(d.idade.primeiro.h.at(-1)).replace(".", ",")} anos nos homens e ${String(d.idade.primeiro.m.at(-1)).replace(".", ",")} nas mulheres.`,
    fonte: "Fonte: INE",
    endereco: "lusometro.pt/casamentos-e-divorcios",
    ficheiro: "casamentos-e-divorcios",
    visual: { tipo: "barras", itens: MES.map((m, i) => ({ nome: m[0].toUpperCase() + m.slice(1), valor: v[i] ?? 0, texto: num(v[i] ?? 0) })) },
  };
}

export function cartaoBombeiros(d: DadosBombeiros, nomes: Record<string, string>, pop: Record<string, number>): CartaoPartilha {
  return {
    titulo: `Bombeiros por mil habitantes em ${d.anos.at(-1)}`,
    subtitulo: `Há ${num(d.bombeiros.at(-1)!)} bombeiros em Portugal, em ${num(d.corpos.at(-1)!)} corpos de bombeiros.`,
    fonte: "Fonte: INE",
    endereco: "lusometro.pt/bombeiros",
    ficheiro: "bombeiros",
    visual: { tipo: "mapa", nivel: "concelho", linhas: Object.entries(d.concelhos).flatMap(([c, v]) => (v[0] && pop[c] ? [{ codigo: c, nome: nomes[c], valor: Math.round((v[0] / pop[c]) * 10000) / 10 }] : [])), unidade: "", casas: 1, coluna: "Por mil habitantes", semValor: "Sem bombeiros" },
  };
}

export function cartaoHabitos(d: DadosHabitos): CartaoPartilha {
  const l = HABITOS.filter((i) => ["tabaco", "alcool", "peso", "exercicio", "sentado", "fruta", "legumes", "sopa", "refrigerantes"].includes(i.id)).map((i) => { const h = d.habitos.find((x) => x.id === i.id)!; return { nome: i.curto, valor: chaveDe(h, i, "T", "T", h.anos.length - 1)! }; });
  return {
    titulo: `Hábitos de saúde em ${d.ano}`,
    subtitulo: "Percentagem da população com 15 ou mais anos com cada hábito. No peso, 18 ou mais anos.",
    fonte: "Fonte: INE, Inquérito Nacional de Saúde",
    endereco: "lusometro.pt/habitos-de-saude",
    ficheiro: "habitos-de-saude",
    visual: { tipo: "barras", itens: l.map((x) => ({ ...x, texto: f1(x.valor) })).sort((a, b) => b.valor - a.valor) },
  };
}

export function cartaoCultura(d: DadosCultura): CartaoPartilha {
  const E = d.espetaculos, k = E.anos.length - 1, m = (v: number) => `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })} milhões`;
  return {
    titulo: `Espectadores de espetáculos ao vivo em ${E.anos[k]}`,
    subtitulo: `Houve ${m(E.total.espectadores[k]!)} de espectadores em ${num(E.total.sessoes[k]!)} sessões. Os museus tiveram ${m(d.museus.visitantes.at(-1)!)} de visitantes.`,
    fonte: "Fonte: INE",
    endereco: "lusometro.pt/cultura",
    ficheiro: "cultura",
    visual: { tipo: "barras", itens: PLATEIA.map((g) => ({ nome: g.nome, valor: E.modalidades.filter((x) => g.de.includes(x.id)).reduce((t, x) => t + (x.espectadores[k] ?? 0), 0) })).map((x) => ({ ...x, texto: m(x.valor) })).sort((a, b) => b.valor - a.valor) },
  };
}

export function cartaoMes(d: DadosMes): CartaoPartilha {
  const k = d.ultimo, m = d.meses[k], nome = MESES_ANO[Number(m.slice(5)) - 1];
  return {
    titulo: `${nome[0].toUpperCase()}${nome.slice(1)} de ${m.slice(0, 4)} em números`,
    subtitulo: `Os mesmos indicadores em cada mês. A variação compara com ${nome} de ${Number(m.slice(0, 4)) - 1}.`,
    fonte: `Fontes: ${[...new Set(d.series.map((s) => s.fonte))].join(", ")}`,
    endereco: "lusometro.pt/mes-em-numeros",
    ficheiro: `mes-em-numeros-${m}`,
    visual: { tipo: "numeros", colunas: 3, itens: d.series.filter((s) => s.v[k] !== null).map((s) => { const p = partesDoValor(s.v[k]!, s.unidade, s.casas), q = variacao(s, k), suf = p.sufixo.replace("mil milhões de €", "mil M€").replace("milhões de €", "M€").replace(/^% .*/, "%").replace(/^milhões de .*/, "milhões").replace("€ por mês", "€").replace(/^(nascimentos|óbitos|empresas|pessoas|fogos|desempregados inscritos)$/, ""); return { rotulo: s.nome, valor: p.numero, sufixo: suf || undefined, variacao: q === null ? null : { texto: dizerVariacao(s, q), sentido: q > 0 ? "sobe" as const : q < 0 ? "desce" as const : "igual" as const, juizo: "neutro" as const } }; }) },
  };
}
