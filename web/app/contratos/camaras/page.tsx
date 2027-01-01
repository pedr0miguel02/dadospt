/**
 * Só as câmaras municipais: quanto contratou cada uma em cada ano, o que muda à volta das eleições e a comparação por partido.
 * Os contratos de todo o país estão em /contratos e os de uma câmara, um a um, na página do município.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CamarasPorAno } from "@/components/contratos/CamarasPorAno";
import { Mudanca } from "@/components/contratos/lupa/partidos/Mudanca";
import { PorPartido } from "@/components/contratos/lupa/partidos/PorPartido";
import { Volta } from "@/components/contratos/lupa/partidos/Volta";
import { Ambito, NiveisContratos } from "@/components/contratos/Nivel";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { NavLocal } from "@/components/NavLocal";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { anosDasCamaras, linhasDasCamaras } from "@/lib/camarasPorAno";
import { cartaoCamaras } from "@/lib/cartoes/politica";
import { dadosContratos } from "@/lib/contratos";
import { percentagem } from "@/lib/euros";
import { dadosPartidos, resumoMudanca } from "@/lib/mandatos";
import { dataHora, dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../../parlamento/parlamento.css";
import "@/components/territorio/territorio.css";
import "@/components/graficos/graficos.css";
import "@/components/graficos/mosaico.css";
import "../contratos.css";
import "../lupa/lupa.css";

export const metadata: Metadata = {
  title: "Contratos das câmaras municipais, por ano e por partido",
  description: "Contratos públicos das 308 câmaras municipais desde 2012: valor e ajuste direto de cada uma, contratos antes e depois das eleições, empresas novas e comparação por partido.",
  alternates: { canonical: "/contratos/camaras" },
};

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const umaCasa = (x: number) => x.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const SECCOES = [{ id: "cm-lista", rotulo: "Cada câmara" }, { id: "lp-eleicoes", rotulo: "Eleições" }, { id: "lp-mudanca", rotulo: "Empresas novas" }, { id: "lp-partidos", rotulo: "Por partido" }];

export default async function ContratosDasCamaras() {
  const dados = dadosContratos(), ultimo = dados?.anos.at(-1), anos = anosDasCamaras();
  if (!dados || !ultimo || !anos.length) notFound();
  const partidos = await dadosPartidos(), mudanca = await resumoMudanca(), cartao = await cartaoCamaras();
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
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="contratos-camaras" tamanho={72} classe="tema-icone" />
          <h1>Contratos das câmaras municipais</h1>
          <p className="tema-resumo">Quanto contratou cada câmara em cada ano, o que muda antes e depois das eleições e a comparação por partido, desde {anos[0].ano}.</p>
          <p className="parlamento-nota">{ultimo.ate ? <>Contratos publicados no Portal BASE até {dataLonga(ultimo.ate)}. Muitos só são publicados semanas depois da assinatura, por isso o total de {ultimo.ano} ainda pode aumentar. </> : <>Dados do IMPIC, lidos a {dataHora(dados.atualizado)}. </>}Valores sem IVA, como as câmaras os registam.</p>
        </header>
        <NiveisContratos ativo="camaras"><b>Estes números são só das 308 câmaras municipais.</b> Não incluem as empresas municipais, os serviços municipalizados nem as freguesias, que contratam em nome próprio.</NiveisContratos>
        {partidos && <NavLocal seccoes={SECCOES} />}

        <CamarasPorAno anos={anos} inicial={linhasDasCamaras(ultimo, await concelhos())}>
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </CamarasPorAno>

        {partidos && mudanca && (
          <>
            <section className="parlamento-seccao" aria-labelledby="lp-eleicoes">
              <TituloSeccao id="lp-eleicoes">
                Contratos das câmaras antes e depois das eleições
                <Info sobre="os contratos à volta das eleições"><Ler>Cada linha é uma eleição autárquica e cada ponto são 30 dias. O número 100 é um mês normal: a média dos seis meses antes da eleição. Um ponto em 45 quer dizer que, nesses 30 dias, as câmaras assinaram 45 contratos por cada 100 que assinam num mês normal. A faixa cinzenta é o que acontece nas mesmas datas dos anos sem eleições.</Ler>São considerados todos os contratos das 308 câmaras municipais, pela data de assinatura. Nos {Object.keys(partidos.calendario.outros).length} anos sem eleições autárquicas, o dia 1 de outubro ocupa o lugar da eleição. Entre a eleição e a tomada de posse, a lei limita as câmaras à gestão corrente (<a href="https://diariodarepublica.pt/dr/detalhe/lei/47-2005-245306" rel="noopener">Lei n.º 47/2005</a>), e a câmara nova precisa de tempo para preparar contratos. O valor varia mais do que o número, porque depende de poucas obras grandes.</Info>
              </TituloSeccao>
              <Ambito nivel="camaras">As 308 câmaras municipais juntas e, mais abaixo, cada uma por si</Ambito>
              <p className="lp-intro">No mês a seguir a cada eleição autárquica, as câmaras assinam menos de metade dos contratos de um mês normal. Nos anos sem eleições, a descida é muito menor.</p>
              <Volta />
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, e Ministério da Administração Interna (datas das eleições). Contratos publicados até {dataLonga(partidos.ate)}.</p>
            </section>

            <section className="parlamento-seccao" aria-labelledby="lp-mudanca">
              <TituloSeccao id="lp-mudanca">
                Empresas novas depois de cada eleição
                <Info sobre="as empresas novas"><Ler>Cada ponto é uma câmara depois de uma eleição. A posição é a parte do dinheiro, contratado sem concurso no primeiro ano, que foi para empresas novas: à esquerda, nada; à direita, tudo. O traço é a câmara do meio, com metade das câmaras de cada lado, e a faixa clara tem metade das câmaras. Passe o rato ou toque num ponto para ver o município.</Ler>Uma empresa é nova quando a câmara não tinha nenhum contrato com ela nos três anos anteriores. São considerados os ajustes diretos e as consultas prévias do primeiro ano depois da posse, nas câmaras com 20 ou mais contratos. A mudança é a do partido que lidera a lista mais votada: uma coligação conta no partido que a lidera. Quando um grupo de cidadãos sucede a outro e a sigla não mostra que é o mesmo, o caso não conta. Não inclui eleições intercalares. A diferença entre os dois grupos é de {umaCasa(mudanca.dif.dif)} pontos percentuais, com um intervalo de confiança de 95{" "}% de {umaCasa(mudanca.dif.de)} a {umaCasa(mudanca.dif.ate)}.</Info>
              </TituloSeccao>
              <Ambito nivel="camaras">Cada ponto é uma câmara municipal</Ambito>
              <p className="lp-intro">Quando uma câmara muda de partido, compra mais a empresas com que não trabalhava. De cada 100 € contratados sem concurso no primeiro ano, {n(Math.round(mudanca.mudou))} € vão para empresas novas. Quando o partido se mantém, são {n(Math.round(mudanca.manteve))} €.{mudanca.sempre[0] === mudanca.sempre[1] && <> A diferença repete-se nas {["", "", "duas", "três", "quatro", "cinco"][mudanca.sempre[1]] ?? n(mudanca.sempre[1])} eleições.</>}{mudanca.meio.de < 0 && mudanca.meio.ate > 0 && " A meio do mandato anterior, sem eleições, não havia diferença entre os dois grupos."}</p>
              <Mudanca />
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, e Ministério da Administração Interna. Eleições de 2017, 2021 e 2025. Uma substituição de fornecedores pode ter muitas explicações e não é uma irregularidade.</p>
            </section>

            <section className="parlamento-seccao" aria-labelledby="lp-partidos">
              <TituloSeccao id="lp-partidos">
                Contratos das câmaras, por partido que as preside
                <Info sobre="a comparação por partido"><Ler>Cada ponto é uma câmara, na linha do partido que a preside. Quanto mais à direita, maior a percentagem. O traço é a câmara do meio: metade das câmaras do partido tem mais e metade tem menos. O número ao lado do nome é o de câmaras e o da direita é o valor da câmara do meio. Em «Resumo», só aparecem as câmaras do meio, em barras.</Ler>Os partidos estão por ordem do número de câmaras no mandato escolhido. Com uma ou duas câmaras, o valor diz respeito a esses municípios e não ao partido. Cada câmara precisa de 30 contratos no mandato (20 no primeiro ano, nas empresas novas). Uma coligação conta no partido que a lidera, e os grupos de cidadãos (GCE) são grupos diferentes em cada concelho. Saber o partido explica, no máximo, {percentagem(Math.ceil(partidos.peso * 100))} das diferenças entre câmaras (eta ao quadrado, calculado em cada mandato com os partidos que presidem a cinco ou mais câmaras). No mandato em curso, a percentagem de contratos publicados fora do prazo ainda vai aumentar, porque os contratos por publicar não são conhecidos.</Info>
              </TituloSeccao>
              <Ambito nivel="camaras">As 308 câmaras municipais, agrupadas pelo partido que as preside</Ambito>
              <p className="lp-intro">As câmaras do mesmo partido são muito diferentes entre si, e os partidos são parecidos uns com os outros. O tamanho do município conta mais, sobretudo no valor contratado sem concurso: escolha os habitantes para comparar câmaras parecidas.</p>
              <p className="lp-intro">{partidos.contas.assinaladas <= partidos.contas.acaso * 1.5
                ? <>As empresas também não trabalham mais com câmaras de um partido do que a coincidência explica. Das {n(partidos.contas.empresas)} empresas com contratos de dez ou mais câmaras, {n(partidos.contas.assinaladas)} têm muitas mais de um partido do que o normal na sua região, e só por acaso seriam cerca de {n(Math.round(partidos.contas.acaso))}.</>
                : <>Há mais empresas a trabalhar sobretudo com câmaras de um partido do que a coincidência explica. Das {n(partidos.contas.empresas)} empresas com contratos de dez ou mais câmaras, {n(partidos.contas.assinaladas)} têm muitas mais de um partido do que o normal na sua região, e só por acaso seriam cerca de {n(Math.round(partidos.contas.acaso))}.</>}</p>
              <PorPartido />
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, e Ministério da Administração Interna. População: INE. Os contratos das câmaras eleitas em 2009 só estão disponíveis desde 2012.</p>
            </section>
          </>
        )}

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: <a href={dados.url} rel="noopener">IMPIC, Portal BASE, contratos públicos em dados.gov.pt</a> (domínio público). Os contratos de cada câmara, um a um, estão na página do município. Os sinais de alerta de
            cada câmara estão em <Link href="/contratos/entidades">Uma entidade ou empresa</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
