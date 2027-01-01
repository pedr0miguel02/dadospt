/** O que os contratos dizem, em frases escritas por regras a partir dos registos do BASE. Descrevem; não acusam. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { euros, percentagem } from "./euros";
import { desdeOutubro, periodos } from "./limites";
import type { AnoLupa, Lupa, Rede } from "./lupaTipos";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const soma = (v: number[]) => v.reduce((t, x) => t + x, 0);
const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });

/** Concursos só com um concorrente, em percentagem dos que têm a lista registada. */
export const soUm = (a: AnoLupa) => { const t = soma(a.concorrentes); return t ? (a.concorrentes[0] / t) * 100 : 0; };

/** Os anos com concursos ou consultas suficientes para se falar em percentagem: em janeiro, o ano novo ainda só tem algumas dezenas. */
export const comBastantes = (anos: AnoLupa[], campo: "concorrentes" | "respostas"): AnoLupa[] => anos.filter((a) => soma(a[campo] ?? []) >= 300);

/** O último ano que acabou há mais de três meses: nos seguintes ainda faltam os contratos que demoram mais a ser publicados. */
export const anoFechado = (d: Lupa): AnoLupa => {
  const ate = (d.publicados_ate ?? "").slice(0, 10);
  return [...d.anos].reverse().find((a) => ate > `${a.ano + 1}-03-31`) ?? d.anos[d.anos.length - 1];
};

export function analiseContratos(d: Lupa): Achado[] {
  const fora: Achado[] = [];
  const u = d.anos[d.anos.length - 1];
  const antes = d.anos[d.anos.length - 2];
  const cheio = antes ?? u;

  // A escada antes do limite
  const [p0] = periodos(cheio), b = p0.bens, limite = p0.limite.bens / 1000;
  const colados = b[limite - 1];
  const tb = soma(b);
  if (tb) fora.push({ destaque: percentagem((colados / tb) * 100), texto: `${p0.nota ? `Até setembro de ${cheio.ano}` : `Em ${cheio.ano}`}, **${n(colados)} ajustes diretos** de bens e serviços tiveram um preço entre ${n((limite - 1) * 1000)} € e ${n(limite * 1000)} €, imediatamente abaixo do limite legal: ${percentagem((colados / tb) * 100)} de todos os que foram escolhidos pelo valor.` });
  const nova = desdeOutubro(d.anos);
  const acima = soma(nova.slice(20, 75)), t = soma(nova), perto = soma(nova.slice(70, 75));
  if (t > 500 && acima) fora.push({ destaque: n(acima), texto: `Desde 1 de outubro de 2026, com o limite a 75 000 €, **${n(acima)} ajustes diretos** de bens e serviços escolhidos pelo valor custaram 20 000 € ou mais: ${percentagem((acima / t) * 100)} do total. ${perto === 1 ? "Um ficou" : `${n(perto)} ficaram`} entre 70 000 € e 75 000 €.` });
  // Um só concorrente
  const uc = comBastantes(d.anos, "concorrentes").at(-1) ?? u, p = soUm(uc), c = d.anos.find((a) => a.ano === uc.ano - 5);
  if (c) fora.push({ destaque: `1 em cada ${Math.round(100 / p)}`, texto: `Em ${uc.ano}, **${percentagem(p)} dos concursos públicos** com a lista de concorrentes registada tiveram um só concorrente. Em ${c.ano} eram ${percentagem(soUm(c))}.` });
  // Urgência
  const ta = u.grupos.a?.[0] ?? 0;
  const ur = cheio.razoes.urgencia;
  const tc = cheio.grupos.a?.[0] ?? 0;
  if (ur && tc) fora.push({ destaque: percentagem((ur[0] / tc) * 100), texto: `Em ${cheio.ano}, **${n(ur[0])} ajustes diretos** invocaram a urgência imperiosa, ${percentagem((ur[0] / tc) * 100)} do total, no valor de ${euros(ur[1])}.` });
  // Repetidos e seguidos
  const j = d.janela;
  if (j.repetidos.n) fora.push({ destaque: n(j.repetidos.n), texto: `Em ${j.ano}, **${n(j.repetidos.n)} contratos** escolhidos pelo valor foram celebrados com empresas que já tinham atingido o limite na mesma entidade desde ${j.de}: ${percentagem((j.repetidos.n / Math.max(j.repetidos.de, 1)) * 100)} dos ${n(j.repetidos.de)}, no valor de ${euros(j.repetidos.valor)}.` });
  if (j.seguidos.n) fora.push({ destaque: n(j.seguidos.n), texto: `Desde ${j.de}, em **${n(j.seguidos.n)} casos** a mesma entidade celebrou com a mesma empresa, em 30 dias, vários ajustes diretos do mesmo tipo com um valor conjunto superior ao limite.` });
  // O dia com mais contratos
  const max = Math.max(...cheio.dias);
  const dia = new Date(Date.UTC(cheio.ano, 0, 1 + cheio.dias.indexOf(max)));
  if (max > 100) fora.push({ destaque: DIA.format(dia), texto: `Dia de ${cheio.ano} com mais contratos assinados: **${n(max)}**. A média por dia útil é de cerca de ${n(Math.round(soma(cheio.dias) / 250 / 10) * 10)}.` });
  // Publicação: nunca com um ano em que ainda só se conhecem os contratos publicados depressa
  const a = anoFechado(d), t2 = soma(a.atrasos), tarde = a.atrasos[3] + a.atrasos[4];
  if (a.atraso_mediano !== null && t2) fora.push({ destaque: `${n(Math.round(a.atraso_mediano))} dias`, texto: `Metade dos contratos de ${a.ano} foi publicada no BASE até **${n(Math.round(a.atraso_mediano))} dias** depois da assinatura. ${percentagem((tarde / t2) * 100)} demoraram mais de três meses.` });
  if (ta && tc) {
    const [ga, gt] = [u.grupos.a[1], soma(Object.values(u.grupos).map((g) => g[1]))];
    fora.push({ destaque: percentagem((ta / u.n) * 100), texto: `O ajuste direto foi usado em **${percentagem((ta / u.n) * 100)} dos contratos** de ${u.ano}, mas em ${percentagem((ga / gt) * 100)} do valor.` });
  }
  const f = cheio.fecho;
  const tf = f.igual + f.menos + f.mais;
  if (tf) fora.push({ destaque: percentagem((f.mais / tf) * 100), texto: `Dos contratos de ${cheio.ano} já concluídos, **${percentagem((f.mais / tf) * 100)} tiveram um custo superior** ao preço contratado, ${percentagem((f.menos / tf) * 100)} inferior e os restantes igual.` });
  return fora;
}

/** O que a rede de contratos mostra: quem tem mais ligações, quem só tem uma e onde se concentra o valor. */
export function analiseRede(r: Rede): Achado[] {
  const fora: Achado[] = [];
  const t = r.todos.total;
  const [k, nome, q] = t.mais[0];
  fora.push({ destaque: n(q), texto: `A empresa com mais ligações é a **${nome}**: tem contratos com ${n(q)} das ${n(t.entidades)} entidades públicas com registos desde ${r.de}. Seguem-se ${t.mais[1][1]} (${n(t.mais[1][2])}) e ${t.mais[2][1]} (${n(t.mais[2][2])}).` });
  fora.push({ destaque: percentagem((t.cem / t.valor) * 100), texto: `As **cem empresas** com maior valor contratado representam ${percentagem((t.cem / t.valor) * 100)} do valor destes contratos, que foram ganhos por ${n(t.empresas)} empresas.` });
  fora.push({ destaque: n(t.uma_so), texto: `**${n(t.uma_so)} das ${n(t.milhao)} empresas** que receberam um milhão de euros ou mais têm contratos com uma única entidade pública (${percentagem((t.uma_so / t.milhao) * 100)}).` });
  // Dentro da rede: a empresa que está entre as que mais recebem de mais entidades
  const liga = new Map<number, number>();
  for (const [, b] of r.todos.l) liga.set(b, (liga.get(b) ?? 0) + 1);
  const [b, m] = [...liga].sort((x, y) => y[1] - x[1])[0];
  if (r.todos.m[b][0] !== k) fora.push({ destaque: `${m} em ${r.todos.e.length}`, texto: `**${r.todos.m[b][1]}** está entre as oito empresas com maior valor contratado em ${m} das ${r.todos.e.length} entidades da rede. É a mais frequente.` });
  const s = r.sem.total;
  fora.push({ destaque: euros(s.valor), texto: `Dos ${euros(t.valor)} destes contratos, **${euros(s.valor)} não tiveram concurso** (ajuste direto ou consulta prévia): ${percentagem((s.valor / t.valor) * 100)} do valor. De cada 100 pares de entidade e empresa, ${Math.round((s.pares / t.pares) * 100)} contrataram assim pelo menos uma vez.` });
  return fora;
}
