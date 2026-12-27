/** Lê data/temas/empresas-estado.json e escreve as frases da página. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { bonito, type Bolha, type DadosEmpresasEstado, num, pct } from "./empresasEstado";
import { lerDados } from "./estradasDados";
import { euros } from "./euros";

export const dadosEmpresasEstado = () => lerDados<DadosEmpresasEstado>("temas/empresas-estado.json");
export const bolhas = (d: DadosEmpresasEstado): Bolha[] => d.empresas.map((e) => ({ id: e.id, curto: e.curto, n: e.nome, setor: e.setor, v: { rl: e.v.rl, cp: e.v.cp, vn: e.v.vn, trab: e.v.trab }, ...(e.quebra ? { quebra: e.quebra } : {}), ...(e.grupo.length ? { g: e.grupo.map((x): [string, number] => [bonito(x.nome), x.pct]) } : {}) }));

/** Os contratos que a empresa celebrou nos últimos três anos, dos dados da análise de contratos (só há os das entidades com mais contratos). */
interface Lupa { atualizado: string; entidades: Record<string, { n: string; t: [number, number]; g: Partial<Record<"c" | "a" | "p", [number, number]>>; a: [number, number, number, number, number][] }> }
let lupa: Lupa | null | undefined;
export function contratosDe(nif: string | null) {
  if (!nif) return null;
  if (lupa === undefined) lupa = lerDados<Lupa>("contratos/lupa-entidades.json");
  const e = lupa?.entidades[nif];
  return e ? { n: e.t[0], valor: e.t[1], anos: e.a.map((x) => ({ ano: x[0], n: x[1], valor: x[2] })) } : null;
}

const ganho = (v: number | null | undefined) => `${(v ?? 0) < 0 ? "perderam" : "ganharam"} ${euros(Math.abs(v ?? 0) * 1e6)}`;
export function analiseEmpresasEstado(d: DadosEmpresasEstado): Achado[] {
  const u = d.anos.length - 1, ano = d.anos[u], com = d.empresas.filter((e) => e.v.rl[u] !== null), lucro = com.filter((e) => e.v.rl[u]! > 0), perda = com.filter((e) => e.v.rl[u]! < 0), ord = [...com].sort((a, b) => b.v.rl[u]! - a.v.rl[u]!), trab = [...d.empresas].filter((e) => e.v.trab[u] !== null).sort((a, b) => b.v.trab[u]! - a.v.trab[u]!);
  const ev = d.evolucao, i = ev.anos.length - 1, nf = (k: "rl" | "vn", j: number) => (["saude", "transportes", "outras"] as const).reduce((s, x) => s + (ev[x][k][j] ?? 0), 0), it = ev.saude.trab.findLastIndex((x) => x !== null), tt = (["saude", "transportes", "outras", "financeiras"] as const).reduce((s, x) => s + (ev[x].trab[it] ?? 0), 0);
  const e = d.esforco, k = e.anos.length - 1, soma = (l: number[]) => l.reduce((a, b) => a + b, 0), maior = [...d.destino].filter((x) => x.ids.length).map((x) => ({ nome: x.nome, v: soma(Object.values(x.v).flat()) })).sort((a, b) => b.v - a.v)[0];
  return [
    { destaque: `${lucro.length} e ${perda.length}`, texto: `Número de empresas com lucro e com prejuízo em ${ano}. O maior lucro foi o da **${ord[0].curto}** (${euros(ord[0].v.rl[u]!)}) e o maior prejuízo o da **${ord.at(-1)!.curto}** (${euros(-ord.at(-1)!.v.rl[u]!)}).` },
    { destaque: num(tt), texto: `Trabalhadores das empresas do Estado em ${ev.anos[it]}. Na saúde trabalham ${pct(((ev.saude.trab[it] ?? 0) / tt) * 100, 0)}. A empresa com mais trabalhadores é a **${trab[0].curto}**, com ${num(trab[0].v.trab[u]!)}.` },
    { destaque: euros(nf("rl", i) * 1e6), texto: `Resultado conjunto das empresas não financeiras em ${ev.anos[i]}. As da saúde ${ganho(ev.saude.rl[i])} e as dos transportes ${ganho(ev.transportes.rl[i])}. As empresas financeiras ${ganho(ev.financeiras.rl[i])}.` },
    { destaque: euros(e.paga[k] * 1e6), texto: `Valor que o Estado entregou às suas empresas em ${e.anos[k]}, em capital, empréstimos e indemnizações. No mesmo ano recebeu delas e do Banco de Portugal **${euros(e.recebe[k] * 1e6)}** em dividendos.` },
    { destaque: euros(maior.v * 1e6), texto: `Valor que o Estado entregou à **${maior.nome}** de ${e.anos[0]} a ${e.anos[k]}, o mais alto de todas as empresas.` },
    { destaque: String(d.negativas[String(d.intercalar.ano)] ?? ""), texto: `Empresas não financeiras com capital próprio negativo em ${d.intercalar.ano}: devem mais do que aquilo que têm. No ano anterior eram **${d.negativas[String(d.intercalar.ano - 1)]}**.` },
  ].filter((x) => x.destaque);
}
