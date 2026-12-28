/** Quem paga e quem recebe do orçamento da União Europeia. Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { milhoes, saldo, type AnosOrcamento } from "./orcamentoUETipos";
import { PAISES_UE } from "./paisesUE";

export interface OrcamentoUE { url: string; atualizado: string; verificado: string; anos: AnosOrcamento }
let cache: OrcamentoUE | null | undefined;
export function dadosOrcamentoUE(): OrcamentoUE | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "paises", "orcamento-ue.json");
  return (cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as OrcamentoUE) : null);
}
const pais = (c: string) => PAISES_UE.find((p) => p.codigo === c)!;
const lista = (v: string[]) => v.join(", ").replace(/, ([^,]*)$/, " e $1");

export function analiseOrcamentoUE(d: OrcamentoUE): Achado[] {
  const anos = Object.keys(d.anos);
  const ano = anos.at(-1)!;
  const x = d.anos[ano], pt = x.PT;
  const r: Achado[] = [];
  const s = saldo(pt, false);
  r.push({ destaque: `${s >= 0 ? "+" : "−"}${milhoes(s)}`, texto: `Em ${ano}, Portugal **recebeu ${milhoes(pt.r)}** do orçamento da União e **entregou ${milhoes(pt.p)}**. ${pt.n ? `Recebeu também ${milhoes(pt.n)} do NextGenerationEU, que financia o PRR.` : ""}` });
  const recebem = Object.entries(x).filter(([, v]) => saldo(v, false) > 0).sort((a, b) => saldo(b[1], false) - saldo(a[1], false));
  const peso = Object.entries(x).sort((a, b) => saldo(b[1], false) / b[1].y - saldo(a[1], false) / a[1].y);
  const [k1, k2] = [recebem.findIndex(([c]) => c === "PT") + 1, peso.findIndex(([c]) => c === "PT") + 1];
  if (k1 > 0) r.push({ destaque: `${k1}.º`, texto: `É o **${k1}.º país com o saldo mais alto em euros** (recebido menos pago) e o ${k2}.º em percentagem do rendimento nacional: ${((s / pt.y) * 100).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 })} %.` });
  const pior = anos.map((a) => [a, saldo(d.anos[a].PT, false)] as const).sort((a, b) => a[1] - b[1])[0];
  const melhor = anos.map((a) => [a, saldo(d.anos[a].PT, false)] as const).sort((a, b) => b[1] - a[1])[0];
  r.push({ destaque: melhor[0], texto: `Desde ${anos[0]}, Portugal recebeu sempre mais do que pagou. O ano com o saldo mais alto foi **${melhor[0]}** (${milhoes(melhor[1])}) e o ano com o saldo mais baixo foi **${pior[0]}** (${milhoes(pior[1])}).` });
  const topo = Object.entries(x).sort((a, b) => saldo(a[1], false) - saldo(b[1], false));
  r.push({ destaque: milhoes(saldo(topo[0][1], false)), texto: `${pais(topo[0][0]).sujeito.replace(/^./, (c) => c.toUpperCase())} é o país com o saldo mais negativo: **${milhoes(saldo(topo[0][1], false))}** em ${ano}. ${topo.slice(1, 4).length ? `Seguem-se ${lista(topo.slice(1, 4).map(([c]) => pais(c).sujeito))}.` : ""}` });
  const antes = String(Number(ano) - 10);
  if (d.anos[antes]) {
    const passou = Object.keys(x).filter((c) => d.anos[antes][c] && saldo(d.anos[antes][c], false) > 0 && saldo(x[c], false) < 0);
    if (passou.length) r.push({ destaque: String(passou.length), texto: `${lista(passou.map((c) => pais(c).sujeito)).replace(/^./, (c) => c.toUpperCase())} ${passou.length === 1 ? "recebia" : "recebiam"} mais do que ${passou.length === 1 ? "pagava" : "pagavam"} em ${antes} e agora ${passou.length === 1 ? "paga" : "pagam"} mais do que ${passou.length === 1 ? "recebe" : "recebem"}.` });
  }
  return r;
}
