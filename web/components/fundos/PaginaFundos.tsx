/**
 * Fundos europeus: o que o PRR e o Portugal 2030 já aprovaram e pagaram, por área, por programa e
 * por concelho. Totais publicados pela Recuperar Portugal e pela Agência para o Desenvolvimento e
 * Coesão em dados.gov.pt; nenhum beneficiário aparece pelo nome.
 */
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { BlocosAreas } from "@/components/fundos/BlocosAreas";
import { MapaFundos, type MedidaFundos } from "@/components/fundos/MapaFundos";
import { TabelaFundos, type LinhaFundos } from "@/components/fundos/TabelaFundos";
import { nomeFundo, nomePrograma, type DadosFundos } from "@/lib/fundos";
import { dataHora, dataLonga } from "@/lib/periodos";
import { semQuebraNoHifen } from "@/lib/texto";
import { zonaDoConcelho, type Concelho } from "@/lib/territorio";

import { cartaoFundos } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");
const pctTxt = (a: number, b: number) => `${(b > 0 ? (a / b) * 100 : 0).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 })} %`;
const euros = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2, minimumFractionDigits: 2 })} mil milhões de €`;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} milhões de €`;
  return `${Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ")} €`;
};
const eurosCurto = (v: number) => (v >= 1e9
  ? `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} mil M€`
  : `${Math.round(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ")} M€`);

/** Uma barra com o aprovado e, por dentro, a parte já paga. */
function Barra({ aprovado, pago, max }: { aprovado: number; pago: number; max: number }) {
  return (
    <span className="fu-barra" aria-hidden="true">
      <span style={{ width: `${(aprovado / max) * 100}%` }}><span style={{ width: `${aprovado > 0 ? Math.min(pago / aprovado, 1) * 100 : 0}%` }} /></span>
    </span>
  );
}

function Legenda() {
  return (
    <p className="parlamento-nota fu-legenda">
      <span className="ct-legenda fu-legenda-pago" aria-hidden="true" /> pago <span className="ct-legenda fu-legenda-aprovado" aria-hidden="true" /> aprovado, ainda por pagar
    </p>
  );
}

export function PaginaFundos({ dados, concelhos }: { dados: DadosFundos; concelhos: Concelho[] }) {
  const { prr, pt2030: pt } = dados;
  const cartao = cartaoFundos();
  const maxComp = Math.max(...prr.componentes.map((c) => c.aprovado), 1);
  const maxInv = Math.max(...prr.investimentos.map((c) => c.aprovado), 1);
  const maxProg = Math.max(...pt.programas.map((c) => c.aprovado), 1);
  const maxArea = Math.max(...pt.areas.map((c) => c.aprovado), 1);
  const linhas: LinhaFundos[] = concelhos.map((c) => {
    const a = prr.concelhos[c.codigo];
    const b = pt.concelhos[c.codigo];
    return {
      nome: c.nome, slug: c.slug, zona: zonaDoConcelho(c),
      prr: a?.aprovado ?? 0, prrPago: a?.pago ?? 0, prrProjetos: a?.projetos ?? 0,
      pt: b?.aprovado ?? 0, ptPago: b?.pago ?? 0, ptOperacoes: b?.operacoes ?? 0,
    };
  });
  const so = (f: (c: { aprovado: number; pago: number }) => number, t: Record<string, { aprovado: number; pago: number }>) =>
    Object.fromEntries(Object.entries(t).map(([k, v]) => [k, f(v)]));
  const medidas: MedidaFundos[] = [
    { id: "prr", rotulo: "PRR: montante aprovado", nome: "Montante aprovado do PRR", data: prr.data, valores: so((v) => v.aprovado, prr.concelhos), fonte: "Recuperar Portugal", url: dados.fontes.prr.url },
    { id: "prr-pago", rotulo: "PRR: montante pago", nome: "Montante pago do PRR", data: prr.data, valores: so((v) => v.pago, prr.concelhos), fonte: "Recuperar Portugal", url: dados.fontes.prr.url },
    { id: "pt", rotulo: "Portugal 2030: fundo aprovado", nome: "Fundo aprovado do Portugal 2030", data: pt.data, valores: so((v) => v.aprovado, pt.concelhos), fonte: "Agência para o Desenvolvimento e Coesão", url: dados.fontes.pt2030.url },
    { id: "pt-pago", rotulo: "Portugal 2030: fundo pago", nome: "Fundo pago do Portugal 2030", data: pt.data, valores: so((v) => v.pago, pt.concelhos), fonte: "Agência para o Desenvolvimento e Coesão", url: dados.fontes.pt2030.url },
  ];
  const estados = Object.entries(pt.estados);
  return (
    <div className="pagina-parlamento pagina-contratos pagina-fundos">
      <div className="caminho-linha">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
        </nav>
        {cartao && <PartilharPagina cartao={cartao} />}
      </div>
      <header className="tema-cabeca parlamento-cabeca">
        <IconeTema tema="fundos-europeus" tamanho={72} classe="tema-icone" />
        <h1>Fundos europeus</h1>
        <p className="tema-resumo">
          Montantes aprovados e pagos pelo Plano de Recuperação e Resiliência e pelo Portugal 2030, por área e por concelho.
        </p>
        <p className="parlamento-nota">
          PRR com dados a {dataLonga(prr.data)}; Portugal 2030 com dados a {dataLonga(pt.data)}. Lidos a {dataHora(dados.atualizado)}.
        </p>
      </header>

      <div className="fu-programas">
        <section className="fu-programa" aria-labelledby="fu-prr">
          <TituloSeccao base="" id="fu-prr">
            Plano de Recuperação e Resiliência
            <Info sobre="o PRR"><Ler>A barra completa é o montante aprovado para projetos. A parte escura é o montante já pago.</Ler>O programa português do Mecanismo de Recuperação e Resiliência da União Europeia, com subvenções e empréstimos. O montante
              aprovado é a soma dos {n(prr.projetos)} projetos aprovados aos beneficiários finais; o pago é o que estes já receberam. Antes
              disso, a Recuperar Portugal contratualizou {euros(prr.contratualizado.montante)} com {n(prr.contratualizado.contratos)}{" "}
              beneficiários intermediários ({euros(prr.contratualizado.subvencoes)} em subvenções e {euros(prr.contratualizado.emprestimos)} em
              empréstimos) e transferiu-lhes {euros(prr.contratualizado.transferido)}.
            </Info>
          </TituloSeccao>
          <dl className="governo-numeros oe-numeros">
            <div><dt>Aprovado</dt><dd>{eurosCurto(prr.aprovado)}</dd><dd className="numero-nota">{n(prr.projetos)} projetos</dd></div>
            <div><dt>Pago</dt><dd>{eurosCurto(prr.pago)}</dd><dd className="numero-nota">{pctTxt(prr.pago, prr.aprovado)} do aprovado</dd></div>
            <div><dt>Projetos concluídos</dt><dd>{pctTxt(prr.concluidos, prr.projetos)}</dd><dd className="numero-nota">{n(prr.concluidos)} projetos</dd></div>
          </dl>
          <Barra aprovado={prr.aprovado} pago={prr.pago} max={prr.aprovado} />
        </section>
        <section className="fu-programa" aria-labelledby="fu-pt">
          <TituloSeccao base="" id="fu-pt">
            Portugal 2030
            <Info sobre="o Portugal 2030"><Ler>A barra completa é o montante aprovado para projetos. A parte escura é o montante já pago.</Ler>O acordo de parceria entre Portugal e a Comissão Europeia para os fundos da política de coesão de 2021 a 2027: FEDER, Fundo
              Social Europeu Mais, Fundo de Coesão, Fundo para uma Transição Justa e o fundo do mar e das pescas. Os valores são a parte
              paga pelos fundos europeus (fundo aprovado), sem a parte nacional. O fundo executado é a despesa já validada,{" "}
              {euros(pt.executado)}; o pago inclui adiantamentos aos beneficiários.
            </Info>
          </TituloSeccao>
          <dl className="governo-numeros oe-numeros">
            <div><dt>Fundo aprovado</dt><dd>{eurosCurto(pt.aprovado)}</dd><dd className="numero-nota">{n(pt.operacoes)} operações</dd></div>
            <div><dt>Fundo pago</dt><dd>{eurosCurto(pt.pago)}</dd><dd className="numero-nota">{pctTxt(pt.pago, pt.aprovado)} do aprovado</dd></div>
            <div><dt>Operações concluídas</dt><dd>{pctTxt(pt.estados["Concluída"] ?? 0, pt.operacoes)}</dd><dd className="numero-nota">{n(pt.estados["Concluída"] ?? 0)} operações</dd></div>
          </dl>
          <Barra aprovado={pt.aprovado} pago={pt.pago} max={pt.aprovado} />
        </section>
      </div>
      <Legenda />

      <section className="parlamento-seccao" aria-labelledby="fu-areas">
        <TituloSeccao id="fu-areas">
          PRR por área
          <Info sobre="as áreas do PRR"><Ler>Cada retângulo é uma área do plano e o tamanho é proporcional ao montante aprovado. A cor indica a percentagem já paga aos beneficiários: quanto mais escura, maior.</Ler>As 21 componentes do plano. A área de cada bloco é o montante aprovado nos projetos dessa componente; a cor indica a percentagem desse montante já paga aos beneficiários finais.
          </Info>
        </TituloSeccao>
        <BlocosAreas blocos={prr.componentes} />
        <details className="fu-lista">
          <summary>Ver em lista, com o pago de cada área</summary>
          <ul className="ct-barras fu-barras">
            {prr.componentes.map((c) => (
              <li key={c.codigo}>
                <span className="ct-barras-nome">{semQuebraNoHifen(c.nome)}<small>{n(c.projetos)} projetos</small></span>
                <Barra aprovado={c.aprovado} pago={c.pago} max={maxComp} />
                <span className="ct-barras-valor">{eurosCurto(c.aprovado)}<small>{eurosCurto(c.pago)} pagos</small></span>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section className="parlamento-seccao" aria-labelledby="fu-investimentos">
        <TituloSeccao id="fu-investimentos" ler={<>Cada barra é o montante aprovado. A parte escura é o que já foi pago aos beneficiários e a parte azul‑clara é o que falta pagar.</>}>Maiores investimentos do PRR</TituloSeccao>
        <ol className="ct-ranking fu-ranking">
          {prr.investimentos.slice(0, 10).map((c) => (
            <li key={c.codigo}>
              <span className="ct-ranking-nome">
                {semQuebraNoHifen(c.nome)}
                <small>{prr.componentes.find((x) => x.codigo === c.componente)?.nome ?? c.componente}; {n(c.projetos)} projetos, {eurosCurto(c.pago)} pagos</small>
              </span>
              <span className="ct-ranking-barra-fu"><Barra aprovado={c.aprovado} pago={c.pago} max={maxInv} /></span>
              <span className="ct-ranking-valor">{eurosCurto(c.aprovado)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="parlamento-seccao" aria-labelledby="fu-programas-pt">
        <TituloSeccao id="fu-programas-pt">
          Portugal 2030 por programa
          <Info sobre="os programas"><Ler>Cada barra é o montante aprovado. A parte escura é o que já foi pago aos beneficiários e a parte azul‑clara é o que falta pagar.</Ler>Os programas temáticos são nacionais; os regionais aplicam os fundos em cada região. A parte mais escura da barra é o montante já pago.
          </Info>
        </TituloSeccao>
        <ul className="ct-barras fu-barras">
          {pt.programas.map((c) => (
            <li key={c.nome}>
              <span className="ct-barras-nome">{nomePrograma(c.nome)}<small>{n(c.operacoes)} operações</small></span>
              <Barra aprovado={c.aprovado} pago={c.pago} max={maxProg} />
              <span className="ct-barras-valor">{eurosCurto(c.aprovado)}<small>{eurosCurto(c.pago)} pagos</small></span>
            </li>
          ))}
        </ul>
        <div className="fu-fundos" role="list">
          {pt.fundos.map((f) => (
            <div key={f.sigla} role="listitem" className="fu-fundo" style={{ flexGrow: f.aprovado }}>
              <b>{f.sigla}</b>
              <span>{eurosCurto(f.aprovado)}</span>
              <small>{nomeFundo(f.sigla, f.nome)}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="parlamento-seccao" aria-labelledby="fu-areas-pt">
        <TituloSeccao id="fu-areas-pt" ler={<>Cada barra é o montante aprovado. A parte escura é o que já foi pago aos beneficiários e a parte azul‑clara é o que falta pagar.</>}>Portugal 2030 por área</TituloSeccao>
        <ul className="ct-barras fu-barras">
          {pt.areas.filter((c) => c.operacoes >= 10).map((c) => (
            <li key={c.nome}>
              <span className="ct-barras-nome">{c.nome}<small>{n(c.operacoes)} operações</small></span>
              <Barra aprovado={c.aprovado} pago={c.pago} max={maxArea} />
              <span className="ct-barras-valor">{eurosCurto(c.aprovado)}<small>{eurosCurto(c.pago)} pagos</small></span>
            </li>
          ))}
        </ul>
        <p className="parlamento-nota">
          Estado das operações: {estados.map(([e, k], i) => <span key={e}>{i > 0 ? (i === estados.length - 1 ? " e " : ", ") : ""}{e.toLowerCase()}, {n(k)}</span>)}.
        </p>
      </section>

      <section className="parlamento-seccao" aria-labelledby="fu-concelhos">
        <TituloSeccao id="fu-concelhos">
          Fundos europeus por concelho
          <Info sobre="os valores por concelho"><Ler>Quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de concelhos em cada intervalo de valores.</Ler>No PRR, cada projeto reparte-se pelos concelhos segundo as percentagens que a Recuperar Portugal publica; os projetos de âmbito nacional ou regional, sem concelho atribuído, não estão incluídos: {n(prr.sem_concelho.projetos)} projetos, {euros(prr.sem_concelho.aprovado)}{" "}
            aprovados. No Portugal 2030, os valores de cada concelho são os que a Agência para o Desenvolvimento e Coesão publica nas
            operações regionalizadas. Os valores não são por habitante: os concelhos maiores e as sedes de entidades nacionais recebem mais.
          </Info>
        </TituloSeccao>
        <MapaFundos medidas={medidas} />
        <h3 className="fu-sub">Todos os concelhos</h3>
        <TabelaFundos linhas={linhas} />
      </section>

      <p className="parlamento-fonte">
        <IconeTema tema="fontes" tamanho={18} />
        <span>
          Fontes: <a href={dados.fontes.prr.url} rel="noopener">Estrutura de Missão Recuperar Portugal</a> (projetos, repartição geográfica,
          contratualização e investimentos do PRR) e <a href={dados.fontes.pt2030.url} rel="noopener">Agência para o Desenvolvimento e
          Coesão</a> (operações do Portugal 2030), em dados.gov.pt. Ver também os <Link href="/contratos">contratos públicos</Link> e o{" "}
          <Link href="/orcamento">Orçamento do Estado</Link>.
        </span>
      </p>
    </div>
  );
}
