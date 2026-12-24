/**
 * As taxas de juro diretoras do BCE já decididas mas ainda não em vigor (data/bce/taxas-anunciadas.json, recolhido
 * pelo pipeline do quadro oficial das taxas diretoras e do canal de comunicados do BCE: pipeline/bce_taxas.py).
 */
import fs from "node:fs";
import path from "node:path";

import { lerSerie, pastaDados } from "./dados";

export interface TaxaAnunciada {
  /** Dia em que entra em vigor (AAAA-MM-DD). */
  efeito: string;
  deposito: number | null;
  refinanciamento: number | null;
  cedencia: number | null;
  /** Dia do comunicado «Monetary policy decisions» que a anunciou, se se souber. */
  decisao: string | null;
  comunicado: string | null;
}

export interface DecisaoBce extends TaxaAnunciada {
  /** As taxas em vigor no último dia da série diária do BCE. */
  depositoAtual: number | null;
  refinanciamentoAtual: number | null;
  /** O comunicado na versão portuguesa. */
  comunicadoPt: string | null;
}

function ultimo(id: string): { periodo: string; valor: number } | null {
  const f = lerSerie(id);
  const o = f?.observacoes.filter((x) => x.valor !== null).at(-1);
  return o ? { periodo: o.periodo, valor: o.valor as number } : null;
}

/**
 * A próxima mudança já decidida pelo BCE, se ainda não estiver na série diária (a entrada em vigor é depois do último
 * dia da série). Quando o BCE publica o valor novo na série, deixa de aparecer.
 */
export function decisaoBcePorEntrar(): DecisaoBce | null {
  const caminho = path.join(pastaDados(), "bce", "taxas-anunciadas.json");
  if (!fs.existsSync(caminho)) return null;
  const { anunciadas } = JSON.parse(fs.readFileSync(caminho, "utf8")) as { anunciadas: TaxaAnunciada[] };
  const dep = ultimo("pt.banca.taxa-bce");
  const ref = ultimo("pt.banca.taxa-bce-refinanciamento");
  if (!dep) return null;
  const a = [...anunciadas].sort((x, y) => x.efeito.localeCompare(y.efeito)).find((x) => x.efeito > dep.periodo);
  if (!a || a.deposito === null) return null;
  return {
    ...a,
    depositoAtual: dep.valor,
    refinanciamentoAtual: ref?.valor ?? null,
    comunicadoPt: a.comunicado ? a.comunicado.replace(/\.en\.html$/, ".pt.html") : null,
  };
}
