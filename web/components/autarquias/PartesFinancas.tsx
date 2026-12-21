/**
 * As partes das finanças de uma câmara, cada uma sozinha (sem título), para a página do concelho e para a página das
 * contas da câmara: a dívida total, o prazo médio de pagamentos, os trabalhadores e o FFD (DGAL). Cada uma devolve
 * null quando não há dados.
 */
import { TrabalhadoresCamara } from "@/components/autarquias/Pessoal";
import { QuadradosFfd } from "@/components/graficos/Areas";
import { DiasPagamento } from "@/components/graficos/DiasPagamento";
import { DividaLimite } from "@/components/graficos/DividaLimite";
import { dadosFfd, dadosTrabalhadores, financasDaCamara } from "@/lib/autarquias";
import { MESES, MESES_CURTOS } from "@/lib/calendario";

const trim = (d: string) => `${MESES[Number(d.slice(5, 7)) - 1]} de ${d.slice(0, 4)}`;
const trimCurto = (d: string) => `${MESES_CURTOS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

/** A dívida no fim de cada ano, com o limite da lei. */
export function dividaCamara(codigo: string): React.ReactNode {
  const f = financasDaCamara(codigo);
  return f?.divida.length ? <DividaLimite anos={f.divida} /> : null;
}

/** O prazo médio de pagamentos no fim de cada trimestre, em dias de calendário. */
export function pagamentosCamara(codigo: string): React.ReactNode {
  const f = financasDaCamara(codigo);
  // O trimestre mais recente vem da lista trimestral, se a câmara lá estiver
  const pmp = [...(f?.pmp ?? [])];
  if (f?.recente) for (const r of f.recente) if (r.dias !== null && !pmp.some((p) => p.data === r.data)) pmp.push({ data: r.data, dias: r.dias });
  if (pmp.length < 2) return null;
  pmp.sort((a, b) => a.data.localeCompare(b.data));
  return <DiasPagamento trimestres={pmp.map((p) => ({ curto: trimCurto(p.data), longo: trim(p.data), dias: p.dias }))} />;
}

export function trabalhadoresCamara(codigo: string): React.ReactNode {
  const t = dadosTrabalhadores();
  const v = t?.municipios[codigo];
  return t && v?.some(Boolean) ? <TrabalhadoresCamara anos={t.anos} valores={v} /> : null;
}

/** O que o Estado paga à câmara pelas competências transferidas, em cada ano e área. */
export function ffdCamara(codigo: string): React.ReactNode {
  const ffd = dadosFfd();
  if (!ffd) return null;
  const anos = Object.keys(ffd.anos).sort()
    .map((a) => ({ ano: a, areas: ffd.areas.flatMap((x) => (ffd.anos[a][x]?.[codigo] ? [{ area: x, valor: ffd.anos[a][x][codigo] }] : [])) }))
    .filter((a) => a.areas.length);
  return anos.length ? <QuadradosFfd anos={anos} /> : null;
}
