import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { Calendario } from "@/components/contratos/lupa/Calendario";
import { Concorrentes } from "@/components/contratos/lupa/Concorrentes";
import { Cordilheira, type Serra } from "@/components/contratos/lupa/Cordilheira";
import { Demoras } from "@/components/contratos/lupa/Demoras";
import { Explorador } from "@/components/contratos/lupa/Explorador";
import { Halteres } from "@/components/contratos/lupa/Halteres";
import { Pares } from "@/components/contratos/lupa/Pares";
import { RedeContratos } from "@/components/contratos/lupa/RedeContratos";
import { Seguidos } from "@/components/contratos/lupa/Seguidos";
import { ArvoreAnos } from "@/components/graficos/ArvoreAnos";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseContratos, analiseRede, soUm } from "@/lib/analiseContratos";
import { cartaoLupa } from "@/lib/cartoes/politica";
import { euros, percentagem } from "@/lib/euros";
import { dadosLupa, dadosRede, fichasEntidades } from "@/lib/lupa";
import { RAZOES, urlBase } from "@/lib/lupaTipos";
import { dataHora, dataLonga } from "@/lib/periodos";

import "../../parlamento/parlamento.css";
import "@/components/territorio/territorio.css";
import "../contratos.css";
import "./lupa.css";

export const metadata: Metadata = {
  title: "Contratos à lupa: ajustes diretos, limites e concorrência",
  description: "Os padrões que merecem uma segunda leitura nos contratos públicos: preços encostados ao limite da lei, as mesmas empresas nas mesmas entidades, concursos com um só concorrente, compras seguidas e contratos que custaram mais. Com a ligação a cada contrato no Portal BASE.",
  alternates: { canonical: "/contratos/lupa" },
};

const n = (x: number) => x.toLocaleString("pt-PT");

export default function Lupa() {
  const d = dadosLupa();
  if (!d) notFound();
  const u = d.anos[d.anos.length - 1];
  const j = d.janela;
  const serras: Serra[] = d.anos.flatMap((a) => {
    const antigo = a.ano < 2018;
    const novo = a.ano > 2026;
    const limite = { bens: antigo || novo ? 75000 : 20000, obras: antigo || novo ? 150000 : 30000 };
    const linha: Serra = { rotulo: String(a.ano), bens: a.limites.bens, obras: a.limites.obras, limite };
    if (!a.limites_nova || novo) return [linha];
    return [{ ...linha, nota: "até set." }, { rotulo: String(a.ano), nota: "desde out.", bens: a.limites_nova.bens, obras: a.limites_nova.obras, limite: { bens: 75000, obras: 150000 } }];
  });
  const fichas = Object.values(fichasEntidades());
  const razaoPais = (f: (x: (typeof fichas)[number]) => [number, number]) => { const [a, b] = fichas.reduce(([p, q], x) => { const [c, e] = f(x); return [p + c, q + e]; }, [0, 0]); return b ? (a / b) * 100 : 0; };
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
          <h1>Contratos à lupa</h1>
          <p className="tema-resumo">
            Os padrões que merecem uma segunda leitura nos contratos públicos: preços encostados ao limite da lei, as mesmas empresas nas
            mesmas entidades, concursos com um só concorrente e contratos que acabaram por custar mais.
          </p>
          <p className="lp-aviso"><strong>Um sinal não é uma irregularidade.</strong> O ajuste direto é legal abaixo de certos valores e nos casos que a lei prevê, e os registos do BASE podem ter erros. Cada caso traz a ligação ao contrato, para se poder ler.</p>
          <p className="parlamento-nota">{d.publicados_ate && <>Contratos publicados no Portal BASE até {dataLonga(d.publicados_ate.slice(0, 10))}. </>}Valores sem IVA. Lidos a {dataHora(d.atualizado)}.</p>
        </header>

        <Explorador
          desde={j.de}
          referencia={{ perto: razaoPais((x) => x.l), um: razaoPais((x) => x.c), mais: razaoPais((x) => x.f), dias: u.atraso_mediano ?? 0 }}
        />
        </div>

        <section className="parlamento-seccao" aria-labelledby="lp-analise">
          <TituloSeccao id="lp-analise">O que os contratos dizem<Info sobre="esta análise">Frases escritas automaticamente a partir dos registos do BASE, com regras fixas. Mudam quando o IMPIC publica um ficheiro novo.</Info></TituloSeccao>
          <Analise itens={analiseContratos(d)} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>

        {rede && (
          <section className="parlamento-seccao" aria-labelledby="lp-rede">
            <TituloSeccao id="lp-rede">
              A rede dos contratos
              <Info sobre="a rede"><Ler>Cada ponto é uma entidade pública ou uma empresa: quanto maior, mais dinheiro em contratos. Uma linha entre dois pontos quer dizer que contrataram um com o outro. Toque num ponto para ver só as ligações dele.</Ler>Os contratos celebrados desde {rede.de}, no Portal BASE. Entram as {rede.todos.e.length} entidades públicas com mais valor contratado e, de cada uma, as oito empresas que mais receberam dela. O tamanho de cada ponto é o valor de todos os seus contratos e a grossura da linha é o valor entre os dois. A posição vem de uma simulação: quem partilha ligações fica perto, e por isso os hospitais e os laboratórios, ou as câmaras e as construtoras, juntam-se sozinhos. A cor é o que a empresa mais vendeu, pelo código CPV dos contratos. Só contam os contratos com uma única empresa vencedora, porque nos outros não se sabe quanto coube a cada uma. As pessoas singulares não entram.</Info>
            </TituloSeccao>
            <p className="lp-intro">Os pontos sem cor são entidades públicas e os de cor são empresas; a linha é o valor dos contratos entre as duas. Aproxime, arraste e carregue num ponto para seguir as ligações.</p>
            <RedeContratos entidades={rede.todos.e.length} cada={8} />
            <Analise itens={analiseRede(rede)} />
            <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Contratos celebrados de {rede.de} a {dataLonga(rede.ate)}, com uma única empresa vencedora. Trabalhar para muitas entidades, ou só para uma, não é uma irregularidade.</p>
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="lp-limites">
          <TituloSeccao id="lp-limites">
            A muralha antes do limite
            <Info sobre="os limites"><Ler>Cada linha é um ano. O terreno sobe onde há muitos contratos com aquele preço: mais à direita, preços mais altos. A linha vermelha é o valor máximo que a lei deixa. O pico encostado a ela são os contratos feitos por pouco menos do que esse máximo.</Ler>Os ajustes diretos escolhidos em função do valor (artigos 19.º e 20.º do Código dos Contratos Públicos). O limite nos bens e serviços foi de 75 000 € até 2017 e de 20 000 € de 2018 a setembro de 2026; nas obras, de 150 000 € e de 30 000 €. A 1 de outubro de 2026, com o Decreto-Lei n.º 177/2026, voltou aos 75 000 € e aos 150 000 €. Nos primeiros meses de cada mudança há contratos começados com a regra anterior. Ficam de fora os Açores e a Madeira, com limites próprios.</Info>
          </TituloSeccao>
          <p className="lp-intro">Se o preço nascesse só do que se compra, a montanha descia suavemente. Em vez disso, há um pico mesmo antes do limite, e o pico muda de sítio quando a lei muda.</p>
          <Cordilheira serras={serras} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Em percentagem dos ajustes diretos pelo valor de cada ano, em degraus de mil euros (dois mil nas obras).</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-pares">
          <TituloSeccao id="lp-pares">
            As mesmas empresas, na mesma entidade
            <Info sobre="estes pares"><Ler>Cada ponto é uma empresa e a entidade que a contratou várias vezes sem concurso. Para a direita, mais contratos; para cima, mais dinheiro. Toque num para ver quem são. Aparecer aqui não quer dizer que haja algo errado.</Ler>Os {j.pares.length} pares com mais ajustes diretos escolhidos pelo valor desde {j.de}, com quatro ou mais. Muitos têm explicação simples: o transporte escolar de uma escola, a manutenção de um aparelho, material médico de uma marca. A lei olha para a soma, não para o número: ver a secção a seguir.</Info>
          </TituloSeccao>
          <p className="lp-intro">Cada círculo é uma entidade e uma empresa com quatro ou mais ajustes diretos desde {j.de}: para a direita, mais contratos; para cima, mais dinheiro. A linha tracejada marca 20 000 €, o limite de um só ajuste direto de bens e serviços até setembro de 2026.</p>
          <Pares pares={j.pares} limite={20000} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, de {j.de} a {j.ano}.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-repetidos">
          <TituloSeccao id="lp-repetidos">
            Mais um contrato, com o limite já somado
            <Info sobre="a regra dos três anos"><Ler>Cada quadradinho é um contrato feito quando a empresa já tinha passado o limite naquela entidade. Quanto mais comprida a fila, mais vezes aconteceu.</Ler>O artigo 113.º, n.º 2, do CCP não deixa convidar uma empresa que, no ano em curso e nos dois anteriores, já tenha recebido da mesma entidade contratos pelo mesmo tipo de procedimento (ajuste direto ou consulta prévia, em função do valor) que somem o limite. Contam-se os contratos de {j.ano} celebrados depois de a soma lá chegar, com o limite em vigor nesse dia. Vários contratos do mesmo procedimento contam uma vez. Há explicações possíveis: registos com o artigo errado, regimes especiais ou lotes.</Info>
          </TituloSeccao>
          <p className="lp-intro"><b>{n(j.repetidos.n)}</b> dos {n(j.repetidos.de)} contratos de {j.ano} escolhidos pelo valor, no total de {euros(j.repetidos.valor)}. Cada ponto é um contrato.</p>
          <ul className="lp-pontos">
            {j.repetidos.entidades.map((e) => (
              <li key={e.nome}><span className="lp-pontos-nome">{e.nif ? <a href={`/contratos/lupa?nif=${e.nif}`}>{e.nome}</a> : e.nome}</span><span className="lp-pontos-lista" aria-hidden="true">{Array.from({ length: e.n }, (_, k) => <i key={k} />)}</span><b>{n(e.n)}</b></li>
            ))}
          </ul>
          <h3 className="lp-sub">Os mais recentes</h3>
          <ol className="lp-casos">
            {j.repetidos.lista.slice(0, 10).map((r) => (
              <li key={r.id}>
                <b className="lp-vezes">{(r.acumulado / r.limite).toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}×</b>
                <span><a href={urlBase(r.id)} rel="noopener">{r.objeto}</a><small>{r.entidade.nome} e {r.empresa.nome}, {dataLonga(r.dia)}: {euros(r.valor)} por {r.consulta ? "consulta prévia" : "ajuste direto"}, com {euros(r.acumulado)} já somados e um limite de {euros(r.limite)}.</small></span>
              </li>
            ))}
          </ol>
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. O número à esquerda é quantas vezes a soma anterior cabe no limite.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-seguidos">
          <TituloSeccao id="lp-seguidos">
            Compras seguidas em 30 dias
            <Info sobre="as compras seguidas"><Ler>Cada linha é uma entidade e uma empresa, ao longo de 30 dias. Cada círculo é uma compra, no dia em que foi feita, e o tamanho é o preço.</Ler>Dois ou mais procedimentos por ajuste direto em função do valor, da mesma entidade à mesma empresa, com o mesmo código de tipo de compra (CPV), em 30 dias, que juntos somam o limite. A lei manda somar as partes quando se divide uma compra em lotes (artigo 22.º do CCP). Podem ser compras de facto independentes: serviços diferentes da mesma universidade, por exemplo.</Info>
          </TituloSeccao>
          <p className="lp-intro"><b>{n(j.seguidos.n)}</b> casos desde {j.de}. Aqui estão os que têm mais contratos: cada círculo é um contrato, no dia em que foi assinado, e o tamanho é o preço.</p>
          <Seguidos casos={j.seguidos.lista.slice(0, 12)} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Cada linha tem 30 dias. Carregar num círculo abre o contrato.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-concorrentes">
          <TituloSeccao id="lp-concorrentes">
            Quantos concorreram
            <Info sobre="os concorrentes"><Ler>À esquerda, cem concursos deste ano, com a cor a dizer quantas empresas concorreram. À direita, a mesma conta em todos os anos: quanto mais alta a faixa vermelha, mais concursos tiveram uma só empresa.</Ler>Contam-se os concursos públicos (e não os contratos: um concurso com dez lotes conta uma vez) que têm a lista de concorrentes registada. Nos primeiros anos, poucas entidades a registavam. Um concurso com um só concorrente é legal; a Comissão Europeia usa esta percentagem para medir a concorrência na contratação pública.</Info>
          </TituloSeccao>
          <Concorrentes anos={d.anos.map((a) => ({ ano: a.ano, valores: a.concorrentes, concursos: a.concursos }))} />
          {j.so_um.length > 0 && (
            <details className="lp-detalhes"><summary>As entidades com maior parte de concursos com um só concorrente, desde {j.de}</summary>
              <ul className="lp-so-um">{j.so_um.map((e) => <li key={e.nome}><span className="lp-anel" style={{ "--p": (e.um / e.concursos) * 100 } as React.CSSProperties} aria-hidden="true" /><span>{e.nif ? <a href={`/contratos/lupa?nif=${e.nif}`}>{e.nome}</a> : e.nome}<small>{n(e.um)} de {n(e.concursos)} concursos, {percentagem((e.um / e.concursos) * 100)}</small></span></li>)}</ul>
            </details>
          )}
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Em {u.ano}, {percentagem(soUm(u))} com um só concorrente. Entidades com 20 ou mais concursos.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-razoes">
          <TituloSeccao id="lp-razoes">
            Porque não houve concurso
            <Info sobre="as razões"><Ler>Cada retângulo é uma razão prevista na lei para não abrir concurso e o tamanho é o dinheiro dos contratos em que foi usada. Mude para «Número» para contar os contratos.</Ler>O artigo do Código dos Contratos Públicos que a entidade invocou em cada ajuste direto. Em 2020 e 2021 há muitos sem artigo registado e com os regimes especiais da pandemia (em «Outras razões»).</Info>
          </TituloSeccao>
          <ArvoreAnos partes={Object.entries(RAZOES).map(([chave, r]) => ({ chave, nome: r.nome, cor: r.cor, texto: r.texto }))} anos={d.anos.map((a) => ({ ano: a.ano, valores: a.razoes }))} rotulo="Ajustes diretos pela razão invocada" />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-mais">
          <TituloSeccao id="lp-mais">
            Custou mais do que o contratado
            <Info sobre="os preços"><Ler>A bola vazia é o preço combinado e a cheia o que se pagou no fim. Quanto mais longe uma da outra, maior a diferença, que está escrita à direita.</Ler>Nos contratos fechados, o BASE regista o preço que se acabou por pagar. Aqui estão as maiores diferenças em euros, desde {j.de}, com a razão que a entidade registou. As que passam do triplo ficam de fora ({n(d.anos.reduce((t, a) => t + a.fecho.fora, 0))} desde {d.anos[0].ano}), porque são quase sempre erros de registo, com os cêntimos lidos como euros. Numa obra, o preço também muda por revisão de preços, que a lei prevê.</Info>
          </TituloSeccao>
          <Halteres contratos={j.acima.slice(0, 12)} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. O círculo aberto é o preço contratado; o cheio, o preço efetivo.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-calendario">
          <TituloSeccao id="lp-calendario" ler={<>Cada quadradinho é um dia: as colunas são semanas e as linhas vão de segunda, em cima, a domingo. Quanto mais escuro, mais contratos se assinaram.</>}>Quando se assinam os contratos</TituloSeccao>
          <Calendario anos={d.anos.map((a) => ({ ano: a.ano, dias: a.dias }))} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE, pela data de celebração. As semanas vão da segunda-feira, em cima, ao domingo.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="lp-demoras">
          <TituloSeccao id="lp-demoras">
            Quanto tempo até se saber
            <Info sobre="a demora"><Ler>Em cada ano, a altura de cada cor é a parte dos contratos publicados nesse prazo. Quanto mais alta a faixa verde, mais depressa se ficou a saber.</Ler>Os dias entre a assinatura do contrato e a publicação no BASE. Nos contratos do ano em curso, os que ainda não foram publicados não aparecem: a parte dos mais demorados vai subir.</Info>
          </TituloSeccao>
          <Demoras anos={d.anos.map((a) => ({ ano: a.ano, atrasos: a.atrasos, mediana: a.atraso_mediano }))} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>Fonte: <a href={d.url} rel="noopener">IMPIC, Portal BASE, contratos públicos em dados.gov.pt</a> (domínio público). As contagens e as somas são do Lusómetro, com as regras escritas em cada secção. As pessoas singulares nunca aparecem pelo nome. Encontrou um erro num contrato? Só a entidade que o registou o pode corrigir no BASE.</span>
        </p>
      </div>
    </Pagina>
  );
}
