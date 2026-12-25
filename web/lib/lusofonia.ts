/** Os dados da página dos países de língua portuguesa, lidos na compilação de quatro recolhas: Banco Mundial, Eurostat (residentes e voos), comércio e votos na ONU. */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { ORDEM, OITO, type Luso, type MapaLuso, type MedidaLuso, type Relacao, type Serie } from "./lusofoniaTipos";
import { acordoPorAno } from "./onuVotos";

const ler = <T,>(...f: string[]): T => JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", ...f), "utf-8"));
const MEDIDAS: [string, string, string, string, string, number, number, number, string][] = [
  ["SP.DYN.LE00.IN", "Esperança de vida", "Vida", "anos", "anos de vida", 1, 1, 1, "Quantos anos viveria, em média, quem nasce num ano se a mortalidade desse ano se mantivesse."],
  ["SP.POP.TOTL", "População", "População", "milhões de pessoas", "milhões de pessoas", 1e-6, 1, 1, "A população de cada país, e não quantos falam português: em vários, muita gente tem outra língua materna."],
  ["SP.DYN.TFRT.IN", "Filhos por mulher", "Filhos", "filhos", "filhos por mulher", 1, 0.1, 1, "Quantos filhos teria cada mulher, em média, com a fecundidade de cada idade nesse ano."],
  ["SP.POP.0014.TO.ZS", "Menores de 15 anos", "Crianças", "em cada 100 pessoas", "em cada 100 pessoas", 1, 1, 0, "Quantas em cada cem pessoas têm menos de 15 anos."],
  ["NY.GDP.PCAP.PP.CD", "Riqueza por pessoa", "Riqueza", "dólares internacionais", "dólares internacionais", 1, 500, 0, "O PIB por habitante em paridades de poder de compra: o que se produz, com os preços de cada país."],
  ["SP.DYN.IMRT.IN", "Mortalidade infantil", "Mortalidade infantil", "por mil nascimentos", "mortes por mil nascimentos", 1, 1, 1, "Quantas crianças morrem antes de fazer um ano, por cada mil que nascem."],
  ["IT.NET.USER.ZS", "Quem usa a internet", "Internet", "em cada 100 pessoas", "em cada 100 pessoas", 1, 1, 0, "Quantas em cada cem pessoas usaram a internet nos últimos três meses."],
];

export function dadosLusofonia() {
  const s = ler<{ series: Record<string, Record<string, Record<string, number>>>; atualizado: string }>("paises", "mundo-series.json").series;
  const medidas: MedidaLuso[] = MEDIDAS.map(([cod, nome, curto, unidade, pedra, k, passo, casas, sobre]) => {
    // Só os anos em que se conhece quase toda a gente: nos outros, a ordem dos países enganava
    const todos = [...new Set(ORDEM.flatMap((c) => Object.keys(s[cod][c] ?? {})))].sort(), anos = todos.filter((a) => ORDEM.filter((c) => s[cod][c]?.[a] !== undefined).length >= 8);
    return { id: cod, nome, curto, unidade, pedra, passo, casas, sobre, anos, v: Object.fromEntries(ORDEM.map((c) => [c, anos.map((a) => { const x = s[cod][c]?.[a]; return x === undefined ? null : Math.round(x * k * 1000) / 1000; })])) as MedidaLuso["v"] };
  });
  const residentes = ler<{ residentes: Record<string, Record<string, number>> }>("temas", "lusofonia.json").residentes;
  const com = ler<{ anos: number[]; paises: Record<string, { exp: number[]; imp: number[] }> }>("temas", "comercio-mundo.json"), voo = ler<{ anosPaises: string[]; paises: Record<string, { anos: number[] }> }>("temas", "voos.json"), onu = acordoPorAno();
  const anosR = [...new Set(Object.values(residentes).flatMap((r) => Object.keys(r)))].sort(), anosR0 = Array.from({ length: +anosR.at(-1)! - 2006 }, (_, i) => String(2007 + i)), anosC = com.anos.map(String), anosO = Object.keys(onu).sort().filter((a) => +a >= 1976);
  // O ano em curso só tem as votações de alguns meses (as mais disputadas são em dezembro): fica de fora até estar completo
  const votos = (a: string) => Math.max(...Object.values(onu[+a]).map((x) => x[1])); if (votos(anosO.at(-1)!) < 0.6 * votos(anosO.at(-2)!)) anosO.pop();
  const um = (c: string): Relacao => ({
    residentes: { anos: anosR0, v: anosR0.map((a) => residentes[c][a] ?? null) }, exp: { anos: anosC, v: com.paises[c]?.exp ?? anosC.map(() => 0) }, imp: { anos: anosC, v: com.paises[c]?.imp ?? anosC.map(() => 0) },
    voos: { anos: voo.anosPaises, v: voo.paises[c]?.anos ?? voo.anosPaises.map(() => 0) }, onu: { anos: anosO, v: anosO.map((a) => { const x = onu[+a][c]; return x && x[1] >= 10 ? Math.round((x[0] / x[1]) * 1000) / 10 : null; }) },
  });
  const cada = Object.fromEntries(OITO.map((c) => [c, um(c)])) as Record<Luso, Relacao>;
  const soma = (f: (r: Relacao) => Serie): Serie => ({ anos: f(cada.BR).anos, v: f(cada.BR).anos.map((_, i) => { const l = OITO.map((c) => f(cada[c]).v[i]); return l.some((x) => x === null) && l[0] === null ? null : l.reduce<number>((a, x) => a + (x ?? 0), 0); }) });
  // Portugal com os outros oito: tudo somado e, na ONU, a média dos que votaram
  cada.PT = { residentes: soma((r) => r.residentes), exp: soma((r) => r.exp), imp: soma((r) => r.imp), voos: soma((r) => r.voos), onu: { anos: anosO, v: anosO.map((_, i) => { const l = OITO.map((c) => cada[c].onu.v[i]).filter((x): x is number => x !== null); return l.length ? Math.round((l.reduce((a, x) => a + x, 0) / l.length) * 10) / 10 : null; }) } };
  const pop = medidas.find((m) => m.id === "SP.POP.TOTL")!, u = pop.anos.length - 1;
  return { medidas, mapas: ler<Record<Luso, MapaLuso>>("temas", "lusofonia_mapas.json"), relacoes: cada, total: ORDEM.reduce((a, c) => a + (pop.v[c][u] ?? 0), 0), anoPop: pop.anos[u] };
}
export type DadosLusofonia = ReturnType<typeof dadosLusofonia>;
