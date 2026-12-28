/** Os números de cada edifício da União, dos dados que o site já recolhe. Só no servidor. */
import "server-only";

import { lerSerie } from "./dados";
import type { EmPortugal, IdEdificio } from "./edificios";
import { dadosOrcamentoUE } from "./orcamentoUE";
import { milhoes } from "./orcamentoUETipos";
import { dadosEuropeu, sessoesEuropeias, votacoesDeLeis } from "./europeuDados";
import { dataLonga, emPeriodo } from "./periodos";
import { porExtenso } from "@/lib/euros";

const dec = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface PontoTaxa { mes: string; bce: number; casa: number }
/** A taxa do BCE (a do último dia de cada mês) e o custo dos novos créditos à habitação em Portugal, mês a mês. */
export function taxas(): PontoTaxa[] {
  const casa = lerSerie("pt.banca.custo-credito-habitacao")?.observacoes ?? [], fim = new Map<string, number>();
  for (const o of lerSerie("pt.banca.taxa-bce")?.observacoes ?? []) if (o.valor !== null) fim.set(o.periodo.slice(0, 7), o.valor);
  return casa.flatMap((o) => (o.valor !== null && fim.has(o.periodo) ? [{ mes: o.periodo, bce: fim.get(o.periodo)!, casa: o.valor }] : []));
}
/** A taxa do BCE em vigor e o dia em que começou a valer. */
export function taxaAtual(): { valor: number; desde: string } | null {
  const o = (lerSerie("pt.banca.taxa-bce")?.observacoes ?? []).filter((x) => x.valor !== null); if (!o.length) return null;
  let i = o.length - 1; while (i > 0 && o[i - 1].valor === o[i].valor) i--;
  return { valor: o.at(-1)!.valor as number, desde: o[i].periodo };
}

export function emPortugal(): Partial<Record<IdEdificio, EmPortugal>> {
  const orc = dadosOrcamentoUE(), ano = orc ? Object.keys(orc.anos).at(-1)! : null, pt = ano ? orc!.anos[ano].PT : null, ses = sessoesEuropeias(), leis = votacoesDeLeis(), t = taxaAtual(), casa = taxas().at(-1), n = dadosEuropeu()?.meps.filter((m) => !m.ate).length ?? 21, parl = { href: "/parlamento-europeu", ligacao: "Votações dos eurodeputados portugueses" };
  return {
    berlaymont: pt ? { texto: `Em ${ano}, Portugal recebeu ${porExtenso(milhoes(pt.r))} do orçamento que a Comissão gere e entregou ${porExtenso(milhoes(pt.p))}.`, href: "/europa/orcamento", ligacao: "Contribuições e fundos recebidos" } : undefined,
    europa: { texto: "Portugal tem um voto em 27. A maior parte das leis é aprovada com 15 países a favor que representem 65 % da população da União.", href: "https://www.consilium.europa.eu/pt/council-eu/voting-system/qualified-majority/", ligacao: "Regras de votação do Conselho" },
    spaak: { texto: `Desde julho de 2024, os ${n} eurodeputados portugueses votaram neste edifício em ${ses.filter((s) => s.b).length} dos ${ses.length} dias de votações.`, ...parl },
    weiss: { texto: `Neste edifício decorreram ${ses.filter((s) => !s.b).length} dos ${ses.length} dias de votações desde julho de 2024. Em ${leis.estrasburgo} das ${leis.total} votações finais de leis, foi nesta sala.`, ...parl },
    tribunal: { texto: "Em 2021 declarou que Portugal violava as regras da União ao cobrar um imposto excessivo sobre os automóveis usados importados de outros países.", href: "https://eur-lex.europa.eu/legal-content/PT/TXT/?uri=CELEX:62020CJ0169", ligacao: "O acórdão C‑169/20" },
    bei: { texto: "Em 2025, o Grupo BEI financiou projetos em Portugal com 3 mil milhões de euros. Entre eles está o primeiro troço da linha de alta velocidade entre o Porto e Lisboa.", href: "https://www.eib.org/files/publications/20260102-220426-eib-group-activity-in-portugal-in-2025-pt.pdf", ligacao: "O Grupo BEI em Portugal em 2025" },
    bce: t && casa ? { texto: `A taxa do BCE é de ${dec(t.valor)} % desde ${dataLonga(t.desde)}. ${emPeriodo(casa.mes, "mensal").replace(/^./, (c) => c.toUpperCase())}, a taxa média dos novos créditos à habitação em Portugal era de ${dec(casa.casa)} % ao ano.`, href: "#edf-juros", ligacao: "A taxa do BCE e o crédito à habitação" } : undefined,
  };
}
