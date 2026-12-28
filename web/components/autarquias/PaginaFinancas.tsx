/**
 * Finanças das câmaras municipais (DGAL): o prazo médio de pagamentos e a dívida total de cada
 * câmara, com as que pagam a mais de 60 dias e as que estão acima do limite da dívida.
 */
import Link from "@/components/Ligacao";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { BalancoCamara } from "@/components/autarquias/BalancoCamara";
import { ExploradorContas } from "@/components/autarquias/ExploradorContas";
import { HistoricoContas } from "@/components/autarquias/HistoricoContas";
import { NotaHistorico } from "@/components/autarquias/NotaHistorico";
import { MapaMedidas, type Medida } from "@/components/autarquias/MapaMedidas";
import { MapaSerieConcelhos } from "@/components/autarquias/MapaSerieConcelhos";
import { DezPessoas, LinhasSexo } from "@/components/autarquias/Pessoal";
import { TabelaCamaras, type LinhaCamara } from "@/components/autarquias/TabelaCamaras";
import { TransferenciasOE } from "@/components/autarquias/TransferenciasOE";
import { anosDivida, receitaPorAno, trimestreDe, type DadosAutarquias, type DadosContas, type DadosFfd, type DadosTrabalhadores } from "@/lib/autarquias";
import { NuvemPercentagem } from "@/components/graficos/NuvemPercentagem";
import { analiseContas } from "@/lib/analiseContas";
import { comBrasao } from "@/lib/brasoes";
import { MESES, MESES_CURTOS } from "@/lib/calendario";
import { balancoDaCamara, camarasSemContas, camarasSemTipos, dadosOE, historicoDaCamara, TODAS } from "@/lib/contasLongas";
import { dataHora } from "@/lib/periodos";
import { zonaDoConcelho, type Concelho } from "@/lib/territorio";

import { cartaoFinancasCamaras } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { porExtenso } from "@/lib/euros";
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");
const eurosCurto = (v: number) => (v >= 1e9
  ? `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })} mil M€`
  : v >= 1e6
    ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} M€`
    : `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ")} mil €`);
/** "2025-12-31" → "dez. 2025" e "dezembro de 2025". */
const trimCurto = (d: string) => `${MESES_CURTOS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const mesAno = (d: string) => `${MESES[Number(d.slice(5, 7)) - 1]} de ${d.slice(0, 4)}`;

const AREAS_FFD_COR: Record<string, string> = { "Educação": "fx-r0", "Saúde": "fx-r2", "Ação social": "fx-r3", "Cultura": "fx-r5" };

export function PaginaFinancas({ dados, concelhos, trabalhadores, contas, ffd }: {
  dados: DadosAutarquias;
  concelhos: Concelho[];
  trabalhadores: DadosTrabalhadores | null;
  contas: DadosContas | null;
  ffd: DadosFfd | null;
}) {
  const porCodigo = new Map(concelhos.map((c) => [c.codigo, c]));
  const cartao = cartaoFinancasCamaras(new Map(concelhos.map((c) => [c.codigo, c.nome])));
  const anos = anosDivida(dados);
  const ano = anos[anos.length - 1];
  const divida = dados.divida_anos[ano];
  const acima = Object.entries(divida)
    .filter(([, v]) => v.relevante > v.limite)
    .sort((a, b) => b[1].relevante / b[1].limite - a[1].relevante / a[1].limite);
  const datasPmp = dados.pmp.datas;
  const ultimaPmp = datasPmp[datasPmp.length - 1];
  const kUlt = datasPmp.length - 1;
  const pmpUlt = Object.entries(dados.pmp.municipios).flatMap(([c, vs]) => (vs[kUlt] !== null && vs[kUlt] !== undefined ? [[c, vs[kUlt] as number] as const] : []));
  const mais60 = pmpUlt.filter(([, v]) => v > 60).length;
  const mais90 = pmpUlt.filter(([, v]) => v > 90).length;
  const recente = dados.pmp_recente;
  const listaRecente = recente
    ? Object.entries(recente.valores).sort((a, b) => (b[1][b[1].length - 1] ?? 0) - (a[1][a[1].length - 1] ?? 0))
    : [];
  const maxRecente = Math.max(...listaRecente.flatMap(([, vs]) => vs.map((v) => v ?? 0)), 1);

  // Valores para os mapas: período → código → valor
  const valoresPmp: Record<string, Record<string, number>> = {};
  datasPmp.forEach((d, k) => {
    const doPeriodo: Record<string, number> = {};
    for (const [c, vs] of Object.entries(dados.pmp.municipios)) if (vs[k] !== null && vs[k] !== undefined) doPeriodo[c] = vs[k] as number;
    if (Object.keys(doPeriodo).length > 200) valoresPmp[trimestreDe(d)] = doPeriodo;
  });
  const valoresDivida: Record<string, Record<string, number>> = {};
  for (const a of anos) valoresDivida[a] = Object.fromEntries(Object.entries(dados.divida_anos[a]).map(([c, v]) => [c, v.total]));

  const linhas: LinhaCamara[] = concelhos.map((c) => {
    const v = divida[c.codigo];
    const p = dados.pmp.municipios[c.codigo]?.[kUlt];
    return { nome: c.nome, slug: c.slug, zona: zonaDoConcelho(c), divida: v?.total ?? null, limite: v?.limite ?? null, acima: v ? v.relevante > v.limite : false, pmp: p ?? null };
  });
  const maxAcima = Math.max(...acima.map(([, v]) => Math.max(v.relevante, v.limite)), 1);
  // Contas: o último ano, para o explorador
  const anoContas = contas ? Object.keys(contas.anos).sort().pop()! : null;
  const valoresContas = contas && anoContas
    ? Object.fromEntries(concelhos.flatMap((c) => {
      const r = contas.anos[anoContas].receitas[c.codigo];
      const d = contas.anos[anoContas].despesas[c.codigo];
      return r && d ? [[c.codigo, [r, d] as [(number | null)[], (number | null)[]]]] : [];
    }))
    : {};
  // Todas as câmaras: a soma de cada rubrica
  if (Object.keys(valoresContas).length) {
    const soma = (k: 0 | 1) => Object.values(valoresContas).reduce<(number | null)[]>((t, v) => t.map((x, i) => (v[k][i] !== null ? (x ?? 0) + (v[k][i] as number) : x)), Object.values(valoresContas)[0][k].map(() => null));
    valoresContas.portugal = [soma(0), soma(1)];
  }
  const anosContas = contas ? Object.keys(contas.anos).sort() : [];
  const medidasImpostos: Medida[] = contas
    ? ([["imi", "IMI", "Imposto municipal sobre imóveis (IMI) cobrado"], ["imt", "IMT", "Imposto municipal sobre as transmissões onerosas de imóveis (IMT) cobrado"], ["iuc", "IUC", "Imposto único de circulação (IUC) cobrado"], ["derrama", "Derrama", "Derrama cobrada"]] as const).map(([k, rotulo, nome]) => ({
      id: k, rotulo, nome: `${nome} pelas câmaras`, periodos: anosContas, frequencia: "anual", valores: receitaPorAno(k), unidade: "euros",
      descricao: `Os 308 concelhos de Portugal. Receita cobrada líquida de ${rotulo} da câmara municipal no ano, em euros.`,
    }))
    : [];
  // Trabalhadores
  const ultT = trabalhadores ? trabalhadores.anos.length - 1 : -1;
  const totalT = trabalhadores?.total?.[ultT] ?? null;
  const maisMulheres = trabalhadores ? Object.values(trabalhadores.municipios).filter((v) => v[ultT] && v[ultT]![1] > v[ultT]![0]).length : 0;
  const medidaT: Medida[] = trabalhadores
    ? [{
      id: "t", rotulo: "Trabalhadores", nome: "Trabalhadores das câmaras municipais", periodos: trabalhadores.anos.map(String), frequencia: "anual",
      valores: Object.fromEntries(trabalhadores.anos.map((a, i) => [String(a), Object.fromEntries(Object.entries(trabalhadores.municipios).flatMap(([c, v]) => (v[i] ? [[c, v[i]![0] + v[i]![1]]] : [])))])),
      unidade: "trabalhadores", descricao: "Os 308 concelhos de Portugal. Trabalhadores dos serviços municipais no fim do ano.",
    }]
    : [];
  // FFD
  const anosFfd = ffd ? Object.keys(ffd.anos).sort() : [];
  const glob = ffd && "total" in ffd.globais ? ffd.globais : null;
  const medidasFfd: Medida[] = ffd
    ? ffd.areas.filter((a) => anosFfd.some((y) => ffd.anos[y][a])).map((a) => ({
      id: a, rotulo: a, nome: `Fundo de Financiamento da Descentralização: ${a.toLowerCase()}`,
      periodos: anosFfd.filter((y) => ffd.anos[y][a]), frequencia: "anual", valores: Object.fromEntries(anosFfd.filter((y) => ffd.anos[y][a]).map((y) => [y, ffd.anos[y][a]])),
      unidade: "euros", descricao: `Concelhos do continente que recebem verbas do FFD para ${a.toLowerCase()}, em euros por ano.`,
    }))
    : [];
  const nomeDe = (c: string) => porCodigo.get(c)?.nome ?? c;
  // Todas as câmaras desde 2003, o balanço e o Orçamento do Estado
  const historico = historicoDaCamara(TODAS);
  const balanco = balancoDaCamara(TODAS);
  const oe = dadosOE();
  const analise = analiseContas(TODAS);
  // Dívida de cada câmara em relação ao limite legal
  const usoLimite = Object.entries(divida).filter(([c, v]) => porCodigo.has(c) && v.limite > 0).map(([c, v]) => ({ codigo: c, nome: porCodigo.get(c)!.nome, valor: (v.relevante / v.limite) * 100, href: `/financas-das-camaras/${porCodigo.get(c)!.slug}` }));
  const anoOE = oe ? Object.keys(oe.totais).sort().at(-1) : undefined;
  const nomes = (cs: string[]) => cs.map(nomeDe).sort((a, b) => a.localeCompare(b, "pt")).join(", ").replace(/, ([^,]*)$/, " e $1");
  const faltas = [
    ...Object.entries(camarasSemContas()).map(([a, cs]) => `${a} (${nomes(cs)})`),
  ];
  const faltasTipos = Object.entries(camarasSemTipos()).map(([a, cs]) => `${a} (${nomes(cs)})`);
  const slugDe = (c: string) => porCodigo.get(c)?.slug;

  return (
    <div className="pagina-parlamento pagina-contratos pagina-camaras">
      <div className="caminho-linha">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
        </nav>
        {cartao && <PartilharPagina cartao={cartao} />}
      </div>
      <header className="tema-cabeca parlamento-cabeca">
        <IconeTema tema="financas-das-camaras" tamanho={72} classe="tema-icone" />
        <h1>Finanças das câmaras</h1>
        <p className="tema-resumo">
          Receitas e despesas de cada câmara municipal, dívida, prazo médio de pagamento, número de trabalhadores e verbas do Estado pelas competências transferidas.
        </p>
        <p className="parlamento-nota">Dados da Direção-Geral das Autarquias Locais, lidos a {dataHora(dados.atualizado)}.</p>
      </header>

      <dl className="governo-numeros oe-numeros">
        <div>
          <dt>A pagar a mais de 60 dias</dt>
          <dd>{n(mais60)}</dd>
          <dd className="numero-nota">câmaras no fim de {mesAno(ultimaPmp)}, {n(mais90)} delas a mais de 90</dd>
        </div>
        {recente && (
          <div>
            <dt>No {recente.trimestre.slice(-1)}.º trimestre de {recente.trimestre.slice(0, 4)}</dt>
            <dd>{n(Object.keys(recente.valores).length)}</dd>
            <dd className="numero-nota">câmaras acima de {recente.limiar} dias{recente.universo ? `, entre ${n(recente.universo)} com dados validados` : ""}</dd>
          </div>
        )}
        <div>
          <dt>Acima do limite da dívida</dt>
          <dd>{n(acima.length)}</dd>
          <dd className="numero-nota">câmaras no fim de {ano}, de {n(Object.keys(divida).length)} com dados</dd>
        </div>
        {totalT && trabalhadores && (
          <div>
            <dt>Trabalhadores das câmaras</dt>
            <dd>{n(totalT[0] + totalT[1])}</dd>
            <dd className="numero-nota">em {trabalhadores.anos[ultT]}, {n(totalT[1])} mulheres e {n(totalT[0])} homens</dd>
          </div>
        )}
      </dl>

      {analise.length > 2 && (
        <section className="parlamento-seccao" aria-labelledby="cm-analise">
          <TituloSeccao id="cm-analise">
            Principais resultados
            <Info sobre="esta análise">Frases geradas automaticamente a partir da soma das contas publicadas das 308 câmaras. Atualizam‑se quando a DGAL publica dados novos.</Info>
          </TituloSeccao>
          <Analise itens={analise} />
        </section>
      )}

      {contas && anoContas && Object.keys(valoresContas).length > 0 && (
        <section className="parlamento-seccao" aria-labelledby="cm-dinheiro">
          <TituloSeccao id="cm-dinheiro">
            Receitas e despesas
            <Info sobre="as contas"><Ler>O gráfico lê‑se da esquerda para a direita: as receitas da câmara, o total na barra do meio e as despesas. A largura de cada faixa é proporcional ao valor. Escolha uma câmara para ver as suas contas.</Ler>A receita cobrada e a despesa paga de cada câmara em {anoContas}, pelos capítulos da classificação económica, como a DGAL
              os publica a partir da prestação de contas. As rubricas com menos de 3 % juntam-se em «outras». A receita não inclui o saldo
              do ano anterior, e os empréstimos contam como receita e a sua amortização como despesa. «Todas as câmaras» é a soma das contas
              das câmaras, por rubrica. Na lista de rubricas, cada rubrica abre-se nas suas partes (grupo, artigo, subartigo e alínea), com o
              valor de cada ano desde {anosContas[0]}.
            </Info>
          </TituloSeccao>
          <ExploradorContas
            ano={anoContas}
            chavesR={contas.receitas}
            chavesD={contas.despesas}
            camaras={concelhos.map((c) => ({ codigo: c.codigo, nome: c.nome, slug: c.slug, brasao: comBrasao().has(c.codigo) })).sort((a, b) => a.nome.localeCompare(b.nome, "pt"))}
            valores={valoresContas}
            inicial="portugal"
          />
        </section>
      )}

      {historico && (
        <section className="parlamento-seccao" aria-labelledby="cm-historico">
          <TituloSeccao id="cm-historico">
            Contas de todas as câmaras desde {historico.anos[0]}
            <Info sobre="as contas de cada ano"><Ler>No gráfico principal, a altura de cada cor é o valor dessa rubrica em cada ano e a altura total é a soma. Na lista, cada linha tem a sua escala e mostra apenas a evolução dessa rubrica.</Ler><NotaHistorico todas />
              {faltas.length > 0 && <> A DGAL não publicou as contas de {faltas.join(" nem as de ")}, que faltam na soma desses anos.</>}
              {faltasTipos.length > 0 && <> No investimento por tipo faltam também {faltasTipos.join(" e ")}, porque as rubricas publicadas não somam o total.</>}
            </Info>
          </TituloSeccao>
          <HistoricoContas dados={historico} todas />
        </section>
      )}

      <section className="parlamento-seccao cm-destinos" aria-labelledby="cm-aprofundar">
        <h2 id="cm-aprofundar" className="titulo-seccao">Ver uma rubrica em todas as câmaras</h2>
        <p className="tema-resumo">
          Valor de cada câmara em qualquer rubrica das contas, como investimento em habitação, refeições escolares, horas extraordinárias ou taxa turística, no mapa e por ordem.
        </p>
        <ul className="cr-exemplos" aria-label="Exemplos de rubricas">
          {([["Habitação", ""], ["Refeições confecionadas", "d0201050000"], ["Horas extraordinárias", "d0102020000"], ["Publicidade", "d0202170000"], ["Taxa turística", "r0401239904"], ["Transferência de competências", "r0603010600"], ["Caixa e depósitos", "bB23"]] as const).map(([nome, r]) => (
            <li key={nome}><a href={`/financas-das-camaras/rubricas${r ? `?rubrica=${r}` : ""}`}>{nome}</a></li>
          ))}
        </ul>
        <p className="cm-aprofundar"><Link href="/financas-das-camaras/rubricas"><b>Comparar rubricas</b><span>Todas as rubricas da receita, da despesa e do balanço, com pesquisa.</span></Link></p>
      </section>

      {medidasImpostos.length > 0 && (
        <section className="parlamento-seccao" aria-labelledby="cm-impostos">
          <TituloSeccao id="cm-impostos">
            Impostos municipais
            <Info sobre="os impostos municipais"><Ler>Quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de concelhos em cada intervalo de valores.</Ler>Valor que cada câmara cobrou de IMI, IMT, IUC e derrama em cada ano (receita cobrada líquida). As taxas do IMI de cada concelho
              estão na página de cada concelho.
            </Info>
          </TituloSeccao>
          <MapaMedidas medidas={medidasImpostos} fonte="DGAL" url={contas!.url} rotulo="Imposto" />
        </section>
      )}

      <section className="parlamento-seccao" aria-labelledby="cm-pmp">
        <TituloSeccao id="cm-pmp">
          Prazo médio de pagamento
          <Info sobre="o prazo médio de pagamentos"><Ler>Quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de concelhos em cada intervalo de valores.</Ler>O prazo médio de pagamentos (PMP) é o número médio de dias que a câmara demora a pagar aos fornecedores, calculado pela DGAL no
            fim de cada trimestre com a fórmula do Despacho n.º 9870/2009. A DGAL publica todos os municípios uma vez por ano (os cinco
            fins de trimestre até dezembro) e, em cada trimestre, só os que ficam acima de 60 ou de 90 dias. As câmaras mudaram de sistema contabilístico em 2020 (do POCAL para o SNC-AP): desse ano só há o valor de dezembro, e os valores até 2019 não são diretamente comparáveis com os seguintes.
          </Info>
        </TituloSeccao>
        <MapaSerieConcelhos
          nome="Prazo médio de pagamentos das câmaras municipais"
          periodos={Object.keys(valoresPmp).sort()}
          frequencia="trimestral"
          valores={valoresPmp}
          unidade="dias"
          escala="pmp"
          fonte="DGAL"
          url={dados.url_pmp}
          descricao="Os 308 concelhos de Portugal. Número médio de dias que a câmara demora a pagar aos fornecedores, no fim do trimestre."
        />
      </section>

      {recente && listaRecente.length > 0 && (
        <section className="parlamento-seccao" aria-labelledby="cm-recente">
          <TituloSeccao id="cm-recente">
            Câmaras com prazo de pagamento acima de {recente.limiar} dias, no {recente.trimestre.slice(-1)}.º trimestre de {recente.trimestre.slice(0, 4)}
            <Info sobre="esta lista"><Ler>Cada linha é uma câmara e cada barra é um trimestre, do mais antigo ao mais recente. Quanto mais alta a barra, maior o prazo de pagamento. As barras mais escuras correspondem a mais de 90 dias.</Ler>A lista mais recente da DGAL, com os municípios que tinham um prazo médio de pagamentos acima de {recente.limiar} dias no fim
              do trimestre e o valor de cada um nos quatro trimestres anteriores.{recente.universo ? ` A DGAL analisou ${n(recente.universo)} municípios com informação validada.` : ""}
            </Info>
          </TituloSeccao>
          <ol className="cm-recente">
            {listaRecente.map(([c, vs]) => (
              <li key={c}>
                <span className="cm-recente-nome">{slugDe(c) ? <Link href={`/concelhos/${slugDe(c)}`}>{nomeDe(c)}</Link> : nomeDe(c)}</span>
                <span className="cm-trimestres" aria-label={recente.datas.map((d, k) => `${trimCurto(d)}: ${vs[k] ?? "sem valor"} dias`).join("; ")}>
                  {vs.map((v, k) => (
                    <span key={recente.datas[k]} className="cm-trim" title={`${trimCurto(recente.datas[k])}: ${v ?? "sem valor"} dias`}>
                      <span className={`cm-trim-barra${(v ?? 0) > 90 ? " acima-90" : (v ?? 0) > 60 ? " acima-60" : ""}`} style={{ height: `${((v ?? 0) / maxRecente) * 100}%` }} />
                    </span>
                  ))}
                </span>
                <span className="cm-recente-valor">{vs[vs.length - 1] ?? "—"}<small> dias</small></span>
              </li>
            ))}
          </ol>
          <p className="parlamento-nota">
            Cada barra é o fim de um trimestre, de {mesAno(recente.datas[0])} a {mesAno(recente.datas[recente.datas.length - 1])}. As mais escuras correspondem a mais de 90 dias.
          </p>
        </section>
      )}

      <section className="parlamento-seccao" aria-labelledby="cm-divida">
        <TituloSeccao id="cm-divida">
          Dívida total das câmaras
          <Info sobre="a dívida total"><Ler>Quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de concelhos em cada intervalo de valores.</Ler>A dívida total de cada município no fim do ano, como a DGAL a apura a partir da prestação de contas: empréstimos, dívidas a
            fornecedores e as dívidas dos serviços municipalizados, das associações de municípios e das empresas locais que lhe cabem. Os valores são totais e não por habitante, pelo que os concelhos maiores tendem a ter valores mais altos.
          </Info>
        </TituloSeccao>
        <MapaSerieConcelhos
          nome="Dívida total das câmaras municipais"
          idDistribuicao="distribuicao-divida"
          periodos={anos}
          frequencia="anual"
          valores={valoresDivida}
          unidade="euros"
          escala="quintis"
          fonte="DGAL"
          url={dados.url_divida}
          descricao="Os 308 concelhos de Portugal. Dívida total do município no fim do ano, em euros."
        />
      </section>

      <section className="parlamento-seccao" aria-labelledby="cm-limite">
        <TituloSeccao id="cm-limite">
          Dívida de cada câmara em relação ao limite legal
          <Info sobre="o limite da dívida"><Ler>Cada ponto é uma câmara. Quanto mais à direita, maior a parte do limite utilizada. Acima de 100 %, a dívida ultrapassa o limite legal.</Ler>A dívida que conta para o limite, a dividir pelo limite da Lei n.º 73/2013 (1,5 vezes a média da receita corrente dos três anos
            anteriores), no fim de {ano}. Os dois valores são publicados pela DGAL.
          </Info>
        </TituloSeccao>
        <NuvemPercentagem pontos={usoLimite} rotulo={`Parte do limite da dívida usada por cada câmara no fim de ${ano}`} />
      </section>

      {acima.length > 0 && (
        <section className="parlamento-seccao" aria-labelledby="cm-acima">
          <TituloSeccao id="cm-acima">
            Câmaras acima do limite da dívida, em {ano}
            <Info sobre="o limite"><Ler>A barra é a dívida considerada para o limite e o traço é o limite legal dessa câmara. A parte à direita do traço ultrapassa o limite.</Ler>A Lei n.º 73/2013 (artigo 52.º) proíbe que a dívida total de um município passe 1,5 vezes a média da receita corrente dos três
              anos anteriores. Para o limite não contam as dívidas não orçamentais, as exceções previstas na lei e no Orçamento do Estado e a
              contribuição para o Fundo de Apoio Municipal, por isso a dívida comparada com o limite é menor do que a dívida total.
            </Info>
          </TituloSeccao>
          <ul className="cm-acima">
            {acima.map(([c, v]) => (
              <li key={c}>
                <span className="cm-acima-nome">{slugDe(c) ? <Link href={`/concelhos/${slugDe(c)}`}>{nomeDe(c)}</Link> : nomeDe(c)}</span>
                <span className="cm-acima-barras" aria-hidden="true">
                  <span className="cm-acima-divida" style={{ width: `${(v.relevante / maxAcima) * 100}%` }} />
                  <span className="cm-acima-limite" style={{ left: `${(v.limite / maxAcima) * 100}%` }} />
                </span>
                <span className="cm-acima-valor">{eurosCurto(v.relevante)}<small>limite {eurosCurto(v.limite)}</small></span>
              </li>
            ))}
          </ul>
          <p className="parlamento-nota"><span className="cm-legenda-divida" aria-hidden="true" /> dívida que conta para o limite <span className="cm-legenda-limite" aria-hidden="true" /> limite da dívida</p>
        </section>
      )}

      {trabalhadores && totalT && (
        <section className="parlamento-seccao" aria-labelledby="cm-pessoas">
          <TituloSeccao id="cm-pessoas">
            Trabalhadores das câmaras
            <Info sobre="os trabalhadores"><Ler>Quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de concelhos em cada intervalo de valores.</Ler>Os trabalhadores dos serviços municipais de cada câmara no fim de cada ano, por sexo, como a DGAL os publica (sem os serviços
              municipalizados). Os números incluem os trabalhadores que passaram para as câmaras com a transferência de competências do
              Estado, como o pessoal não docente das escolas.
            </Info>
          </TituloSeccao>
          <div className="tb-topo">
            <div className="tb-resumo">
              <DezPessoas mulheres={totalT[1]} homens={totalT[0]} />
              <p>
                Em {trabalhadores.anos[ultT]}, as câmaras tinham <b>{n(totalT[0] + totalT[1])}</b> trabalhadores: {n(totalT[1])} mulheres e {n(totalT[0])} homens.
                Em <b>{n(maisMulheres)}</b> das {n(Object.keys(trabalhadores.municipios).length)} câmaras há mais mulheres do que homens.
              </p>
            </div>
            <LinhasSexo anos={trabalhadores.anos} valores={trabalhadores.total ?? []} />
          </div>
          <MapaMedidas medidas={medidaT} fonte="DGAL" url={trabalhadores.url} />
        </section>
      )}

      {oe && anoOE && (
        <section className="parlamento-seccao" aria-labelledby="cm-oe">
          <TituloSeccao id="cm-oe">
            Transferências do Orçamento do Estado de {anoOE} para os municípios
            <Info sobre="as transferências do Orçamento do Estado"><Ler>As moedas representam cem euros. A cor indica o fundo de origem: 55 moedas azuis significam que 55 em cada cem euros são desse fundo.</Ler>Valor fixado na Lei do Orçamento do Estado para os 308 municípios no ano (Mapa 12), pelas regras da Lei n.º 73/2013. O valor de cada
              câmara está na página das contas de cada uma. O Fundo de Financiamento da Descentralização é pago à parte.
            </Info>
          </TituloSeccao>
          <TransferenciasOE fundos={oe.totais[anoOE]} ano={anoOE} />
        </section>
      )}

      {balanco && (
        <section className="parlamento-seccao" aria-labelledby="cm-balanco">
          <TituloSeccao id="cm-balanco">
            Balanço das câmaras
            <Info sobre="o balanço"><Ler>Cada retângulo é uma linha do balanço e a sua área é proporcional ao valor. À esquerda está o ativo, ou seja, os bens e direitos das câmaras. À direita está a origem dos recursos, com as dívidas a castanho. Os dois lados têm sempre o mesmo total.</Ler>A soma dos balanços das 308 câmaras no fim do ano, com o ativo (edifícios, estradas, terrenos, dinheiro e valores a receber) e a origem dos recursos (dívidas a terceiros e património líquido). É uma soma simples: as dívidas entre câmaras contam nos dois lados. O passivo do balanço não é a dívida total que conta para o limite da lei, que tem regras próprias.
            </Info>
          </TituloSeccao>
          <BalancoCamara anos={balanco.anos} valores={balanco.valores} todas />
        </section>
      )}

      {ffd && medidasFfd.length > 0 && (
        <section className="parlamento-seccao" aria-labelledby="cm-ffd">
          <TituloSeccao id="cm-ffd">
            Verbas do Estado para as competências transferidas
            <Info sobre="o Fundo de Financiamento da Descentralização"><Ler>Quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de concelhos em cada intervalo de valores.</Ler>Desde 2019, o Estado transferiu para as câmaras do continente competências na educação, na saúde, na cultura e na ação social.
              O Fundo de Financiamento da Descentralização, gerido pela DGAL, paga-as. O valor de cada câmara é a soma das rubricas anuais
              que a DGAL publica para cada área; os montantes globais são os fixados na Lei do Orçamento do Estado.
            </Info>
          </TituloSeccao>
          {glob && (
            <div className="ffd-global">
              <p className="ffd-global-titulo">Em {glob.ano}, até <b>{porExtenso(eurosCurto(glob.total))}</b>, fixados na Lei do Orçamento do Estado</p>
              <div className="ffd-barra" role="img" aria-label={Object.entries(glob.areas).map(([a, v]) => `${a}: ${eurosCurto(v)}`).join("; ")}>
                {Object.entries(glob.areas).sort((a, b) => b[1] - a[1]).map(([a, v]) => (
                  <span key={a} className={AREAS_FFD_COR[a] ?? "fx-r4"} style={{ flexGrow: v }} title={`${a}: ${eurosCurto(v)}`} />
                ))}
              </div>
              <ul className="ffd-legenda">
                {Object.entries(glob.areas).sort((a, b) => b[1] - a[1]).map(([a, v]) => (
                  <li key={a}><span className={`fx-ponto ${AREAS_FFD_COR[a] ?? "fx-r4"}`} />{a}<b>{eurosCurto(v)}</b><small>{Math.round((v / glob.total) * 100)}&nbsp;%</small></li>
                ))}
              </ul>
            </div>
          )}
          <MapaMedidas medidas={medidasFfd} fonte="DGAL" url={ffd.url} rotulo="Área" />
        </section>
      )}

      <section className="parlamento-seccao" aria-labelledby="cm-todas">
        <TituloSeccao id="cm-todas" ler={<>Cada barra é uma câmara e o comprimento é o valor da medida escolhida. Pode ordenar por outra medida ou procurar um concelho.</>}>Todas as câmaras</TituloSeccao>
        <TabelaCamaras linhas={linhas} ano={ano} trimestre={trimCurto(ultimaPmp)} />
      </section>

      <p className="parlamento-fonte">
        <IconeTema tema="fontes" tamanho={18} />
        <span>
          Fonte: Direção-Geral das Autarquias Locais, Portal Autárquico (<a href={dados.url_divida} rel="noopener">evolução da dívida
          total</a>, <a href={dados.url_pmp} rel="noopener">prazo médio de pagamentos</a>
          {contas && <>, <a href={contas.url} rel="noopener">contas de gerência</a></>}
          {trabalhadores && <>, <a href={trabalhadores.url} rel="noopener">recursos humanos</a></>}
          {oe && <>, <a href={oe.url} rel="noopener">transferências para os municípios</a></>}
          {ffd && <> e <a href={ffd.url} rel="noopener">Fundo de Financiamento da Descentralização</a></>}), de uso livre sem fins
          lucrativos com indicação da fonte. As contas de cada câmara em detalhe abrem-se na lista de todas as câmaras.
        </span>
      </p>
    </div>
  );
}
