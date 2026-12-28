/** Lê data/temas/energia-concelhos.json e prepara o que as páginas usam. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { lerMapa } from "./dados";
import { lerDados } from "./estradasDados";
import { type CalendarioEnergia, duracao, type EnergiaConcelhos, type EnergiaLugar, lugarEntre, MES, num, potencia, PT, mesLongo } from "./energiaConcelhosTipos";
import { emLugar } from "./lugares";

interface Bruto { bt: number[]; k: number[]; s: number[]; w: number; p: number[]; m: number[]; f: number[] }
interface Ficheiro {
  fonte: string; url: string; licenca: string; lido: string;
  consumo: { desde: string; ate: string; meses: number; outras: number[] };
  autoconsumo: { desde: string; ate: string; meses: number; kw: number[] };
  postos: string[]; cortes: number[]; concelhos: Record<string, Bruto>;
}
export interface DadosEnergia { cal: CalendarioEnergia; lugares: EnergiaConcelhos; url: string; lido: string; ate: { consumo: string; autoconsumo: string } }

const soma = (l: number[]) => l.reduce((a, b) => a + b, 0), r1 = (v: number) => Math.round(v * 10) / 10, r2 = (v: number) => Math.round(v * 100) / 100;
let cache: DadosEnergia | null | undefined;

export function dadosEnergia(): DadosEnergia | null {
  if (cache !== undefined) return cache;
  const d = lerDados<Ficheiro>("temas/energia-concelhos.json"), pop = lerMapa("ine.0012915");
  if (!d || !pop) return (cache = null);
  const a0 = +d.consumo.desde.slice(0, 4), m0 = +d.consumo.desde.slice(5) - 1, dias = (i: number) => new Date(Date.UTC(a0, m0 + i + 1, 0)).getUTCDate();
  const ate = d.consumo.ate, fim = ate.endsWith("-12") ? +ate.slice(0, 4) : +ate.slice(0, 4) - 1, ini = fim - 4, onde = (a: number, m: number) => (a - a0) * 12 + m - m0;
  const anoPop = pop.periodos.at(-1)!, gente = pop.valores[anoPop];
  const montar = (x: Bruto, hab: number): EnergiaLugar => {
    const dia = x.bt.map((v, i) => v / dias(i)), anos = [0, 1, 2, 3, 4].map((n) => ini + n);
    // A média do ano conta os dias; a de cada mês é a média desse mês nos cinco anos
    const total = soma(anos.flatMap((a) => x.bt.slice(onde(a, 0), onde(a, 12)))) / soma(anos.flatMap((a) => Array.from({ length: 12 }, (_, m) => dias(onde(a, m)))));
    return {
      i: Array.from({ length: 12 }, (_, m) => Math.round((soma(anos.map((a) => dia[onde(a, m)])) / 5 / total) * 100)), d: r1(total), l: dia.map(r1),
      s: x.s, r: x.s.map((v, i) => r2((v / x.k[i]) * 100)), w: x.w, k: x.k.at(-1)!, p: x.p, h: x.p.map((v) => r1((v / hab) * 10000)), m: x.m, f: x.f,
    };
  };
  const c = Object.entries(d.concelhos), S = (f: (x: Bruto) => number[]) => f(c[0][1]).map((_, i) => soma(c.map(([, x]) => f(x)[i])));
  // As interrupções do continente: a média dos concelhos, a contar com os clientes de cada um
  const K = S((x) => x.k), peso = (f: (x: Bruto) => number[]) => f(c[0][1]).map((_, i) => soma(c.map(([, x]) => f(x)[i] * x.k.at(-1)!)) / K.at(-1)!);
  const pais: Bruto = { bt: S((x) => x.bt), k: K, s: S((x) => x.s), w: soma(c.map(([, x]) => x.w)), p: S((x) => x.p), m: peso((x) => x.m).map(r1), f: peso((x) => x.f).map(r2) };
  return (cache = {
    cal: { tipico: [ini, fim], consumo: d.consumo.desde, autoconsumo: d.autoconsumo.desde, postos: d.postos, cortes: d.cortes, populacao: anoPop },
    lugares: { [PT]: montar(pais, soma(c.map(([k]) => gente[k]))), ...Object.fromEntries(c.map(([k, x]) => [k, montar(x, gente[k])])) },
    url: d.url, lido: d.lido, ate: { consumo: d.consumo.ate, autoconsumo: d.autoconsumo.ate },
  });
}

/** O que a secção de um concelho precisa: os valores dele, os do continente e as posições. */
export function energiaDoConcelho(codigo: string) {
  const d = dadosEnergia(), eu = d?.lugares[codigo];
  if (!d || !eu || codigo === PT) return null;
  const l = Object.entries(d.lugares).filter(([k]) => k !== PT).map(([, v]) => v), pos = (f: (x: EnergiaLugar) => number) => lugarEntre(f(eu), l.map(f));
  return { eu, pais: d.lugares[PT], cal: d.cal, posicoes: { sol: pos((x) => x.r.at(-1)!), postos: pos((x) => x.h.at(-1)!), cortes: pos((x) => x.m.at(-1)!) } };
}

export function analiseEnergia(d: DadosEnergia, nome: (c: string) => string): Achado[] {
  const l = Object.entries(d.lugares).filter(([k]) => k !== PT), pt = d.lugares[PT], maior = (f: (x: EnergiaLugar) => number, s = 1) => l.reduce((a, b) => (s * f(b[1]) > s * f(a[1]) ? b : a));
  const pico = l.map(([, x]) => x.i.indexOf(Math.max(...x.i))), verao = pico.filter((m) => m >= 5 && m <= 8).length, v = maior((x) => Math.max(...x.i)), mv = v[1].i.indexOf(Math.max(...v[1].i));
  const u = pt.s.length - 1, sol = maior((x) => x.r[u]), sol0 = maior((x) => x.r[u], -1), ano = pt.s[Math.max(0, u - 12)], c = d.cal.cortes.at(-1)!, pior = maior((x) => x.m.at(-1)!), melhor = maior((x) => x.m.at(-1)!, -1), post = maior((x) => x.h.at(-1)!);
  return [
    { destaque: num(verao), texto: `Dos ${l.length} concelhos do continente, **${verao} consomem mais eletricidade em baixa tensão num mês de verão** (junho a setembro). Nos outros ${l.length - verao}, o mês de maior consumo é no outono ou no inverno.` },
    { destaque: `+${v[1].i[mv] - 100}\u00a0%`, texto: `A maior diferença entre um mês e a média do ano é **${emLugar(nome(v[0]))}**: em ${MES[mv]}, o consumo por dia em baixa tensão fica ${v[1].i[mv] - 100}\u00a0% acima da média do ano (${d.cal.tipico[0]} a ${d.cal.tipico[1]}).` },
    { destaque: num(pt.s[u]), texto: `Instalações para autoconsumo ligadas à rede em ${mesLongo(d.cal.autoconsumo, u)}, com ${potencia(pt.w)} de potência. São **mais ${num(((pt.s[u] - ano) / ano) * 100, 1)}\u00a0% do que um ano antes**.` },
    { destaque: num(sol[1].r[u], 1), texto: `**${nome(sol[0])}** é o concelho com mais instalações de autoconsumo por 100 contratos de eletricidade. ${nome(sol0[0])} é o que tem menos: ${num(sol0[1].r[u], 1)}. No continente são ${num(pt.r[u], 1)}.` },
    { destaque: num(post[1].h.at(-1)!, 1), texto: `Pontos de ligação para carregar veículos elétricos por 10 mil habitantes em **${nome(post[0])}**, o valor mais alto. No continente são ${num(pt.h.at(-1)!, 1)}.` },
    { destaque: duracao(pt.m.at(-1)!), texto: `Tempo médio sem eletricidade por cliente em ${c}, no continente. Foi mais longo em **${nome(pior[0])}** (${duracao(pior[1].m.at(-1)!)}) e mais curto em ${nome(melhor[0])} (${duracao(melhor[1].m.at(-1)!)}).` },
  ];
}
