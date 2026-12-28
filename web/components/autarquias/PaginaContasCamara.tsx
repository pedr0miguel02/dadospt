/**
 * As contas de uma câmara municipal em detalhe (/financas-das-camaras/<concelho>): a receita, a despesa e o
 * investimento por tipo desde 2003, o que mais mudou de um ano para o outro, o balanço e os resultados, o que o
 * Orçamento do Estado transfere, a dívida, o prazo de pagamentos e os trabalhadores. Tudo da DGAL.
 */
import { deLugar } from "@/lib/lugares";
import Link from "@/components/Ligacao";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { IrParaTerritorio } from "@/components/IrParaTerritorio";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ArvoreContas } from "@/components/autarquias/ArvoreContas";
import { BalancoCamara, ResultadosCamara } from "@/components/autarquias/BalancoCamara";
import { FluxoDinheiro } from "@/components/autarquias/FluxoDinheiro";
import { HistoricoContas } from "@/components/autarquias/HistoricoContas";
import { MudancasContas } from "@/components/autarquias/MudancasContas";
import { NotaHistorico } from "@/components/autarquias/NotaHistorico";
import { dividaCamara, ffdCamara, pagamentosCamara, trabalhadoresCamara } from "@/components/autarquias/PartesFinancas";
import { TransferenciasOE } from "@/components/autarquias/TransferenciasOE";
import { contasDaCamara, dadosAutarquias, dadosContas, dadosFfd, dadosTrabalhadores, financasDaCamara } from "@/lib/autarquias";
import { analiseContas } from "@/lib/analiseContas";
import { brasao } from "@/lib/brasoes";
import { MESES } from "@/lib/calendario";
import { balancoDaCamara, camarasSemContas, camarasSemTipos, historicoDaCamara, oeDaCamara } from "@/lib/contasLongas";
import { cartaoContasCamara } from "@/lib/cartoes/politica";
import { euros, percentagem } from "@/lib/euros";
import { nomeComprido } from "@/lib/texto";
import { DISTRITOS, type Concelho } from "@/lib/territorio";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");

/** "↑ 8 % do que em 2024" (a variação entre os dois últimos anos com valor). */
function Face({ agora, antes, ano }: { agora: number | null; antes: number | null; ano: string }) {
  if (agora === null || !antes) return null;
  const v = (agora / antes - 1) * 100;
  if (Math.abs(v) < 0.05) return <>igual a {ano}</>;
  return <>{v > 0 ? "mais" : "menos"} {percentagem(Math.abs(v))} do que em {ano}</>;
}

export function PaginaContasCamara({ concelho: c }: { concelho: Concelho }) {
  const h = historicoDaCamara(c.codigo);
  const f = financasDaCamara(c.codigo);
  const dc = dadosContas();
  const fluxo = dc ? Object.keys(dc.anos).sort().flatMap((a) => { const x = contasDaCamara(c.codigo, a); return x ? [{ ano: x.ano, receitas: x.receitas, despesas: x.despesas }] : []; }) : [];
  const balanco = balancoDaCamara(c.codigo);
  const oe = oeDaCamara(c.codigo);
  const divida = dividaCamara(c.codigo);
  const pagamentos = pagamentosCamara(c.codigo);
  const trabalhadores = trabalhadoresCamara(c.codigo);
  const ffd = ffdCamara(c.codigo);
  const cartao = cartaoContasCamara(c);
  const b = brasao(c.codigo);
  const distrito = DISTRITOS.find((d) => d.codigo === c.distrito)!;
  const k = h ? h.anos.length - 1 : 0;
  const lado = (id: "r" | "d") => h?.lados.find((l) => l.id === id);
  const inv = lado("d")?.linhas.find((l) => l.chave === "investimento");
  const div = f?.divida.at(-1);
  const divAntes = f?.divida.at(-2);
  const pmp = f?.pmp.at(-1);
  const t = dadosTrabalhadores();
  const tv = t?.municipios[c.codigo];
  const trab = tv?.at(-1);
  const faltaContas = Object.entries(camarasSemContas()).filter(([, cs]) => cs.includes(c.codigo)).map(([a]) => a);
  const faltaTipos = Object.entries(camarasSemTipos()).filter(([, cs]) => cs.includes(c.codigo)).map(([a]) => a);
  const aut = dadosAutarquias();
  const analise = analiseContas(c.codigo);

  return (
    <div className="pagina-parlamento pagina-contratos pagina-camaras pagina-contas">
      <div className="caminho-linha">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
          <span aria-hidden="true">/</span>
          <Link href="/financas-das-camaras">Finanças das câmaras</Link>
        </nav>
        {cartao && <PartilharPagina cartao={cartao} />}
      </div>
      <header className="tema-cabeca parlamento-cabeca">
        <div className="concelho-titulo">
          {b && <img className="concelho-brasao" src={b.src} width={b.largura} height={b.altura} alt={`Brasão do município ${deLugar(c.nome)}`} />}
          <h1 className={nomeComprido(c.nome) ? "nome-comprido" : undefined}>{c.nome}<span className="ctc-dois">, </span><span className="ctc-titulo-sub">Contas da câmara</span></h1>
        </div>
        <p className="tema-resumo">
          Receitas e despesas da câmara municipal, por rubrica{h && <> e por ano, de {h.anos[0]} a {h.anos[k]}</>}.{" "}
          <Link href={`/concelhos/${c.slug}`}>Ver o concelho</Link>
        </p>
        <IrParaTerritorio
          rotulo="Escolher outra câmara"
          tipo="concelho"
          pasta="/financas-das-camaras"
          valor={c.slug}
          lista="/dados/concelhos.json"
          atual={{ valor: c.slug, rotulo: c.nome, grupo: distrito.nome }}
        />
      </header>

      {h && (
        <dl className="governo-numeros oe-numeros">
          {([["Receita cobrada", lado("r")!.total], ["Despesa paga", lado("d")!.total], ["Investimento", inv?.valores ?? null]] as [string, (number | null)[] | null][]).map(([nome, vs]) => vs && vs[k] !== null && (
            <div key={nome}>
              <dt>{nome}</dt>
              <dd>{euros(vs[k]!)}</dd>
              <dd className="numero-nota">em {h.anos[k]}, <Face agora={vs[k]} antes={vs[k - 1]} ano={h.anos[k - 1]} /></dd>
            </div>
          ))}
          {div && (
            <div>
              <dt>Dívida total</dt>
              <dd>{euros(div.total)}</dd>
              <dd className="numero-nota">no fim de {div.ano}{divAntes && <>, <Face agora={div.total} antes={divAntes.total} ano={String(divAntes.ano)} /></>}</dd>
            </div>
          )}
          {pmp && (
            <div>
              <dt>Prazo de pagamentos</dt>
              <dd>{n(pmp.dias)}<small> {pmp.dias === 1 ? "dia" : "dias"}</small></dd>
              <dd className="numero-nota">no fim de {MESES[Number(pmp.data.slice(5, 7)) - 1]} de {pmp.data.slice(0, 4)}</dd>
            </div>
          )}
          {t && trab && (
            <div>
              <dt>Trabalhadores</dt>
              <dd>{n(trab[0] + trab[1])}</dd>
              <dd className="numero-nota">no fim de {t.anos.at(-1)}</dd>
            </div>
          )}
        </dl>
      )}

      {analise.length > 2 && (
        <section className="parlamento-seccao" aria-labelledby="ctc-analise">
          <TituloSeccao id="ctc-analise">
            Principais resultados
            <Info sobre="esta análise">Frases geradas automaticamente a partir das contas publicadas, com as mesmas regras para todas as câmaras. Atualizam‑se quando a DGAL publica dados novos. «O conjunto das câmaras» é a soma das 308.</Info>
          </TituloSeccao>
          <Analise itens={analise} />
        </section>
      )}

      {fluxo.length > 0 && (
        <section className="parlamento-seccao" aria-labelledby="ctc-fluxo">
          <TituloSeccao id="ctc-fluxo" ler={<>O gráfico lê‑se da esquerda para a direita: as receitas da câmara, o total na barra do meio e as despesas. A largura de cada faixa é proporcional ao valor.</>}>Receitas e despesas</TituloSeccao>
          <FluxoDinheiro anos={fluxo} nome={`Câmara Municipal ${deLugar(c.nome)}`} />
        </section>
      )}

      {h && (
        <section className="parlamento-seccao" aria-labelledby="ctc-historico">
          <TituloSeccao id="ctc-historico">
            Contas desde {h.anos[0]}
            <Info sobre="as contas de cada ano"><Ler>No gráfico principal, a altura de cada cor é o valor dessa rubrica em cada ano e a altura total é a soma. Na lista, cada linha tem a sua escala e mostra apenas a evolução dessa rubrica.</Ler><NotaHistorico /></Info>
          </TituloSeccao>
          <HistoricoContas dados={h} />
          {(faltaContas.length > 0 || faltaTipos.length > 0) && (
            <p className="parlamento-nota">
              {faltaContas.length > 0 && <>A DGAL não publicou as contas desta câmara de {faltaContas.join(" e de ")}. </>}
              {faltaTipos.length > 0 && <>Em {faltaTipos.join(" e em ")}, os tipos de investimento publicados não somam o total, por isso não são apresentados.</>}
            </p>
          )}
        </section>
      )}

      {fluxo.length > 1 && (
        <section className="parlamento-seccao" aria-labelledby="ctc-mudou">
          <TituloSeccao id="ctc-mudou">
            Rubricas com maior variação
            <Info sobre="o que mais mudou"><Ler>Cada círculo é uma rubrica. À direita, a azul, estão as que subiram; à esquerda, a vermelho, as que desceram. Quanto mais longe do centro, maior a variação em percentagem. O tamanho do círculo é o valor da variação em euros.</Ler>As rubricas com a maior diferença, em euros, entre dois anos seguidos. Comparam-se os artigos da classificação económica (o
              terceiro nível), ou o último nível das rubricas que têm menos. Por baixo do nome está a rubrica a que pertence.
            </Info>
          </TituloSeccao>
          <MudancasContas codigo={c.codigo} />
        </section>
      )}

      {fluxo.length > 0 && (
        <section className="parlamento-seccao" aria-labelledby="ctc-rubricas">
          <TituloSeccao id="ctc-rubricas">
            Todas as rubricas
            <Info sobre="a árvore das contas"><Ler>Escolha uma rubrica para ver as partes que a compõem. A barra mostra o peso de cada parte na rubrica a que pertence.</Ler>Cada rubrica da receita e da despesa abre-se nas suas partes, como a DGAL as classifica: capítulo, grupo, artigo,
              subartigo e alínea. A percentagem é o peso na rubrica de nível superior.
            </Info>
          </TituloSeccao>
          <ArvoreContas codigo={c.codigo} nome={c.nome} />
          <p className="ctc-seguinte" data-sem-imagem=""><Link href="/financas-das-camaras/rubricas">Comparar uma rubrica em todas as câmaras</Link></p>
        </section>
      )}

      {oe && (
        <section className="parlamento-seccao" aria-labelledby="ctc-oe">
          <TituloSeccao id="ctc-oe">
            Transferências do Orçamento do Estado de {oe.ano}
            <Info sobre="as transferências do Orçamento do Estado"><Ler>As moedas representam cem euros. A cor indica o fundo de origem: quanto mais moedas de uma cor, maior a parte desse fundo.</Ler>Valor fixado na Lei do Orçamento do Estado para o município no ano (Mapa 12), pelas regras da Lei n.º 73/2013: o Fundo de
              Equilíbrio Financeiro, o Fundo Social Municipal, a participação de até 5 % no IRS dos residentes, a participação de 7,5 % no IVA
              de alguns setores e o excedente do artigo 35.º. A parte do IRS de que a câmara prescinde é uma dedução para os residentes. O
              Fundo de Financiamento da Descentralização é pago à parte, pelas competências transferidas.
            </Info>
          </TituloSeccao>
          <TransferenciasOE fundos={oe.fundos} ano={oe.ano} />
          {ffd && (
            <>
              <h3 className="mt-concelho-sub">Fundo de Financiamento da Descentralização</h3>
              {ffd}
            </>
          )}
        </section>
      )}

      {balanco && (
        <section className="parlamento-seccao" aria-labelledby="ctc-balanco">
          <TituloSeccao id="ctc-balanco">
            Balanço
            <Info sobre="o balanço"><Ler>Cada retângulo é uma linha do balanço e a sua área é proporcional ao valor. À esquerda está o ativo, ou seja, os bens e direitos da câmara. À direita está a origem dos recursos, com as dívidas a castanho. Os dois lados têm sempre o mesmo total.</Ler>O balanço mostra os bens e direitos da câmara no fim do ano (o ativo: edifícios, estradas, terrenos, dinheiro em caixa e valores a receber) e a origem dos recursos: as dívidas a terceiros (o passivo) e o valor restante (o património líquido). O passivo do balanço não é a dívida total que conta para o limite da lei, que tem regras próprias.
            </Info>
          </TituloSeccao>
          <BalancoCamara anos={balanco.anos} valores={balanco.valores} />
        </section>
      )}

      {balanco && (
        <section className="parlamento-seccao" aria-labelledby="ctc-resultados">
          <TituloSeccao id="ctc-resultados">
            Resultados de cada ano
            <Info sobre="os resultados"><Ler>O gráfico lê‑se de cima para baixo. A verde estão os rendimentos, que aumentam o resultado, e a vermelho os gastos, que o diminuem. A última barra é o resultado do ano.</Ler>A demonstração dos resultados junta os rendimentos (impostos, transferências, vendas) e os gastos do ano, pagos ou não, e a
              depreciação das estradas, edifícios e equipamentos. Os gastos vêm com sinal negativo. É diferente da receita cobrada e da
              despesa paga, que registam os recebimentos e os pagamentos.
            </Info>
          </TituloSeccao>
          <ResultadosCamara anos={balanco.anos} valores={balanco.valores} />
        </section>
      )}

      {divida && (
        <section className="parlamento-seccao" aria-labelledby="ctc-divida">
          <TituloSeccao id="ctc-divida" ler={<>O ponteiro mostra a percentagem do limite legal que está utilizada; na zona vermelha, o limite foi ultrapassado. No gráfico, a área é a dívida e a linha a tracejado é o limite.</>}>Dívida total</TituloSeccao>
          {divida}
        </section>
      )}
      {pagamentos && (
        <section className="parlamento-seccao" aria-labelledby="ctc-pmp">
          <TituloSeccao id="ctc-pmp" ler={<>Cada ponto é um dia do prazo médio de pagamento aos fornecedores. Na linha, quanto mais alto o valor, maior o prazo. As câmaras mudaram de sistema contabilístico em 2020 (do POCAL para o SNC-AP): desse ano só há o valor de dezembro, e os valores até 2019 não são diretamente comparáveis com os seguintes.</>}>Prazo médio de pagamentos</TituloSeccao>
          {pagamentos}
        </section>
      )}
      {trabalhadores && (
        <section className="parlamento-seccao" aria-labelledby="ctc-trabalhadores">
          <TituloSeccao id="ctc-trabalhadores" ler={<>As dez figuras representam o total de trabalhadores: as mulheres a cor de vinho e os homens a azul. No gráfico, cada linha mostra a evolução de um dos grupos.</>}>Trabalhadores</TituloSeccao>
          {trabalhadores}
        </section>
      )}

      <p className="parlamento-fonte">
        <IconeTema tema="fontes" tamanho={18} />
        <span>
          Fonte: Direção-Geral das Autarquias Locais, Portal Autárquico ({dc && <a href={dc.url} rel="noopener">contas de gerência</a>}
          {aut && <>, <a href={aut.url_divida} rel="noopener">evolução da dívida total</a>, <a href={aut.url_pmp} rel="noopener">prazo médio de pagamentos</a></>}
          {t && <>, <a href={t.url} rel="noopener">recursos humanos</a></>}
          {oe && <>, <a href={oe.url} rel="noopener">transferências para os municípios</a></>}
          {dadosFfd() && <>, <a href={dadosFfd()!.url} rel="noopener">Fundo de Financiamento da Descentralização</a></>}), de uso livre sem fins
          lucrativos com indicação da fonte. Todas as câmaras em <Link href="/financas-das-camaras">finanças das câmaras</Link>.
        </span>
      </p>
    </div>
  );
}
