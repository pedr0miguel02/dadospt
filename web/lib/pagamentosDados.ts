/** Lê data/temas/pagamentos.json e escreve as frases da página dos meios de pagamento. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { lerDados } from "./estradasDados";
import { anosCompletos, comprasPorLevantamento, type DadosPagamentos, dinheiro, eur, muitos, nomeMes, num, pct, sazonalidade } from "./pagamentos";
import { MESES } from "./obitosTipos";

export const dadosPagamentos = () => lerDados<DadosPagamentos>("temas/pagamentos.json");

export function analisePagamentos(d: DadosPagamentos): Achado[] {
  const u = d.meses.length - 1, o = d.operacoes, m = nomeMes(d.meses[u]), r = comprasPorLevantamento(d), c = o.compras, l = o.levantamentos, h = u - 12, cz = anosCompletos(d, "compras"), lz = anosCompletos(d, "levantamentos");
  const pico = lz.reduce((a, b) => ((b.q ?? 0) > (a.q ?? 0) ? b : a)), s = sazonalidade(d, "comprasEstrangeiros").at(-1)!, k = s.v.indexOf(Math.max(...(s.v as number[]))), medio = (x: { q: (number | null)[]; v: (number | null)[] }, i: number) => (x.v[i]! * 1000) / x.q[i]!;
  const cart = d.cartoes, z = cart.anos.length - 1;
  return [
    { destaque: num(r.at(-1)!.n, 1), texto: `Compras com cartão por cada levantamento em numerário, em ${r.at(-1)!.ano}. Em ${r[0].ano} eram **${num(r[0].n, 1)}**.` },
    { destaque: eur(medio(c, u)), texto: `Valor médio de uma compra com cartão em ${m}. Dez anos antes era de **${eur(medio(c, u - 120))}**.` },
    { destaque: eur(medio(l, u)), texto: `Valor médio de um levantamento em ${m}. O número de levantamentos ficou ${pct(Math.abs(l.q[u]! / l.q[h]! - 1) * 100)} ${l.q[u]! < l.q[h]! ? "abaixo" : "acima"} do mesmo mês do ano anterior.` },
    { destaque: String(pico.ano), texto: `Ano com mais levantamentos: ${muitos(pico.q!)}. Em ${lz.at(-1)!.ano} foram **${muitos(lz.at(-1)!.q!)}**.` },
    { destaque: MESES[k].replace(/^./, (c) => c.toUpperCase()), texto: `Mês de ${s.ano} com mais compras feitas em Portugal com cartões estrangeiros: ${pct(s.v[k]! - 100, 0)} acima da média do ano.` },
    { destaque: muitos(cart.total[z]), texto: `Cartões de pagamento ativos no final de ${cart.anos[z]}. As compras com cartão somaram **${dinheiro(cz.at(-1)!.v!)}** nesse ano.` },
  ];
}
