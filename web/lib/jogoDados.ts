/** Lê data/temas/jogo-online.json e escreve as frases da página do jogo online. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { lerDados } from "./estradasDados";
import { anoDoJogo, type DadosJogo, eur, nomeT, num, pct } from "./jogo";

export const dadosJogo = () => lerDados<DadosJogo>("temas/jogo-online.json");

export function analiseJogo(d: DadosJogo): Achado[] {
  const u = d.trimestres.length - 1, t = nomeT(d.trimestres[u]), y = anoDoJogo(d), r = d.receita, h = u - 4, maior = r.total.indexOf(Math.max(...r.total));
  const i = d.idades;
  return [
    { destaque: `${num(r.total[u], 1)} M€`, texto: `Perdas dos jogadores no ${t}, depois de descontados os prémios: ${pct((r.total[u] / r.total[h] - 1) * 100, 1)} acima do mesmo trimestre do ano anterior. O valor mais alto é o do ${nomeT(d.trimestres[maior])}, com **${num(r.total[maior], 1)} milhões**.` },
    { destaque: pct((r.casino[u] / r.total[u]) * 100), texto: `Das perdas foi em jogos de casino e o restante em apostas desportivas. No ${nomeT(d.trimestres[0])}, a percentagem do casino era de ${pct((r.casino[0] / r.total[0]) * 100)}.` },
    { destaque: `${num(y.imposto)} M€`, texto: `Imposto especial de jogo online de ${y.ano}: **${eur((y.imposto / y.partes[0].receita) * 100)} de cada 100** que os jogadores perderam.` },
    { destaque: pct((d.autoexcluidos[u] / d.autoexcluidos[0] - 1) * 100), texto: `Aumento das contas autoexcluídas desde o ${nomeT(d.trimestres[0])}: de ${num(d.autoexcluidos[0], 1)} para **${num(d.autoexcluidos[u], 1)} mil**. O número de contas abertas aumentou ${pct((d.contas[u] / d.contas[0] - 1) * 100)}.` },
    { destaque: pct(i.novas[0]), texto: `Das contas abertas no ${nomeT(i.trimestre)} eram de pessoas dos 18 aos 24 anos, que representam ${pct(i.todas[0], 1)} do total de contas.` },
    { destaque: pct(d.modalidades.partes[0][1], 1), texto: `Do valor das apostas desportivas foi em futebol no ${nomeT(d.modalidades.trimestre)}. No casino, **${pct(d.jogos.partes[0][1], 1)}** foi em máquinas de jogo.` },
  ];
}
