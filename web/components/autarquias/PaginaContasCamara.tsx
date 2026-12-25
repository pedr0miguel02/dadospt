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

const n = (x: number) => x.toLocaleString("pt-PT").replace(/\s/g, " ");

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
          <h1 className={nomeComprido(c.nome) ? "nome-comprido" : undefined}>{c.nome}<span className="ctc-dois">, </span><span className="ctc-titulo-sub">As contas da câmara</span></h1>
        </div>
        <p className="tema-resumo">
          De onde vem e para onde vai o dinheiro da câmara municipal, rubrica a rubrica{h && <> e ano a ano, de {h.anos[0]} a {h.anos[k]}</>}.{" "}
          <Link href={`/concelhos/${c.slug}`}>Ver o concelho</Link>
        </p>
        <IrParaTerritorio
          rotulo="Outra câmara"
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
            O que os números dizem
            <Info sobre="esta análise">Frases escritas automaticamente a partir das contas publicadas, com as mesmas regras em todas as câmaras. Mudam quando a DGAL publica dados novos. «O conjunto das câmaras» é a soma das 308.</Info>
          </TituloSeccao>
          <Analise itens={analise} />
        </section>
      )}

      {fluxo.length > 0 && (
        <section className="parlamento-seccao" aria-labelledby="ctc-fluxo">
          <TituloSeccao id="ctc-fluxo" ler={<>Lê‑se da esquerda para a direita: o que entra na câmara, a barra do meio, que é o total, e para onde sai. Quanto mais grossa a faixa, mais dinheiro.</>}>De onde vem e para onde vai o dinheiro</TituloSeccao>
          <FluxoDinheiro anos={fluxo} nome={`Câmara Municipal ${deLugar(c.nome)}`} />
        </section>
      )}

      {h && (
        <section className="parlamento-seccao" aria-labelledby="ctc-historico">
          <TituloSeccao id="ctc-historico">
            As contas desde {h.anos[0]}
            <Info sobre="as contas de cada ano"><Ler>No gráfico grande, a altura de cada cor é o dinheiro dessa rubrica em cada ano, e a altura toda é o total. Na lista, cada linha tem a sua escala: serve para ver se sobe ou desce.</Ler><NotaHistorico /></Info>
          </TituloSeccao>
          <HistoricoContas dados={h} />
          {(faltaContas.length > 0 || faltaTipos.length > 0) && (
            <p className="parlamento-nota">
              {faltaContas.length > 0 && <>A DGAL não publicou as contas desta câmara de {faltaContas.join(" e de ")}. </>}
              {faltaTipos.length > 0 && <>Em {faltaTipos.join(" e em ")}, os tipos de investimento publicados não somam o total, por isso não se mostram.</>}
            </p>
          )}
        </section>
      )}

      {fluxo.length > 1 && (
        <section className="parlamento-seccao" aria-labelledby="ctc-mudou">
          <TituloSeccao id="ctc-mudou">
            O que mais mudou
            <Info sobre="o que mais mudou"><Ler>Cada bola é uma rubrica. À direita, a azul, as que subiram; à esquerda, a vermelho, as que desceram: quanto mais longe do meio, maior a mudança em percentagem. O tamanho da bola é o dinheiro que mudou.</Ler>As rubricas com a maior diferença, em euros, entre dois anos seguidos. Comparam-se os artigos da classificação económica (o
              terceiro nível), ou o último nível das rubricas que têm menos. Por baixo do nome está a rubrica de onde vem.
            </Info>
          </TituloSeccao>
          <MudancasContas codigo={c.codigo} />
        </section>
      )}

      {fluxo.length > 0 && (
        <section className="parlamento-seccao" aria-labelledby="ctc-rubricas">
          <TituloSeccao id="ctc-rubricas">
            Rubrica a rubrica
            <Info sobre="a árvore das contas"><Ler>É uma árvore: escolha um ramo e ele abre‑se nas partes de que é feito, da esquerda para a direita. A barrinha é o peso de cada parte no ramo de onde veio.</Ler>Cada rubrica da receita e da despesa abre-se nas suas partes, como a DGAL as classifica: capítulo, grupo, artigo,
              subartigo e alínea. A percentagem é o peso no ramo de cima.
            </Info>
          </TituloSeccao>
          <ArvoreContas codigo={c.codigo} nome={c.nome} />
          <p className="ctc-seguinte" data-sem-imagem=""><Link href="/financas-das-camaras/rubricas">Comparar uma rubrica em todas as câmaras</Link></p>
        </section>
      )}

      {oe && (
        <section className="parlamento-seccao" aria-labelledby="ctc-oe">
          <TituloSeccao id="ctc-oe">
            O que o Orçamento do Estado de {oe.ano} transfere
            <Info sobre="as transferências do Orçamento do Estado"><Ler>São cem euros em moedas. A cor é o fundo a que pertencem: quanto mais moedas de uma cor, maior a parte que vem desse fundo.</Ler>O que a Lei do Orçamento do Estado fixa para o município no ano (Mapa 12), pelas regras da Lei n.º 73/2013: o Fundo de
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
            O balanço
            <Info sobre="o balanço"><Ler>Cada retângulo é uma linha do balanço e a área é o dinheiro. À esquerda, o que a câmara tem; à direita, de onde isso veio, com o que deve a castanho. Os dois lados somam sempre o mesmo.</Ler>O balanço diz o que a câmara tem no fim do ano (o ativo: edifícios, estradas, terrenos, dinheiro em caixa, o que lhe devem) e
              de onde isso vem: o que deve a outros (o passivo) e o que sobra depois de pagar tudo (o património líquido). As duas barras têm
              sempre o mesmo valor. O passivo do balanço não é a dívida total que conta para o limite da lei, que tem regras próprias.
            </Info>
          </TituloSeccao>
          <BalancoCamara anos={balanco.anos} valores={balanco.valores} />
        </section>
      )}

      {balanco && (
        <section className="parlamento-seccao" aria-labelledby="ctc-resultados">
          <TituloSeccao id="ctc-resultados">
            Os resultados de cada ano
            <Info sobre="os resultados"><Ler>Lê‑se de cima para baixo, como uma escada: a verde o que a câmara ganhou, que empurra para a direita, e a vermelho o que gastou, que puxa para a esquerda. A última barra é o que sobrou no fim do ano.</Ler>A demonstração dos resultados junta os rendimentos (impostos, transferências, vendas) e os gastos do ano, pagos ou não, e a
              depreciação das estradas, edifícios e equipamentos. Os gastos vêm com sinal negativo. É diferente da receita cobrada e da
              despesa paga, que contam o dinheiro que entrou e saiu.
            </Info>
          </TituloSeccao>
          <ResultadosCamara anos={balanco.anos} valores={balanco.valores} />
        </section>
      )}

      {divida && (
        <section className="parlamento-seccao" aria-labelledby="ctc-divida">
          <TituloSeccao id="ctc-divida" ler={<>O ponteiro mostra que parte do limite da lei já está usada: no vermelho, passou‑o. No gráfico, a mancha é a dívida e a linha a tracejado o limite: se a mancha lhe toca, a câmara chegou ao máximo.</>}>Dívida total</TituloSeccao>
          {divida}
        </section>
      )}
      {pagamentos && (
        <section className="parlamento-seccao" aria-labelledby="ctc-pmp">
          <TituloSeccao id="ctc-pmp" ler={<>Cada bolinha é um dia que a câmara demora a pagar, em média. Na linha, quanto mais alto, mais tempo demorou.</>}>Prazo médio de pagamentos</TituloSeccao>
          {pagamentos}
        </section>
      )}
      {trabalhadores && (
        <section className="parlamento-seccao" aria-labelledby="ctc-trabalhadores">
          <TituloSeccao id="ctc-trabalhadores" ler={<>As dez figuras são todos os trabalhadores da câmara: a cor de vinho as mulheres e a azul os homens. No gráfico, cada linha é um dos dois, ano a ano.</>}>Trabalhadores</TituloSeccao>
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
