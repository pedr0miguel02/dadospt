/**
 * As partes das finanças de uma câmara, cada uma sozinha (sem título), para a página do concelho e para a página das
 * contas da câmara: a dívida total, o prazo médio de pagamentos, os trabalhadores e o FFD (DGAL). Cada uma devolve
 * null quando não há dados.
 */
import { FfdCamara } from "@/components/autarquias/CamaraInterativos";
import { TrabalhadoresCamara } from "@/components/autarquias/Pessoal";
import { BarrasPeriodos, type PeriodoBarra } from "@/components/GraficosPeriodo";
import { dadosFfd, dadosTrabalhadores, financasDaCamara } from "@/lib/autarquias";
import { MESES, MESES_CURTOS } from "@/lib/calendario";
import { euros as eur } from "@/lib/euros";

const trim = (d: string) => `${MESES[Number(d.slice(5, 7)) - 1]} de ${d.slice(0, 4)}`;
const trimCurto = (d: string) => `${MESES_CURTOS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

/** A dívida no fim de cada ano, com o limite da lei. */
export function dividaCamara(codigo: string, altura = 140): React.ReactNode {
  const f = financasDaCamara(codigo);
  const ult = f?.divida[f.divida.length - 1];
  if (!f || !ult) return null;
  // Todos os anos, do primeiro ao último, com os anos sem dados em branco
  const anos = Array.from({ length: ult.ano - f.divida[0].ano + 1 }, (_, k) => f.divida[0].ano + k);
  const divida: PeriodoBarra[] = anos.map((a) => {
    const d = f.divida.find((x) => x.ano === a);
    return {
      curto: String(a).slice(2),
      longo: `Fim de ${a}`,
      partes: d ? [d.total] : [],
      marca: d?.limite ?? null,
      linhas: d
        ? [
            { nome: "Dívida total", valor: eur(d.total), cor: "gp-cor-azul" },
            { nome: "Conta para o limite", valor: eur(d.relevante) },
            { nome: "Limite", valor: eur(d.limite), cor: "gp-cor-marca" },
          ]
        : [{ nome: "Sem dados", valor: "" }],
    };
  });
  return (
    <>
      <p className="ele-nota">
        No fim de {ult.ano}, {eur(ult.total)}. Para o limite da lei conta {eur(ult.relevante)}, {ult.relevante > ult.limite ? <b>acima</b> : "abaixo"} do
        limite de {eur(ult.limite)}.
      </p>
      <BarrasPeriodos periodos={divida} classes={["gp-azul"]} rotulo="Dívida total da câmara no fim de cada ano, com o limite da lei" altura={altura} />
    </>
  );
}

/** O prazo médio de pagamentos no fim de cada trimestre. */
export function pagamentosCamara(codigo: string, altura = 96): React.ReactNode {
  const f = financasDaCamara(codigo);
  // O trimestre mais recente vem da lista trimestral, se a câmara lá estiver
  const pmp = [...(f?.pmp ?? [])];
  if (f?.recente) for (const r of f.recente) if (r.dias !== null && !pmp.some((p) => p.data === r.data)) pmp.push({ data: r.data, dias: r.dias });
  if (pmp.length < 2) return null;
  pmp.sort((a, b) => a.data.localeCompare(b.data));
  const ult = pmp[pmp.length - 1];
  const barras: PeriodoBarra[] = pmp.map((p) => ({
    curto: trimCurto(p.data),
    longo: `Fim de ${trim(p.data)}`,
    partes: [p.dias],
    tom: p.dias > 90 ? "acima-90" : p.dias > 60 ? "acima-60" : undefined,
    linhas: [{ nome: "Prazo médio de pagamentos", valor: `${p.dias.toLocaleString("pt-PT")} ${p.dias === 1 ? "dia" : "dias"}` }],
  }));
  return (
    <>
      <p className="ele-nota">
        {ult.dias} {ult.dias === 1 ? "dia" : "dias"} no fim de {trim(ult.data)}{ult.dias > 90 ? ", acima de 90 dias" : ult.dias > 60 ? ", acima de 60 dias" : ""}.
        As barras mais escuras passam os 60 dias.
      </p>
      <BarrasPeriodos periodos={barras} classes={["gp-pmp"]} rotulo="Prazo médio de pagamentos no fim de cada trimestre" altura={altura} eixo="pontas" classe="gp-estreitas" />
    </>
  );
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
  return anos.length ? <FfdCamara anos={anos} /> : null;
}
