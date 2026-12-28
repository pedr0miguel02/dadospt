/** Lê data/temas/medicamentos.json e ensaios-clinicos.json (SNS e Infarmed). Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { AREAS_ENSAIO, type DadosEnsaios, type DadosMedicamentos, GRUPOS } from "./medicamentosTipos";

type Com<T> = T & { fonte: string; url: string; atualizado: string };
function ler<T>(nome: string): T | null {
  const f = path.join(process.cwd(), "..", "data", "temas", nome);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
}
let m: (Com<DadosMedicamentos> & { urlReacoes: string }) | null | undefined, e: Com<DadosEnsaios> | null | undefined;
export const dadosMedicamentos = () => (m === undefined ? (m = ler("medicamentos.json")) : m);
export const dadosEnsaios = () => (e === undefined ? (e = ler("ensaios-clinicos.json")) : e);

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** A despesa de cada ano completo: hospitais, SNS nas farmácias e utentes nas farmácias. */
export function porAno(d: DadosMedicamentos): { ano: string; v: [number, number, number] }[] {
  const anos = [...new Set(d.meses.map((x) => x.slice(0, 4)))];
  return anos.flatMap((a) => {
    const k = d.meses.flatMap((x, i) => (x.startsWith(a) ? [i] : []));
    if (k.length < 12 || k.some((i) => d.hospitais[i] === null)) return [];
    const s = (l: (number | null)[]) => k.reduce((t, i) => t + (l[i] ?? 0), 0);
    return [{ ano: a, v: [s(d.hospitais), s(d.farmaciasSns), s(d.farmaciasUtentes)] as [number, number, number] }];
  });
}

export function analiseMedicamentos(d: DadosMedicamentos): Achado[] {
  const l = porAno(d), u = l[l.length - 1], p = l[0], t = (x: { v: number[] }) => x.v.reduce((s, v) => s + v, 0), out: Achado[] = [];
  out.push({ destaque: `${n0(t(u) / 1e6)} M€`, texto: `Gastos em **medicamentos** em ${u.ano}, entre o SNS e os utentes. Em ${p.ano} foram ${n0(t(p) / 1e6)} milhões.` });
  const passou = l.find((x) => x.v[0] > x.v[1]);
  if (passou) out.push({ destaque: passou.ano, texto: `Primeiro ano em que o SNS gastou mais em medicamentos **nos hospitais** do que nas farmácias. Em ${u.ano} foram ${n0(u.v[0] / 1e6)} milhões, em comparação com ${n0(u.v[1] / 1e6)}.` });
  const pc = (x: { v: number[] }) => (x.v[2] / (x.v[1] + x.v[2])) * 100;
  out.push({ destaque: `${n1(pc(u))} %`, texto: `Percentagem da despesa nas farmácias **paga pelos utentes** em ${u.ano}. Em ${p.ano} era ${n1(pc(p))} %. Inclui apenas os medicamentos comparticipados.` });
  const g = d.grupos, k = g.meses.lastIndexOf(12), k0 = Math.max(0, g.anos.indexOf("2015")), mud = Object.entries(g.valores).filter(([, v]) => v[k0] > 5e6).map(([n, v]) => [n, v[k] / v[k0]] as const).sort((a, b) => b[1] - a[1]);
  out.push({ destaque: `×${n1(mud[0][1])}`, texto: `Aumento, de ${g.anos[k0]} a ${g.anos[k]}, da despesa do SNS nas farmácias com **${(GRUPOS[mud[0][0]]?.nome ?? mud[0][0]).toLowerCase()}**, o grupo com maior crescimento.` });
  const q = d.genericos.quota.Continente;
  out.push({ destaque: `${n1(q[q.length - 1])} %`, texto: `das unidades vendidas nas farmácias são **genéricos** em ${d.genericos.anos[q.length - 1]}. Em ${d.genericos.anos[0]} eram ${n1(q[0])} %.` });
  const r = Object.entries(d.reacoes), ur = r[r.length - 1];
  out.push({ destaque: n0(ur[1][0]), texto: `Notificações de suspeitas de **reações adversas** em ${ur[0]}. O máximo foi em 2021, com ${n0(d.reacoes["2021"][0])}, a maior parte relativa às vacinas contra a COVID-19.` });
  return out;
}

export function analiseEnsaios(d: DadosEnsaios): Achado[] {
  const cheios = d.anos.filter((a) => a < d.anos[d.anos.length - 1] || d.trimestre === 4), u = cheios[cheios.length - 1], x = d.porAno[u], out: Achado[] = [], maior = cheios.reduce((p, a) => (d.porAno[a].submetidos > d.porAno[p].submetidos ? a : p)), menor = cheios.reduce((p, a) => (d.porAno[a].submetidos < d.porAno[p].submetidos ? a : p));
  out.push({ destaque: n0(x.submetidos), texto: `Ensaios clínicos **pedidos** em ${u}. O ano com mais foi ${maior}, com ${n0(d.porAno[maior].submetidos)}, e o ano com menos foi ${menor}, com ${n0(d.porAno[menor].submetidos)}.` });
  out.push({ destaque: `${n0((x.promotor[0] / x.submetidos) * 100)} %`, texto: `dos pedidos de ${u} são de **empresas farmacêuticas**. Os outros ${n0(x.promotor[1])} são de universidades, hospitais e outras instituições sem fins comerciais.` });
  const cancro = Object.entries(d.areas).find(([k]) => k === "Neoplasias");
  if (cancro) out.push({ destaque: n0(cancro[1][u] ?? 0), texto: `ensaios de ${u} são sobre **${(AREAS_ENSAIO.Neoplasias ?? "neoplasias").toLowerCase()}**, a área com mais pedidos.` });
  if (x.paises) out.push({ destaque: n0(x.paises[0]), texto: `ensaios de ${u} decorrem **só em Portugal**. Os outros ${n0(x.paises[1])} decorrem em vários países em simultâneo.` });
  out.push({ destaque: `${n0(x.dias!)} dias`, texto: `Tempo médio **até à autorização** em ${u}. Em 2022, quando mudaram as regras europeias, foi de ${n0(d.porAno[2022].dias!)} dias.` });
  const f1 = cheios.map((a) => [a, d.porAno[a].fases[0]] as const);
  out.push({ destaque: n0(x.fases[0]), texto: `Pedidos de **fase I** em ${u}, a primeira administração do medicamento a pessoas. Em ${f1[0][0]} foram ${n0(f1[0][1])}.` });
  return out;
}
