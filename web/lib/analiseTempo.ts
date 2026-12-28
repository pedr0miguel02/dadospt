/** O que o tempo diz, em frases escritas por regras a partir dos dados do IPMA e do Eurostat. Só ordena, conta e soma. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { dadosTemperatura, porAno, type RegiaoClima } from "./clima";
import { dadosPrecipitacao } from "./meteorologia";

const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });
const dia = (d: string) => DIA.format(new Date(`${d}T12:00:00Z`));
const g = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 }).replace("-", "−")} °C`;
const gc = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 }).replace("-", "−")}°`;
const mm = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: v < 10 ? 1 : 0 })} mm`;
const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 });

/** Os dias em que a chuva de um concelho passa os 100 mm e o triplo do que choveu em 95 % dos outros: quase sempre um erro de uma estação. */
function diasIsolados(p: NonNullable<ReturnType<typeof dadosPrecipitacao>>): Map<number, { c: string; v: number }> {
  const r = new Map<number, { c: string; v: number }>();
  p.datas.forEach((_, i) => {
    const vs = Object.entries(p.concelhos).map(([c, x]) => ({ c, v: x[i] ?? 0 })).sort((a, b) => a.v - b.v);
    const u = vs[vs.length - 1];
    if (u && u.v >= 100 && u.v > 3 * vs[Math.floor(vs.length * 0.95)].v) r.set(i, u);
  });
  return r;
}
export function chuvaIsolada(nomes: Record<string, string>): { dia: string; nome: string; mm: string }[] {
  const p = dadosPrecipitacao();
  return p ? [...diasIsolados(p)].map(([i, x]) => ({ dia: dia(p.datas[i]), nome: nomes[x.c], mm: mm(x.v) })) : [];
}

/** O tempo do último dia e dos últimos dias em todos os concelhos do continente. */
export function analiseTempoPais(nomes: Record<string, string>): Achado[] {
  const t = dadosTemperatura();
  const p = dadosPrecipitacao();
  const r: Achado[] = [];
  if (t && t.datas.length) {
    const k = t.datas.length - 1;
    const doDia = Object.entries(t.concelhos).flatMap(([c, vs]) => (vs[k] ? [{ c, min: vs[k]![0], max: vs[k]![1] }] : []));
    if (doDia.length > 200) {
      const q = doDia.reduce((a, b) => (b.max > a.max ? b : a));
      const f = doDia.reduce((a, b) => (b.min < a.min ? b : a));
      r.push({ destaque: gc(q.max), texto: `A ${dia(t.datas[k])}, o concelho mais quente foi **${nomes[q.c]}**, com ${g(q.max)}, e o mais frio **${nomes[f.c]}**, com uma mínima de ${g(f.min)}.` });
      const gelo = doDia.filter((x) => x.min < 0).length;
      if (gelo) r.push({ destaque: n(gelo), texto: `Na mesma data, a mínima ficou abaixo de zero em **${gelo === 1 ? "um concelho" : `${n(gelo)} concelhos`}** dos ${n(doDia.length)} do continente.` });
      const calor = doDia.filter((x) => x.max >= 30).length;
      if (calor) r.push({ destaque: n(calor), texto: `Na mesma data, a máxima chegou aos 30 °C em **${calor === 1 ? "um concelho" : `${n(calor)} concelhos`}** dos ${n(doDia.length)} do continente.` });
    }
    // A maior diferença entre a noite e o dia, e quem teve mais noites de gelo
    let amp = { c: "", d: "", v: 0, a: 0, b: 0 };
    const noites = new Map<string, number>();
    for (const [c, vs] of Object.entries(t.concelhos)) for (const [i, v] of vs.entries()) if (v) {
      if (v[1] - v[0] > amp.v) amp = { c, d: t.datas[i], v: v[1] - v[0], a: v[0], b: v[1] };
      if (v[0] < 0) noites.set(c, (noites.get(c) ?? 0) + 1);
    }
    if (noites.size) {
      const max = Math.max(...noites.values());
      const quais = [...noites].filter(([, v]) => v === max).map(([c]) => nomes[c]).sort((a, b) => a.localeCompare(b, "pt"));
      r.push({ destaque: `${max} ${max === 1 ? "noite" : "noites"}`, texto: `Desde ${dia(t.datas[0])}, **${n(noites.size)} concelhos** tiveram pelo menos uma mínima abaixo de zero. ${quais.length <= 3 ? `${quais.join(quais.length === 2 ? " e " : ", ")} ${quais.length === 1 ? "teve" : "tiveram"} mais: ${max} noites.` : `O máximo foi ${max} noites, em ${quais.length} concelhos.`}` });
    }
    if (amp.v >= 12) r.push({ destaque: `${n(amp.v)} graus`, texto: `A maior diferença entre a mínima e a máxima do mesmo dia foi em **${nomes[amp.c]}**, a ${dia(amp.d)}: de ${g(amp.a)} a ${g(amp.b)}.` });
  }
  if (p && p.datas.length > 7) {
    const k = p.datas.length - 1;
    const fora = diasIsolados(p);
    const linhas = Object.entries(p.concelhos).map(([c, vs]) => ({ c, vs, total: vs.reduce<number>((s, v, i) => s + (fora.has(i) ? 0 : v ?? 0), 0) }));
    const mais = linhas.reduce((a, b) => (b.total > a.total ? b : a));
    const menos = linhas.reduce((a, b) => (b.total < a.total ? b : a));
    r.push({ destaque: mm(mais.total), texto: `${fora.size ? `Em ${p.datas.length - fora.size} dos últimos ${p.datas.length} dias` : `Nos últimos ${p.datas.length} dias`}, a precipitação foi maior em **${nomes[mais.c]}** (${mm(mais.total)}) e menor em **${nomes[menos.c]}** (${mm(menos.total)}).` });
    let pico = { c: "", d: "", v: 0 };
    for (const l of linhas) for (const [i, v] of l.vs.entries()) if (!fora.has(i) && (v ?? 0) > pico.v) pico = { c: l.c, d: p.datas[i], v: v! };
    if (pico.v >= 10) r.push({ destaque: mm(pico.v), texto: `O dia com mais chuva num só concelho foi ${dia(pico.d)}, em **${nomes[pico.c]}**.` });
    // Há quantos dias não chove 1 mm em metade dos concelhos
    const seco = (vs: (number | null)[]) => { let i = k; while (i >= 0 && (vs[i] ?? 0) < 1) i--; return k - i; };
    const sem = linhas.map((l) => seco(l.vs)).sort((a, b) => a - b);
    const semana = sem.filter((x) => x >= 7).length;
    const choveu = linhas.filter((l) => (l.vs[k] ?? 0) >= 1).length;
    if (semana >= 5) r.push({ destaque: n(semana), texto: `**${n(semana)} concelhos** estão há sete dias ou mais sem atingir 1 mm de precipitação num dia.` });
    else r.push({ destaque: n(choveu), texto: `A ${dia(p.datas[k])}, choveu pelo menos 1 mm em **${n(choveu)} dos ${n(linhas.length)} concelhos** do continente.` });
  }
  return r;
}

/** O que mudou no calor e no frio de uma região desde 1980. Anos inteiros, contados e ordenados. */
export function analiseClima(anos: string[], r: RegiaoClima): Achado[] {
  const fora: Achado[] = [];
  const onde = r.codigo === "PT" ? "em Portugal continental" : `na região ${r.nome}`;
  const calor = porAno(r.calor).flatMap((v, i) => (v === null ? [] : [{ ano: anos[i], v }]));
  const frio = porAno(r.frio).flatMap((v, i) => (v === null ? [] : [{ ano: anos[i], v }]));
  if (calor.length < 30 || frio.length < 30) return fora;
  const oc = [...calor].sort((a, b) => b.v - a.v);
  const of = [...frio].sort((a, b) => a.v - b.v);
  const [u, uf] = [calor[calor.length - 1], frio[frio.length - 1]];
  const lugar = oc.findIndex((x) => x.ano === u.ano) + 1;
  fora.push({ destaque: oc[0].ano, texto: `**${oc[0].ano}** foi o ano com mais calor ${onde} desde ${calor[0].ano}: ${n(oc[0].v)} graus-dia de arrefecimento. ${lugar === 1 ? `Seguem-se ${oc[1].ano} e ${oc[2].ano}.` : `${u.ano} foi o ${lugar}.º.`}` });
  const dez = oc.slice(0, 10).filter((x) => Number(x.ano) > Number(u.ano) - 10).length;
  fora.push({ destaque: `${dez} em 10`, texto: `Dos dez anos com mais calor, **${dez === 1 ? "um foi" : `${dez} foram`} na última década** (de ${Number(u.ano) - 9} a ${u.ano}) e ${oc.slice(0, 10).filter((x) => Number(x.ano) < 1990).length} nos anos 80.` });
  const dezf = of.slice(0, 10).filter((x) => Number(x.ano) > Number(uf.ano) - 10).length;
  fora.push({ destaque: `${dezf} em 10`, texto: `Dos dez anos com menos frio, **${dezf === 1 ? "um foi" : `${dezf} foram`} na última década**. O de menos frio foi ${of[0].ano}, com ${n(of[0].v)} graus-dia de aquecimento; o de mais frio, ${of[of.length - 1].ano}, com ${n(of[of.length - 1].v)}.` });
  // Meses fora do verão com calor
  const extremo = [5, 6, 7, 8, 9].map((m) => { const s = anos.flatMap((a, i) => { const v = r.calor[i * 12 + m]; return v === null || v === undefined ? [] : [{ a, v }]; }).sort((x, y) => y.v - x.v); return { m, a: s[0]?.a, v: s[0]?.v ?? 0 }; });
  const pico = extremo.reduce((a, b) => (b.v > a.v ? b : a));
  const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  if (pico.a && pico.v > 0) fora.push({ destaque: `${MES[pico.m].slice(0, 3)}. ${pico.a}`, texto: `O mês mais quente de toda a série foi **${MES[pico.m]} de ${pico.a}**, com ${n(pico.v)} graus-dia.` });
  return fora;
}

/** O tempo num concelho nos últimos dias. */
export function analiseTempoConcelho(codigo: string, nome: string): Achado[] {
  const t = dadosTemperatura();
  const vs = t?.concelhos[codigo];
  if (!t || !vs) return [];
  const xs = vs.flatMap((v, i) => (v ? [{ d: t.datas[i], min: v[0], max: v[1] }] : []));
  if (xs.length < 5) return [];
  const q = xs.reduce((a, b) => (b.max > a.max ? b : a)), f = xs.reduce((a, b) => (b.min < a.min ? b : a));
  const u = xs[xs.length - 1];
  const doDia = Object.values(t.concelhos).flatMap((x) => (x[x.length - 1] ? [x[x.length - 1]!] : []));
  const lugar = doDia.filter((x) => x[1] > u.max).length + 1;
  const gelo = xs.filter((x) => x.min < 0).length;
  return [
    { destaque: gc(u.max), texto: `A ${dia(u.d)}, ${nome} teve entre ${g(u.min)} e **${g(u.max)}**: a ${lugar}.ª máxima dos ${n(doDia.length)} concelhos do continente, da mais alta para a mais baixa.` },
    { destaque: gc(f.min), texto: `Nos últimos ${xs.length} dias, a noite mais fria foi a ${dia(f.d)}, com **${g(f.min)}**, e o dia mais quente a ${dia(q.d)}, com **${g(q.max)}**.${gelo ? ` ${gelo === 1 ? "Uma mínima ficou" : `${gelo} mínimas ficaram`} abaixo de zero.` : ""}` },
  ];
}
