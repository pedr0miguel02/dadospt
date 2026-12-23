/**
 * Contratos públicos de um ano (Portal BASE): quanto, por que procedimento, quem contrata, quem é
 * contratado, os maiores contratos e as câmaras municipais. Com a evolução desde 2012.
 */
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { TabelaMunicipios, type LinhaMunicipio } from "@/components/contratos/TabelaMunicipios";
import { EvolucaoGrupos } from "@/components/contratos/EvolucaoGrupos";
import { QuemPagaAQuem } from "@/components/contratos/lupa/QuemPagaAQuem";
import { ArvoreAnos } from "@/components/graficos/ArvoreAnos";
import { Mosaico, type CorMosaico } from "@/components/graficos/Mosaico";
import { dadosLupa } from "@/lib/lupa";
import { DIVISOES } from "@/lib/lupaTipos";
import { MESES } from "@/lib/calendario";
import { encontrarConcelho, grupoDoProcedimento, GRUPOS_PROCEDIMENTO, urlContrato, type AnoContratos, type DadosContratos } from "@/lib/contratos";
import { dataHora } from "@/lib/periodos";
import { zonaDoConcelho, type Concelho } from "@/lib/territorio";

import { cartaoContratos } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
/** A cor de cada divisão, por família: obras, saúde, informática, serviços, energia e ambiente, o resto. */
const FAMILIAS: [number, string][] = [[3, "44 45 43 51 71 70 50"], [2, "33 85 38"], [4, "30 48 72 32 64 31"], [1, "79 75 66 80 73 92 98 35"], [5, "09 65 90 41 76 77 14 24"], [6, "34 60 63 15 55 03 16 18 19 22 37 39 42"]];
const DIVISOES_COR = Object.entries(DIVISOES).map(([chave, nome]) => ({ chave, nome, cor: FAMILIAS.find(([, c]) => c.includes(chave))?.[0] ?? 0 }));

const n = (x: number) => x.toLocaleString("pt-PT").replace(/\s/g, "\u202f");
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);
/** As cores dos quatro grupos de procedimentos, pela ordem de GRUPOS_PROCEDIMENTO. */
const CORES_CEM: CorMosaico[] = ["azul", "amarelo", "verde", "cinza"];
const pctTxt = (a: number, b: number) => `${pct(a, b).toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} %`;
const euros = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} mil milhões\u00a0€`;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} milhões\u00a0€`;
  return `${Math.round(v).toLocaleString("pt-PT")}\u00a0€`;
};
const eurosCurto = (v: number) => (v >= 1e9 ? `${(v / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}\u00a0mil\u00a0M€` : `${Math.round(v / 1e6).toLocaleString("pt-PT")}\u00a0M€`);
const dataCurta = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MESES[m - 1].slice(0, 3)}. ${a}`;
};

export function PaginaContratos({ dados, a, concelhos }: { dados: DadosContratos; a: AnoContratos; concelhos: Concelho[] }) {
  const ultimo = dados.anos[dados.anos.length - 1].ano;
  const cartao = cartaoContratos(a.ano === ultimo ? undefined : a.ano);
  const emCurso = a.ano === ultimo && a.ano >= new Date(dados.atualizado).getUTCFullYear();
  const atualizadoFonte = dados.recursos?.[String(a.ano)]?.atualizado ?? null;
  const grupos = GRUPOS_PROCEDIMENTO.map((g) => {
    const ps = a.procedimentos.filter((p) => grupoDoProcedimento(p.nome) === g.chave);
    return { ...g, n: ps.reduce((s, p) => s + p.n, 0), valor: ps.reduce((s, p) => s + p.valor, 0) };
  });
  const lupa = dadosLupa();
  const doAno = lupa?.anos.find((x) => x.ano === a.ano);
  const maxEnt = Math.max(...a.entidades.map((e) => e.valor), 1);
  const maxEmp = Math.max(...a.empresas.map((e) => e.valor), 1);
  // As câmaras municipais, ligadas à página de cada concelho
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
        <h1>Contratos públicos em {a.ano}</h1>
        <p className="tema-resumo">
          Os contratos que o Estado, as autarquias e as outras entidades públicas registaram no Portal BASE: quanto contrataram, por
          que procedimento e com quem.
        </p>
        <p className="oe-anos">
          {[...dados.anos].reverse().map((x) => (
            x.ano === a.ano
              ? <span key={x.ano} aria-current="page">{x.ano}</span>
              : <Link key={x.ano} href={x.ano === ultimo ? "/contratos" : `/contratos/${x.ano}`}>{x.ano}</Link>
          ))}
        </p>
        <p className="parlamento-nota">
          {emCurso && atualizadoFonte ? <>Ano em curso, com os contratos publicados até {dataCurta(atualizadoFonte)}. </> : null}
          Valores sem IVA, como as entidades os registam. Dados do IMPIC, lidos a {dataHora(dados.atualizado)}.
        </p>
      </header>

      <div className="ct-portas" data-sem-imagem="">
      <Link href="/contratos/recentes" className="ct-lupa">
        <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 6h16l9 9v27H12z" /><path d="M27 7v10h9M18 26h13M18 33h9" /></svg>
        <span><b>Acabados de publicar</b>Os contratos dos últimos dias, no país e em cada concelho: o que foi comprado, a quem e por quanto.</span>
      </Link>
      <Link href="/contratos/concursos" className="ct-lupa">
        <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 11h32v30H8zM8 19h32M16 6v9M32 6v9" /><path d="M17 30l5 5 9-10" /></svg>
        <span><b>Concursos abertos</b>O que está agora a concurso: prazos, preço base, critérios, lotes e a ligação às peças.</span>
      </Link>
      <Link href="/contratos/alteracoes" className="ct-lupa">
        <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 38h10V28h10V18h10V8h6" /><path d="M36 14l6-6-6-6" transform="translate(0 0)" /></svg>
        <span><b>Alterações a contratos</b>Os contratos que mudaram de preço ou de prazo depois de assinados, quanto e porquê.</span>
      </Link>
      <Link href="/contratos/lupa" className="ct-lupa">
        <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="20" cy="20" r="13" /><path d="M30 30l12 12" /></svg>
        <span><b>Contratos à lupa</b>Preços encostados ao limite da lei, as mesmas empresas nas mesmas entidades, concursos com um só concorrente. Procure uma câmara, um hospital ou uma empresa.</span>
      </Link>
      <Link href="/contratos/natal" className="ct-lupa ct-natal">
        <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5l9 12h-5l8 10h-6l9 11H9l9-11h-6l8-10h-5zM24 38v6" /></svg>
        <span><b>Quanto custa o Natal</b>As luzes, as festas, os cabazes e os almoços que cada concelho contratou, desde 2012, com um enfeite por contrato.</span>
      </Link>
      </div>

      <dl className="governo-numeros oe-numeros">
        <div><dt>Contratos</dt><dd>{n(a.n)}</dd><dd className="numero-nota">registados no Portal BASE</dd></div>
        <div><dt>Valor</dt><dd>{eurosCurto(a.valor)}</dd><dd className="numero-nota">{euros(a.valor)}, sem IVA</dd></div>
        <div><dt>Ajuste direto</dt><dd>{pctTxt(a.ajuste_n, a.n)}</dd><dd className="numero-nota">dos contratos, e {pctTxt(a.ajuste_valor, a.valor)} do valor</dd></div>
        <div><dt>Câmaras municipais</dt><dd>{eurosCurto(totalCamaras)}</dd><dd className="numero-nota">{pctTxt(totalCamaras, a.valor)} do valor de todos os contratos</dd></div>
      </dl>

      <section className="parlamento-seccao" aria-labelledby="ct-evolucao">
        <TituloSeccao id="ct-evolucao">
          Desde {dados.anos[0].ano}
          <Info sobre="a evolução">
            Cada ano conta os contratos do ficheiro desse ano no dados.gov.pt. O último ano ainda está em curso.
          </Info>
        </TituloSeccao>
        {lupa && <EvolucaoGrupos anos={lupa.anos.map((x) => ({ ano: x.ano, grupos: x.grupos }))} atual={a.ano} />}
        <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
      </section>

      <section className="parlamento-seccao" aria-labelledby="ct-procedimentos">
        <TituloSeccao id="ct-procedimentos">
          Como se contrata
          <Info sobre="os procedimentos">
            No concurso, qualquer empresa pode apresentar proposta; no ajuste direto e na consulta prévia, a entidade convida uma ou
            algumas. O ajuste direto é legal abaixo de certos valores ou em casos previstos na lei, como a urgência ou haver uma só
            empresa capaz de fazer o trabalho.
          </Info>
        </TituloSeccao>
        <div className="ct-cem">
          <p>Em cada 100 € contratados, {pct(grupos.find((g) => g.chave === "aberta")?.valor ?? 0, a.valor).toLocaleString("pt-PT", { maximumFractionDigits: 0 })} passaram por concurso. Cada azulejo é 1 €.</p>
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
          O que se contrata
          <Info sobre="os tipos de compra">Cada contrato leva um código do vocabulário comum da contratação pública (CPV), igual em toda a União Europeia. Aqui juntam-se pelas 45 divisões, com nomes encurtados. Quando um contrato tem vários códigos, conta o primeiro.</Info>
        </TituloSeccao>
        {lupa && <ArvoreAnos partes={DIVISOES_COR} anos={lupa.anos.filter((x) => x.ano <= a.ano).map((x) => ({ ano: x.ano, valores: x.cpv }))} rotulo="Contratos pelo que se comprou" max={24} />}
        <p className="parlamento-nota">{a.tipos.filter((t) => t.n >= 10).slice(0, 4).map((t, i) => <span key={t.nome}>{i > 0 ? "; " : "Pelo tipo de contrato, os maiores são: "}{t.nome.toLowerCase()}, {eurosCurto(t.valor)}</span>)}. Fonte: IMPIC, Portal BASE.</p>
      </section>

      {doAno && doAno.fluxos.length > 2 && (
        <section className="parlamento-seccao" aria-labelledby="ct-fluxos">
          <TituloSeccao id="ct-fluxos">
            Quem contrata quem
            <Info sobre="as fitas">As oito entidades com mais valor contratado no ano e, em cada uma, as cinco empresas que mais receberam. A espessura da fita é o valor. Um contrato com vários adjudicatários divide-se em partes iguais.</Info>
          </TituloSeccao>
          <QuemPagaAQuem fluxos={doAno.fluxos} ano={a.ano} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>
      )}

      <div className="ct-duas">
        <section className="parlamento-seccao" aria-labelledby="ct-entidades">
          <TituloSeccao id="ct-entidades">Quem mais contratou</TituloSeccao>
          <ol className="ct-ranking">
            {a.entidades.map((e) => (
              <li key={e.nif ?? e.nome}>
                <span className="ct-ranking-nome">{e.nome}<small>{n(e.n)} {e.n === 1 ? "contrato" : "contratos"}, {pctTxt(e.ajuste_valor ?? 0, e.valor)} do valor em ajuste direto</small></span>
                <span className="ct-bola" aria-hidden="true"><i style={{ width: `${Math.sqrt(e.valor / maxEnt) * 100}%` }} /></span>
                <span className="ct-ranking-valor">{eurosCurto(e.valor)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="parlamento-seccao" aria-labelledby="ct-empresas">
          <TituloSeccao id="ct-empresas">
            Quem mais recebeu
            <Info sobre="esta lista">
              Empresas e outras pessoas coletivas, pelo valor dos contratos ganhos (um contrato com vários adjudicatários divide-se em partes
              iguais). As pessoas singulares não aparecem pelo nome: {n(a.outros_adjudicatarios.n)} contratos, {euros(a.outros_adjudicatarios.valor)}.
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
        <TituloSeccao id="ct-maiores">Os maiores contratos do ano</TituloSeccao>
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
                  . {m.procedimento}{m.data ? `, ${dataCurta(m.data)}` : ""}.
                </small>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="parlamento-seccao" aria-labelledby="ct-camaras">
        <TituloSeccao id="ct-camaras">
          As câmaras municipais
          <Info sobre="as câmaras">
            Os contratos em que a entidade que contrata é o município. Ficam de fora as empresas municipais, os serviços municipalizados e
            as freguesias, que registam os seus contratos em nome próprio.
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
