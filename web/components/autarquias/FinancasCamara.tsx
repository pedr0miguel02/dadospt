/**
 * Página de cada concelho: as contas da câmara (de onde vem e para onde vai o dinheiro), os impostos
 * municipais, a dívida total, o prazo médio de pagamentos, os trabalhadores e o Fundo de Financiamento
 * da Descentralização (DGAL). Todos os gráficos mostram o valor de cada período ao passar o rato ou tocar.
 * O resto (vinte e três anos de contas, investimento por tipo, balanço, rubrica a rubrica) está na página das
 * contas da câmara (/financas-das-camaras/<concelho>).
 */
import { deLugar } from "@/lib/lugares";
import Link from "@/components/Ligacao";

import { ArvoreContas } from "@/components/autarquias/ArvoreContas";
import { ImpostosCamara } from "@/components/autarquias/CamaraInterativos";
import { FluxoDinheiro } from "@/components/autarquias/FluxoDinheiro";
import { dividaCamara, ffdCamara, pagamentosCamara, trabalhadoresCamara } from "@/components/autarquias/PartesFinancas";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { contasDaCamara, dadosContas } from "@/lib/autarquias";
import { anosLongos } from "@/lib/contasLongas";

const IMPOSTOS: [string, string][] = [["imi", "IMI"], ["imt", "IMT"], ["iuc", "IUC"], ["derrama", "Derrama"]];

export function FinancasCamara({ codigo, nome, slug }: { codigo: string; nome: string; slug: string }) {
  const dc = dadosContas();
  const anosC = dc ? Object.keys(dc.anos).sort() : [];
  const contas = anosC.flatMap((a) => {
    const c = contasDaCamara(codigo, a);
    return c ? [{ ano: c.ano, receitas: c.receitas, despesas: c.despesas }] : [];
  });
  const divida = dividaCamara(codigo);
  const pagamentos = pagamentosCamara(codigo);
  const trabalhadores = trabalhadoresCamara(codigo);
  const ffd = ffdCamara(codigo);
  if (!divida && !pagamentos && !contas.length) return null;

  const impostos = IMPOSTOS.map(([k, rotulo]) => ({ chave: k, rotulo, valores: anosC.map((a) => dc!.anos[a].receitas[codigo]?.[dc!.receitas.indexOf(k)] ?? null) }));
  const pagina = `/financas-das-camaras/${slug}`;

  return (
    <section className="ct-camara cm-camara" aria-labelledby="cm-camara-titulo">
      <TituloSeccao base="" id="cm-camara-titulo" ler={<>O gráfico lê‑se da esquerda para a direita: as receitas da câmara, o total na barra do meio e as despesas. A largura de cada faixa é proporcional ao valor.</>}>Finanças da Câmara Municipal</TituloSeccao>
      {contas.length > 0 && (
        <>
          <h3 className="mt-concelho-sub">Receitas e despesas</h3>
          <FluxoDinheiro anos={contas} nome={`Câmara Municipal ${deLugar(nome)}`} />
          <p className="cm-aprofundar" data-sem-imagem="">
            <Link href={pagina}>
              <b>Ver as contas em detalhe</b>
              <span>
                Cada rubrica desde {anosLongos()[0]}, o investimento por tipo de obra, o balanço, os resultados e as transferências do Orçamento do Estado.
              </span>
            </Link>
          </p>
          <h3 className="mt-concelho-sub">
            Todas as rubricas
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
      {divida && <><h3 className="mt-concelho-sub">Dívida total</h3>{divida}</>}
      {pagamentos && <><h3 className="mt-concelho-sub">Prazo médio de pagamentos <Info sobre="o prazo médio de pagamentos">O número médio de dias até ao pagamento aos fornecedores, no fim de cada trimestre. As câmaras mudaram de sistema contabilístico em 2020 (do POCAL para o SNC-AP): desse ano só há o valor de dezembro, e os valores até 2019 não são diretamente comparáveis com os seguintes.</Info></h3>{pagamentos}</>}
      {trabalhadores && <><h3 className="mt-concelho-sub">Trabalhadores</h3>{trabalhadores}</>}
      {ffd && (
        <>
          <h3 className="mt-concelho-sub">Fundo de Financiamento da Descentralização</h3>
          <p className="ele-nota">Valor pago pelo Estado à câmara pelas competências transferidas.</p>
          {ffd}
        </>
      )}
      <p className="ranking-nota">
        Fonte: Direção-Geral das Autarquias Locais. Todas as câmaras em <Link href="/financas-das-camaras">finanças das câmaras</Link>.
      </p>
    </section>
  );
}
