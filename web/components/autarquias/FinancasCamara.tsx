/**
 * Página de cada concelho: as contas da câmara (de onde vem e para onde vai o dinheiro), os impostos
 * municipais, a dívida total, o prazo médio de pagamentos, os trabalhadores e o Fundo de Financiamento
 * da Descentralização (DGAL). Todos os gráficos mostram o valor de cada período ao passar o rato ou tocar.
 */
import Link from "@/components/Ligacao";

import { ArvoreContas } from "@/components/autarquias/ArvoreContas";
import { FfdCamara, ImpostosCamara } from "@/components/autarquias/CamaraInterativos";
import { FluxoDinheiro } from "@/components/autarquias/FluxoDinheiro";
import { TrabalhadoresCamara } from "@/components/autarquias/Pessoal";
import { BarrasPeriodos, type PeriodoBarra } from "@/components/GraficosPeriodo";
import { Info } from "@/components/Info";
import { contasDaCamara, dadosContas, dadosFfd, dadosTrabalhadores, financasDaCamara } from "@/lib/autarquias";
import { MESES, MESES_CURTOS } from "@/lib/calendario";
import { TituloSeccao } from "@/components/TituloSeccao";

const eur = (v: number) => (v >= 999_995_000
  ? `${(v / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 2 })} mil M€`
  : v >= 999_950
    ? `${(v / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 1 })} M€`
    : v >= 1e3
      ? `${Math.round(v / 1e3).toLocaleString("pt-PT").replace(/\s/g, " ")} mil €`
      : `${Math.round(v).toLocaleString("pt-PT")} €`);
const trim = (d: string) => `${MESES[Number(d.slice(5, 7)) - 1]} de ${d.slice(0, 4)}`;
const trimCurto = (d: string) => `${MESES_CURTOS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

const IMPOSTOS: [string, string][] = [["imi", "IMI"], ["imt", "IMT"], ["iuc", "IUC"], ["derrama", "Derrama"]];

export function FinancasCamara({ codigo, nome }: { codigo: string; nome: string }) {
  const f = financasDaCamara(codigo);
  const dc = dadosContas();
  const anosC = dc ? Object.keys(dc.anos).sort() : [];
  const contas = anosC.flatMap((a) => {
    const c = contasDaCamara(codigo, a);
    return c ? [{ ano: c.ano, receitas: c.receitas, despesas: c.despesas }] : [];
  });
  const t = dadosTrabalhadores();
  const tv = t?.municipios[codigo];
  const ffd = dadosFfd();
  const anosFfd = ffd ? Object.keys(ffd.anos).sort() : [];
  const ffdCamara = ffd
    ? anosFfd.map((a) => ({ ano: a, areas: ffd.areas.flatMap((x) => (ffd.anos[a][x]?.[codigo] ? [{ area: x, valor: ffd.anos[a][x][codigo] }] : [])) })).filter((a) => a.areas.length)
    : [];
  if (!f && !contas.length) return null;

  const impostos = IMPOSTOS.map(([k, rotulo]) => ({ chave: k, rotulo, valores: anosC.map((a) => dc!.anos[a].receitas[codigo]?.[dc!.receitas.indexOf(k)] ?? null) }));

  // A dívida: todos os anos, do primeiro ao último, com os anos sem dados em branco
  const ult = f?.divida[f.divida.length - 1];
  const anosDiv = f?.divida.length ? Array.from({ length: f.divida[f.divida.length - 1].ano - f.divida[0].ano + 1 }, (_, k) => f.divida[0].ano + k) : [];
  const divida: PeriodoBarra[] = anosDiv.map((a) => {
    const d = f!.divida.find((x) => x.ano === a);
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

  // O prazo médio de pagamentos: o trimestre mais recente vem da lista trimestral, se a câmara lá estiver
  const pmp = [...(f?.pmp ?? [])];
  if (f?.recente) for (const r of f.recente) if (r.dias !== null && !pmp.some((p) => p.data === r.data)) pmp.push({ data: r.data, dias: r.dias });
  pmp.sort((a, b) => a.data.localeCompare(b.data));
  const ultPmp = pmp[pmp.length - 1];
  const pmpBarras: PeriodoBarra[] = pmp.map((p) => ({
    curto: trimCurto(p.data),
    longo: `Fim de ${trim(p.data)}`,
    partes: [p.dias],
    tom: p.dias > 90 ? "acima-90" : p.dias > 60 ? "acima-60" : undefined,
    linhas: [{ nome: "Prazo médio de pagamentos", valor: `${p.dias.toLocaleString("pt-PT")} ${p.dias === 1 ? "dia" : "dias"}` }],
  }));

  return (
    <section className="ct-camara cm-camara" aria-labelledby="cm-camara-titulo">
      <TituloSeccao base="" id="cm-camara-titulo">Finanças da Câmara Municipal</TituloSeccao>
      {contas.length > 0 && (
        <>
          <h3 className="mt-concelho-sub">De onde vem e para onde vai o dinheiro</h3>
          <FluxoDinheiro anos={contas} nome={`Câmara Municipal de ${nome}`} />
          <h3 className="mt-concelho-sub">
            Rubrica a rubrica
            <Info sobre="a árvore das contas">
              Cada rubrica da receita e da despesa abre-se nas suas partes, como a DGAL as classifica: capítulo, grupo, artigo,
              subartigo e alínea. A percentagem é o peso no ramo de cima. A receita não inclui o saldo do ano anterior.
            </Info>
          </h3>
          <ArvoreContas codigo={codigo} nome={nome} />
          <h3 className="mt-concelho-sub">Os impostos municipais</h3>
          <ImpostosCamara anos={anosC} series={impostos} />
        </>
      )}
      {ult && (
        <>
          <h3 className="mt-concelho-sub">Dívida total</h3>
          <p className="ele-nota">
            No fim de {ult.ano}, {eur(ult.total)}. Para o limite da lei conta {eur(ult.relevante)}, {ult.relevante > ult.limite ? <b>acima</b> : "abaixo"} do
            limite de {eur(ult.limite)}.
          </p>
          <BarrasPeriodos periodos={divida} classes={["gp-azul"]} rotulo="Dívida total da câmara no fim de cada ano, com o limite da lei" altura={140} />
        </>
      )}
      {pmp.length > 1 && (
        <>
          <h3 className="mt-concelho-sub">Prazo médio de pagamentos</h3>
          <p className="ele-nota">
            {ultPmp.dias} {ultPmp.dias === 1 ? "dia" : "dias"} no fim de {trim(ultPmp.data)}{ultPmp.dias > 90 ? ", acima de 90 dias" : ultPmp.dias > 60 ? ", acima de 60 dias" : ""}.
            As barras mais escuras passam os 60 dias.
          </p>
          <BarrasPeriodos periodos={pmpBarras} classes={["gp-pmp"]} rotulo="Prazo médio de pagamentos no fim de cada trimestre" altura={96} eixo="pontas" classe="gp-estreitas" />
        </>
      )}
      {t && tv && tv.some(Boolean) && (
        <>
          <h3 className="mt-concelho-sub">Trabalhadores</h3>
          <TrabalhadoresCamara anos={t.anos} valores={tv} />
        </>
      )}
      {ffdCamara.length > 0 && (
        <>
          <h3 className="mt-concelho-sub">Fundo de Financiamento da Descentralização</h3>
          <p className="ele-nota">O que o Estado paga à câmara pelas competências que lhe transferiu.</p>
          <FfdCamara anos={ffdCamara} />
        </>
      )}
      <p className="ranking-nota">
        Fonte: Direção-Geral das Autarquias Locais. Todas as câmaras em <Link href="/financas-das-camaras">finanças das câmaras</Link>.
      </p>
    </section>
  );
}
