/** Lê data/temas/doacoes.json. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import type { DadosDoacoes } from "./doacoesTipos";
import { nomeEntidade } from "./nomeEntidade";

let c: DadosDoacoes | null | undefined;
export function dadosDoacoes(): DadosDoacoes | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "doacoes.json");
  if (!existsSync(f)) return (c = null);
  const d = JSON.parse(readFileSync(f, "utf-8")) as DadosDoacoes;
  d.doacoes = d.doacoes.map((x) => ({ ...x, de: nomeEntidade(x.de), ...(x.para ? { para: nomeEntidade(x.para) } : {}) }));
  return (c = d);
}
const eur = (v: number) => `${v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" })} €`;

export function analiseDoacoes(d: DadosDoacoes): Achado[] {
  const l = d.doacoes, total = l.reduce((s, x) => s + x.valor, 0), out: Achado[] = [], ord = [...l].sort((a, b) => b.valor - a.valor), im = l.filter((x) => x.tipo === "imoveis"), sv = l.filter((x) => x.valor <= 1);
  out.push({ destaque: `${l.length}`, texto: `Doações declaradas de ${Math.min(...l.map((x) => x.ano))} a ${Math.max(...l.map((x) => x.ano))}, avaliadas em **${eur(total)}** pelas próprias entidades.` });
  const m = ord.find((x) => x.para)!;
  out.push({ destaque: eur(m.valor), texto: `É a maior: **${m.de}** a ${m.para}, em ${m.ano}.` });
  out.push({ destaque: `${Math.round((im.reduce((s, x) => s + x.valor, 0) / total) * 100)} %`, texto: `Do valor está em **terrenos e edifícios**, que são ${im.length} das ${l.length} doações.` });
  out.push({ destaque: `${sv.length}`, texto: `Doações foram avaliadas em **um euro ou menos**: bens já sem valor contabilístico, como computadores e mobiliário usados.` });
  const b = l.filter((x) => /bombeiros/i.test(x.para ?? ""));
  out.push({ destaque: `${b.length}`, texto: `Foram para **corporações de bombeiros**, no valor de ${eur(b.reduce((s, x) => s + x.valor, 0))}.` });
  const por = new Map<string, number>(); for (const x of l) por.set(x.de, (por.get(x.de) ?? 0) + 1);
  const t = [...por].sort((a, c2) => c2[1] - a[1])[0];
  out.push({ destaque: `${t[1]}`, texto: `Doações vieram do **${t[0]}**, a entidade com mais registos.` });
  return out;
}
