import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Simbolos } from "@/components/eleicoes/Pecas";
import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { anosComPagina, dadosDoAno, type EleicaoDoAno, type LadoALado, type Podio, type Recorde } from "@/lib/ano";
import { MESES } from "@/lib/calendario";
import { numero, partesDoValor } from "@/lib/formato";
import { NOME_TEMA } from "@/lib/temas";

import "@/components/eleicoes/eleicoes.css";
import "../ano.css";

import { cartaoAno } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
type Params = { params: Promise<{ ano: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return anosComPagina().map((a) => ({ ano: String(a) }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { ano } = await params;
  return {
    title: `${ano} em números`,
    description: `O ano de ${ano} em Portugal nos dados oficiais: principais indicadores comparados com os de ${Number(ano) - 1}, valores máximos e mínimos, posição de Portugal na União Europeia, eleições e Parlamento.`,
    alternates: { canonical: `/ano/${ano}` },
  };
}

const n0 = (v: number) => numero(v, 0);
function valor(v: number, unidade: string, casas: number): { numero: string; sufixo: string } {
  return partesDoValor(v, unidade, casas);
}
function dataCurtaAno(d: string): string {
  const [, m, dia] = d.split("-").map(Number);
  return `${dia} de ${MESES[m - 1]}`;
}

// ---------------------------------------------------------------------------------------------------

const ROTULOS_MES = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const ROTULOS_TRIM = ["1.º T", "2.º T", "3.º T", "4.º T"];

function GraficoLadoALado({ l, ano }: { l: LadoALado; ano: number }) {
  const w = 300, h = 110, topo = 10, base = 82, esq = 6, dir = 6;
  const todos = [...l.ano, ...l.anterior].filter((v): v is number => v !== null);
  let lo = Math.min(...todos), hi = Math.max(...todos);
  if (hi === lo) { lo -= 1; hi += 1; }
  const folga = (hi - lo) * 0.12;
  lo -= folga; hi += folga;
  const n = l.ano.length;
  const x = (k: number) => esq + ((w - esq - dir) * (k + 0.5)) / n;
  const y = (v: number) => base - ((v - lo) / (hi - lo)) * (base - topo);
  const caminho = (vs: (number | null)[]) => {
    let d = "";
    let aberto = false;
    vs.forEach((v, k) => {
      if (v === null) { aberto = false; return; }
      d += `${aberto ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`;
      aberto = true;
    });
    return d;
  };
  const zero = lo < 0 && hi > 0 ? y(0) : null;
  const rotulos = n === 12 ? ROTULOS_MES : ROTULOS_TRIM;
  return (
    <svg className="an-grafico" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${l.nome}: ${ano - 1} e ${ano}, ${n === 12 ? "por mês" : "trimestre a trimestre"}`}>
      {zero !== null && <line x1={esq} x2={w - dir} y1={zero} y2={zero} className="an-grafico-zero" />}
      <line x1={esq} x2={w - dir} y1={base + 6} y2={base + 6} className="an-grafico-eixo" />
      {rotulos.map((r, k) => (
        <text key={k} x={x(k)} y={h - 4} className="an-grafico-rotulo" data-atual={k === l.ultimo ? "" : undefined}>{r}</text>
      ))}
      <path d={caminho(l.anterior)} className="an-linha-antes" />
      <path d={caminho(l.ano)} className="an-linha-ano" />
      {l.ano.map((v, k) => v !== null && <circle key={k} cx={x(k)} cy={y(v)} r={k === l.ultimo ? 4.2 : 2.2} className={k === l.ultimo ? "an-ponto-ultimo" : "an-ponto"} />)}
      {l.anterior[l.ultimo] !== null && <circle cx={x(l.ultimo)} cy={y(l.anterior[l.ultimo] as number)} r={3} className="an-ponto-antes" />}
    </svg>
  );
}

function CartaoLadoALado({ l, ano }: { l: LadoALado; ano: number }) {
  const atual = valor(l.ano[l.ultimo] as number, l.unidade, l.casas);
  const antes = valor(l.anterior[l.ultimo] as number, l.unidade, l.casas);
  return (
    <li>
      <Link href={`/indicadores/${l.slug}`} className="an-cartao">
        <span className="an-cartao-tema"><IconeTema tema={l.tema} tamanho={16} />{NOME_TEMA[l.tema]}</span>
        <span className="an-cartao-nome">{l.nome}</span>
        <span className="an-cartao-atual">
          <span><strong>{atual.numero}</strong>{atual.sufixo && <span className="an-sufixo">{atual.sufixo}</span>}</span>
          <span className="an-quando">{l.periodo.replace(/^./, (c) => c.toUpperCase())}{l.provisorio ? " (provisório)" : ""}</span>
        </span>
        <span className="an-cartao-antes">
          {l.quandoAnterior.charAt(0).toUpperCase() + l.quandoAnterior.slice(1)}: <strong>{antes.numero}{antes.sufixo ? `\u00a0${antes.sufixo}` : ""}</strong>
        </span>
        <GraficoLadoALado l={l} ano={ano} />
      </Link>
    </li>
  );
}

// ---------------------------------------------------------------------------------------------------

const SINAL = {
  maximo: { mais_melhor: "bom", menos_melhor: "mau", neutra: "neutro" },
  minimo: { mais_melhor: "mau", menos_melhor: "bom", neutra: "neutro" },
} as const;
const NOME_SINAL = { bom: "Evolução favorável", mau: "Evolução desfavorável", neutro: "Evolução sem classificação" } as const;

function ListaRecordes({ itens, tipo }: { itens: Recorde[]; tipo: "maximo" | "minimo" }) {
  return (
    <ul className="an-recordes">
      {itens.map((r) => {
        const v = valor(r.valor, r.unidade, r.casas);
        const a = valor(r.antes.valor, r.unidade, r.casas);
        const sinal = (SINAL[tipo] as Record<string, keyof typeof NOME_SINAL>)[r.polaridade] ?? "neutro";
        return (
          <li key={r.slug} className="an-recorde" data-sinal={sinal}>
            <span className="an-recorde-marca" aria-hidden="true">{tipo === "maximo" ? <SetaCima /> : <SetaBaixo />}</span>
            <span className="an-recorde-corpo">
              <Link href={`/indicadores/${r.slug}`} className="an-recorde-nome">{r.nome}</Link>
              <span className="an-recorde-valor"><strong>{v.numero}</strong>{v.sufixo && <> {v.sufixo}</>}<span className="an-quando">, {r.periodo}</span></span>
              <span className="an-recorde-antes">
                Antes: {a.numero}{a.sufixo ? ` ${a.sufixo}` : ""}, {r.antes.periodo}. Série desde {r.desde}.
                <span className="an-sr"> {NOME_SINAL[sinal]}.</span>
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const SetaCima = () => <svg viewBox="0 0 16 16" width={14} height={14}><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" /></svg>;
const SetaBaixo = () => <svg viewBox="0 0 16 16" width={14} height={14}><path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" /></svg>;

function ListaPodio({ itens, tipo }: { itens: Podio[]; tipo: "melhor" | "pior" }) {
  return (
    <ul className="an-podio">
      {itens.map((p) => {
        const v = valor(p.valor, p.unidade, p.casas);
        return (
          <li key={p.slug} data-tipo={tipo}>
            <span className="an-podio-lugar" aria-label={`${p.lugar}.º lugar entre ${p.de} países`}>
              <strong>{p.lugar}.º</strong>
              <span>de {p.de}</span>
            </span>
            <span className="an-podio-corpo">
              <Link href={`/indicadores/${p.slug}#europa`} className="an-recorde-nome">{p.nome}</Link>
              <span className="an-recorde-valor"><strong>{v.numero}</strong>{v.sufixo && <> {v.sufixo}</>}<span className="an-quando">, {p.periodo}</span></span>
              {p.medida && <span className="an-recorde-antes">{p.medida.replace(/^./, (c) => c.toUpperCase())}.</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------------------------------

function CartaoEleicao({ e }: { e: EleicaoDoAno }) {
  const max = Math.max(...e.primeiros.map((c) => c.pct));
  return (
    <li className="an-eleicao">
      <p className="an-eleicao-titulo"><Link href={e.href}>{e.titulo}</Link></p>
      <p className="an-quando">{dataCurtaAno(e.data)}</p>
      <ol className="an-eleicao-lista">
        {e.primeiros.map((c, k) => (
          <li key={c.nome}>
            <span className="an-eleicao-nome">{c.partidos.length > 0 && <Simbolos ids={c.partidos} cores={c.cores} altura={16} soSimbolo />}{c.nome}{c.mandatos > 0 && e.tipo !== "presidenciais" ? <span className="an-quando">, {c.mandatos} mandatos</span> : null}{e.tipo === "presidenciais" && c.mandatos > 0 ? <span className="an-eleito"> Eleito</span> : null}</span>
            <span className="an-eleicao-barra" aria-hidden="true"><span style={{ width: `${(c.pct / max) * 100}%` }} data-primeiro={k === 0 ? "" : undefined} /></span>
            <span className="an-eleicao-pct">{numero(c.pct, 1)}&nbsp;%</span>
          </li>
        ))}
      </ol>
      <p className="an-nota">
        Percentagens {e.sobreValidos ? "dos votos válidos" : "dos votantes"}.{e.participacao !== null && <> Participação: {numero(e.participacao, 1)}&nbsp;%.</>}
      </p>
    </li>
  );
}

// ---------------------------------------------------------------------------------------------------

export default async function AnoEmNumeros({ params }: Params) {
  const { ano: texto } = await params;
  const ano = Number(texto);
  if (!anosComPagina().includes(ano)) notFound();
  const d = dadosDoAno(ano);
  const cartao = cartaoAno(d);
  const outros = anosComPagina().filter((a) => a !== ano);

  return (
    <Pagina>
      <div className="pagina-ano">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>

        <header className="an-cabeca">
          <h1 className="an-h1">
            <span className="an-ano">{ano}</span>{" "}
            <span className="an-h1-texto">em números</span>
          </h1>
          <p className="tema-resumo">O ano de Portugal nos dados oficiais: principais indicadores comparados com os de {ano - 1}, valores que atingiram o máximo ou o mínimo da série, posição de Portugal na União Europeia{d.eleicoes.length ? ", eleições" : ""} e Parlamento.</p>
          <dl className="an-contas">
            <div><dt>Valores oficiais sobre {ano}</dt><dd>{n0(d.valores)}</dd></div>
            <div><dt>Indicadores com valores do ano</dt><dd>{n0(d.indicadores)}</dd></div>
            <div><dt>Fontes oficiais</dt><dd>{n0(d.fontes)}</dd></div>
          </dl>
          {!d.completo && (
            <p className="an-nota-topo">
              Com os valores publicados até {dataCurtaAno(d.ate)} de {d.ate.slice(0, 4)}. Muitos valores de {ano}, sobretudo os anuais, só são publicados em {ano + 1}: a página atualiza-se à medida que as fontes os publicam.
            </p>
          )}
        </header>

        <section className="an-seccao" aria-labelledby="an-lado">
          <div className="an-seccao-cabeca">
            <TituloSeccao id="an-lado" ler={<>Cada quadro é um indicador: a linha cheia é o ano da página e a tracejada é o ano anterior, nos mesmos meses. Quando a linha cheia está acima, o valor é superior ao do ano anterior.</>}>{ano} em comparação com {ano - 1}</TituloSeccao>
            <p className="an-legenda">
              <span><i className="an-chave-ano" aria-hidden="true" />{ano}</span>
              <span><i className="an-chave-antes" aria-hidden="true" />{ano - 1}</span>
              <span className="an-suave">O último valor de {ano} e o do mesmo período de {ano - 1}.</span>
            </p>
          </div>
          <ul className="an-grelha">
            {d.ladoALado.map((l) => <CartaoLadoALado key={l.slug} l={l} ano={ano} />)}
          </ul>
        </section>

        {(d.maximos.length > 0 || d.minimos.length > 0) && (
          <section className="an-seccao" aria-labelledby="an-recordes">
            <div className="an-seccao-cabeca">
              <TituloSeccao id="an-recordes">
                Máximos e mínimos da série
                <Info sobre="os máximos e mínimos da série"><Ler>Cada cartão é um indicador que atingiu este ano o valor mais alto ou mais baixo da série. A seta para cima indica um máximo e para baixo um mínimo; a cor é verde se a evolução é favorável e vermelha se é desfavorável.</Ler>Um valor de {ano} é incluído quando fica acima do mais alto, ou abaixo do mais baixo, de todos os valores anteriores da série, com as
                  casas decimais que o site mostra. São consideradas apenas séries com pelo menos dez anos de valores antes de {ano}. Quando a fonte mudou o
                  método (quebra de série), a comparação usa apenas os valores posteriores à alteração. Nas séries em euros correntes, os máximos refletem
                  também a subida dos preços.
                </Info>
              </TituloSeccao>
              <p className="an-legenda">
                <span><i className="an-chave-bom" aria-hidden="true" />Favorável</span>
                <span><i className="an-chave-mau" aria-hidden="true" />Desfavorável</span>
                <span><i className="an-chave-neutro" aria-hidden="true" />Sem classificação</span>
              </p>
            </div>
            {d.maximos.length > 0 && (
              <>
                <h3 className="an-subtitulo">Acima do valor mais alto da série <span className="an-contagem">{d.maximos.length}</span></h3>
                <ListaRecordes itens={d.maximos} tipo="maximo" />
              </>
            )}
            {d.minimos.length > 0 && (
              <>
                <h3 className="an-subtitulo">Abaixo do valor mais baixo da série <span className="an-contagem">{d.minimos.length}</span></h3>
                <ListaRecordes itens={d.minimos} tipo="minimo" />
              </>
            )}
          </section>
        )}

        {(d.melhores.length > 0 || d.piores.length > 0) && (
          <section className="an-seccao" aria-labelledby="an-europa">
            <div className="an-seccao-cabeca">
              <TituloSeccao id="an-europa">
                Portugal na União Europeia
                <Info sobre="o lugar de Portugal na UE"><Ler>O número no círculo é a posição de Portugal entre os países da União. A verde estão os indicadores em que está entre os três melhores e a vermelho os indicadores em que está entre os três piores.</Ler>Para cada indicador com comparação entre os 27 países da UE, é contado o número de países com um valor melhor do que o de Portugal, no período mais
                  recente com valores ({ano - 1} ou {ano}). São incluídos apenas os indicadores com uma classificação clara de melhor ou pior em que Portugal está entre os três primeiros ou os três últimos. Países com valores iguais têm a mesma posição.
                </Info>
              </TituloSeccao>
              <p className="an-suave">Indicadores em que Portugal está nos três primeiros ou nos três últimos lugares, com os valores mais recentes.</p>
            </div>
            <div className="an-europa">
              {d.melhores.length > 0 && (
                <div>
                  <h3 className="an-subtitulo">Entre os três melhores <span className="an-contagem">{d.melhores.length}</span></h3>
                  <ListaPodio itens={d.melhores} tipo="melhor" />
                </div>
              )}
              {d.piores.length > 0 && (
                <div>
                  <h3 className="an-subtitulo">Entre os três últimos <span className="an-contagem">{d.piores.length}</span></h3>
                  <ListaPodio itens={d.piores} tipo="pior" />
                </div>
              )}
            </div>
            <p className="an-mais"><Link href="/europa">Portugal e os outros países da UE</Link></p>
          </section>
        )}

        {(d.eleicoes.length > 0 || d.parlamento) && (
          <section className="an-seccao" aria-labelledby="an-politica">
            <TituloSeccao id="an-politica" ler={<>Em cada volta, a barra é a percentagem de votos de cada candidato.</>}>Eleições e Parlamento</TituloSeccao>
            <div className={d.eleicoes.length === 1 && d.parlamento ? "an-politica-dois" : undefined}>
            {d.eleicoes.length > 0 && <ul className="an-eleicoes">{d.eleicoes.map((e) => <CartaoEleicao key={`${e.tipo}-${e.data}`} e={e} />)}</ul>}
            {d.parlamento && (
              <div className="an-parlamento">
                <h3 className="an-subtitulo">Na Assembleia da República</h3>
                <dl className="an-contas an-contas-parlamento">
                  <div><dt>Votações em plenário</dt><dd>{n0(d.parlamento.votacoes)}</dd></div>
                  <div><dt>Aprovadas</dt><dd className="an-sim">{n0(d.parlamento.aprovadas)}</dd></div>
                  <div><dt>Rejeitadas</dt><dd className="an-nao">{n0(d.parlamento.rejeitadas)}</dd></div>
                  <div><dt>Por unanimidade</dt><dd>{n0(d.parlamento.unanimes)}</dd></div>
                  <div><dt>Iniciativas que deram entrada</dt><dd>{n0(d.parlamento.entradas)}</dd></div>
                </dl>
                <p className="an-mais"><Link href="/parlamento">Votações e iniciativas</Link></p>
              </div>
            )}
            </div>
          </section>
        )}

        <footer className="an-fim">
          <p>
            Os valores são os que cada fonte publicou e podem ser revistos. Os de {ano} ainda em falta são acrescentados à medida que são publicados.
            {" "}<Link href="/semana">Valores publicados esta semana</Link>{" "}<Link href="/hoje">Hoje</Link>
            {outros.map((a) => <span key={a}>{" "}<Link href={`/ano/${a}`}>{a} em números</Link></span>)}
          </p>
        </footer>
      </div>
    </Pagina>
  );
}
