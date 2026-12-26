/** Lê data/temas/sondagens.json, junta a cada sondagem o seu depósito e escreve as frases da página. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { donoDe } from "./comunicacaoSocialDados";
import { lerDados } from "./estradasDados";
import { type DadosSondagens, lista, num, pct, periodo, type Sondagem } from "./sondagens";

export const dadosSondagens = () => lerDados<DadosSondagens>("temas/sondagens.json");

/** As sondagens com resultados, pela data em que acabou o trabalho de campo. */
export function comDeposito(d: DadosSondagens): Sondagem[] {
  const por = new Map(d.depositos.map((x) => [x.n, x]));
  return d.sondagens.flatMap((s) => { const x = por.get(s.n); return x ? [{ ...s, e: x.e, t: x.t, u: x.u, d: x.d }] : []; }).sort((a, b) => a.campo[1].localeCompare(b.campo[1]) || a.n.localeCompare(b.n));
}

/** O proprietário de cada meio que encomendou sondagens, segundo o registo da ERC. */
export function donosDosClientes(l: Sondagem[]): Record<string, string> {
  return Object.fromEntries([...new Set(l.flatMap((s) => s.cliente))].flatMap((c) => { const x = donoDe(c); return x ? [[c, x]] : []; }));
}

export function analiseSondagens(d: DadosSondagens, l: Sondagem[]): Achado[] {
  const conta = (f: (s: Sondagem) => string) => Object.entries(l.reduce<Record<string, number>>((m, s) => ({ ...m, [f(s)]: (m[f(s)] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const emp = conta((s) => s.e), modos = conta((s) => s.modo), menor = [...l].sort((a, b) => a.pessoas - b.pessoas)[0], maior = [...l].sort((a, b) => b.pessoas - a.pessoas)[0], anos = Object.entries(d.depositos.reduce<Record<string, number>>((m, x) => ({ ...m, [x.a]: (m[x.a] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const ind = l.filter((s) => s.ns !== null).sort((a, b) => b.ns! - a.ns!), semDist = l.filter((s) => !s.distribuidos).length, r = [...l].sort((a, b) => a.resposta - b.resposta);
  return [
    { destaque: num(l.length), texto: `Sondagens nacionais com pergunta de voto em eleições legislativas depositadas na ERC desde a eleição de 18 de maio de 2025. São de **${num(emp.length)} empresas**: ${lista(emp.map(([e, n]) => `${e} (${n})`))}.` },
    { destaque: pct(ind[0].ns!, casa(ind[0].ns!)), texto: `Percentagem mais alta de pessoas indecisas ou sem resposta, na sondagem da ${ind[0].e} de ${periodo(ind[0].campo)}. A mais baixa foi de **${pct(ind.at(-1)!.ns!, casa(ind.at(-1)!.ns!))}**, na da ${ind.at(-1)!.e} de ${periodo(ind.at(-1)!.campo)}.` },
    { destaque: `${num(menor.pessoas)} a ${num(maior.pessoas)}`, texto: `Número de pessoas inquiridas em cada sondagem. Com ${num(menor.pessoas)} pessoas, a margem de erro máxima é de **${num(menor.erro, 1)} pontos percentuais**; com ${num(maior.pessoas)}, é de ${num(maior.erro, 1)}.` },
    { destaque: num(modos[0][1]), texto: `Sondagens feitas por ${modos[0][0]}. ${lista(modos.slice(1).map(([m, n]) => (m === "online" ? `**${n}** foram feitas pela internet` : m === "presencial" ? `**${n}** em casa das pessoas, com simulação de voto em urna` : `**${n}** por ${m === "telefone e online" ? "telefone e pela internet" : m}`)))}.` },
    { destaque: num(semDist), texto: `Sondagens publicadas sem distribuir os indecisos pelos partidos. Nesses casos, as percentagens de cada partido são **mais baixas** do que seriam com a distribuição e não se comparam diretamente com as outras.` },
    { destaque: `${num(r[0].resposta, 0)}\u00a0% a ${num(r.at(-1)!.resposta, 0)}\u00a0%`, texto: `Taxa de resposta indicada à ERC. É mais baixa nas sondagens presenciais e por telefone e mais alta nas feitas pela internet, em que respondem **membros de um painel** que já aceitou participar em inquéritos.` },
    { destaque: anos[0][0], texto: `Ano com mais sondagens e inquéritos políticos depositados na ERC desde 2011: **${num(anos[0][1])}**.${ELEICOES[anos[0][0]] ? ` Nesse ano houve eleições ${ELEICOES[anos[0][0]]}.` : ""}` },
  ];
}
const ELEICOES: Record<string, string> = { 2013: "autárquicas", 2021: "presidenciais e autárquicas" };
const casa = (v: number) => (Number.isInteger(v) ? 0 : 1);
