import { AvisoParagem } from "@/components/parlamento/AvisoParagem";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { Rosto } from "@/components/Rosto";
import { VotoIcone } from "@/components/parlamento/comum";
import { MESES } from "@/lib/calendario";
import { dadosPresidencia, dadosPresidente, dias, eleitos, PRAZO_PROMULGACAO, PRESIDENTES, presidenteEm, type Decreto } from "@/lib/presidente";
import { dataHora } from "@/lib/periodos";

import "../parlamento/parlamento.css";
import "./presidente.css";

import { cartaoPresidente } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Presidente da República: promulgações e vetos",
  description: "O que o Presidente da República decidiu sobre cada decreto da Assembleia da República nesta legislatura: promulgações, vetos, decretos à espera de decisão e quanto tempo demora cada decisão.",
  alternates: { canonical: "/presidente" },
};

const n = (x: number) => x.toLocaleString("pt-PT").replace(/\s/g, "\u202f");
const pct = (x: number) => `${x.toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}\u00a0%`;
const dataExtensa = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
};
const dataCurta = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1].slice(0, 3)}. ${a}`;
};
const nomeDecreto = (d: Decreto, leg: string) => `Decreto n.º ${d.numero}/${leg}`;
const mediana = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
};

/** Um quadrado por decreto: a cor diz a decisão (com o visto ou a cruz no texto ao lado). */
function Quadrados({ lista }: { lista: Decreto[] }) {
  return (
    <span className="pr-quadrados" aria-hidden="true">
      {lista.map((d) => <i key={d.numero} data-sentido={d.decisao === "veto" ? "contra" : "favor"} />)}
    </span>
  );
}

/** Os dias entre o envio a Belém e a decisão: um ponto por decreto, os do mesmo dia empilhados. */
function TempoDeDecisao({ pontos }: { pontos: { numero: number; dias: number; presidente: string; veto: boolean; titulo: string }[] }) {
  const W = 760, ESQ = 8, DIR = 16, RAIO = 4.2, PASSO = 9.6;
  const maxDias = Math.max(PRAZO_PROMULGACAO + 10, ...pontos.map((p) => p.dias)) + 1;
  const x = (d: number) => ESQ + (d / maxDias) * (W - ESQ - DIR);
  const linhas = PRESIDENTES.filter((p) => pontos.some((q) => q.presidente === p.nome)).map((p) => {
    const meus = pontos.filter((q) => q.presidente === p.nome).sort((a, b) => a.dias - b.dias || a.numero - b.numero);
    const pilha = new Map<number, number>();
    const pos = meus.map((q) => {
      const k = pilha.get(q.dias) ?? 0;
      pilha.set(q.dias, k + 1);
      return { ...q, k };
    });
    return { nome: p.nome, pos, altura: Math.max(...pilha.values(), 1) * PASSO + 48, med: mediana(meus.map((q) => q.dias)) };
  });
  const H = linhas.reduce((s, l) => s + l.altura, 0) + 30;
  let y0 = 0;
  return (
    <figure className="pr-tempo">
      <div className="pr-tempo-rolar" tabIndex={0} role="region" aria-label="Cronologia (desliza na horizontal)">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Dias entre o envio do decreto ao Presidente e a decisão. ${linhas.map((l) => `${l.nome}: metade das decisões em ${n(l.med)} dias ou menos`).join(". ")}.`}>
        <line x1={x(PRAZO_PROMULGACAO)} x2={x(PRAZO_PROMULGACAO)} y1={0} y2={H - 26} className="pr-prazo" />
        <text x={x(PRAZO_PROMULGACAO) + 6} y={12} className="pr-prazo-texto">prazo da Constituição: {PRAZO_PROMULGACAO} dias</text>
        {linhas.map((l) => {
          const base = y0 + l.altura - 14;
          const g = (
            <g key={l.nome}>
              <text x={ESQ} y={y0 + 20} className="pr-linha-nome">{l.nome}</text>
              <line x1={ESQ} x2={W - DIR} y1={base + RAIO + 3} y2={base + RAIO + 3} className="pr-eixo" />
              {l.pos.map((p) => (
                <circle key={p.numero} cx={x(p.dias)} cy={base - p.k * PASSO} r={RAIO} data-veto={p.veto ? "" : undefined} data-atual={l.nome === PRESIDENTES[PRESIDENTES.length - 1].nome ? "" : undefined}>
                  <title>{`Decreto n.º ${p.numero}: ${p.dias} ${p.dias === 1 ? "dia" : "dias"}${p.veto ? " (veto)" : ""}. ${p.titulo}`}</title>
                </circle>
              ))}
            </g>
          );
          y0 += l.altura;
          return g;
        })}
        {[0, 5, 10, 15, 20, 25, 30, 35, 40].filter((d) => d <= maxDias).map((d) => (
          <text key={d} x={x(d)} y={H - 8} className="pr-escala" textAnchor="middle">{d}</text>
        ))}
      </svg>
      </div>
      <figcaption className="pr-tempo-legenda">
        Dias entre o envio do decreto para promulgação e a decisão. Um ponto por decreto; <span className="pr-ponto-veto" aria-hidden="true" /> os vetos.
        {linhas.map((l) => <span key={l.nome}> {l.nome.split(" ").slice(-1)[0]}: metade das decisões em {n(l.med)} {l.med === 1 ? "dia" : "dias"} ou menos.</span>)}
      </figcaption>
    </figure>
  );
}

export default function PaginaPresidente() {
  const d = dadosPresidente();
  if (!d) notFound();
  const leg = d.legislatura;
  const hoje = d.atualizado.slice(0, 10);
  const cartao = cartaoPresidente();
  const atual = PRESIDENTES[PRESIDENTES.length - 1];
  const eleicoes = eleitos();
  const eleicaoAtual = [...eleicoes].reverse().find((e) => e.nome === atual.nome);
  const decididos = d.decretos.filter((x) => x.decisao);
  const promulgados = decididos.filter((x) => x.decisao === "promulgacao");
  const vetos = decididos.filter((x) => x.decisao === "veto").sort((a, b) => (b.data ?? "").localeCompare(a.data ?? ""));
  const pendentes = d.decretos.filter((x) => x.envio && !x.decisao).sort((a, b) => (a.envio ?? "").localeCompare(b.envio ?? ""));
  const recebidos = decididos.length + pendentes.length;
  const porPresidente = PRESIDENTES.map((p) => ({
    ...p,
    lista: decididos.filter((x) => x.data && presidenteEm(x.data) === p.nome).sort((a, b) => (a.data ?? "").localeCompare(b.data ?? "")),
  })).filter((p) => p.lista.length);
  const semData = promulgados.filter((x) => !x.data).length;
  const pontos = decididos
    .filter((x) => x.envio && x.data)
    .map((x) => ({ numero: x.numero, dias: dias(x.envio!, x.data!), presidente: presidenteEm(x.data!), veto: x.decisao === "veto", titulo: x.titulo }))
    .filter((p) => p.dias >= 0);
  const ultimas = [...decididos].filter((x) => x.data).sort((a, b) => (b.data ?? "").localeCompare(a.data ?? "") || b.numero - a.numero).slice(0, 12);
  const porNumero = new Map(d.decretos.map((x) => [x.numero, x]));
  const maxPct = 100;
  const gov = dadosPresidencia();
  const govProm = gov?.anuncios.filter((a) => a.decisao === "promulgacao").reduce((s, a) => s + a.diplomas.length, 0) ?? 0;
  const govVet = gov?.anuncios.filter((a) => a.decisao === "veto").reduce((s, a) => s + a.diplomas.length, 0) ?? 0;

  return (
    <Pagina>
      <div className="pagina-parlamento pagina-presidente">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="presidente" tamanho={72} classe="tema-icone" />
          <h1>Presidente da República</h1>
          <p className="tema-resumo">
            O que o Presidente decidiu sobre cada lei aprovada pela Assembleia da República na {leg} Legislatura, e sobre os diplomas do
            Governo: promulgações, vetos e os decretos que esperam decisão.
          </p>
          <p className="parlamento-nota">Dados abertos da Assembleia da República, atualizados a {dataHora(d.atualizado)}.</p>
        </header>
        <AvisoParagem partes={["decretos"]} />

        <section className="pr-topo" aria-label="O Presidente em funções">
          <div className="governo-pm pr-atual-caixa">
          <Rosto nome={atual.nome} tamanho={112} classe="pr-foto" />
          <div className="pr-atual">
            <span className="governo-cargo">Presidente da República</span>
            <b>{atual.nome}</b>
            <span className="governo-nome">
              Em funções desde <time dateTime={atual.inicio}>{dataExtensa(atual.inicio)}</time>
              {eleicaoAtual && (
                <>
                  . Eleito{eleicaoAtual.segunda ? " na segunda volta" : ""} a <time dateTime={eleicaoAtual.data}>{dataExtensa(eleicaoAtual.data)}</time>, com{" "}
                  {pct(eleicaoAtual.pct)} dos votos válidos (<Link href="/eleicoes/presidenciais">presidenciais</Link>).
                </>
              )}
            </span>
          </div>
          </div>
          <dl className="governo-numeros pr-numeros">
            <div>
              <dt>Decretos recebidos</dt>
              <dd>{n(recebidos)}</dd>
              <dd className="numero-nota">desde o início da legislatura</dd>
            </div>
            <div>
              <dt>Promulgados</dt>
              <dd className="pr-cor-favor">{n(promulgados.length)}</dd>
              <dd className="numero-nota">passaram a lei</dd>
            </div>
            <div>
              <dt>Vetos</dt>
              <dd className="pr-cor-contra">{n(vetos.length)}</dd>
              <dd className="numero-nota">{n(vetos.filter((v) => v.tribunal_constitucional).length)} depois de acórdão do Tribunal Constitucional</dd>
            </div>
            <div>
              <dt>À espera de decisão</dt>
              <dd>{n(pendentes.length)}</dd>
              <dd className="numero-nota">já enviados para Belém</dd>
            </div>
          </dl>
        </section>

        <section className="parlamento-seccao" aria-labelledby="pr-quem">
          <TituloSeccao id="pr-quem">
            As decisões de cada Presidente
            <Info sobre="as decisões"><Ler>Cada quadradinho é um decreto que chegou ao Presidente: verde se o promulgou, vermelho se o vetou.</Ler>São os decretos da Assembleia da República enviados para promulgação nesta legislatura, com a decisão e a data que a
              Assembleia regista. Os decretos do Governo (decretos-lei), que o Presidente também promulga ou veta, não estão nos dados
              abertos da Assembleia.
              {semData > 0 && <> {n(semData)} {semData === 1 ? "decreto foi publicado como lei sem que a Assembleia tenha registado" : "decretos foram publicados como lei sem que a Assembleia tenha registado"} a data da promulgação: contam como promulgados, mas não aqui.</>}
            </Info>
          </TituloSeccao>
          <ul className="pr-presidentes">
            {porPresidente.map((p) => {
              const prom = p.lista.filter((x) => x.decisao === "promulgacao").length;
              const vet = p.lista.length - prom;
              return (
                <li key={p.nome}>
                  <span className="pr-presidente-nome">
                    <b>{p.nome}</b>
                    <small>{p.fim ? <>até <time dateTime={p.fim}>{dataExtensa(p.fim)}</time></> : <>desde <time dateTime={p.inicio}>{dataExtensa(p.inicio)}</time></>}</small>
                  </span>
                  <Quadrados lista={p.lista} />
                  <span className="pr-presidente-contas">
                    <VotoIcone sentido="favor" tamanho={16} /> <b>{n(prom)}</b> {prom === 1 ? "promulgação" : "promulgações"}
                    <VotoIcone sentido="contra" tamanho={16} /> <b>{n(vet)}</b> {vet === 1 ? "veto" : "vetos"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {pendentes.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="pr-espera">
            <TituloSeccao id="pr-espera" ler={<>Cada linha é um decreto que o Parlamento enviou ao Presidente. A barra enche‑se à medida que passam os dias do prazo que a Constituição dá para decidir.</>}>À espera de decisão</TituloSeccao>
            <ul className="pr-pendentes">
              {pendentes.map((x) => {
                const passados = dias(x.envio!, hoje);
                return (
                  <li key={x.numero}>
                    <span className="pr-pendente-texto">
                      <span className="pr-decreto">{nomeDecreto(x, leg)}</span>
                      {x.url ? <a href={x.url} rel="noopener">{x.titulo}</a> : <span>{x.titulo}</span>}
                    </span>
                    <span className="pr-relogio">
                      <span className="pr-barra" aria-hidden="true">
                        <span style={{ width: `${Math.min(passados / PRAZO_PROMULGACAO, 1) * 100}%` }} data-passou={passados > PRAZO_PROMULGACAO ? "" : undefined} />
                      </span>
                      <small>
                        Enviado a <time dateTime={x.envio!}>{dataCurta(x.envio!)}</time>: {n(passados)} {passados === 1 ? "dia" : "dias"} de {PRAZO_PROMULGACAO}
                      </small>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="parlamento-nota">
              A Constituição dá ao Presidente {PRAZO_PROMULGACAO} dias para promulgar ou vetar um decreto da Assembleia (artigo 136.º); o
              prazo muda quando o decreto vai ao Tribunal Constitucional. Os dias contam até à última atualização dos dados.
            </p>
          </section>
        )}

        {pontos.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="pr-tempo">
            <TituloSeccao id="pr-tempo" ler={<>Cada ponto é uma decisão e está no número de dias que demorou: quanto mais à direita, mais tempo. Os que só têm contorno, a vermelho, são vetos. O tracejado é o prazo da Constituição.</>}>Quanto tempo demorou cada decisão</TituloSeccao>
            <TempoDeDecisao pontos={pontos} />
          </section>
        )}

        {vetos.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="pr-vetos">
            <TituloSeccao id="pr-vetos">Os vetos</TituloSeccao>
            <ul className="pr-vetos">
              {vetos.map((v) => {
                const nova = v.nova_versao ? porNumero.get(v.nova_versao) : undefined;
                return (
                  <li key={v.numero}>
                    <VotoIcone sentido="contra" tamanho={22} />
                    <span className="pr-veto-texto">
                      <span className="pr-decreto">{nomeDecreto(v, leg)}, <time dateTime={v.data!}>{dataExtensa(v.data!)}</time></span>
                      {v.url ? <a href={v.url} rel="noopener">{v.titulo}</a> : <b>{v.titulo}</b>}
                      <small>
                        {v.tribunal_constitucional ? "Veto depois de o Tribunal Constitucional se pronunciar pela inconstitucionalidade" : "Veto político"}, de {presidenteEm(v.data!)}.
                        {nova && (
                          <> A Assembleia aprovou uma nova versão ({nomeDecreto(nova, leg)}){nova.decisao === "promulgacao" && nova.data ? <>, promulgada a <time dateTime={nova.data}>{dataExtensa(nova.data)}</time></> : nova.decisao === "veto" ? ", também vetada" : ""}.</>
                        )}
                      </small>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="pr-ultimas">
          <TituloSeccao id="pr-ultimas">As últimas decisões</TituloSeccao>
          <ol className="pr-ultimas">
            {ultimas.map((x) => (
              <li key={x.numero}>
                <time dateTime={x.data!}>{dataCurta(x.data!)}</time>
                <VotoIcone sentido={x.decisao === "veto" ? "contra" : "favor"} tamanho={16} />
                <span className="pr-ultima-texto">
                  {x.url ? <a href={x.url} rel="noopener">{x.titulo}</a> : <span>{x.titulo}</span>}
                  <small>
                    {nomeDecreto(x, leg)}
                    {x.decisao === "veto" ? ", vetado" : x.lei ? <>, publicado como {x.lei.url ? <a href={x.lei.url} rel="noopener">{x.lei.nome}</a> : x.lei.nome}</> : ", promulgado"}
                  </small>
                </span>
              </li>
            ))}
          </ol>
        </section>

        {gov && (
          <section className="parlamento-seccao" aria-labelledby="pr-governo">
            <TituloSeccao id="pr-governo">
              Os diplomas do Governo
              <Info sobre="os diplomas do Governo">
                Os decretos-leis e os outros diplomas do Governo também precisam da promulgação do Presidente, mas não estão nos dados abertos
                da Assembleia. Vêm dos anúncios que a Presidência publica na secção Atividade Legislativa do seu sítio. O Lusómetro guarda
                esses anúncios desde {dataExtensa(gov.desde)}, e a lista cresce a cada recolha.
              </Info>
            </TituloSeccao>
            <p className="perfil-total">
              Desde <time dateTime={gov.desde}>{dataExtensa(gov.desde)}</time>, a Presidência anunciou <b>{n(govProm)}</b>{" "}
              {govProm === 1 ? "diploma do Governo promulgado" : "diplomas do Governo promulgados"}
              {govVet > 0 ? <> e <b>{n(govVet)}</b> {govVet === 1 ? "vetado" : "vetados"}</> : <> e nenhum veto</>}.
            </p>
            <ol className="pr-gov">
              {gov.anuncios.slice(0, 20).map((a) => (
                <li key={a.url}>
                  <time dateTime={a.data}>{dataCurta(a.data)}</time>
                  <VotoIcone sentido={a.decisao === "veto" ? "contra" : "favor"} tamanho={16} />
                  <span className="pr-gov-texto">
                    <span className="pr-decreto">
                      {a.decisao === "veto" ? "Vetado" : a.diplomas.length > 1 ? `Promulgados${a.tipo ? ` como ${a.tipo === "Decreto-Lei" ? "decretos-leis" : a.tipo.toLowerCase()}` : ""}` : `Promulgado${a.tipo ? ` como ${a.tipo.toLowerCase()}` : ""}`}
                      {" "}(<a href={a.url} rel="noopener">anúncio da Presidência</a>)
                    </span>
                    <ul>{a.diplomas.map((d) => <li key={d}>{d}</li>)}</ul>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {eleicoes.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="pr-eleitos">
            <TituloSeccao id="pr-eleitos" ler={<>Cada barra é uma eleição e o comprimento é a percentagem de votos de quem ganhou, na volta que decidiu. A azul está quem é Presidente agora.</>}>Os Presidentes eleitos desde {eleicoes[0].ano}</TituloSeccao>
            <ol className="pr-eleitos">
              {eleicoes.map((e) => (
                <li key={e.ano} data-atual={e.nome === atual.nome ? "" : undefined}>
                  <span className="pr-eleito-ano">{e.ano}</span>
                  <span className="pr-eleito-nome">{e.nome}{e.segunda && <small> segunda volta</small>}</span>
                  <span className="pr-eleito-barra" aria-hidden="true"><span style={{ width: `${(e.pct / maxPct) * 100}%` }} /></span>
                  <span className="pr-eleito-pct">{pct(e.pct)}</span>
                </li>
              ))}
            </ol>
            <p className="parlamento-nota">Percentagem dos votos válidos (sem brancos nem nulos) na volta que decidiu a eleição. Resultados completos nas <Link href="/eleicoes/presidenciais">eleições presidenciais</Link>.</p>
          </section>
        )}

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fontes: <a href={d.url} rel="noopener">Assembleia da República, dados abertos</a> (diplomas aprovados e iniciativas),{" "}
            <a href="https://www.presidencia.pt/atualidade/atividade-legislativa" rel="noopener">Presidência da República</a> (diplomas do
            Governo) e Ministério da Administração Interna (resultados das presidenciais). Fotografia do Presidente: <a href="https://www.presidencia.pt/" rel="noopener">Presidência da República</a>. Ver também o <Link href="/parlamento">Parlamento</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
