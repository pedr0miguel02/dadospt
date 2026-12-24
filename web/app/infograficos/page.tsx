import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { CemPessoas, Contador } from "@/components/infograficos/Animacoes";
import { Cabeca, Fonte, maiuscula } from "@/components/infograficos/Comuns";
import {
  PainelDiplomados, PainelEscola, PainelFilhos, PainelGanho, PainelLer, PainelMigracoes, PainelNascerMorrer, PainelPobreza,
  PainelSalarioMinimo, PainelSexoPorIdade, PainelTurismo, PainelVidaPorSexo,
} from "@/components/infograficos/Novos";
import { Pagina } from "@/components/Pagina";
import { Revelar } from "@/components/Revelar";
import { numero, partesDoValor } from "@/lib/formato";
import { casas, desemprego, divida, esperancaVida, europa, idades, precos, renovaveis } from "@/lib/infograficos";
import { periodoCurto, periodoLongo } from "@/lib/periodos";

import "@/components/graficos/graficos.css";
import "@/components/eleicoes/eleicoes.css";
import "./infograficos.css";
import "./mais.css";
import { Info } from "@/components/Info";

import { cartaoInfograficos } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
import { PainelArdida, PainelBarragens, PainelCarros, PainelCausas, PainelCemEuros, PainelGovernar, PainelLigados, PainelLitro, PainelLuz, PainelMetade, PainelMilBebes, PainelNacionalidades, PainelParlamentos, PainelSairDeCasa, PainelSetores, PainelVotar } from "@/components/infograficos/Mais";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Portugal em infográficos",
  description: "Os números principais de Portugal desenhados a partir dos dados oficiais: população, nascimentos e óbitos, migrações, diferenças entre mulheres e homens, escola, trabalho, salário mínimo, pobreza, preços, casas, turismo, energia, dívida pública e o lugar de Portugal na União Europeia. Atualizam-se sozinhos.",
  alternates: { canonical: "/infograficos" },
};

const pct = (v: number, casas = 1) => `${numero(v, casas)} %`;

export default function Infograficos() {
  const cartao = cartaoInfograficos();
  const id = idades();
  const de = desemprego();
  const pr = precos(10);
  const ca = casas(20);
  const di = divida();
  const re = renovaveis(24);
  const ev = esperancaVida();
  const eu = europa();

  const painelIdades = id && (() => {
          const ult = id.anos[id.anos.length - 1];
          const pri = id.anos[0];
          return (
            <Revelar como="section" className="ig ig-idades" aria-labelledby="i-idades">
              <div className="ig-texto">
                <Cabeca tema="populacao" nomeTema="População" id="i-idades" titulo={`Em cada 100 residentes, ${ult.cem[2]} têm 65 ou mais anos e ${ult.cem[0]} têm menos de 15`} />
                <p className="ig-frase">
                  Em {pri.ano}, eram {pri.cem[2]} com 65 ou mais anos e {pri.cem[0]} com menos de 15. Escolha o ano para ver como a
                  população envelheceu: cada figura é uma pessoa em cada cem residentes.
                </p>
                <p className="ig-fonte">Fonte: {id.fonte}, estimativas da população residente a 31 de dezembro de {ult.ano}. <Link href="/indicadores/envelhecimento">Ver o envelhecimento</Link></p>
              </div>
              <div className="ig-grafico"><CemPessoas anos={id.anos.map((a) => ({ ano: a.ano, cem: a.cem }))} /></div>
            </Revelar>
          );
        })();
  const painelDesemprego = de && (() => {
          const quadros = (v: number) => Array.from({ length: 100 }, (_, k) => {
            const cheio = Math.max(0, Math.min(1, v - k));
            return <span key={k} className="waffle-q" style={{ "--cheio": cheio, "--i": k } as React.CSSProperties} />;
          });
          return (
            <Revelar como="section" className="ig ig-desemprego" aria-labelledby="i-desemprego">
              <div className="ig-texto">
                <Cabeca tema="emprego-e-rendimentos" nomeTema="Trabalho" id="i-desemprego" titulo={`Em cada 100 pessoas ativas, ${numero(de.total.v, 1)} estão desempregadas`} />
                <p className="ig-frase">
                  Pessoas ativas são as que trabalham e as que procuram trabalho.
                  {de.jovens && ` Entre os jovens com menos de 25 anos, são ${numero(de.jovens.v, 1)} em cada 100.`}
                </p>
                <Fonte fonte={de.fonte} periodo={periodoLongo(de.total.p, de.freq)} slug="desemprego" />
              </div>
              <div className="ig-grafico ig-waffles">
                <figure className="waffle" aria-label={`${numero(de.total.v, 1)} em cada 100 pessoas ativas estão desempregadas`}>
                  <div className="waffle-grelha" aria-hidden="true">{quadros(de.total.v)}</div>
                  <figcaption><b><Contador valor={de.total.v} casas={1} /></b> em 100<span className="waffle-rotulo">Todas as idades</span></figcaption>
                </figure>
                {de.jovens && (
                  <figure className="waffle" aria-label={`${numero(de.jovens.v, 1)} em cada 100 jovens ativos estão desempregados`}>
                    <div className="waffle-grelha" aria-hidden="true">{quadros(de.jovens.v)}</div>
                    <figcaption><b><Contador valor={de.jovens.v} casas={1} /></b> em 100<span className="waffle-rotulo">Menos de 25 anos</span></figcaption>
                  </figure>
                )}
              </div>
            </Revelar>
          );
        })();
  const painelPrecos = pr && (() => {
          const max = pr.passos.reduce((a, b) => (b.taxa > a.taxa ? b : a));
          const topo = pr.final;
          const y = (v: number) => ((v - 100) / (topo - 100)) * 100;
          return (
            <Revelar como="section" className="ig ig-precos" aria-labelledby="i-precos">
              <div className="ig-texto">
                <Cabeca tema="economia" nomeTema="Preços" id="i-precos" titulo={`O que custava 100\u00a0€ em ${pr.base} custava ${numero(pr.final, 2)}\u00a0€ em ${pr.ultimo}`} />
                <p className="ig-frase">
                  É a inflação média de cada ano, acumulada, como no simulador do <Link href="/simuladores/inflacao">poder de compra</Link>. O
                  ano em que os preços mais subiram foi {max.ano}, com {pct(max.taxa, 2)}.
                </p>
                <p className="ig-fonte">Fonte: {pr.fonte}, índice de preços no consumidor (taxa de variação média anual). <Link href="/indicadores/inflacao">Ver a inflação</Link></p>
              </div>
              <div className="ig-grafico">
                <div className="etiqueta-preco" aria-hidden="true">
                  <span className="etiqueta"><small>{pr.base}</small><span>100&nbsp;€</span></span>
                  <svg viewBox="0 0 40 16" className="etiqueta-seta"><path d="M2 8h34M30 3l6 5-6 5" /></svg>
                  <span className="etiqueta etiqueta-final"><small>{pr.ultimo}</small><span><Contador valor={pr.final} de={100} casas={2} />&nbsp;€</span></span>
                </div>
                <ol className="escada" aria-label={`Inflação média anual: ${pr.passos.map((s) => `${s.ano}, ${numero(s.taxa, 2)} %`).join("; ")}.`}>
                  {pr.passos.map((s, k) => {
                    const antes = k === 0 ? 100 : pr.passos[k - 1].valor;
                    const baixo = Math.min(antes, s.valor);
                    return (
                      <li key={s.ano} style={{ "--i": k } as React.CSSProperties}>
                        <span className="escada-taxa">{numero(s.taxa, 1)}</span>
                        <span className="escada-coluna">
                          <span className="escada-degrau" data-desce={s.taxa < 0 ? "" : undefined} style={{ bottom: `${y(baixo)}%`, height: `${Math.max(0.8, Math.abs(y(s.valor) - y(antes)))}%` }} />
                        </span>
                        <span className="escada-ano">{String(s.ano).slice(2)}</span>
                      </li>
                    );
                  })}
                </ol>
                <p className="escada-legenda">Inflação média de cada ano, em %. Cada degrau é o que os 100 € de {pr.base} encareceram nesse ano.</p>
              </div>
            </Revelar>
          );
        })();
  const painelCasas = ca && (() => {
          const ult = ca.pontos[ca.pontos.length - 1];
          const max = ca.pontos.reduce((a, b) => (b.v > a.v ? b : a));
          const min = Math.min(0, ...ca.pontos.map((x) => x.v));
          const alto = Math.max(...ca.pontos.map((x) => x.v));
          const esc = (v: number) => (v / (alto - min)) * 100;
          const zero = esc(-min);
          return (
            <Revelar como="section" className="ig ig-casas" aria-labelledby="i-casas">
              <div className="ig-texto">
                <Cabeca tema="habitacao" nomeTema="Habitação" id="i-casas" titulo={ult.v >= 0 ? `As casas estão ${pct(ult.v)} mais caras do que há um ano` : `As casas estão ${pct(-ult.v)} mais baratas do que há um ano`} />
                <p className="ig-frase">
                  No {periodoLongo(ult.p, "trimestral")}, face ao mesmo trimestre do ano anterior.
                  {max.p !== ult.p ? ` Nos últimos cinco anos, a subida mais forte foi de ${pct(max.v)}, no ${periodoLongo(max.p, "trimestral")}.` : " É a subida mais forte dos últimos cinco anos."}
                </p>
                <Fonte fonte={ca.fonte} periodo={periodoLongo(ult.p, "trimestral")} slug="preco-das-casas" />
              </div>
              <div className="ig-grafico">
                <p className="ig-numero"><Contador valor={ult.v} casas={1} sinal /><span>%</span></p>
                <ol className="barras-casas" style={{ "--zero": `${zero}%` } as React.CSSProperties} aria-label={`Variação homóloga do preço das casas: ${ca.pontos.map((x) => `${periodoCurto(x.p, "trimestral")}, ${numero(x.v, 1)} %`).join("; ")}.`}>
                  {ca.pontos.map((x, k) => (
                    <li key={x.p} data-ultimo={k === ca.pontos.length - 1 ? "" : undefined} style={{ "--i": k } as React.CSSProperties}>
                      <span className="barra-casa" data-neg={x.v < 0 ? "" : undefined} style={{ height: `${Math.max(0.6, esc(Math.abs(x.v)))}%`, bottom: x.v >= 0 ? `${zero}%` : `${zero - esc(-x.v)}%` }} />
                    </li>
                  ))}
                </ol>
                <p className="barras-eixo"><span>{periodoCurto(ca.pontos[0].p, "trimestral")}</span><span>{periodoCurto(ult.p, "trimestral")}</span></p>
              </div>
            </Revelar>
          );
        })();
  const painelDivida = di && (() => {
          const pts = di.pontos;
          const lo = 0;
          const hi = Math.ceil(Math.max(...pts.map((x) => x.v)) / 40) * 40;
          const xp = (k: number) => (k / (pts.length - 1)) * 100;
          const yp = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
          const d = pts.map((x, k) => `${k ? "L" : "M"}${(xp(k) * 10).toFixed(1)} ${(yp(x.v) * 3).toFixed(1)}`).join("");
          const kMax = pts.indexOf(di.max);
          const desceu = di.ultimo.v < di.max.v;
          const anos = [...new Set(pts.map((x) => x.p.slice(0, 4)))].filter((a) => Number(a) % 5 === 0);
          return (
            <Revelar como="section" className="ig ig-divida" aria-labelledby="i-divida">
              <div className="ig-texto">
                <Cabeca tema="financas-publicas" nomeTema="Contas públicas" id="i-divida" titulo={desceu ? `A dívida pública desceu de ${pct(di.max.v)} para ${pct(di.ultimo.v)} do PIB` : `A dívida pública está no valor mais alto desde ${pts[0].p.slice(0, 4)}: ${pct(di.ultimo.v)} do PIB`} />
                <p className="ig-frase">
                  {desceu ? `O máximo foi no ${periodoLongo(di.max.p, "trimestral")}; o valor mais recente é do ${periodoLongo(di.ultimo.p, "trimestral")}. ` : ""}
                  A linha a tracejado é a referência de 60 % do PIB dos tratados da União Europeia.
                </p>
                <Fonte fonte={di.fonte} periodo={periodoLongo(di.ultimo.p, "trimestral")} slug="divida-publica" />
              </div>
              <div className="ig-grafico">
                <div className="linha-grande">
                  <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
                    {[0, 0.25, 0.5, 0.75, 1].map((f) => <line key={f} className="lg-grelha" x1="0" x2="1000" y1={f * 300} y2={f * 300} />)}
                    <line className="lg-referencia" x1="0" x2="1000" y1={yp(60) * 3} y2={yp(60) * 3} />
                    <path className="lg-area" d={`${d}L1000 300L0 300Z`} />
                    <path className="lg-linha" d={d} pathLength={1} />
                  </svg>
                  {[0, 0.25, 0.5, 0.75, 1].map((f) => <span key={f} className="lg-y" style={{ top: `${f * 100}%` }}>{numero(hi - f * (hi - lo), 0)}</span>)}
                  <span className="lg-y lg-ref" style={{ top: `${yp(60)}%` }}>60</span>
                  {desceu && (
                    <span className="lg-marca" style={{ left: `${xp(kMax)}%`, top: `${yp(di.max.v)}%` }} data-lado={xp(kMax) > 70 ? "fim" : undefined}>
                      <b>{pct(di.max.v)}</b>{periodoCurto(di.max.p, "trimestral")}
                    </span>
                  )}
                  <span className="lg-marca lg-ultimo" style={{ left: "100%", top: `${yp(di.ultimo.v)}%` }} data-lado="fim">
                    <b>{pct(di.ultimo.v)}</b>{periodoCurto(di.ultimo.p, "trimestral")}
                  </span>
                </div>
                <p className="lg-x">{anos.map((a) => <span key={a} style={{ left: `${xp(pts.findIndex((x) => x.p.startsWith(a)))}%` }}>{a}</span>)}</p>
              </div>
            </Revelar>
          );
        })();
  const painelRenovaveis = re && (() => {
          const ult = re.ultimo;
          return (
            <Revelar como="section" className="ig ig-renovaveis" aria-labelledby="i-renovaveis">
              <div className="ig-texto">
                <Cabeca tema="energia-e-ambiente" nomeTema="Energia" id="i-renovaveis" titulo={`${maiuscula(numero(ult.v, 0))} % da eletricidade produzida em ${periodoLongo(ult.p, "mensal")} veio de fontes renováveis`} />
                <p className="ig-frase">
                  Água, vento, sol e biomassa. Nos últimos doze meses, a parte das renováveis variou entre {pct(re.min12.v, 0)}, em{" "}
                  {periodoLongo(re.min12.p, "mensal")}, e {pct(re.max12.v, 0)}, em {periodoLongo(re.max12.p, "mensal")}: depende da chuva,
                  do vento e do sol de cada mês.
                </p>
                <Fonte fonte={re.fonte} periodo={periodoLongo(ult.p, "mensal")} slug="eletricidade-renovavel" />
              </div>
              <div className="ig-grafico">
                <ol className="baterias" aria-label={`Parte das renováveis na eletricidade produzida, mês a mês: ${re.pontos.map((x) => `${periodoCurto(x.p, "mensal")}, ${numero(x.v, 0)} %`).join("; ")}.`}>
                  {re.pontos.map((x, k) => (
                    <li key={x.p} data-ultimo={k === re.pontos.length - 1 ? "" : undefined} style={{ "--i": k, "--v": x.v / 100 } as React.CSSProperties}>
                      <span className="bateria"><span /></span>
                      {((k % 6 === 0 && re.pontos.length - 1 - k >= 6) || k === re.pontos.length - 1) && <span className="bateria-mes">{periodoCurto(x.p, "mensal")}</span>}
                    </li>
                  ))}
                </ol>
              </div>
            </Revelar>
          );
        })();
  const painelVida = ev && (() => {
          const ms = ev.marcos;
          const ult = ms[ms.length - 1];
          const pri = ms[0];
          const lo = Math.floor(Math.min(...ms.map((x) => x.v)) / 5) * 5 - 5;
          const hi = Math.ceil(Math.max(...ms.map((x) => x.v)) / 5) * 5;
          const xp = (v: number) => ((v - lo) / (hi - lo)) * 100;
          const marcasEixo = Array.from({ length: (hi - lo) / 5 + 1 }, (_, k) => lo + k * 5);
          return (
            <Revelar como="section" className="ig ig-vida" aria-labelledby="i-vida">
              <div className="ig-texto">
                <Cabeca tema="saude" nomeTema="Vida" id="i-vida" titulo={`A esperança de vida à nascença chegou aos ${numero(ult.v, 1)} anos`} />
                <p className="ig-frase">
                  Em {pri.p}, era de {numero(pri.v, 1)} anos: são mais {numero(ult.v - pri.v, 1)} anos de vida, em média, para quem nasce
                  em Portugal. O valor mais recente é de {ult.p}.
                </p>
                <Fonte fonte={ev.fonte} periodo={ult.p} slug="esperanca-de-vida" />
              </div>
              <div className="ig-grafico">
                <ol className="vidas" aria-label={ms.map((x) => `${x.p}: ${numero(x.v, 1)} anos`).join("; ")}>
                  {ms.map((x, k) => (
                    <li key={x.p} data-ultimo={k === ms.length - 1 ? "" : undefined} style={{ "--i": k, "--x": `${xp(x.v)}%` } as React.CSSProperties}>
                      <span className="vida-ano">{x.p}</span>
                      <span className="vida-pista"><span className="vida-ponto"><b>{numero(x.v, 1)}</b></span></span>
                    </li>
                  ))}
                </ol>
                <p className="vidas-eixo">{marcasEixo.map((m) => <span key={m} style={{ left: `${xp(m)}%` }}>{m}</span>)}</p>
                <p className="escada-legenda">Anos de vida esperados à nascença. O eixo começa nos {lo} anos.</p>
              </div>
            </Revelar>
          );
        })();
  const painelEuropa = eu.length > 0 && (
          <Revelar como="section" className="ig ig-europa" aria-labelledby="i-europa">
            <div className="ig-texto">
              <Cabeca tema="europa" nomeTema="Europa" id="i-europa" titulo="O lugar de Portugal na União Europeia" />
              <p className="ig-frase">
                O lugar de Portugal em {eu.length} indicadores, entre os Estados-{"\u2060"}membros da União Europeia com valor publicado. Cada ponto é um país,
                do valor mais baixo (à esquerda) para o mais alto; a risca é a média da União Europeia.
              </p>
              <p className="ig-fonte">Fonte: Eurostat. <Link href="/europa">Ver Portugal na Europa</Link></p>
            </div>
            <div className="ig-grafico">
              <ol className="faixas">
                {eu.map((e, j) => {
                  const vs = e.paises.map((p) => p.valor);
                  const lo = Math.min(...vs);
                  const hi = Math.max(...vs);
                  const xp = (v: number) => (hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100);
                  const fmt = (v: number) => {
                    const p = partesDoValor(v, e.unidade, e.casas);
                    return `${p.numero}${p.sufixo === "%" ? " %" : p.sufixo ? ` ${p.sufixo}` : ""}`;
                  };
                  return (
                    <li key={e.slug} style={{ "--j": j } as React.CSSProperties}>
                      <Link href={`/indicadores/${e.slug}`} className="faixa-nome">{e.curto}<span>{periodoCurto(e.periodo, e.freq)}</span></Link>
                      <span className="faixa" role="img" aria-label={`${e.nome}: Portugal ${fmt(e.pt)}, ${e.posicao}.º de ${e.de} (1.º = o valor mais alto).`}>
                        {e.paises.filter((p) => p.codigo !== "PT").map((p, k) => (
                          <span key={p.codigo} className="faixa-pais" title={`${p.nome}: ${fmt(p.valor)}`} style={{ "--x": `${xp(p.valor)}%`, "--k": k } as React.CSSProperties} />
                        ))}
                        {e.referencia && <span className="faixa-media" style={{ left: `${xp(e.referencia.valor)}%` }} title={`${e.referencia.nome}: ${fmt(e.referencia.valor)}`} />}
                        <span className="faixa-pt" style={{ "--x": `${xp(e.pt)}%` } as React.CSSProperties} data-lado={xp(e.pt) > 75 ? "fim" : xp(e.pt) < 25 ? "inicio" : undefined}>
                          <span className="faixa-rotulo"><b>{e.posicao}.º de {e.de}</b> {fmt(e.pt)}</span>
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              <p className="escada-legenda">A posição conta do valor mais alto (1.º) para o mais baixo, entre os Estados-{"\u2060"}membros com valor publicado para esse período.</p>
            </div>
          </Revelar>
        );

  const capitulos: { id: string; titulo: string; tema: string; paineis: React.ReactNode[] }[] = [
    { id: "pessoas", titulo: "Pessoas", tema: "populacao", paineis: [painelIdades, <PainelMetade key="metade" />, <PainelFilhos key="f" />, <PainelNascerMorrer key="n" />, <PainelMigracoes key="m" />, <PainelNacionalidades key="nac" />] },
    { id: "saude", titulo: "Saúde e vida", tema: "saude", paineis: [<PainelMilBebes key="mil" />, <PainelCausas key="causas" />, painelVida] },
    { id: "mulheres-e-homens", titulo: "Mulheres e homens", tema: "sexos", paineis: [<PainelVidaPorSexo key="v" />, <PainelSexoPorIdade key="s" />, <PainelDiplomados key="d" />, <PainelGanho key="g" />, <PainelLer key="l" />] },
    { id: "escola-e-trabalho", titulo: "Escola e trabalho", tema: "educacao", paineis: [<PainelEscola key="e" />, <PainelSetores key="set" />, painelDesemprego, <PainelSalarioMinimo key="s" />] },
    { id: "dinheiro-e-casas", titulo: "Dinheiro e casas", tema: "habitacao", paineis: [<PainelCemEuros key="cem" />, <PainelPobreza key="p" />, painelPrecos, <PainelLitro key="litro" />, painelCasas, <PainelSairDeCasa key="sair" />, painelDivida] },
    { id: "energia-agua-e-fogo", titulo: "Energia, água e fogo", tema: "energia-e-ambiente", paineis: [<PainelLuz key="luz" />, painelRenovaveis, <PainelBarragens key="bar" />, <PainelArdida key="fogo" />] },
    { id: "politica", titulo: "Política", tema: "parlamento", paineis: [<PainelParlamentos key="par" />, <PainelVotar key="votar" />, <PainelGovernar key="gov" />] },
    { id: "dia-a-dia", titulo: "Dia a dia", tema: "ciencia-e-digital", paineis: [<PainelLigados key="lig" />, <PainelCarros key="car" />, <PainelTurismo key="t" />] },
    { id: "europa", titulo: "Portugal na Europa", tema: "europa", paineis: [painelEuropa] },
  ];

  return (
    <Pagina>
      <div className="pagina-infograficos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca ig-cabeca">
          <IconeTema tema="infograficos" tamanho={72} classe="tema-icone" />
          <h1>Portugal em infográficos</h1>
          <p className="tema-resumo">
            Os números principais do país, desenhados a partir dos dados oficiais. Quando a fonte publica um valor novo, o desenho e as
            frases mudam sozinhos.
            <Info sobre="os infográficos">
              Os infográficos usam só valores publicados pelas fontes oficiais, sem estimativas próprias. As únicas contas são as que se
              descrevem em cada um: somar grupos de idade ou meses, acumular a inflação de vários anos, subtrair dois valores, dividir por
              doze, passar para partes de 100 ou ordenar os países.
            </Info>
          </p>
        </header>

        <nav className="ig-indice" aria-label="Capítulos">
          <ul>
            {capitulos.map((c) => (
              <li key={c.id}>
                <a href={`#${c.id}`}>
                  <IconeTema tema={c.tema} tamanho={22} />
                  <span>{c.titulo}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {capitulos.map((c) => (
          <section key={c.id} id={c.id} className="ig-capitulo" aria-labelledby={`c-${c.id}`}>
            <TituloSeccao id={`c-${c.id}`} base="ig-capitulo-titulo"><IconeTema tema={c.tema} tamanho={26} />{c.titulo}</TituloSeccao>
            {c.paineis.map((p, i) => <Fragment key={i}>{p}</Fragment>)}
          </section>
        ))}

      </div>
    </Pagina>
  );
}
