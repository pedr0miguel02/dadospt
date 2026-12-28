/** As imagens para partilhar das páginas do dinheiro público (contas do Estado, apoios públicos, benefícios fiscais) e das emissões. */
import { type DadosPrecos, PRODUTOS } from "@/lib/precosEuropaTipos";
import { type DadosEletricidade, FONTES_ELETRICAS } from "@/lib/eletricidadeTipos";
import { periodoLongo } from "@/lib/periodos";
import "server-only";

import type { CartaoPartilha } from "../cartaoPartilha";
import type { DadosContas } from "../contasEstadoTipos";
import type { AnoApoios, DadosBeneficios } from "../dinheiroTipos";
import type { DadosCausas } from "../causasMorteTipos";
import type { DadosEmissoes } from "../emissoesTipos";
import { euros, porExtenso } from "../euros";

const CORES = ["#0e9384", "#f2593d", "#8d9893", "#1764f2", "#d09a2a", "#0b8fbd", "#5b6b2a", "#c14e95", "#4f8f3a", "#8c5a2b"];

export function cartaoContasEstado(d: DadosContas): CartaoPartilha {
  const k = d.anos.length - 1;
  const f = [...d.funcoes].sort((a, b) => b.e[k] - a.e[k]);
  const pct = (v: number) => `${((v / d.despesa.e[k]) * 100).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} %`;
  return {
    titulo: `Despesa do Estado por função, em ${d.anos[k]}`,
    subtitulo: `Despesa das administrações públicas por função: ${euros(d.despesa.e[k] * 1e6)} no total.`,
    fonte: "Fonte: Eurostat",
    endereco: "lusometro.pt/contas-do-estado",
    ficheiro: `contas-do-estado-${d.anos[k]}`,
    visual: { tipo: "barras", itens: f.map((x, i) => ({ nome: x.nome, valor: x.e[k], texto: `${euros(x.e[k] * 1e6)} · ${pct(x.e[k])}`, cor: CORES[i] })) },
  };
}

export function cartaoApoios(d: AnoApoios): CartaoPartilha {
  return {
    titulo: `Principais beneficiários de apoios públicos em ${d.ano}`,
    subtitulo: `${euros(d.total)} em subsídios e outros apoios das entidades públicas a empresas, associações e pessoas.`,
    fonte: "Fonte: Inspeção-Geral de Finanças",
    endereco: "lusometro.pt/apoios-publicos",
    ficheiro: `apoios-publicos-${d.ano}`,
    visual: { tipo: "barras", itens: d.recebe.slice(0, 10).map((x) => ({ nome: x.nome, valor: x.valor, texto: euros(x.valor) })) },
  };
}

export function cartaoBeneficios(d: DadosBeneficios): CartaoPartilha {
  return {
    titulo: `Benefícios fiscais das empresas e associações, em ${d.ano}`,
    subtitulo: `${porExtenso(euros(d.total))} de imposto que ${d.n.toLocaleString("pt-PT", { useGrouping: "always" })} entidades deixaram de pagar, por imposto.`,
    fonte: "Fonte: Autoridade Tributária e Aduaneira",
    endereco: "lusometro.pt/beneficios-fiscais",
    ficheiro: `beneficios-fiscais-${d.ano}`,
    visual: { tipo: "barras", itens: Object.entries(d.impostos).sort((a, b) => b[1][0] - a[1][0]).map(([k, [v]]) => ({ nome: d.nomes[k] ?? k, valor: v, texto: euros(v) })) },
  };
}

export function cartaoEmissoes(d: DadosEmissoes): CartaoPartilha {
  const k = d.anos.length - 1;
  const l = d.instalacoes.filter((i) => i.v[k]).sort((a, b) => b.v[k]! - a.v[k]!).slice(0, 10);
  const total = d.instalacoes.reduce((s, i) => s + (i.v[k] ?? 0), 0);
  const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");
  return {
    titulo: `Instalações com mais emissões de CO₂ em Portugal, em ${d.anos[k]}`,
    subtitulo: `As instalações do comércio europeu de licenças emitiram ${(total / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} milhões de toneladas.`,
    fonte: "Fonte: Comissão Europeia, Registo da União",
    endereco: "lusometro.pt/emissoes-industriais",
    ficheiro: `emissoes-industriais-${d.anos[k]}`,
    visual: { tipo: "barras", itens: l.map((i) => ({ nome: i.n, valor: i.v[k]!, texto: `${n(i.v[k]!)} t`, detalhe: i.l })) },
  };
}

export function cartaoEletricidade(d: DadosEletricidade): CartaoPartilha {
  const k = d.meses.length - 1, mes = periodoLongo(d.meses[k], "mensal").toLowerCase();
  const p = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} %`;
  return {
    titulo: `Produção de eletricidade por fonte em ${mes}`,
    subtitulo: `${p(d.pc.RA000[k]!)} da eletricidade produzida em Portugal foi de origem renovável.`,
    fonte: "Fonte: Eurostat",
    endereco: "lusometro.pt/eletricidade",
    ficheiro: `eletricidade-${d.meses[k]}`,
    visual: { tipo: "barras", itens: FONTES_ELETRICAS.filter((f) => (d.pc[f.id]?.[k] ?? 0) > 0).sort((a, b) => d.pc[b.id][k]! - d.pc[a.id][k]!).map((f) => ({ nome: f.nome, valor: d.pc[f.id][k]!, texto: p(d.pc[f.id][k]!) })) },
  };
}

export function cartaoPrecosEuropa(d: DadosPrecos): CartaoPartilha {
  const k = d.anos.length - 1, n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const l = PRODUTOS.filter((p) => d.produtos[p.id]?.PT?.[k]).map((p) => ({ nome: p.nome, v: d.produtos[p.id].PT[k]! })).sort((a, b) => b.v - a.v);
  return {
    titulo: `Nível de preços em Portugal, em ${d.anos[k]}`,
    subtitulo: "Os cinco grupos de produtos mais caros e os cinco mais baratos face à média da União Europeia (100).",
    fonte: "Fonte: Eurostat",
    endereco: "lusometro.pt/precos-na-europa",
    ficheiro: `precos-na-europa-${d.anos[k]}`,
    visual: { tipo: "barras", itens: [...l.slice(0, 5), ...l.slice(-5)].map((p) => ({ nome: p.nome, valor: p.v, texto: n(p.v) })) },
  };
}

export function cartaoCausas(d: DadosCausas): CartaoPartilha {
  const k = d.anos.length - 1, total = d.total.anos[k];
  const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");
  const l = d.grupos.filter((g) => g.id !== "outras").sort((a, b) => b.anos[k] - a.anos[k]).slice(0, 10);
  return {
    titulo: `Causas de morte em Portugal, em ${d.anos[k]}`,
    subtitulo: `${n(total)} óbitos de residentes, por causa.`,
    fonte: "Fonte: Eurostat",
    endereco: "lusometro.pt/causas-de-morte",
    ficheiro: `causas-de-morte-${d.anos[k]}`,
    visual: { tipo: "barras", itens: l.map((g) => ({ nome: g.n, valor: g.anos[k], texto: `${n(g.anos[k])} · ${((g.anos[k] / total) * 100).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} %` })) },
  };
}
