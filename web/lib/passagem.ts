/** Os contratos da passagem de ano do Portal BASE (data/contratos/passagem-de-ano.json, pipeline/contratos_ano_novo.py). Só na compilação. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { euros, percentagem } from "./euros";
import { arrumarFestas, type BrutoFestas, type DadosNatal, lerFestas, somaEpoca } from "./natal";
import { noite, TIPOS } from "./passagemTipos";
import { concelhos } from "./territorio";

export interface DadosPassagem {
  ate: string; url: string; epocas: number[]; so: DadosNatal; tudo: DadosNatal;
  /** Os da época anterior já publicados no mesmo dia do ano. */
  mesmaAltura: [number, number];
  /** Contratos da época anterior que dizem servir também a última: valor e entidade. */
  jaPagos: [number, string][];
}
let cache: DadosPassagem | null | undefined;
export async function dadosPassagem(): Promise<DadosPassagem | null> {
  if (cache !== undefined) return cache;
  const d = lerFestas("passagem-de-ano.json");
  if (!d) return (cache = null);
  const ids = TIPOS.map((t) => t.id), so: BrutoFestas = { ...d, contratos: d.contratos.filter((c) => !c[11]) }, [a, b] = [await arrumarFestas(so, ids, "12-31"), await arrumarFestas(d, ids, "12-31")];
  const u = a.epocas[a.epocas.length - 1], corte = `${Number(d.ate.slice(0, 4)) - 1}${d.ate.slice(4)}`, l = so.contratos.filter((c) => c[3] === u - 1), antes = l.filter((c) => c[1] <= corte), par = new RegExp(`(?:${u}|\\b${u % 100})\\s*[/-]\\s*(?:${u + 1}|${(u + 1) % 100})\\b`);
  return (cache = {
    ate: d.ate, url: d.url, epocas: a.epocas, so: a, tudo: b, mesmaAltura: [antes.length, antes.reduce((s, c) => s + c[7], 0)],
    jaPagos: l.filter((c) => par.test(c[8])).sort((x, y) => y[7] - x[7]).map((c) => [c[7], a.pais.epocas[u - 1].maiores.find((m) => m[0] === c[0])?.[5] ?? ""]),
  });
}

export async function analisePassagem(d: DadosPassagem): Promise<Achado[]> {
  const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }), u = d.epocas.length - 1, r: Achado[] = [], nomes = new Map((await concelhos()).map((c) => [c.codigo, c.nome])), { so, tudo } = d, ano = d.epocas[u];
  const [qa, va] = somaEpoca(so.totais[u]), [qb, vb] = somaEpoca(so.totais[u - 1]);
  r.push({ destaque: euros(vb), texto: `A passagem de ano de ${noite(ano - 1)} custou **${euros(vb)} em ${n(qb)} contratos** só para essa noite. Dez anos antes, na de ${noite(ano - 11)}, tinham sido ${euros(somaEpoca(so.totais[u - 11])[1])}.` });
  r.push({ destaque: euros(va), texto: `Para a de ${noite(ano)} já estão no Portal BASE **${n(qa)} contratos**, no valor de ${euros(va)}. Há um ano, na mesma altura, estavam ${n(d.mesmaAltura[0])}, no valor de ${euros(d.mesmaAltura[1])}.${d.jaPagos.length ? ` ${d.jaPagos.length === 1 ? "Um contrato" : `${n(d.jaPagos.length)} contratos`} do ano passado, no valor de ${euros(d.jaPagos.reduce((s, x) => s + x[0], 0))}, já ${d.jaPagos.length === 1 ? "servia" : "serviam"} também esta noite.` : ""}` });
  const f = so.totais.reduce((s, t) => s + t[0][1], 0), t = so.totais.reduce((s, x) => s + somaEpoca(x)[1], 0); r.push({ destaque: percentagem((f / t) * 100), texto: `O **fogo de artifício** leva ${percentagem((f / t) * 100)} de tudo o que se contratou só para a passagem de ano desde ${d.epocas[0]}: ${euros(f)}.` });
  const e = so.pais.epocas[ano - 1], topo = Object.entries(e.mapa).sort((x, y) => y[1][1] - x[1][1]).slice(0, 3); r.push({ destaque: euros(topo[0][1][1]), texto: `Os concelhos onde mais se contratou para a noite de ${noite(ano - 1)} são **${topo.map(([k, x]) => `${nomes.get(k)} (${euros(x[1])})`).join("**, **").replace(/\*\*, \*\*([^,]*)$/, "** e **$1")}**.` });
  const tarde = Object.entries(so.dias).reduce((s, [k, x]) => s + (k === "12-31" || k <= "01-31" ? x[0] : 0), 0); r.push({ destaque: n(tarde), texto: `**${n(tarde)} contratos** foram assinados no próprio dia 31 de dezembro ou em janeiro: ${percentagem((tarde / so.comDia) * 100)} dos que têm data. Parte deles é de concertos de Ano Novo.` });
  const [qt, vt] = tudo.totais.map(somaEpoca).reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]), qs = so.totais.map(somaEpoca).reduce((s, x) => s + x[0], 0); r.push({ destaque: n(qt - qs), texto: `Outros **${n(qt - qs)} contratos** juntam a passagem de ano ao Natal ou a outras festas, no valor de ${euros(vt - t)} desde ${d.epocas[0]}. O registo não separa as parcelas, e por isso contam-se à parte.` });
  return r;
}
