/** Lê data/temas/educacao-ambiental.json (APA, SNIAmb). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { TIPOS_EQUIPAMENTO, type AssociacaoAmbiente, type Equipamento } from "./educacaoAmbientalTipos";

export interface DadosEducacaoAmbiental { fonte: string; url: string; atualizado: string; equipamentos: Equipamento[]; associacoes: AssociacaoAmbiente[] }
let c: DadosEducacaoAmbiental | null | undefined;
export function dadosEducacaoAmbiental(): DadosEducacaoAmbiental | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "educacao-ambiental.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosEducacaoAmbiental) : null);
}
export function analiseEducacaoAmbiental(d: DadosEducacaoAmbiental, nomes: Map<string, string>): Achado[] {
  const n = (v: number) => v.toLocaleString("pt-PT"), eq = d.equipamentos, con = new Map<string, number>(), r: Achado[] = [];
  for (const e of eq) if (e.concelho) con.set(e.concelho, (con.get(e.concelho) ?? 0) + 1);
  const topo = [...con].sort((a, b) => b[1] - a[1] || (nomes.get(a[0]) ?? "").localeCompare(nomes.get(b[0]) ?? "", "pt")).slice(0, 3), velho = [...eq].filter((e) => e.ano).sort((a, b) => a.ano! - b.ano!)[0], desde = eq.filter((e) => (e.ano ?? 0) >= 2000).length;
  const tipo = TIPOS_EQUIPAMENTO.map((t) => [t, eq.filter((e) => e.tipo === t.id).length] as const).sort((a, b) => b[1] - a[1])[0], sim = eq.filter((e) => e.acesso === 2).length;
  r.push({ destaque: n(eq.length), texto: `Há **${n(eq.length)} equipamentos de educação ambiental** no registo da APA, em ${n(con.size)} dos 308 concelhos. Os mais comuns são os ${tipo[0].nome.toLowerCase()} (${n(tipo[1])}).` });
  r.push({ destaque: n(topo[0][1]), texto: `Os concelhos com mais são **${topo.map(([k, v]) => `${nomes.get(k)} (${n(v)})`).join(", ").replace(/, ([^,]*)$/, " e $1")}**.` });
  r.push({ destaque: n(desde), texto: `**${n(desde)} abriram já neste século.** O mais antigo do registo é ${velho.nome}, de ${velho.ano}.` });
  r.push({ destaque: `${Math.round((sim / eq.length) * 100)} %`, texto: `${n(sim)} declaram ter **acesso para pessoas com mobilidade reduzida**; outros ${n(eq.filter((e) => e.acesso === 1).length)} têm-no só em parte.` });
  return r;
}
