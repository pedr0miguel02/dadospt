/**
 * Contratos públicos de um ano (Portal BASE): quanto, por que procedimento, quem contrata, quem é
 * contratado, os maiores contratos e as câmaras municipais. Com a evolução desde 2012.
 */
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { TabelaMunicipios, type LinhaMunicipio } from "@/components/contratos/TabelaMunicipios";
import { MESES } from "@/lib/calendario";
import { encontrarConcelho, grupoDoProcedimento, GRUPOS_PROCEDIMENTO, urlContrato, type AnoContratos, type DadosContratos } from "@/lib/contratos";
import { dataHora } from "@/lib/periodos";
import type { Concelho } from "@/lib/territorio";

import { cartaoContratos } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
const n = (x: number) => x.toLocaleString("pt-PT").replace(/\s/g, "\u202f");
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);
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

/** Barras por ano: o total e, por dentro, a parte em ajuste direto. */
function Evolucao({ anos, campo, rotulo, atual }: { anos: AnoContratos[]; campo: "valor" | "n"; rotulo: string; atual: number }) {
  const W = 560, H = 190, ESQ = 4, BASE = H - 22;
  const max = Math.max(...anos.map((a) => a[campo]), 1);
  const passo = (W - ESQ) / anos.length;
  const larg = Math.max(6, passo - 6);
  const parte = (a: AnoContratos) => (campo === "valor" ? a.ajuste_valor : a.ajuste_n);
  const fmt = (a: AnoContratos) => (campo === "valor" ? eurosCurto(a.valor) : n(a.n));
  return (
    <figure className="ct-evolucao">
      <figcaption>{rotulo}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${rotulo}, por ano: ${anos.map((a) => `${a.ano}: ${fmt(a)}`).join("; ")}`}>
        {anos.map((a, i) => {
          const x = ESQ + i * passo + (passo - larg) / 2;
          const h = (a[campo] / max) * (BASE - 16);
          const hp = (parte(a) / max) * (BASE - 16);
          return (
            <g key={a.ano} data-atual={a.ano === atual ? "" : undefined}>
              <title>{`${a.ano}: ${fmt(a)}, dos quais ${pctTxt(parte(a), a[campo])} em ajuste direto`}</title>
              <rect x={x} y={BASE - h} width={larg} height={h} rx={2} className="ct-barra-total" />
              <rect x={x} y={BASE - hp} width={larg} height={hp} rx={2} className="ct-barra-ajuste" />
              {(i % 2 === anos.length % 2 || a.ano === atual) && <text x={x + larg / 2} y={H - 6} textAnchor="middle" className="ct-ano">{String(a.ano).slice(2) === String(atual).slice(2) ? a.ano : `’${String(a.ano).slice(2)}`}</text>}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

export function PaginaContratos({ dados, a, concelhos }: { dados: DadosContratos; a: AnoContratos; concelhos: Concelho[] }) {
  const ultimo = dados.anos[dados.anos.length - 1].ano;
  const cartao = cartaoContratos(a.ano === ultimo ? undefined : a.ano);
  const emCurso = a.ano === ultimo && a.ano >= new Date(dados.atualizado).getUTCFullYear();
  const atualizadoFonte = dados.recursos?.[String(a.ano)]?.atualizado ?? null;
  const grupos = GRUPOS_PROCEDIMENTO.map((g) => {
    const ps = a.procedimentos.filter((p) => grupoDoProcedimento(p.nome) === g.chave);
    return { ...g, n: ps.reduce((s, p) => s + p.n, 0), valor: ps.reduce((s, p) => s + p.valor, 0) };
  });
  const maxTipo = Math.max(...a.tipos.map((t) => t.valor), 1);
  const maxEnt = Math.max(...a.entidades.map((e) => e.valor), 1);
  const maxEmp = Math.max(...a.empresas.map((e) => e.valor), 1);
  // As câmaras municipais, ligadas à página de cada concelho
  const linhas: LinhaMunicipio[] = a.municipios.map((m) => {
    const c = encontrarConcelho(m, concelhos);
    return { nome: c?.nome ?? m.nome.replace(/(^|\s)\p{L}/gu, (l) => l.toUpperCase()), slug: c?.slug ?? null, n: m.n, valor: m.valor, ajuste: pct(m.ajuste_valor, m.valor) };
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
            Cada ano conta os contratos do ficheiro desse ano no dados.gov.pt. O último ano ainda está em curso. A parte mais escura de cada
            barra é a dos contratos por ajuste direto.
          </Info>
        </TituloSeccao>
        <div className="ct-evolucoes">
          <Evolucao anos={dados.anos} campo="valor" rotulo="Valor dos contratos" atual={a.ano} />
          <Evolucao anos={dados.anos} campo="n" rotulo="Número de contratos" atual={a.ano} />
        </div>
        <p className="parlamento-nota"><span className="ct-legenda ct-legenda-ajuste" aria-hidden="true" /> ajuste direto <span className="ct-legenda ct-legenda-total" aria-hidden="true" /> outros procedimentos</p>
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
        <div className="ct-grupos" role="list">
          {grupos.filter((g) => g.valor > 0).map((g) => (
            <div key={g.chave} role="listitem" className="ct-grupo" data-grupo={g.chave} style={{ flexGrow: g.valor }}>
              <b>{pctTxt(g.valor, a.valor)}</b>
              <span>{g.nome}</span>
              <small>{g.nota}; {n(g.n)} contratos</small>
            </div>
          ))}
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
        <TituloSeccao id="ct-tipos">O que se contrata</TituloSeccao>
        <ul className="ct-barras">
          {a.tipos.filter((t) => t.n >= 10).map((t) => (
            <li key={t.nome}>
              <span className="ct-barras-nome">{t.nome}</span>
              <span className="ct-barras-barra" aria-hidden="true"><span style={{ width: `${(t.valor / maxTipo) * 100}%` }} /></span>
              <span className="ct-barras-valor">{eurosCurto(t.valor)}<small>{n(t.n)} contratos</small></span>
            </li>
          ))}
        </ul>
      </section>

      <div className="ct-duas">
        <section className="parlamento-seccao" aria-labelledby="ct-entidades">
          <TituloSeccao id="ct-entidades">Quem mais contratou</TituloSeccao>
          <ol className="ct-ranking">
            {a.entidades.map((e) => (
              <li key={e.nif ?? e.nome}>
                <span className="ct-ranking-nome">{e.nome}<small>{n(e.n)} contratos, {pctTxt(e.ajuste_valor ?? 0, e.valor)} do valor em ajuste direto</small></span>
                <span className="ct-ranking-barra" aria-hidden="true"><span style={{ width: `${(e.valor / maxEnt) * 100}%` }} /></span>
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
                <span className="ct-ranking-nome">{e.nome}<small>{n(e.n)} contratos</small></span>
                <span className="ct-ranking-barra" aria-hidden="true"><span style={{ width: `${(e.valor / maxEmp) * 100}%` }} /></span>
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
