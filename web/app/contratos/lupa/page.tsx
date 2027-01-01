import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { Calendario } from "@/components/contratos/lupa/Calendario";
import { Concorrentes } from "@/components/contratos/lupa/Concorrentes";
import { Convidadas } from "@/components/contratos/lupa/Convidadas";
import { Cordilheira, type Serra } from "@/components/contratos/lupa/Cordilheira";
import { Demoras } from "@/components/contratos/lupa/Demoras";
import { Explorador } from "@/components/contratos/lupa/Explorador";
import { Halteres } from "@/components/contratos/lupa/Halteres";
import { OndeAparece } from "@/components/contratos/lupa/OndeAparece";
import { Pares } from "@/components/contratos/lupa/Pares";
import { Mudanca } from "@/components/contratos/lupa/partidos/Mudanca";
import { PorPartido } from "@/components/contratos/lupa/partidos/PorPartido";
import { Volta } from "@/components/contratos/lupa/partidos/Volta";
import { RedeContratos } from "@/components/contratos/lupa/RedeContratos";
import { Seguidos } from "@/components/contratos/lupa/Seguidos";
import { ArvoreAnos } from "@/components/graficos/ArvoreAnos";
import { LinhaAnosPercentagem } from "@/components/contratos/lupa/LinhaAnosPercentagem";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { NavLocal } from "@/components/NavLocal";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseContratos, analiseRede, anoFechado, comBastantes, soUm } from "@/lib/analiseContratos";
import { cartaoLupa } from "@/lib/cartoes/politica";
import { euros, percentagem, porExtenso } from "@/lib/euros";
import { mesmasConvidadas } from "@/lib/fundo";
import { periodos } from "@/lib/limites";
import { dadosLupa, dadosRede } from "@/lib/lupa";
import { RAZOES, urlBase } from "@/lib/lupaTipos";
import { dadosPartidos, resumoMudanca } from "@/lib/mandatos";
import { assinaladas, dadosSinais } from "@/lib/sinais";
import { dataHora, dataLonga } from "@/lib/periodos";

import "../../parlamento/parlamento.css";
import "@/components/territorio/territorio.css";
import "../contratos.css";
import "./lupa.css";

export const metadata: Metadata = {
  title: "Análise de contratos públicos: ajustes diretos e limites",
  description: "Contratos públicos próximos do limite do ajuste direto, repetidos entre as mesmas entidades, com um só concorrente ou com custo superior ao previsto.",
  alternates: { canonical: "/contratos/lupa" },
};

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });

const umaCasa = (x: number) => x.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const SECCOES = [
  { id: "lp-ficha", rotulo: "Procurar" }, { id: "lp-sinais", rotulo: "Sinais de alerta" }, { id: "lp-analise", rotulo: "Resultados" }, { id: "lp-eleicoes", rotulo: "Eleições e partidos" }, { id: "lp-rede", rotulo: "Rede" },
  { id: "lp-limites", rotulo: "Limites legais" }, { id: "lp-pares", rotulo: "Contratos repetidos" }, { id: "lp-concorrentes", rotulo: "Concorrência" }, { id: "lp-razoes", rotulo: "Motivos" }, { id: "lp-mais", rotulo: "Preço final" }, { id: "lp-demoras", rotulo: "Publicação" },
];

export default async function Lupa() {
  const d = dadosLupa();
  if (!d) notFound();
  const partidos = await dadosPartidos(), mudanca = await resumoMudanca(), convidadas = mesmasConvidadas();
  const u = d.anos[d.anos.length - 1];
  const j = d.janela;
  const serras: Serra[] = d.anos.flatMap((a) => periodos(a).map(({ nota, ...p }) => ({ rotulo: String(a.ano), ...(nota && { nota }), ...p })));
  const comConcursos = comBastantes(d.anos, "concorrentes"), uc = comConcursos.at(-1) ?? u, comConsultas = comBastantes(d.anos, "respostas").filter((a) => a.ano >= 2018);
  const fechado = anoFechado(d), fechados = d.anos.filter((a) => a.ano <= fechado.ano), soNova = Number(j.de) > 2026;
  const cartao = cartaoLupa();
  const rede = dadosRede();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-contratos pagina-lupa">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/contratos">Contratos públicos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <div className="lp-topo">
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="lupa" tamanho={72} classe="tema-icone" />
          <h1>Análise de contratos públicos</h1>
          <p className="tema-resumo">Os contratos de cada entidade pública e de cada empresa. Nas entidades públicas, que são quem escolhe como comprar, são indicados os sinais que merecem uma segunda leitura: compras sem concurso, valores próximos do limite legal, concursos com um só concorrente, aumentos de preço e outros.</p>
          <p className="lp-aviso"><strong>Constar desta página não significa que exista uma irregularidade.</strong> O ajuste direto é legal abaixo de certos valores e nos casos que a lei prevê, e os registos do BASE podem ter erros. Cada caso tem uma ligação para o contrato.</p>
          <p className="parlamento-nota">{d.publicados_ate && <>Contratos publicados no Portal BASE até {dataLonga(d.publicados_ate.slice(0, 10))}. </>}A análise é refeita todos os dias com os contratos publicados no portal. Valores sem IVA. Lidos a {dataHora(d.atualizado)}.</p>
        </header>

        <Explorador desde={j.de} ano={String(j.ano)} ate={d.publicados_ate ? dataLonga(d.publicados_ate.slice(0, 10)) : null} />
        </div>
        <NavLocal seccoes={SECCOES.filter((x) => (x.id !== "lp-sinais" || dadosSinais()) && (x.id !== "lp-eleicoes" || partidos) && (x.id !== "lp-rede" || rede))} />

        {dadosSinais() && (
          <section className="parlamento-seccao" aria-labelledby="lp-sinais">
            <TituloSeccao id="lp-sinais">
              Onde aparece cada sinal de alerta
              <Info sobre="os sinais de alerta"><Ler>Escolha um sinal para ver as entidades públicas com os valores mais altos. O número em cada sinal indica quantas estão assinaladas. Toque num nome para abrir a ficha, com todos os sinais.</Ler>As percentagens são comparadas com as entidades do mesmo tipo. Os sinais são apenas sobre as entidades públicas, porque são elas que escolhem o procedimento, convidam as empresas e publicam os contratos. Ficam assinaladas as que estão entre os 10 % mais altos do grupo, quando a diferença não se explica pelo acaso (intervalo de confiança de 95 % e pelo menos três casos). Os sinais que contam casos ficam assinalados a partir de um. Com poucos contratos, o sinal não é calculado. O tipo de cada entidade é definido pelo nome com que se regista no BASE. Os artigos da lei são os da redação em vigor desde 1 de outubro de 2026.</Info>
            </TituloSeccao>
            <p className="lp-intro">Um sinal é um número fora do comum ou um caso em que os registos passam um limite da lei. Não prova uma irregularidade: indica onde vale a pena ler os contratos. Não existe uma nota final que junte vários sinais.</p>
            <OndeAparece quantas={assinaladas()} desde={j.de} ano={String(j.ano)} />
            <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Contratos celebrados de {j.de} a {j.ano}. As contagens são do Lusómetro, com as regras escritas em cada sinal.</p>
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="lp-analise">
          <TituloSeccao id="lp-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir dos registos do BASE, com regras fixas. São atualizados todos os dias.</Info></TituloSeccao>
          <Analise itens={analiseContratos(d)} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>

        {partidos && mudanca && (
          <>
            <section className="parlamento-seccao" aria-labelledby="lp-eleicoes">
              <TituloSeccao id="lp-eleicoes">
                Contratos das câmaras antes e depois das eleições
                <Info sobre="os contratos à volta das eleições"><Ler>Cada linha é uma eleição autárquica e cada ponto são 30 dias. O número 100 é um mês normal: a média dos seis meses antes da eleição. Um ponto em 45 quer dizer que, nesses 30 dias, as câmaras assinaram 45 contratos por cada 100 que assinam num mês normal. A faixa cinzenta é o que acontece nas mesmas datas dos anos sem eleições.</Ler>São considerados todos os contratos das 308 câmaras municipais, pela data de assinatura. Nos {Object.keys(partidos.calendario.outros).length} anos sem eleições autárquicas, o dia 1 de outubro ocupa o lugar da eleição. Entre a eleição e a tomada de posse, a lei limita as câmaras à gestão corrente (<a href="https://diariodarepublica.pt/dr/detalhe/lei/47-2005-245306" rel="noopener">Lei n.º 47/2005</a>), e a câmara nova precisa de tempo para preparar contratos. O valor varia mais do que o número, porque depende de poucas obras grandes.</Info>
              </TituloSeccao>
              <p className="lp-intro">No mês a seguir a cada eleição autárquica, as câmaras assinam menos de metade dos contratos de um mês normal. Nos anos sem eleições, a descida é muito menor.</p>
              <Volta />
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, e Ministério da Administração Interna (datas das eleições). Contratos publicados até {dataLonga(partidos.ate)}.</p>
            </section>

            <section className="parlamento-seccao" aria-labelledby="lp-mudanca">
              <TituloSeccao id="lp-mudanca">
                Empresas novas depois de cada eleição
                <Info sobre="as empresas novas"><Ler>Cada ponto é uma câmara depois de uma eleição. A posição é a parte do dinheiro, contratado sem concurso no primeiro ano, que foi para empresas novas: à esquerda, nada; à direita, tudo. O traço é a câmara do meio, com metade das câmaras de cada lado, e a faixa clara tem metade das câmaras. Passe o rato ou toque num ponto para ver o município.</Ler>Uma empresa é nova quando a câmara não tinha nenhum contrato com ela nos três anos anteriores. São considerados os ajustes diretos e as consultas prévias do primeiro ano depois da posse, nas câmaras com 20 ou mais contratos. A mudança é a do partido que lidera a lista mais votada: uma coligação conta no partido que a lidera. Quando um grupo de cidadãos sucede a outro e a sigla não mostra que é o mesmo, o caso não conta. Não inclui eleições intercalares. A diferença entre os dois grupos é de {umaCasa(mudanca.dif.dif)} pontos percentuais, com um intervalo de confiança de 95{" "}% de {umaCasa(mudanca.dif.de)} a {umaCasa(mudanca.dif.ate)}.</Info>
              </TituloSeccao>
              <p className="lp-intro">Quando uma câmara muda de partido, compra mais a empresas com que não trabalhava. De cada 100 € contratados sem concurso no primeiro ano, {n(Math.round(mudanca.mudou))} € vão para empresas novas. Quando o partido se mantém, são {n(Math.round(mudanca.manteve))} €.{mudanca.sempre[0] === mudanca.sempre[1] && <> A diferença repete-se nas {["", "", "duas", "três", "quatro", "cinco"][mudanca.sempre[1]] ?? n(mudanca.sempre[1])} eleições.</>}{mudanca.meio.de < 0 && mudanca.meio.ate > 0 && " A meio do mandato anterior, sem eleições, não havia diferença entre os dois grupos."}</p>
              <Mudanca />
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, e Ministério da Administração Interna. Eleições de 2017, 2021 e 2025. Uma substituição de fornecedores pode ter muitas explicações e não é uma irregularidade.</p>
            </section>

            <section className="parlamento-seccao" aria-labelledby="lp-partidos">
              <TituloSeccao id="lp-partidos">
                Contratos das câmaras, por partido que as preside
                <Info sobre="a comparação por partido"><Ler>Cada ponto é uma câmara, na linha do partido que a preside. Quanto mais à direita, maior a percentagem. O traço é a câmara do meio: metade das câmaras do partido tem mais e metade tem menos. O número ao lado do nome é o de câmaras e o da direita é o valor da câmara do meio. Em «Resumo», só aparecem as câmaras do meio, em barras.</Ler>Os partidos estão por ordem do número de câmaras no mandato escolhido. Com uma ou duas câmaras, o valor diz respeito a esses municípios e não ao partido. Cada câmara precisa de 30 contratos no mandato (20 no primeiro ano, nas empresas novas). Uma coligação conta no partido que a lidera, e os grupos de cidadãos (GCE) são grupos diferentes em cada concelho. Saber o partido explica, no máximo, {percentagem(Math.ceil(partidos.peso * 100))} das diferenças entre câmaras (eta ao quadrado, calculado em cada mandato com os partidos que presidem a cinco ou mais câmaras). No mandato em curso, a percentagem de contratos publicados fora do prazo ainda vai aumentar, porque os contratos por publicar não são conhecidos.</Info>
              </TituloSeccao>
              <p className="lp-intro">As câmaras do mesmo partido são muito diferentes entre si, e os partidos são parecidos uns com os outros. O tamanho do município conta mais, sobretudo no valor contratado sem concurso: escolha os habitantes para comparar câmaras parecidas.</p>
              <PorPartido />
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, e Ministério da Administração Interna. População: INE. Os contratos das câmaras eleitas em 2009 só estão disponíveis desde 2012.</p>
            </section>

            <section className="parlamento-seccao" aria-labelledby="lp-empresas-partidos">
              <TituloSeccao id="lp-empresas-partidos">
                As empresas trabalham mais com câmaras de um partido?
                <Info sobre="as empresas e os partidos"><Ler>Cada ponto é uma empresa com muito mais câmaras de um partido do que a região e o tipo de compra explicam. A primeira linha é o que existe. A segunda é o que apareceria só por coincidência.</Ler>São consideradas as empresas com contratos de dez ou mais câmaras desde 2012. Para cada uma, conta-se em quantos mandatos de cada partido teve contratos, e compara-se com a percentagem de câmaras desse partido entre as que compram o mesmo (código CPV) no mesmo distrito ou na mesma região autónoma. Conta quando a empresa tem cinco ou mais câmaras do partido e a diferença passa três desvios-padrão. A coincidência é calculada trocando 40 vezes cada câmara por outra da mesma região que compra o mesmo. Os grupos de cidadãos não entram, porque não são um partido. Não são indicados nomes: um número destes não diz nada sobre uma empresa em particular.</Info>
              </TituloSeccao>
              <p className="lp-intro">{partidos.contas.assinaladas <= partidos.contas.acaso * 1.5
                ? <>No conjunto do país, não. Foram analisadas {n(partidos.contas.empresas)} empresas que trabalham com dez ou mais câmaras: {n(partidos.contas.assinaladas)} têm muitas mais de um partido do que o normal na sua região. Se o partido não contasse para nada, apareceriam cerca de {n(Math.round(partidos.contas.acaso))} só por coincidência.</>
                : <>Há mais casos do que a coincidência explica. Foram analisadas {n(partidos.contas.empresas)} empresas que trabalham com dez ou mais câmaras: {n(partidos.contas.assinaladas)} têm muitas mais de um partido do que o normal na sua região, e só por coincidência apareceriam cerca de {n(Math.round(partidos.contas.acaso))}.</>}</p>
              <ul className="cdc">
                {([["O que existe", partidos.contas.assinaladas], ["Só por coincidência", Math.round(partidos.contas.acaso)]] as const).map(([t, q], i) => <li key={t} className={i ? "cdc-vazio" : undefined}><span>{t}</span><span className="cdc-pontos" aria-hidden="true">{Array.from({ length: Math.min(q, 60) }, (_, k) => <i key={k} style={{ "--i": k } as React.CSSProperties} />)}</span><b>{n(q)}</b></li>)}
              </ul>
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, e Ministério da Administração Interna. Contratos de 2012 a {dataLonga(partidos.ate)}. Na ficha de cada empresa estão as câmaras que a contrataram e o partido de cada uma.</p>
            </section>
          </>
        )}

        {rede && (
          <section className="parlamento-seccao" aria-labelledby="lp-rede">
            <TituloSeccao id="lp-rede">
              Relações entre entidades e empresas
              <Info sobre="a rede"><Ler>Cada ponto é uma entidade pública ou uma empresa: quanto maior, maior o valor dos contratos. Uma linha entre dois pontos indica que existem contratos entre ambos. Toque num ponto para ver apenas as suas ligações.</Ler>Os contratos celebrados desde {rede.de}, no Portal BASE. São incluídas as {rede.todos.e.length} entidades públicas com mais valor contratado e, de cada uma, as oito empresas com maior valor contratado. A área de cada ponto é o valor de todos os seus contratos e a grossura da linha é o valor entre os dois. A posição é calculada por uma simulação que aproxima os pontos com ligações em comum, como os hospitais e os laboratórios ou as câmaras e as construtoras. A cor indica o principal tipo de venda da empresa, pelo código CPV dos contratos. São considerados apenas os contratos com uma única empresa vencedora, porque nos restantes não é conhecido o valor de cada uma. As pessoas singulares não estão incluídas.</Info>
            </TituloSeccao>
            <p className="lp-intro">Cada ponto é uma entidade pública ou uma empresa, com a cor indicada na legenda, e cada linha representa os contratos entre as duas. Aproxime, arraste e toque num ponto para ver as ligações.</p>
            <RedeContratos entidades={rede.todos.e.length} cada={8} />
            <Analise itens={analiseRede(rede)} />
            <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Contratos celebrados de {rede.de} a {dataLonga(rede.ate)}, com uma única empresa vencedora. Ter contratos com muitas entidades, ou apenas com uma, não é uma irregularidade.</p>
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="lp-limites">
          <TituloSeccao id="lp-limites">
            Ajustes diretos próximos do limite legal
            <Info sobre="os limites"><Ler>Cada linha é um ano. O eixo horizontal é o preço do contrato e a altura é o número de contratos com esse preço. A linha vermelha é o valor máximo permitido por lei. O pico junto a essa linha são os contratos com um preço ligeiramente inferior ao máximo.</Ler>Os ajustes diretos escolhidos em função do valor (artigos 19.º e 20.º do Código dos Contratos Públicos). O limite nos bens e serviços foi de 75 000 € até 2017 e de 20 000 € de 2018 a setembro de 2026; nas obras, de 150 000 € e de 30 000 €. A 1 de outubro de 2026, com o Decreto-Lei n.º 177/2026, voltou aos 75 000 € e aos 150 000 €. Nos primeiros meses de cada alteração há contratos iniciados com a regra anterior. Os Açores e a Madeira não estão incluídos, porque têm limites próprios.</Info>
          </TituloSeccao>
          <p className="lp-intro">O número de contratos concentra-se imediatamente abaixo do limite legal, e essa concentração acompanha as alterações do limite.</p>
          <Cordilheira serras={serras} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Em percentagem dos ajustes diretos pelo valor de cada ano, em degraus de mil euros (dois mil nas obras).</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-pares">
          <TituloSeccao id="lp-pares">
            Contratos repetidos entre a mesma entidade e a mesma empresa
            <Info sobre="estes pares"><Ler>Cada ponto é uma entidade que contratou várias vezes a mesma empresa sem concurso. Quanto mais à direita, mais contratos; quanto mais acima, maior o valor. Toque num ponto para ver a entidade e abrir os contratos. Constar deste gráfico não significa que exista uma irregularidade.</Ler>Os {j.pares.length} casos com mais ajustes diretos escolhidos pelo valor desde {j.de}, com quatro ou mais. Muitos casos têm uma explicação simples, como o transporte escolar, a manutenção de um equipamento ou material médico de uma marca. O limite legal aplica-se à soma dos contratos e não ao número (ver a secção seguinte).</Info>
          </TituloSeccao>
          <p className="lp-intro">Cada círculo é uma entidade que fez quatro ou mais ajustes diretos à mesma empresa desde {j.de}. A linha tracejada marca {soNova ? "75 000" : "20 000"} €, o limite de um só ajuste direto de bens e serviços{!soNova && " até setembro de 2026"}.</p>
          <Pares pares={j.pares} limite={soNova ? 75000 : 20000} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, de {j.de} a {j.ano}.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-repetidos">
          <TituloSeccao id="lp-repetidos">
            Contratos celebrados depois de atingido o limite
            <Info sobre="a regra dos três anos"><Ler>Cada quadrado é um contrato celebrado quando a empresa já tinha atingido o limite nessa entidade.</Ler>O artigo 113.º, n.º 2, do CCP não permite convidar uma empresa que, no ano em curso e nos dois anteriores, já tenha recebido da mesma entidade contratos pelo mesmo tipo de procedimento (ajuste direto ou consulta prévia, em função do valor) que somem o limite. São considerados os contratos de {j.ano} celebrados depois de a soma atingir o limite, com o limite em vigor nesse dia. Vários contratos do mesmo procedimento são contados uma vez. Há explicações possíveis: registos com o artigo errado, regimes especiais ou lotes.</Info>
          </TituloSeccao>
          <p className="lp-intro"><b>{n(j.repetidos.n)}</b> dos {n(j.repetidos.de)} contratos de {j.ano} escolhidos pelo valor, no total de {porExtenso(euros(j.repetidos.valor))}. Cada ponto é um contrato.</p>
          <ul className="lp-pontos">
            {j.repetidos.entidades.map((e) => (
              <li key={e.nome}><span className="lp-pontos-nome">{e.nif ? <a href={`/contratos/lupa?nif=${e.nif}`}>{e.nome}</a> : e.nome}</span><span className="lp-pontos-lista" aria-hidden="true">{Array.from({ length: e.n }, (_, k) => <i key={k} />)}</span><b>{n(e.n)}</b></li>
            ))}
          </ul>
          <h3 className="lp-sub">Mais recentes</h3>
          <ol className="lp-casos">
            {j.repetidos.lista.slice(0, 10).map((r) => (
              <li key={r.id}>
                <b className="lp-vezes">{(r.acumulado / r.limite).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })}×</b>
                <span><a href={urlBase(r.id)} rel="noopener">{r.objeto}</a><small>{r.entidade.nome}, {dataLonga(r.dia)}: {euros(r.valor)} por {r.consulta ? "consulta prévia" : "ajuste direto"}, com {euros(r.acumulado)} já somados e um limite de {euros(r.limite)}.</small></span>
              </li>
            ))}
          </ol>
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. O número à esquerda indica quantas vezes a soma anterior excede o limite.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-seguidos">
          <TituloSeccao id="lp-seguidos">
            Compras seguidas em 30 dias
            <Info sobre="as compras seguidas"><Ler>Cada linha é uma entidade que comprou várias vezes à mesma empresa, ao longo de 30 dias. Cada círculo é uma compra, no dia em que foi feita, e o tamanho é o preço.</Ler>Dois ou mais procedimentos por ajuste direto em função do valor, da mesma entidade à mesma empresa, com o mesmo código de tipo de compra (CPV), em 30 dias, que juntos somam o limite. A lei obriga a somar as partes quando se divide uma compra em lotes (artigo 22.º do CCP). Podem ser compras independentes, como serviços diferentes da mesma universidade.</Info>
          </TituloSeccao>
          <p className="lp-intro"><b>{n(j.seguidos.n)}</b> casos desde {j.de}. São apresentados os que têm mais contratos: cada círculo é um contrato, no dia em que foi assinado, e o tamanho é o preço.</p>
          <Seguidos casos={j.seguidos.lista.slice(0, 12)} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Cada linha tem 30 dias. Toque num círculo para abrir o contrato.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-concorrentes">
          <TituloSeccao id="lp-concorrentes">
            Número de concorrentes por concurso
            <Info sobre="os concorrentes"><Ler>À esquerda, cada quadrado representa um em cada cem concursos deste ano e a cor indica o número de empresas concorrentes. À direita está a evolução anual: a faixa vermelha é a percentagem de concursos com um só concorrente.</Ler>São considerados os concursos públicos com a lista de concorrentes registada. Um concurso com dez lotes conta uma vez. Nos primeiros anos, poucas entidades registavam esta lista. Um concurso com um só concorrente é legal; a Comissão Europeia usa esta percentagem para medir a concorrência na contratação pública.</Info>
          </TituloSeccao>
          <Concorrentes anos={comConcursos.map((a) => ({ ano: a.ano, valores: a.concorrentes, concursos: a.concursos }))} />
          {j.so_um.length > 0 && (
            <details className="lp-detalhes"><summary>Entidades com maior percentagem de concursos com um só concorrente, desde {j.de}</summary>
              <ul className="lp-so-um">{j.so_um.map((e) => <li key={e.nome}><span className="lp-anel" style={{ "--p": (e.um / e.concursos) * 100 } as React.CSSProperties} aria-hidden="true" /><span>{e.nif ? <a href={`/contratos/lupa?nif=${e.nif}`}>{e.nome}</a> : e.nome}<small>{n(e.um)} de {n(e.concursos)} concursos, {percentagem((e.um / e.concursos) * 100)}</small></span></li>)}</ul>
            </details>
          )}
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Em {uc.ano}, {percentagem(soUm(uc))} com um só concorrente. Entidades com 20 ou mais concursos.</p>
        </section>

        {comConsultas.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="lp-consultas">
            <TituloSeccao id="lp-consultas">
              Número de respostas por consulta prévia
              <Info sobre="as respostas às consultas prévias"><Ler>À esquerda, cada quadrado representa uma em cada cem consultas prévias do ano e a cor indica o número de empresas que responderam. À direita está a evolução anual: a faixa vermelha é a percentagem de consultas com uma só resposta.</Ler>Na consulta prévia, a lei obriga a convidar pelo menos três empresas (artigos 112.º e 114.º do Código dos Contratos Públicos), mas não exige que todas respondam. Uma consulta com vários contratos conta uma vez. A consulta prévia é um procedimento próprio desde 2018, e por isso não há anos anteriores. Algumas entidades podem registar apenas a empresa vencedora, o que aumenta a percentagem de uma só resposta.</Info>
            </TituloSeccao>
            <p className="lp-intro">A lei obriga a convidar pelo menos três empresas, mas em cerca de metade das consultas só uma responde.</p>
            <Concorrentes tipo="consultas" anos={comConsultas.map((a) => ({ ano: a.ano, valores: a.respostas, concursos: 0 }))} />
            <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Consultas prévias com pelo menos uma resposta registada.</p>
          </section>
        )}

        {convidadas.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="lp-convidadas">
            <TituloSeccao id="lp-convidadas">
              As mesmas empresas convidadas, a mesma vencedora
              <Info sobre="as mesmas convidadas"><Ler>Cada caixa é uma entidade que convidou sempre o mesmo grupo de empresas. Cada linha é uma empresa e cada ponto é uma consulta prévia: os pontos cheios são os da empresa que ganhou todas.</Ler>São os casos em que a mesma entidade dirigiu três ou mais consultas prévias exatamente ao mesmo grupo de três ou mais empresas, e em que ganhou sempre a mesma. Só entram as consultas em que todas as convidadas são empresas com NIF português. Num ramo com poucas empresas na região, é natural convidar sempre as mesmas. A Autoridade da Concorrência inclui nos seus sinais de alerta os casos em que a mesma empresa vence de forma recorrente e as outras continuam a concorrer sem sucesso.</Info>
            </TituloSeccao>
            <p className="lp-intro"><b>{n(convidadas.length)}</b> grupos desde {j.de}, em {n(new Set(convidadas.map((x) => x.entidade[0])).size)} entidades.</p>
            <Convidadas porNumero={convidadas.slice(0, 42)} porValor={[...convidadas].sort((a, b) => b.g.valor - a.g.valor).slice(0, 42)} />
            <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Contratos celebrados de {j.de} a {j.ano}.</p>
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="lp-razoes">
          <TituloSeccao id="lp-razoes">
            Motivos do ajuste direto
            <Info sobre="as razões"><Ler>Cada retângulo é um motivo previsto na lei para não abrir concurso e a área é o valor dos contratos. Escolha «Número» para ver o número de contratos.</Ler>O artigo do Código dos Contratos Públicos que a entidade invocou em cada ajuste direto. Em 2020 e 2021 há muitos contratos sem artigo registado ou com os regimes especiais da pandemia (em «Outras razões»).</Info>
          </TituloSeccao>
          <ArvoreAnos partes={Object.entries(RAZOES).map(([chave, r]) => ({ chave, nome: r.nome, cor: r.cor, texto: r.texto }))} anos={d.anos.map((a) => ({ ano: a.ano, valores: a.razoes }))} rotulo="Ajustes diretos pela razão invocada" />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-mais">
          <TituloSeccao id="lp-mais">
            Contratos com preço final superior ao contratado
            <Info sobre="os preços"><Ler>O círculo vazio é o preço contratado e o círculo cheio é o preço final. A diferença está indicada à direita.</Ler>Nos contratos concluídos, o BASE regista o preço efetivamente pago. A lista mostra as maiores diferenças em euros, desde {j.de}, com a razão que a entidade registou. As diferenças superiores ao triplo não estão incluídas ({n(d.anos.reduce((t, a) => t + a.fecho.fora, 0))} desde {d.anos[0].ano}), porque são quase sempre erros de registo, com cêntimos registados como euros. Nas obras, o preço pode também mudar pela revisão de preços prevista na lei.</Info>
          </TituloSeccao>
          <Halteres contratos={j.acima.slice(0, 12)} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. O círculo aberto é o preço contratado; o cheio, o preço efetivo.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-calendario">
          <TituloSeccao id="lp-calendario" ler={<>Cada quadrado é um dia: as colunas são semanas e as linhas são os dias, de segunda-feira, em cima, a domingo. Quanto mais escuro, mais contratos assinados.</>}>Contratos assinados por dia</TituloSeccao>
          <Calendario anos={d.anos.map((a) => ({ ano: a.ano, dias: a.dias }))} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, pela data de celebração. As semanas vão da segunda-feira, em cima, ao domingo.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-demoras">
          <TituloSeccao id="lp-demoras">
            Prazo de publicação dos contratos
            <Info sobre="a demora"><Ler>Em cada ano, a altura de cada cor é a percentagem de contratos publicados nesse prazo. A faixa verde corresponde à publicação mais rápida.</Ler>São os dias entre a assinatura do contrato e a publicação no BASE. Há contratos publicados com muito atraso, por isso cada ano só entra no gráfico três meses depois de acabar.</Info>
          </TituloSeccao>
          <Demoras anos={fechados.map((a) => ({ ano: a.ano, atrasos: a.atrasos, mediana: a.atraso_mediano }))} />
          {fechado.fim && (
            <div className="lp-prazos">
              <h3 className="lp-sub">Contratos publicados já depois de terminarem<Info sobre="os contratos publicados depois de terminarem"><Ler>A altura da linha é a percentagem de contratos de cada ano que foram publicados no BASE quando o prazo de execução já tinha acabado.</Ler>São considerados os ajustes diretos e as consultas prévias com o prazo de execução registado. Nestes procedimentos, a lei não permite pagamentos antes da publicação (artigo 127.º, n.º 3, do Código dos Contratos Públicos). O fim do contrato é a data de assinatura mais o prazo de execução. Há contratos publicados com muito atraso, por isso cada ano só entra no gráfico três meses depois de acabar.</Info></h3>
              <p className="lp-intro">Em {fechado.ano}, {percentagem((100 * fechado.fim[0]) / Math.max(fechado.fim[1], 1))} dos ajustes diretos e das consultas prévias só foram publicados depois de o prazo de execução terminar.</p>
              <LinhaAnosPercentagem anos={fechados.filter((a) => a.fim?.[1]).map((a) => String(a.ano))} valores={fechados.filter((a) => a.fim?.[1]).map((a) => (100 * a.fim[0]) / a.fim[1])} nome="Publicados depois de terminarem" />
            </div>
          )}
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.{fechado.ano < u.ano && ` Os contratos de ${fechado.ano + 1} entram nestes dois gráficos em abril de ${fechado.ano + 2}, quando já forem conhecidos os que são publicados com mais atraso.`}</p>
        </section>

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>Fonte: <a href={d.url} rel="noopener">IMPIC, Portal BASE, contratos públicos em dados.gov.pt</a> (domínio público). As contagens e as somas são do Lusómetro, com as regras escritas em cada secção. As pessoas singulares nunca aparecem pelo nome. Os erros num contrato só podem ser corrigidos no BASE pela entidade que o registou.</span>
        </p>
      </div>
    </Pagina>
  );
}
