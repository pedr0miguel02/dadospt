/** Lê data/temas/nomes.json. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { lerDados } from "./estradasDados";
import { chave, type Contagem, type DadosNomes, LETRAS, num, pct, type Sexo } from "./nomes";

export const dadosNomes = () => lerDados<DadosNomes>("temas/nomes.json");
export const soma = (l: Contagem[]) => l.reduce((s, x) => s + x[1], 0);
export const letrasDe = (d: DadosNomes) => LETRAS.map((l) => {
  const de = (s: Sexo) => d[s].filter(([n]) => chave(n)[0] === l.toLowerCase()), f = de("f"), m = de("m");
  return { l, f: soma(f), m: soma(m), nf: f.length, nm: m.length, topoF: f.slice(0, 5), topoM: m.slice(0, 5) };
});
/** Baralha sempre da mesma maneira, para o servidor e o navegador mostrarem o mesmo. */
export function baralhar<T>(l: T[], semente = 7): T[] { const a = [...l]; let s = semente; for (let i = a.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function analiseNomes(d: DadosNomes): Achado[] {
  const tf = soma(d.f), tm = soma(d.m), anos = Object.keys(d.topo.f), a0 = anos[0], a1 = anos[anos.length - 1], [mf, vf] = d.f[0], dez = (s: Sexo) => (soma(d[s].slice(0, 10)) / soma(d[s])) * 100;
  const em = (s: Sexo, n: string, a: string) => d.topo[s][a].find((x) => x[0] === n)?.[1], sobe = (s: Sexo) => d.topo[s][a1].flatMap(([n, v]) => { const x = em(s, n, a0); return x ? [{ n, x, v, r: v / x }] : []; }).sort((p, q) => q.r - p.r), sf = sobe("f"), sm = sobe("m"), dm = sm[sm.length - 1], novos = Object.entries(d.recente), [ar, rr] = novos[novos.length - 1], sempre = [...Object.values(d.topo.f), ...novos.map(([, x]) => x.f)].every((l) => l[0][0] === mf);
  const dois = new Set(d.f.map((x) => x[0])), ambos = d.m.filter(([n]) => dois.has(n)).length;
  return [
    { destaque: mf, texto: `Nome mais registado em Portugal: ${num(vf)} meninas em ${d.ano}, uma em cada ${num(tf / vf)}. ${sempre ? `Manteve o primeiro lugar em todos os anos até ${ar}.` : ""}` },
    { destaque: rr.m[0][0], texto: `Nome de rapaz mais registado em ${ar}, com ${num(rr.m[0][1])} bebés até ${rr.ate}. Em ${a0} o primeiro era ${d.topo.m[a0][0][0]}, com ${num(d.topo.m[a0][0][1])}.` },
    { destaque: sf[0].n, texto: `Nome de rapariga com maior crescimento entre os vinte primeiros: de ${num(sf[0].x)} bebés em ${a0} para ${num(sf[0].v)} em ${a1}.` },
    { destaque: dm.n, texto: `Nome de rapaz com maior diminuição entre os que se mantêm nos vinte primeiros: de ${num(dm.x)} em ${a0} para ${num(dm.v)} em ${a1}.` },
    { destaque: pct(dez("m")), texto: `Dos rapazes de ${d.ano} receberam um dos dez nomes mais frequentes. Nas raparigas, a percentagem foi de ${pct(dez("f"))}.` },
    { destaque: num(ambos), texto: `Nomes registados tanto em raparigas como em rapazes em ${d.ano}, num total de ${num(tf + tm)} bebés registados.` },
  ];
}
