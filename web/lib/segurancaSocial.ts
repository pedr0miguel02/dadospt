/**
 * A Segurança Social em cada concelho (página /seguranca-social): os indicadores do INE com valores
 * por concelho (dados do Instituto de Informática da Segurança Social), no período mais recente.
 * Lê as cópias de data/mapas/pt.protecao-social.*.json, as mesmas das páginas dos indicadores.
 */
import { lerMapa, lerSerie } from "./dados";

export interface IndicadorSS {
  id: string;
  slug: string;
  /** Nome curto, para os botões e as fichas. */
  curto: string;
  /** O que se mede, numa frase (com a unidade). */
  nome: string;
  unidade: string;
  casas: number;
  periodo: string;
  /** Valor do país no período (o total ou a média nacional, como o INE o publica). */
  total: number | null;
  /** true: taxa, média ou rácio, que se compara entre concelhos; false: número de beneficiários. */
  taxa: boolean;
  valores: Record<string, number>;
}

const LISTA: { id: string; slug: string; curto: string; taxa: boolean }[] = [
  { id: "pt.protecao-social.rsi", slug: "beneficiarios-do-rsi", curto: "Rendimento social de inserção", taxa: true },
  { id: "pt.protecao-social.pensao-media", slug: "pensao-media", curto: "Pensão média", taxa: true },
  { id: "pt.protecao-social.valor-subsidio-desemprego", slug: "valor-medio-do-subsidio-de-desemprego", curto: "Subsídio de desemprego", taxa: true },
  { id: "pt.protecao-social.duracao-subsidio-doenca", slug: "duracao-do-subsidio-de-doenca", curto: "Baixa por doença", taxa: true },
  { id: "pt.protecao-social.licenca-pai-mae", slug: "licenca-parental-dos-pais-face-a-das-maes", curto: "Licença dos pais", taxa: true },
  { id: "pt.protecao-social.abono-familia", slug: "abono-de-familia", curto: "Abono de família", taxa: false },
  { id: "pt.protecao-social.psi", slug: "prestacao-social-para-a-inclusao", curto: "Prestação social para a inclusão", taxa: false },
  { id: "pt.protecao-social.subsidio-doenca", slug: "beneficiarios-do-subsidio-de-doenca", curto: "Subsídio de doença", taxa: false },
  { id: "pt.protecao-social.licenca-parental", slug: "beneficiarios-da-licenca-parental", curto: "Licença parental inicial", taxa: false },
];

export function dadosSeguranca(): IndicadorSS[] {
  const r: IndicadorSS[] = [];
  for (const x of LISTA) {
    const m = lerMapa(x.id);
    if (!m || m.nivel !== "concelho" || !m.periodos.length) continue;
    const periodo = m.periodos[m.periodos.length - 1];
    const valores = m.valores[periodo] ?? {};
    if (Object.keys(valores).length < 250) continue;
    const s = lerSerie(x.id);
    r.push({
      id: x.id,
      slug: x.slug,
      curto: x.curto,
      nome: m.nome ?? s?.nome ?? x.curto,
      unidade: m.unidade,
      casas: m.casas,
      periodo,
      total: m.total[periodo] ?? null,
      taxa: x.taxa,
      valores,
    });
  }
  return r;
}
