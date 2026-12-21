/** O que os contratos dizem, em frases escritas por regras a partir dos registos do BASE. Descrevem; não acusam. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { euros, percentagem } from "./euros";
import type { AnoLupa, Lupa } from "./lupaTipos";

const n = (x: number) => x.toLocaleString("pt-PT");
const soma = (v: number[]) => v.reduce((t, x) => t + x, 0);
const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });

/** Concursos só com um concorrente, em percentagem dos que têm a lista registada. */
export const soUm = (a: AnoLupa) => { const t = soma(a.concorrentes); return t ? (a.concorrentes[0] / t) * 100 : 0; };

export function analiseContratos(d: Lupa): Achado[] {
  const fora: Achado[] = [];
  const u = d.anos[d.anos.length - 1];
  const antes = d.anos[d.anos.length - 2];
  const cheio = antes ?? u;

  // A escada antes do limite
  const b = cheio.limites.bens;
  const limite = cheio.ano < 2018 || cheio.ano > 2026 ? 75 : 20;
  const colados = b[limite - 1];
  const tb = soma(b);
  if (tb) fora.push({ destaque: percentagem((colados / tb) * 100), texto: `Em ${cheio.ano}, **${n(colados)} ajustes diretos** de bens e serviços custaram entre ${n((limite - 1) * 1000)} € e ${n(limite * 1000)} €, mesmo antes do limite da lei: ${percentagem((colados / tb) * 100)} de todos os que foram escolhidos pelo valor.` });
  if (u.limites_nova) {
    const nova = u.limites_nova.bens;
    const acima = soma(nova.slice(20, 75));
    const t = soma(nova);
    if (t > 500 && acima) fora.push({ destaque: n(acima), texto: `Desde 1 de outubro de 2026, com o limite a 75 000 €, **${n(acima)} ajustes diretos** de bens e serviços escolhidos pelo valor custaram 20 000 € ou mais: ${percentagem((acima / t) * 100)} do total. ${n(nova[74] + nova[73] + nova[72] + nova[71] + nova[70])} ficaram entre 70 000 € e 75 000 €.` });
  }
  // Um só concorrente
  const [p, c] = [soUm(u), d.anos.find((a) => a.ano === u.ano - 5)];
  if (c) fora.push({ destaque: `1 em cada ${Math.round(100 / p)}`, texto: `Em ${u.ano}, **${percentagem(p)} dos concursos públicos** com a lista de concorrentes registada tiveram um só concorrente. Em ${c.ano} eram ${percentagem(soUm(c))}.` });
  // Urgência
  const ta = u.grupos.a?.[0] ?? 0;
  const ur = cheio.razoes.urgencia;
  const tc = cheio.grupos.a?.[0] ?? 0;
  if (ur && tc) fora.push({ destaque: percentagem((ur[0] / tc) * 100), texto: `Em ${cheio.ano}, **${n(ur[0])} ajustes diretos** invocaram a urgência imperiosa, ${percentagem((ur[0] / tc) * 100)} do total, no valor de ${euros(ur[1])}.` });
  // Repetidos e seguidos
  const j = d.janela;
  if (j.repetidos.n) fora.push({ destaque: n(j.repetidos.n), texto: `Em ${j.ano}, **${n(j.repetidos.n)} contratos** escolhidos pelo valor foram para empresas que já tinham somado o limite na mesma entidade desde ${j.de}: ${percentagem((j.repetidos.n / Math.max(j.repetidos.de, 1)) * 100)} dos ${n(j.repetidos.de)}, no valor de ${euros(j.repetidos.valor)}.` });
  if (j.seguidos.n) fora.push({ destaque: n(j.seguidos.n), texto: `Desde ${j.de}, em **${n(j.seguidos.n)} casos** a mesma entidade fez à mesma empresa, em 30 dias, vários ajustes diretos do mesmo tipo que juntos passam o limite.` });
  // O dia com mais contratos
  const max = Math.max(...cheio.dias);
  const dia = new Date(Date.UTC(cheio.ano, 0, 1 + cheio.dias.indexOf(max)));
  if (max > 100) fora.push({ destaque: DIA.format(dia).replace(" de ", " "), texto: `Foi o dia de ${cheio.ano} com mais contratos assinados: **${n(max)}**. Um dia útil típico tem ${n(Math.round(soma(cheio.dias) / 250 / 10) * 10)}.` });
  // Publicação
  const t2 = soma(u.atrasos);
  const tarde = u.atrasos[3] + u.atrasos[4];
  if (u.atraso_mediano !== null && t2) fora.push({ destaque: `${n(Math.round(u.atraso_mediano))} dias`, texto: `Metade dos contratos de ${u.ano} apareceu no BASE até **${n(Math.round(u.atraso_mediano))} dias** depois de assinada. ${percentagem((tarde / t2) * 100)} demoraram mais de três meses.` });
  if (ta && tc) {
    const [ga, gt] = [u.grupos.a[1], soma(Object.values(u.grupos).map((g) => g[1]))];
    fora.push({ destaque: percentagem((ta / u.n) * 100), texto: `O ajuste direto foi a escolha em **${percentagem((ta / u.n) * 100)} dos contratos** de ${u.ano}, mas em ${percentagem((ga / gt) * 100)} do valor: são muitos contratos pequenos.` });
  }
  const f = cheio.fecho;
  const tf = f.igual + f.menos + f.mais;
  if (tf) fora.push({ destaque: percentagem((f.mais / tf) * 100), texto: `Dos contratos de ${cheio.ano} já fechados, **${percentagem((f.mais / tf) * 100)} custaram mais** do que o preço contratado, ${percentagem((f.menos / tf) * 100)} menos e os outros o mesmo.` });
  return fora;
}
