"use client";

/**
 * PIB per capita e desigualdade nos países da UE: cada Estado-membro é um ponto (a sua bandeira),
 * com o PIB per capita em € PPC no eixo vertical e a parte do rendimento dos 10 % mais ricos no
 * eixo horizontal. As linhas tracejadas são a média da UE publicada pelo Eurostat e dividem o
 * gráfico em quatro quadrantes. Os eixos ficam iguais em todos os anos, para que a mudança de ano
 * mostre o movimento de cada país. Nada é calculado: só se desenham os valores publicados.
 */
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import Link from "@/components/Ligacao";
import { useEffect, useRef, useState } from "react";

import type { DispersaoEuropa, PontoDispersao } from "@/lib/dados";
import { arredondar, numero } from "@/lib/formato";
import { desenharDispersao } from "@/lib/imagemRanking";

import { ListaPendente } from "./ListaPendente";
import { Partilhar } from "./Partilhar";
import { Info } from "./Info";
import { TituloSeccao } from "@/components/TituloSeccao";

/** Tempo de cada ano na animação (as bandeiras deslizam durante a maior parte dele). */
const PASSO_MS = 1200;

const ESPACO_FINO = " ";
const pib = (v: number) => `${numero(v, 0)} € PPC`;
const pct = (v: number) => `${numero(v, 1)}${ESPACO_FINO}%`;

/** Marcas "redondas" dentro de [lo, hi] (passo 1, 2, 2,5 ou 5 vezes uma potência de 10). */
function marcas(lo: number, hi: number, alvo: number): number[] {
  const bruto = (hi - lo) / Math.max(1, alvo);
  const p = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= bruto) ?? 10 * p;
  const res: number[] = [];
  for (let v = Math.ceil(lo / passo - 1e-9) * passo; v <= hi + 1e-9; v += passo) res.push(Number(v.toFixed(6)));
  return res;
}

function bandeira(codigo: string): string {
  return ficheiroBandeira(codigo) ?? "/bandeiras/eu.svg";
}

export function RiquezaDesigualdade({ dados }: { dados: DispersaoEuropa }) {
  const [k, setK] = useState(dados.anos.length - 1);
  const [largura, setLargura] = useState(720);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [aTocar, setATocar] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const n = dados.anos.length;

  // Ligação partilhada: ?ano=2019#pib-e-desigualdade abre esse ano e desce até ao gráfico.
  useEffect(() => {
    const a = new URLSearchParams(window.location.search).get("ano");
    const i = a ? dados.anos.findIndex((x) => x.ano === a) : -1;
    if (i >= 0) setK(i);
    if (window.location.hash === "#pib-e-desigualdade") {
      requestAnimationFrame(() => document.getElementById("pib-e-desigualdade")?.scrollIntoView());
    }
  }, [dados.anos]);

  // Animação: avança um ano de cada vez até ao último e para.
  useEffect(() => {
    if (!aTocar) return;
    if (k >= n - 1) { setATocar(false); return; }
    const t = window.setTimeout(() => setK((x) => Math.min(x + 1, n - 1)), PASSO_MS);
    return () => window.clearTimeout(t);
  }, [aTocar, k, n]);
  const tocar = () => {
    if (aTocar) { setATocar(false); return; }
    setAtivo(null);
    if (k >= n - 1) setK(0);
    setATocar(true);
  };
  const escolher = (i: number) => { setATocar(false); setK(i); setAtivo(null); };
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setLargura(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ano = dados.anos[k];
  // Eixos fixos para todos os anos: o mesmo ponto do gráfico significa o mesmo valor.
  const todos = dados.anos.flatMap((a) => a.pontos.map((p) => [p.topo, p.pib]));
  const estreito = largura < 560;
  const m = { esq: estreito ? 50 : 66, dir: 14, cima: 22, baixo: 44 };
  const altura = Math.round(Math.min(620, Math.max(400, largura * 0.72)));
  const lp = largura - m.esq - m.dir, ap = altura - m.cima - m.baixo;
  // Uma pequena margem à volta dos valores extremos, para nenhuma bandeira ficar cortada.
  const xs = todos.map((t) => t[0]), ys = todos.map((t) => t[1]);
  const fx = (Math.max(...xs) - Math.min(...xs)) * 0.05;
  const x0 = Math.min(...xs) - fx, x1 = Math.max(...xs) + fx, y0 = 0, y1 = Math.max(...ys) * 1.07;
  const mx = marcas(x0, x1, Math.round(lp / (estreito ? 70 : 90)));
  const my = marcas(y0, y1, Math.round(ap / 60));
  const X = (v: number) => m.esq + ((v - x0) / (x1 - x0)) * lp;
  const Y = (v: number) => m.cima + (1 - (v - y0) / (y1 - y0)) * ap;
  const r = estreito ? 7 : 10;

  const pt = ano.pontos.find((p) => p.codigo === "PT");
  const ordem = [...ano.pontos].sort((a, b) => (a.codigo === "PT" ? 1 : b.codigo === "PT" ? -1 : 0));
  const sel = ativo ? ano.pontos.find((p) => p.codigo === ativo) ?? null : null;
  const lado = (v: number, ref: number, casas: number) => {
    const a = arredondar(v, casas), b = arredondar(ref, casas);
    return a > b ? "acima" : a < b ? "abaixo" : "ao nível";
  };
  const ueP = ano.ue.pib, ueT = ano.ue.topo;
  const estP = ano.ue.pibEstimada, estT = ano.ue.topoEstimada;
  const sufP = estP ? ", estimativa do Eurostat" : "", sufT = estT ? ", estimativa do Eurostat" : "";
  const frase = pt
    ? `Em ${ano.ano}, Portugal tinha um PIB per capita de ${pib(pt.pib)}, ${lado(pt.pib, ueP, 0)} da média da UE (${pib(ueP)}${sufP}), e os 10 % mais ricos ficavam com ${pct(pt.topo)} do rendimento, ${lado(pt.topo, ueT, 1)} da média da UE (${pct(ueT)}${sufT}).`
    : "";
  // Nos anos em que o Eurostat só publica a média estimada, a linha vai mais clara e diz-se porquê.
  const estimadas = [estP ? "do PIB per capita" : null, estT ? "da percentagem do rendimento dos 10 % mais ricos" : null].filter(Boolean);
  const avisoMedia = estimadas.length
    ? `Em ${ano.ano}, o Eurostat só publica a média da UE ${estimadas.join(" e ")} como estimativa: a linha ${estimadas.length > 1 ? "dessas médias vão" : "dessa média vai"} mais clara.`
    : null;

  const quadrante = (cima: boolean, esq: boolean) => {
    const tx = esq ? m.esq + 10 : largura - m.dir - 10;
    const ty = cima ? m.cima + 18 : altura - m.baixo - 26;
    return (
      <text className="rd-quadrante" x={tx} y={ty} textAnchor={esq ? "start" : "end"}>
        <tspan x={tx}>{cima ? "Mais PIB per capita," : "Menos PIB per capita,"}</tspan>
        <tspan x={tx} dy="1.3em">{esq ? "menos desigualdade" : "mais desigualdade"}</tspan>
      </text>
    );
  };

  const dica = (p: PontoDispersao) => {
    const x = X(p.topo), y = Y(p.pib);
    const classe = x > largura * 0.62 ? " fim" : x < largura * 0.38 ? " inicio" : "";
    return (
      <div className={`dica rd-dica${classe}`} style={{ left: x, top: y }} role="status">
        <div className="rd-dica-nome"><img src={bandeira(p.codigo)} width={larguraBandeira(p.codigo, 13)} height={13} alt="" />{p.nome}, {ano.ano}</div>
        <div className="dica-linha"><span>PIB per capita</span><strong>{pib(p.pib)}</strong></div>
        <div className="dica-linha"><span>Rendimento dos 10 % mais ricos</span><strong>{pct(p.topo)}</strong></div>
      </div>
    );
  };

  const imagem = () => desenharDispersao({
    titulo: `PIB per capita e desigualdade na UE, ${ano.ano}`,
    subtitulo: frase,
    fonte: "Fonte: Eurostat (prc_ppp_ind_1 e ilc_di01).",
    notas: [`As linhas tracejadas são a média da UE.${avisoMedia ? ` ${avisoMedia}` : ""}`, "O rendimento é o do inquérito às condições de vida de cada ano, que se refere aos rendimentos do ano anterior."],
    endereco: window.location.host,
    pontos: ano.pontos.map((p) => ({ codigo: p.codigo, nome: p.nome, x: p.topo, y: p.pib })),
    ue: { x: ueT, y: ueP },
    ueEstimada: { x: estT, y: estP },
    x0, x1, y0, y1,
    marcasX: marcas(x0, x1, 9),
    marcasY: marcas(y0, y1, 7),
    rotuloX: "Parte do rendimento dos 10 % mais ricos",
    rotuloY: "PIB per capita, em € PPC",
    formatoX: (v) => `${numero(v, 0)}${ESPACO_FINO}%`,
    formatoY: (v) => numero(v, 0),
    textoUeX: `Média da UE${estT ? " (estimativa)" : ""}: ${pct(ueT)}`,
    textoUeY: `Média da UE${estP ? " (estimativa)" : ""}: ${pib(ueP)}`,
    ano: ano.ano,
  });

  return (
    <section className="rd" id="pib-e-desigualdade" aria-labelledby="rd-titulo">
      <div className="ranking-cabeca">
        <div className="ranking-titulo">
          <TituloSeccao base="" id="rd-titulo" ler={<>Cada bandeira é um país. Quanto mais acima, maior o PIB por pessoa; quanto mais à direita, maior a desigualdade. As linhas a tracejado são a média da União Europeia e dividem o gráfico em quatro grupos. Mova a barra para ver a evolução em cada ano.</>}>PIB per capita e desigualdade</TituloSeccao>
          <Partilhar
            ligacao={() => `${window.location.origin}/europa?ano=${ano.ano}#pib-e-desigualdade`}
            imagem={imagem}
            nomeFicheiro={() => `lusometro-pib-per-capita-e-desigualdade-${ano.ano}.png`}
            titulo={`PIB per capita e desigualdade na UE, ${ano.ano}`}
          />
        </div>
        <p>
          Cada bandeira é um Estado-{"⁠"}membro. Na vertical, o PIB per capita em paridades de poder de compra (€ PPC), que
          corrige as diferenças de preços entre países; na horizontal, a percentagem do rendimento disponível que fica com os 10 % da
          população com rendimentos mais altos. As linhas tracejadas marcam a média da UE e dividem os países em quatro grupos.
        </p>
        {frase && <p className="rd-frase">{frase}</p>}
      </div>
      <div className="rd-controlo">
        <ListaPendente
          classe="rd-ano"
          rotulo="Ano"
          valor={String(k)}
          onMudar={(v) => escolher(Number(v))}
          opcoes={dados.anos.map((a, i) => ({ valor: String(i), rotulo: a.ano })).reverse()}
        />
        <button type="button" className="chip rd-tocar" onClick={tocar} aria-pressed={aTocar}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            {aTocar
              ? <><rect x="2.5" y="2" width="3.2" height="10" rx="1" /><rect x="8.3" y="2" width="3.2" height="10" rx="1" /></>
              : <path d="M3.5 1.8v10.4a.6.6 0 0 0 .9.5l8.2-5.2a.6.6 0 0 0 0-1L4.4 1.3a.6.6 0 0 0-.9.5z" />}
          </svg>
          {aTocar ? "Pausa" : k >= n - 1 ? `Ver desde ${dados.anos[0].ano}` : "Reproduzir"}
        </button>
        <div className="rd-cursor">
          <span aria-hidden="true">{dados.anos[0].ano}</span>
          <input type="range" min={0} max={n - 1} step={1} value={k} aria-label="Ano" aria-valuetext={ano.ano}
            onChange={(e) => escolher(Number(e.target.value))} />
          <span aria-hidden="true">{dados.anos[n - 1].ano}</span>
        </div>
      </div>
      <div className={`grafico rd-grafico${aTocar ? " a-tocar" : ""}`} ref={caixa} onPointerLeave={() => setAtivo(null)}>
        <svg width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`} className="grafico-svg" role="img"
          aria-label={`Gráfico de dispersão de ${ano.ano}: PIB per capita em € PPC e parte do rendimento dos 10 % mais ricos em ${ano.pontos.length} países da UE. Os valores estão na tabela a seguir.`}>
          {my.map((v) => (
            <g key={`y${v}`}>
              <line className="grelha" x1={m.esq} x2={largura - m.dir} y1={Y(v)} y2={Y(v)} />
              <text className="marca-y" x={m.esq - 8} y={Y(v) + 4} textAnchor="end">{estreito ? `${numero(v / 1000, 0)} mil` : numero(v, 0)}</text>
            </g>
          ))}
          {mx.map((v) => (
            <g key={`x${v}`}>
              <line className="grelha" x1={X(v)} x2={X(v)} y1={m.cima} y2={altura - m.baixo} />
              <text className="marca-x" x={X(v)} y={altura - m.baixo + 18} textAnchor="middle">{`${numero(v, 0)}${ESPACO_FINO}%`}</text>
            </g>
          ))}
          <text className="rd-eixo" x={m.esq} y={altura - 6}>Parte do rendimento dos 10 % mais ricos</text>
          <text className="rd-eixo" x={m.esq + 2} y={m.cima - 4} textAnchor="start">{estreito ? "PIB per capita (€ PPC)" : "PIB per capita, em € PPC"}</text>
          <text className="rd-ano-fundo" x={m.esq + lp / 2} y={m.cima + ap * 0.6} textAnchor="middle"
            style={{ fontSize: Math.round(Math.min(ap * 0.3, lp * 0.24)) }} aria-hidden="true">{ano.ano}</text>
          {!estreito && <>{quadrante(true, true)}{quadrante(true, false)}{quadrante(false, true)}{quadrante(false, false)}</>}
          <g className="rd-media">
            <line className={estT ? "estimada" : undefined} x1={X(ueT)} x2={X(ueT)} y1={m.cima} y2={altura - m.baixo} />
            <text className="referencia-texto" x={X(ueT) + 6} y={altura - m.baixo - 8}>{estreito ? `Média da UE${estT ? " (estim.)" : ""}` : `Média da UE${estT ? " (estimativa)" : ""}: ${pct(ueT)}`}</text>
            <line className={estP ? "estimada" : undefined} x1={m.esq} x2={largura - m.dir} y1={Y(ueP)} y2={Y(ueP)} />
            <text className="referencia-texto" x={largura - m.dir - 4} y={Y(ueP) - 6} textAnchor="end">{estreito ? `Média da UE${estP ? " (estim.)" : ""}` : `Média da UE${estP ? " (estimativa)" : ""}: ${pib(ueP)}`}</text>
          </g>
          {ordem.map((p) => {
            const eP = p.codigo === "PT";
            const rr = eP ? r + 3 : r;
            return (
              <g key={p.codigo} className={`rd-ponto${eP ? " pt" : ""}${ativo && ativo !== p.codigo ? " apagado" : ""}`}
                style={{ transform: `translate(${X(p.topo)}px, ${Y(p.pib)}px)` }}
                tabIndex={0} role="img" aria-label={`${p.nome}: ${pib(p.pib)}; ${pct(p.topo)}`}
                onPointerEnter={() => setAtivo(p.codigo)} onFocus={() => setAtivo(p.codigo)} onBlur={() => setAtivo(null)}
                onClick={() => setAtivo(p.codigo)}>
                <circle className="rd-alvo" r={rr + 8} />
                {(() => {
                  // A bandeira inteira, nas proporções oficiais, centrada no ponto
                  const h = rr * 1.7;
                  const w = larguraBandeira(p.codigo, h);
                  const b = eP ? 2.5 : 1;
                  return (
                    <>
                      <rect className="rd-anel" x={-w / 2 - b} y={-h / 2 - b} width={w + 2 * b} height={h + 2 * b} rx={2.5} />
                      <image href={bandeira(p.codigo)} x={-w / 2} y={-h / 2} width={w} height={h} preserveAspectRatio="none" />
                      {eP && <text className="rd-rotulo" x={w / 2 + 8} y={4}>Portugal</text>}
                    </>
                  );
                })()}
              </g>
            );
          })}
        </svg>
        {sel && dica(sel)}
      </div>
      {avisoMedia && <p className="rd-aviso" role="status">{avisoMedia}</p>}
      <p className="rd-leitura">
        Toque ou passe o cursor numa bandeira para ver os valores.
        <Info sobre="como ler o gráfico">
          Acima da linha horizontal, os países com PIB per capita maior do que a média da UE; à direita da linha vertical, os
          países onde os 10 % mais ricos recebem uma percentagem do rendimento superior à média da UE.
        </Info>
      </p>
      <p className="ranking-nota">
        {ano.semValor.length > 0 && <>Sem valor para {ano.ano}: {ano.semValor.join(", ")}. </>}
        Fonte: Eurostat (PIB per capita em paridades de poder de compra, prc_ppp_ind_1; distribuição do rendimento por decis,
        ilc_di01). O rendimento é o do inquérito às condições de vida de cada ano, que se refere aos rendimentos do ano
        anterior.{" "}
        {dados.slugPib && dados.slugTopo && (
          <>Evolução ao longo do tempo: <Link href={`/indicadores/${dados.slugPib}`}>PIB per capita</Link> e{" "}
          <Link href={`/indicadores/${dados.slugTopo}`}>rendimento dos 10 % mais ricos</Link>.</>
        )}
      </p>
      <details className="rd-tabela">
        <summary>Ver os valores de {ano.ano} em tabela</summary>
        <table>
          <caption className="sr-only">PIB per capita e parte do rendimento dos 10 % mais ricos, {ano.ano}</caption>
          <thead>
            <tr><th scope="col">Estado-{"⁠"}membro</th><th scope="col">PIB per capita (€ PPC)</th><th scope="col">Rendimento dos 10 % mais ricos</th></tr>
          </thead>
          <tbody>
            <tr className="media"><th scope="row">União Europeia</th><td>{numero(ueP, 0)}{estP ? " (estimativa)" : ""}</td><td>{pct(ueT)}{estT ? " (estimativa)" : ""}</td></tr>
            {[...ano.pontos].sort((a, b) => b.pib - a.pib).map((p) => (
              <tr key={p.codigo} className={p.codigo === "PT" ? "pt" : undefined}>
                <th scope="row">{p.nome}</th><td>{numero(p.pib, 0)}</td><td>{pct(p.topo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

