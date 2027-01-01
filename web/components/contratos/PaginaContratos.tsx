/**
 * Contratos públicos de um ano (Portal BASE): quanto, por que procedimento, quem contrata, quem é
 * contratado, os maiores contratos e as câmaras municipais. Com a evolução desde 2012.
 */
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { listasDasCamaras } from "@/lib/camaras";
import { TabelaMunicipios, type LinhaMunicipio } from "@/components/contratos/TabelaMunicipios";
import { AnoEmGrande, PortasContratos } from "@/components/contratos/Portada";
import { QuemPagaAQuem } from "@/components/contratos/lupa/QuemPagaAQuem";
import { ArvoreAnos } from "@/components/graficos/ArvoreAnos";
import { Mosaico, type CorMosaico } from "@/components/graficos/Mosaico";
import { dadosLupa } from "@/lib/lupa";
import { DIVISOES } from "@/lib/lupaTipos";
import { MESES } from "@/lib/calendario";
import { encontrarConcelho, grupoDoProcedimento, GRUPOS_PROCEDIMENTO, urlContrato, type AnoContratos, type DadosContratos } from "@/lib/contratos";
import { dataHora, dataLonga } from "@/lib/periodos";
import { zonaDoConcelho, type Concelho } from "@/lib/territorio";

import { cartaoContratos } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { porExtenso } from "@/lib/euros";
/** A cor de cada divisão, por família: obras, saúde, informática, serviços, energia e ambiente, o resto. */
const FAMILIAS: [number, string][] = [[3, "44 45 43 51 71 70 50"], [2, "33 85 38"], [4, "30 48 72 32 64 31"], [1, "79 75 66 80 73 92 98 35"], [5, "09 65 90 41 76 77 14 24"], [6, "34 60 63 15 55 03 16 18 19 22 37 39 42"]];
const DIVISOES_COR = Object.entries(DIVISOES).map(([chave, nome]) => ({ chave, nome, cor: FAMILIAS.find(([, c]) => c.includes(chave))?.[0] ?? 0 }));

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0");
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);
/** As cores dos quatro grupos de procedimentos, pela ordem de GRUPOS_PROCEDIMENTO. */
const CORES_CEM: CorMosaico[] = ["azul", "amarelo", "verde", "cinza"];
const pctTxt = (a: number, b: number) => `${pct(a, b).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} %`;
const euros = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} mil milhões de\u00a0€`;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} milhões de\u00a0€`;
  return `${Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" })}\u00a0€`;
};
const eurosCurto = (v: number) => (v >= 1e9 ? `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })}\u00a0mil\u00a0M€` : `${Math.round(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always" })}\u00a0M€`);
const dataCurta = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MESES[m - 1].slice(0, 3)}. ${a}`;
};

export async function PaginaContratos({ dados, a, concelhos }: { dados: DadosContratos; a: AnoContratos; concelhos: Concelho[] }) {
  const ultimo = dados.anos[dados.anos.length - 1].ano;
  const cartao = cartaoContratos(a.ano === ultimo ? undefined : a.ano);
  const grupos = GRUPOS_PROCEDIMENTO.map((g) => {
    const ps = a.procedimentos.filter((p) => grupoDoProcedimento(p.nome) === g.chave);
    return { ...g, n: ps.reduce((s, p) => s + p.n, 0), valor: ps.reduce((s, p) => s + p.valor, 0) };
  });
  const lupa = dadosLupa(), listas = await listasDasCamaras();
  const doAno = lupa?.anos.find((x) => x.ano === a.ano);
  const porDivisao = dados.anos.filter((x) => x.ano <= a.ano).flatMap((x) => { const v = x.cpv ?? lupa?.anos.find((y) => y.ano === x.ano)?.cpv; return v ? [{ ano: x.ano, valores: v }] : []; });
  const maxEnt = Math.max(...a.entidades.map((e) => e.valor), 1);
  const maxEmp = Math.max(...a.empresas.map((e) => e.valor), 1);
  // Câmaras municipais, ligadas à página de cada concelho
  const linhas: LinhaMunicipio[] = a.municipios.map((m) => {
    const c = encontrarConcelho(m, concelhos);
    return { nome: c?.nome ?? m.nome.replace(/(^|\s)\p{L}/gu, (l) => l.toUpperCase()), slug: c?.slug ?? null, zona: c ? zonaDoConcelho(c) : "", n: m.n, valor: m.valor, ajuste: pct(m.ajuste_valor, m.valor) };
  });
  const totalCamaras = a.municipios.reduce((s, m) => s + m.valor, 0);
  return (
    <div className="pagina-parlamento pagina-contratos">
      <div className="caminho-linha">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
          {a.ano !== ultimo && (<><span aria-hidden="true">/</span><Link href="/contratos">Contratos públicos</Link></>)}
        </nav>
        {cartao && <PartilharPagina cartao={cartao} />}
      </div>
      <header className="tema-cabeca parlamento-cabeca">
        <IconeTema tema="contratos" tamanho={72} classe="tema-icone" />
        <h1>Contratos públicos<span className="sr-only"> em {a.ano}</span></h1>
        <p className="tema-resumo">
          Contratos do Estado, das câmaras e das outras entidades públicas, por tipo de procedimento e empresa, desde {dados.anos[0].ano}.
        </p>
        <p className="parlamento-nota">
          {a.ate
            ? <>Contratos assinados em {a.ano} e publicados no Portal BASE até {dataLonga(a.ate)}. Muitos só são publicados semanas depois da assinatura, por isso o total do ano ainda pode aumentar. Valores sem IVA, como as entidades os registam.</>
            : <>Contratos assinados em {a.ano}. Valores sem IVA, como as entidades os registam. Dados do IMPIC, lidos a {dataHora(dados.atualizado)}.</>}
        </p>
      </header>

      <AnoEmGrande dados={dados} a={a} camaras={totalCamaras} />
      <PortasContratos />

      <section className="parlamento-seccao" aria-labelledby="ct-procedimentos">
        <TituloSeccao id="ct-procedimentos">
          Tipo de procedimento
          <Info sobre="os procedimentos"><Ler>Cada azulejo representa um em cada cem euros contratados. A cor indica como foi escolhida a empresa: por concurso, aberto a qualquer empresa, ou por convite.</Ler>No concurso, qualquer empresa pode apresentar proposta; no ajuste direto e na consulta prévia, a entidade convida uma ou
            algumas. O ajuste direto é legal abaixo de certos valores ou em casos previstos na lei, como a urgência ou a existência de uma só empresa capaz de prestar o serviço.
          </Info>
        </TituloSeccao>
        <div className="ct-cem">
          <p>Em cada 100 € contratados, {pct(grupos.find((g) => g.chave === "aberta")?.valor ?? 0, a.valor).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 })} passaram por concurso. Cada azulejo é 1 €.</p>
          <Mosaico
            partes={grupos.map((g, i) => ({ id: g.chave, nome: g.nome, valor: (g.valor / a.valor) * 100, cor: CORES_CEM[i] ?? "cinza", dica: `${g.nome}: ${pctTxt(g.valor, a.valor)} do valor, em ${n(g.n)} contratos` }))}
            peca={1} linhas={5} linhasTelemovel={10} rotulo={`Em cada 100 euros: ${grupos.map((g) => `${g.nome} ${pctTxt(g.valor, a.valor)}`).join(", ")}`}
          />
          <ul className="ct-cem-legenda">
            {grupos.filter((g) => g.valor > 0).map((g, i) => <li key={g.chave}><i style={{ background: `var(--mz-${CORES_CEM[i] ?? "cinza"})` }} /><b>{pctTxt(g.valor, a.valor)}</b><span>{g.nome}</span><small>{g.nota}; {n(g.n)} contratos</small></li>)}
          </ul>
        </div>
        <table className="ct-tabela">
          <thead><tr><th scope="col">Procedimento</th><th scope="col">Contratos</th><th scope="col">Valor</th></tr></thead>
          <tbody>
            {a.procedimentos.filter((p) => p.n >= 10).map((p) => (
              <tr key={p.nome}><th scope="row">{p.nome}</th><td>{n(p.n)}</td><td>{euros(p.valor)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="parlamento-seccao" aria-labelledby="ct-tipos">
        <TituloSeccao id="ct-tipos">
          Bens, serviços e obras contratados
          <Info sobre="os tipos de compra"><Ler>Cada retângulo é um tipo de compra e o seu tamanho é proporcional ao valor contratado. A percentagem é o peso no total do ano. Escolha «Número» para ver a quantidade de contratos.</Ler>Cada contrato tem um código do vocabulário comum da contratação pública (CPV), igual em toda a União Europeia. Os contratos estão agrupados pelas 45 divisões, com nomes abreviados. Quando um contrato tem vários códigos, conta o primeiro.</Info>
        </TituloSeccao>
        {porDivisao.length > 0 && <ArvoreAnos partes={DIVISOES_COR} anos={porDivisao} rotulo="Contratos pelo que se comprou" max={24} />}
        <p className="parlamento-nota">{a.tipos.filter((t) => t.n >= 10).slice(0, 4).map((t, i) => <span key={t.nome}>{i > 0 ? "; " : "Pelo tipo de contrato, os maiores são: "}{t.nome.toLowerCase()}, {porExtenso(eurosCurto(t.valor))}</span>)}. Fonte: IMPIC, Portal BASE.</p>
      </section>

      {doAno && doAno.fluxos.length > 2 && (
        <section className="parlamento-seccao" aria-labelledby="ct-fluxos">
          <TituloSeccao id="ct-fluxos">
            Principais entidades e empresas
            <Info sobre="as fitas"><Ler>À esquerda estão as entidades com mais valor contratado e à direita as empresas a que mais contrataram. A largura de cada faixa é proporcional ao valor.</Ler>As oito entidades com mais valor contratado no ano e, em cada uma, as cinco empresas que mais receberam.  Um contrato com vários adjudicatários divide-se em partes iguais.</Info>
          </TituloSeccao>
          <QuemPagaAQuem fluxos={doAno.fluxos} ano={a.ano} />
          <p className="parlamento-nota">{a.ate && lupa?.publicados_ate && lupa.publicados_ate.slice(0, 10) < a.ate && <>Contratos publicados até {dataLonga(lupa.publicados_ate.slice(0, 10))}. </>}Fonte: IMPIC, Portal BASE.</p>
        </section>
      )}

      {a.topo_ate && <p className="parlamento-nota">As duas listas seguintes têm os contratos publicados até {dataLonga(a.topo_ate)}.</p>}
      <div className="ct-duas">
        <section className="parlamento-seccao" aria-labelledby="ct-entidades">
          <TituloSeccao id="ct-entidades" ler={<>Quanto maior o círculo, maior o valor dos contratos. À direita está o valor e por baixo do nome o número de contratos.</>}>Entidades com mais valor contratado</TituloSeccao>
          <ol className="ct-ranking">
            {a.entidades.map((e) => (
              <li key={e.nif ?? e.nome}>
                <span className="ct-ranking-nome">{e.nif && listas.has(e.nif) ? <Link href={listas.get(e.nif)!}>{e.nome}</Link> : e.nome}<small>{n(e.n)} {e.n === 1 ? "contrato" : "contratos"}, {pctTxt(e.ajuste_valor ?? 0, e.valor)} do valor em ajuste direto</small></span>
                <span className="ct-bola" aria-hidden="true"><i style={{ width: `${Math.sqrt(e.valor / maxEnt) * 100}%` }} /></span>
                <span className="ct-ranking-valor">{eurosCurto(e.valor)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="parlamento-seccao" aria-labelledby="ct-empresas">
          <TituloSeccao id="ct-empresas">
            Empresas com mais valor em contratos
            <Info sobre="esta lista"><Ler>Quanto maior o círculo, maior o valor dos contratos. À direita está o valor e por baixo do nome o número de contratos.</Ler>Empresas e outras pessoas coletivas, pelo valor dos contratos ganhos (um contrato com vários adjudicatários divide-se em partes
              iguais). As pessoas singulares não são identificadas: {n(a.outros_adjudicatarios.n)} contratos, {euros(a.outros_adjudicatarios.valor)}.
              {a.de_outro_pais && a.de_outro_pais.n > 0 ? <> Também não são identificados os fornecedores de outros países quando o nome registado não permite confirmar que são empresas: {n(a.de_outro_pais.n)} contratos, {euros(a.de_outro_pais.valor)}.</> : null}
            </Info>
          </TituloSeccao>
          <ol className="ct-ranking">
            {a.empresas.map((e) => (
              <li key={e.nif ?? e.nome}>
                <span className="ct-ranking-nome">{e.nome}<small>{n(e.n)} {e.n === 1 ? "contrato" : "contratos"}</small></span>
                <span className="ct-bola ct-bola-emp" aria-hidden="true"><i style={{ width: `${Math.sqrt(e.valor / maxEmp) * 100}%` }} /></span>
                <span className="ct-ranking-valor">{eurosCurto(e.valor)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="parlamento-seccao" aria-labelledby="ct-maiores">
        <TituloSeccao id="ct-maiores">Maiores contratos do ano</TituloSeccao>
        <ol className="ct-maiores">
          {a.maiores.slice(0, 10).map((m) => (
            <li key={m.id}>
              <span className="ct-maior-valor">{euros(m.valor)}</span>
              <span className="ct-maior-texto">
                <a href={urlContrato(m.id)} rel="noopener">{m.objeto || "Sem descrição"}</a>
                <small>
                  {m.entidade}
                  {m.adjudicatarios.length > 0 && <> → {m.adjudicatarios.join(", ")}</>}
                  {m.outros_adjudicatarios ? <> {m.adjudicatarios.length ? "e" : "→"} {m.outros_adjudicatarios === 1 ? "uma pessoa singular" : `${m.outros_adjudicatarios} pessoas singulares`}</> : null}
                  {m.de_outro_pais ? <> {m.adjudicatarios.length || m.outros_adjudicatarios ? "e" : "→"} {m.de_outro_pais === 1 ? "um fornecedor de outro país" : `${m.de_outro_pais} fornecedores de outros países`}</> : null}
                  {/* «…, S.A.» já acaba em ponto */}
                  {!m.outros_adjudicatarios && !m.de_outro_pais && (m.adjudicatarios.at(-1) ?? m.entidade).endsWith(".") ? " " : ". "}{m.procedimento}{m.data ? `, ${dataCurta(m.data)}` : ""}.
                </small>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="parlamento-seccao" aria-labelledby="ct-camaras">
        <TituloSeccao id="ct-camaras">
          Câmaras municipais
          <Info sobre="as câmaras"><Ler>Cada barra é uma câmara e o comprimento é o valor dos contratos. A última coluna é a parte por ajuste direto. Pode ordenar por outra medida ou procurar um concelho.</Ler>Os contratos em que a entidade que contrata é o município. Não incluem as empresas municipais, os serviços municipalizados e
            as freguesias, que registam os seus contratos em nome próprio. O nome de cada câmara abre a lista dos contratos dela.
          </Info>
        </TituloSeccao>
        <TabelaMunicipios linhas={linhas} />
      </section>

      <p className="parlamento-fonte">
        <IconeTema tema="fontes" tamanho={18} />
        <span>
          Fonte: <a href={dados.url} rel="noopener">IMPIC, Portal BASE, contratos públicos em dados.gov.pt</a> (domínio público). Cada
          contrato tem a sua página no <a href="https://www.base.gov.pt/" rel="noopener">Portal BASE</a>.
        </span>
      </p>
    </div>
  );
}
