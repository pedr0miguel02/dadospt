/** Lê data/temas/tribunal-contas.json, dá um tema a cada relatório (pelas palavras do título) e encontra o concelho de que fala. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { deLugar } from "./lugares";
import { concelhos } from "./territorio";
import { COMUM_TC, type Especie, type LinhaTC, type TemaTC, TEMAS_TC } from "./tribunalContasTipos";

interface Ficheiro { fonte: string; url: string; atualizado: string; especies: Record<Especie, Record<string, [string, string | null, string, string, string][]>> }
let c: { fonte: string; url: string; atualizado: string; linhas: LinhaTC[] } | null | undefined;

// Pela ordem em que se experimentam: o primeiro que acerta fica
const REGRAS: [TemaTC, RegExp][] = [
  ["autarquias", /munic[íi]pi|c[âa]mara municipal|freguesia|aut[áa]rqui|[áa]rea metropolitana|comunidade intermunicipal|servi[çc]os municipalizados|empresa municipal/i],
  ["saude", /hospita|sa[úu]de|\bSNS\b|INEM|medicament|toxicodep|farm[áa]c|m[ée]dic|covid|vacin|oncolog|cir[úu]rgic|ADSE/i],
  ["fundos", /\bPRR\b|QREN|\bQCA|Portugal 20[23]0|comunit[áa]ri|FEDER|\bFSE\b|INTERREG|coes[ãa]o|fundos europeus|programa operacional|LEADER|FEOGA|FEADER|IFOP|uni[ãa]o europeia/i],
  ["obras", /empreitada|rodovi|ferrovi|\bmetro\b|metropolitano|\bporto\b|\bportos\b|portu[áa]ri|aeropor|estrada|parceria|\bPPP|transport|SCUT|constru[çc][ãa]o|\bobras?\b|REFER\b|\bTAP\b|concess|mobilidade|atl[âa]nticoline/i],
  ["educacao", /escola|universidade|polit[ée]cnico|educa|ensino|ci[êe]nci|faculdade|forma[çc][ãa]o|instituto superior|manuais|investiga[çc]/i],
  ["social", /seguran[çc]a social|pens[õo]es|emprego|solidariedade|social|miseric[óo]rdia|lay-off|IPSS/i],
  ["financas", /or[çc]ament|receita|impost|\bIVA\b|\bIR[SC]\b|d[íi]vida|fisca[il]|tesour|conta geral|patrim[óo]nio|im[óo]veis|remunera|contrat|endividamento|garantias|\bbanc[oa]\b|BPN|suplementos|abonos|PIDDAC|encargos|contabil/i],
  ["soberania", /justi[çc]a|tribuna|prision|pol[íi]cia|\bGNR\b|\bPSP\b|defesa|militar|ex[ée]rcito|marinha|for[çc]a a[ée]rea|seguran[çc]a|embaixada|consula|assembleia|presid[êe]ncia|ministr|gabinete|inc[êe]ndio|bombeiro|prote[c]?[çc][ãa]o civil|meios a[ée]reos/i],
  ["ambiente", /ambient|[áa]gua|res[íi]duo|energia|agr[íi]col|agricultura|agr[áa]ri|agronom|\brural|pesca|lotas|florest|litoral|\bmar\b|turismo|clim|CO2|h[íi]drico/i],
  ["cultura", /cultur|teatro|museu|desport|euro 2004|est[áa]dio|\bRTP\b|r[áa]dio|artes|aut[óo]dromo/i],
];
export const temaDe = (t: string): TemaTC => REGRAS.find(([, r]) => r.test(t))?.[0] ?? "outros";

export async function relatoriosTC() {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "tribunal-contas.json");
  if (!existsSync(f)) return (c = null);
  const d = JSON.parse(readFileSync(f, "utf-8")) as Ficheiro;
  // Do nome mais comprido para o mais curto, para «Porto de Mós» não ser lido como «Porto»
  const nomes = (await concelhos()).map((x) => ({ codigo: x.codigo, nome: x.nome.replace(/\s*\(.*\)/, "") })).sort((a, b) => b.nome.length - a.nome.length)
    .map((x) => ({ ...x, re: new RegExp(`(munic[íi]pios?|c[âa]maras? municipa(l|is)|autarquia) (d[eoa]s? )?([^.;]{2,40}?,? e? ?(d[eoa]s? )?)?${x.nome.replace(/[-\s]/g, "[-\\s]")}(?!\\p{L})`, "iu") }));
  const regiao = (codigo: string) => (/^3[12]/.test(codigo) ? "M" : /^4\d/.test(codigo) ? "A" : "");
  const linhas: LinhaTC[] = [];
  for (const [e, anos] of Object.entries(d.especies) as [Especie, Ficheiro["especies"][Especie]][]) for (const [ano, l] of Object.entries(anos)) for (const [n, data, sec, titulo, url] of l) {
    const tema = temaDe(titulo), con = tema === "autarquias" ? nomes.find((x) => x.re.test(titulo) && (sec === "A" || sec === "M" ? regiao(x.codigo) === sec : regiao(x.codigo) === "" || !/^(lagoa|calheta)$/i.test(x.nome)))?.codigo ?? "" : "";
    linhas.push([Number(ano), e, n, data, sec, titulo, url.startsWith(COMUM_TC) ? url.slice(COMUM_TC.length) : url, tema, con]);
  }
  linhas.sort((a, b) => b[0] - a[0] || (b[3] ?? "").localeCompare(a[3] ?? "") || b[2].localeCompare(a[2], "pt", { numeric: true }));
  return (c = { fonte: d.fonte, url: d.url, atualizado: d.atualizado, linhas });
}

export function analiseTC(l: LinhaTC[], nome: (codigo: string) => string): Achado[] {
  const out: Achado[] = [], aud = l.filter((x) => x[1] === "a"), anos = [...new Set(aud.map((x) => x[0]))], por = (k: (x: LinhaTC) => string, lista = aud) => { const m = new Map<string, number>(); for (const x of lista) { const q = k(x); if (q) m.set(q, (m.get(q) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
  const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), nomeT = (t: string) => TEMAS_TC.find((x) => x.id === t)!.nome.toLowerCase();
  out.push({ destaque: n0(l.length), texto: `Relatórios publicados desde ${Math.min(...l.map((x) => x[0]))}, dos quais **${n0(aud.length)} auditorias**.` });
  const pa = por((x) => String(x[0]));
  out.push({ destaque: pa[0][0], texto: `Ano com mais auditorias: **${pa[0][1]}**. No último ano completo, ${Math.max(...anos) - 1}, foram ${pa.find((x) => x[0] === String(Math.max(...anos) - 1))?.[1] ?? 0}.` });
  const te = por((x) => (x[7] === "outros" ? "" : x[7]));
  out.push({ destaque: `${Math.round((te[0][1] / aud.length) * 100)} %`, texto: `Das auditorias são sobre **${nomeT(te[0][0])}**, a área mais frequente. Seguem-se ${nomeT(te[1][0])} (${te[1][1]}) e ${nomeT(te[2][0])} (${te[2][1]}).` });
  const co = por((x) => x[8], l);
  out.push({ destaque: String(co[0][1]), texto: `Relatórios têm o município **${deLugar(nome(co[0][0]).replace(/ \(.*/, ""))}** no título, mais do que qualquer outro. Seguem-se ${nome(co[1][0])} (${co[1][1]}) e ${nome(co[2][0])} (${co[2][1]}).` });
  const pr = l.filter((x) => /\bPRR\b|Recupera[çc][ãa]o e Resili/i.test(x[5]));
  if (pr.length) out.push({ destaque: String(pr.length), texto: `Relatórios sobre o **Plano de Recuperação e Resiliência**, o mais recente de ${pr[0][0]}.` });
  const ultimo = aud.find((x) => x[3]);
  if (ultimo) out.push({ destaque: ultimo[2], texto: `Relatório de auditoria mais recente, de ${ultimo[3]!.split("-").reverse().join("/")}: **${ultimo[5]}**.` });
  return out;
}
