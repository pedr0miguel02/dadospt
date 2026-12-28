/**
 * O que os números de uma câmara dizem, em frases escritas por regras a partir das contas publicadas (sem opinião e sem
 * estimativas): recordes, pesos, comparação com o conjunto das câmaras, posições e sequências. Cada regra só escreve
 * quando os dados a sustentam. Os nomes e os valores a negrito vão entre asteriscos.
 */
import "server-only";

import { dadosAutarquias, financasDaCamara } from "./autarquias";
import { balancoDaCamara, codigosComContas, historicoDaCamara, TODAS } from "./contasLongas";
import type { LinhaHistorico } from "./contasLongasTipos";
import { euros, percentagem } from "./euros";

export interface Achado { destaque: string; texto: string }

const ordinal = (n: number, f = false) => `${n.toLocaleString("pt-PT", { useGrouping: "always" })}.${f ? "ª" : "º"}`;
const minuscula = (t: string) => (/^[A-Z]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

/** Há quantos anos seguidos (até ao último) a série só sobe (1) ou só desce (−1). */
function sequencia(vs: number[]): { sentido: 1 | -1; anos: number } | null {
  if (vs.length < 3) return null;
  const s = Math.sign(vs[vs.length - 1] - vs[vs.length - 2]) as 1 | -1 | 0;
  if (!s) return null;
  let n = 1;
  while (vs.length - 1 - n > 0 && Math.sign(vs[vs.length - 1 - n] - vs[vs.length - 2 - n]) === s) n++;
  return n >= 2 ? { sentido: s, anos: n } : null;
}

let ordemDespesa: Map<string, number> | null = null;
function lugarDespesa(codigo: string): number | null {
  if (!ordemDespesa) {
    const vs = codigosComContas().map((c) => [c, historicoDaCamara(c)!.lados.find((l) => l.id === "d")!.total.at(-1) ?? 0] as const).sort((a, b) => b[1] - a[1]);
    ordemDespesa = new Map(vs.map(([c], i) => [c, i + 1]));
  }
  return ordemDespesa.get(codigo) ?? null;
}

export function analiseContas(codigo: string): Achado[] {
  const h = historicoDaCamara(codigo);
  if (!h) return [];
  const todas = codigo === TODAS;
  const fora: Achado[] = [];
  const k = h.anos.length - 1;
  const ano = h.anos[k];
  const [r, d, inv] = (["r", "d", "i"] as const).map((id) => h.lados.find((l) => l.id === id)!);
  if (r.total[k] === null || d.total[k] === null) return [];
  const linha = (l: typeof r, c: string): LinhaHistorico | undefined => l.linhas.find((x) => x.chave === c);
  const pesoDe = (l: typeof r, v: number | null | undefined) => (l.total[k] ? ((v ?? 0) / l.total[k]!) * 100 : 0);
  const naoNulos = (vs: (number | null)[]) => vs.map((v, i) => ({ v, a: h.anos[i] })).filter((x): x is { v: number; a: string } => x.v !== null);

  // Tamanho
  const lugar = todas ? null : lugarDespesa(codigo);
  if (lugar) fora.push({ destaque: ordinal(lugar, true), texto: `É a **${ordinal(lugar, true)} câmara com mais despesa** entre as ${codigosComContas().length}: ${euros(d.total[k]!)} em ${ano}.` });

  // De quem depende: impostos próprios ou transferências
  const transf = (linha(r, "transf_correntes")?.valores[k] ?? 0) + (linha(r, "transf_capital")?.valores[k] ?? 0);
  const impostos = linha(r, "impostos_diretos")?.valores[k] ?? 0;
  const [pt, pi] = [pesoDe(r, transf), pesoDe(r, impostos)];
  const tt = ((linha(r, "transf_correntes")?.todas?.[k] ?? 0) + (linha(r, "transf_capital")?.todas?.[k] ?? 0)) / 10;
  const it = (linha(r, "impostos_diretos")?.todas?.[k] ?? 0) / 10;
  const maiorT = pt >= pi;
  fora.push({
    destaque: percentagem(maiorT ? pt : pi),
    texto: maiorT
      ? `As **transferências**, do Estado e de outras entidades, são ${percentagem(pt)} da receita de ${ano}${todas ? "" : `; no conjunto das câmaras são ${percentagem(tt)}`}. Os impostos diretos são ${percentagem(pi)}.`
      : `Os **impostos diretos** (IMI, IMT, IUC e derrama) são ${percentagem(pi)} da receita de ${ano}${todas ? "" : `; no conjunto das câmaras são ${percentagem(it)}`}. As transferências são ${percentagem(pt)}.`,
  });

  // Recorde da despesa ou da receita
  const ds = naoNulos(d.total);
  const maiorD = ds.reduce((m, x) => (x.v > m.v ? x : m));
  if (maiorD.a === ano) fora.push({ destaque: "Recorde", texto: `A despesa de ${ano} foi a **mais alta desde ${ds[0].a}**, a preços de cada ano: ${euros(maiorD.v)}. Em ${ds[0].a} foi de ${euros(ds[0].v)}.` });
  else fora.push({ destaque: maiorD.a, texto: `O ano com **mais despesa** desde ${ds[0].a} foi ${maiorD.a}, com ${euros(maiorD.v)}, a preços desse ano. Em ${ano} foram ${euros(d.total[k]!)}.` });

  // Investimento e o tipo principal
  const cap = linha(d, "investimento");
  const topo = [...inv.linhas].sort((a, b) => (b.valores[k] ?? 0) - (a.valores[k] ?? 0))[0];
  if (cap?.valores[k] && topo?.valores[k] && inv.total[k]) {
    const p = pesoDe(d, cap.valores[k]);
    fora.push({
      destaque: euros(cap.valores[k]!),
      texto: `O **investimento** foi ${percentagem(p)} da despesa de ${ano}${todas ? "" : ` (${percentagem((cap.todas?.[k] ?? 0) / 10)} no conjunto das câmaras)`}. A maior parcela foi em **${minuscula(topo.nome)}**: ${euros(topo.valores[k]!)}, ${percentagem((topo.valores[k]! / inv.total[k]!) * 100)} do total.`,
    });
  }

  // A rubrica cujo peso mais se afasta do conjunto das câmaras
  if (!todas) {
    const difs = d.linhas.filter((l) => !l.nivel && l.valores[k] !== null && l.todas?.[k] != null && l.chave !== "investimento").map((l) => ({ l, p: pesoDe(d, l.valores[k]), t: l.todas![k]! / 10 }));
    const m = difs.sort((a, b) => Math.abs(b.p - b.t) - Math.abs(a.p - a.t))[0];
    if (m && Math.abs(m.p - m.t) >= 2) fora.push({ destaque: percentagem(m.p), texto: `A rubrica **${minuscula(m.l.nome)}** tem um peso ${m.p > m.t ? "superior" : "inferior"} ao do conjunto das câmaras: ${percentagem(m.p)} da despesa, em comparação com ${percentagem(m.t)}.` });
  }

  // Dívida
  const f = financasDaCamara(codigo);
  const div = f?.divida ?? [];
  if (div.length > 2) {
    const u = div[div.length - 1];
    const s = sequencia(div.map((x) => x.total));
    const usado = u.limite > 0 ? (u.relevante / u.limite) * 100 : null;
    fora.push({
      destaque: euros(u.total),
      texto: `A **dívida total** ${s ? `${s.sentido < 0 ? "desce" : "sobe"} há ${s.anos} anos seguidos` : `${u.total >= div[div.length - 2].total ? "subiu" : "desceu"} em ${u.ano}`} e era de ${euros(u.total)} no fim de ${u.ano}.${usado !== null ? ` ${u.relevante > u.limite ? "Está **acima** do limite legal" : `Corresponde a ${percentagem(usado)} do limite legal`}.` : ""}`,
    });
  }

  // Resultados
  const b = balancoDaCamara(codigo);
  const rl = b?.valores.DRX04;
  if (b && rl) {
    const com = b.anos.map((a, i) => ({ a, v: rl[i] })).filter((x): x is { a: string; v: number } => x.v !== null);
    const pos = com.filter((x) => x.v > 0).length;
    const u = com[com.length - 1];
    if (com.length > 2) fora.push({ destaque: `${pos} em ${com.length}`, texto: `${pos === com.length ? "Teve **resultado positivo em todos os anos**" : pos === 0 ? "Teve **resultado negativo em todos os anos**" : `Teve **resultado positivo em ${pos} dos ${com.length} anos**`} desde ${com[0].a}. Em ${u.a}, o resultado líquido foi de ${euros(u.v)}.` });
  }

  // Prazo de pagamentos
  const pmp = f?.pmp.at(-1);
  const g = dadosAutarquias();
  if (pmp && g) {
    const i = g.pmp.datas.indexOf(pmp.data);
    const outros = Object.values(g.pmp.municipios).map((v) => v[i]).filter((v): v is number => v !== null && v !== undefined);
    const maisLentas = outros.filter((v) => v > pmp.dias).length;
    if (outros.length > 200) fora.push({ destaque: `${pmp.dias} ${pmp.dias === 1 ? "dia" : "dias"}`, texto: `É o **prazo médio para pagar** aos fornecedores no fim de ${pmp.data.slice(0, 4)}. ${maisLentas === 0 ? "É o prazo mais longo de todas as câmaras." : `${maisLentas} ${maisLentas === 1 ? "câmara demorava" : "câmaras demoravam"} mais, entre ${outros.length}.`}` });
  }
  return fora;
}
