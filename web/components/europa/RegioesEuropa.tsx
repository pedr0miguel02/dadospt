"use client";

/**
 * As regiões de Portugal na Europa: para o indicador escolhido, as regiões NUTS 2 da UE num enxame de pontos
 * (cada ponto é uma região, pelo valor), as nove de Portugal a azul e com nome, o mapa das regiões de
 * Portugal pela posição na Europa e o retrato das nove regiões em todos os indicadores.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { useEffect, useMemo, useRef, useState } from "react";

import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { numero } from "@/lib/formato";
import { PAISES_UE } from "@/lib/paisesUE";
import { geometria as carregarGeometria, type Geometria } from "@/lib/mapaTerritorio";
import type { Polaridade } from "@/lib/tipos";

import { IconeTema } from "../IconeTema";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ListaEscolha } from "@/components/ListaEscolha";

export interface IndicadorRegioesCliente {
  chave: string;
  nome: string;
  unidade: string;
  casas: number;
  polaridade: Polaridade;
  tema: string;
  explicacao: string;
  url: string;
  ano: string;
  ue: number | null;
  portugal: number | null;
  /** [código, valor, lugar, sinal], do melhor para o pior. */
  regioes: [string, number, number, string][];
}

interface Props {
  indicadores: IndicadorRegioesCliente[];
  nomes: Record<string, string>;
  nomesPT: Record<string, { nome: string; curto: string }>;
}

const NOME_PAIS = new Map(PAISES_UE.map((p) => [p.codigo, p.nome]));
const CODIGOS_PT = ["PT11", "PT19", "PT1D", "PT1A", "PT1B", "PT1C", "PT15", "PT20", "PT30"];

/** Em que quarto da lista fica o lugar (0 = entre os 25 % melhores). */
function quarto(lugar: number, de: number): number {
  return Math.min(3, Math.floor(((lugar - 1) / de) * 4));
}
const ROTULOS_QUARTO = ["Entre os 25 % melhores", "Do 25 % ao 50 %", "Do 50 % ao 75 %", "Entre os 25 % piores"];

function valorCurto(v: number, ind: { unidade: string; casas: number }): string {
  const n = numero(v, ind.casas);
  if (ind.unidade.startsWith("%")) return `${n} %`;
  if (ind.unidade === "anos") return `${n} anos`;
  return n;
}

/** Marcas «redondas» para o eixo. */
function marcas(min: number, max: number, alvo = 5): number[] {
  const bruto = (max - min) / alvo;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto) ?? pot * 10;
  const r: number[] = [];
  for (let v = Math.ceil(min / passo) * passo; v <= max + 1e-9; v += passo) r.push(Number(v.toFixed(10)));
  return r;
}

function Bandeira({ pais, altura = 12 }: { pais: string; altura?: number }) {
  const f = ficheiroBandeira(pais);
  return f ? <img className="rg-bandeira" src={f} alt="" width={larguraBandeira(pais, altura)} height={altura} /> : null;
}

interface Ponto { codigo: string; valor: number; lugar: number; sinal: string; x: number; y: number; pt: boolean }

function useLargura<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function RegioesEuropa({ indicadores, nomes, nomesPT }: Props) {
  const [chave, setChave] = useState(() => (indicadores.find((i) => i.chave === "pib") ?? indicadores[0]).chave);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [outra, setOutra] = useState<string>("");
  const [sobre, setSobre] = useState<string | null>(null);
  const ind = indicadores.find((i) => i.chave === chave) ?? indicadores[0];
  const de = ind.regioes.length;
  const porCodigo = useMemo(() => new Map(ind.regioes.map(([c, v, l, s]) => [c, { valor: v, lugar: l, sinal: s }])), [ind]);
  const nomeDe = (c: string) => nomesPT[c]?.nome ?? nomes[c] ?? c;

  // --- O enxame -------------------------------------------------------------------------------------------
  const [caixa, largura] = useLargura<HTMLDivElement>();
  const W = Math.max(260, largura);
  const estreito = W < 640;
  const r = estreito ? 3.1 : 4.2;
  const rPT = r + (estreito ? 2.6 : 3);
  const margem = estreito ? 14 : 22;
  const valores = ind.regioes.map((x) => x[1]);
  const extras = [ind.ue, ind.portugal].filter((v): v is number => v !== null);
  const vMin = Math.min(...valores, ...extras);
  const vMax = Math.max(...valores, ...extras);
  const folga = (vMax - vMin) * 0.03 || 1;
  const d0 = vMin - folga;
  const d1 = vMax + folga;
  const escala = (v: number) => margem + ((v - d0) / (d1 - d0)) * (W - 2 * margem);

  const { pontos, meia } = useMemo(() => {
    // Enxame: cada ponto na sua posição horizontal; na vertical, o lugar livre mais perto do centro.
    // As regiões de Portugal entram primeiro, para ficarem no meio do enxame.
    const lista: Ponto[] = ind.regioes.map(([codigo, valor, lugar, sinal]) => ({ codigo, valor, lugar, sinal, x: escala(valor), y: 0, pt: codigo.startsWith("PT") }));
    const ordem = [...lista].sort((a, b) => Number(b.pt) - Number(a.pt) || a.x - b.x);
    const postos: Ponto[] = [];
    let alto = 0;
    for (const p of ordem) {
      const raio = p.pt ? rPT : r;
      const perto = postos.filter((q) => Math.abs(q.x - p.x) < raio + (q.pt ? rPT : r) + 1);
      const livre = (y: number) => perto.every((q) => {
        const dmin = raio + (q.pt ? rPT : r) + 0.8;
        return (q.x - p.x) ** 2 + (q.y - y) ** 2 >= dmin * dmin;
      });
      let y = 0;
      if (!livre(0)) {
        const passo = (estreito ? 1.6 : 2);
        for (let k = 1; k < 400; k++) {
          const t = Math.ceil(k / 2) * passo * (k % 2 ? -1 : 1);
          if (livre(t)) { y = t; break; }
        }
      }
      p.y = y;
      alto = Math.max(alto, Math.abs(y) + raio);
      postos.push(p);
    }
    return { pontos: lista, meia: Math.max(alto + 6, 40) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ind, W]);

  // Rótulos das regiões de Portugal: por cima do enxame, pela ordem dos pontos, afastados uns dos outros o
  // suficiente para não se tocarem (numa fila, ou em duas quando não cabem), com uma linha até ao ponto.
  const rotulos = useMemo(() => {
    const pts = pontos.filter((p) => p.pt).sort((a, b) => a.x - b.x);
    const tam = estreito ? 6.2 : 7;
    const espaco = estreito ? 8 : 14;
    const itens = pts.map((p) => {
      const texto = nomesPT[p.codigo]?.curto ?? p.codigo;
      return { p, texto, w: texto.length * tam + 6, x: p.x, fila: 0 };
    });
    const total = itens.reduce((t, i) => t + i.w + espaco, 0);
    // Em ecrãs estreitos, três filas deixam cada rótulo mais perto do seu ponto (linhas mais curtas e direitas)
    const filas = total > W - 8 ? (estreito ? 3 : 2) : 1;
    if (filas > 1) itens.forEach((i, k) => { i.fila = k % filas; });
    for (let f = 0; f < filas; f++) {
      const fila = itens.filter((i) => i.fila === f);
      for (let volta = 0; volta < 80; volta++) {
        let mexeu = false;
        for (let k = 1; k < fila.length; k++) {
          const a = fila[k - 1];
          const b = fila[k];
          const sobra = a.x + a.w / 2 + espaco - (b.x - b.w / 2);
          if (sobra > 0.5) { a.x -= sobra / 2; b.x += sobra / 2; mexeu = true; }
        }
        for (const i of fila) i.x = Math.min(Math.max(i.x, i.w / 2 + 2), W - i.w / 2 - 2);
        if (!mexeu) break;
      }
    }
    return itens;
  }, [pontos, W, estreito, nomesPT]);
  const nFilas = Math.max(1, ...rotulos.map((l) => l.fila + 1));
  const alturaFila = estreito ? 17 : 19;
  const topo = nFilas * alturaFila + 14;
  const centro = topo + meia;
  const H = centro + meia + 46;
  const ticks = marcas(d0, d1, estreito ? 4 : 6);
  const melhorDireita = ind.polaridade !== "menos_melhor";
  // A média da UE e Portugal escrevem-se para lados opostos das suas linhas
  const ueDireita = ind.ue === null || ind.portugal === null || ind.ue >= ind.portugal;
  const ativo = sobre ? pontos.find((p) => p.codigo === sobre) ?? null : null;

  // --- O mapa das regiões de Portugal -----------------------------------------------------------------------------
  const [geo, setGeo] = useState<Geometria | null>(null);
  useEffect(() => {
    let vivo = true;
    carregarGeometria("nuts2", "2024", false).then((g) => vivo && setGeo(g));
    return () => { vivo = false; };
  }, []);

  const doPT = CODIGOS_PT.map((c) => ({ codigo: c, ...(porCodigo.get(c) ?? null) })).filter((x) => x.valor !== undefined) as { codigo: string; valor: number; lugar: number; sinal: string }[];
  const regiaoEscolhida = escolhida ? porCodigo.get(escolhida) ?? null : null;
  const vizinhas = useMemo(() => {
    if (!escolhida) return [];
    const k = ind.regioes.findIndex((x) => x[0] === escolhida);
    if (k < 0) return [];
    return ind.regioes.slice(Math.max(0, k - 2), k + 3);
  }, [escolhida, ind]);

  const destacada = outra && porCodigo.has(outra) ? outra : null;
  const paisesComRegioes = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const [c] of ind.regioes) {
      if (c.startsWith("PT")) continue;
      const p = c.slice(0, 2);
      m.set(p, [...(m.get(p) ?? []), c]);
    }
    return [...m.entries()]
      .map(([p, cs]) => ({ pais: p, nome: NOME_PAIS.get(p) ?? p, regioes: cs.sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt")) }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ind]);

  const escolher = (c: string) => setEscolhida((x) => (x === c ? null : c));

  return (
    <div className="rg">
      <div className="rg-escolha" role="group" aria-label="Indicador">
        {indicadores.map((i) => (
          <button key={i.chave} type="button" className="chip rg-chip" aria-pressed={i.chave === chave} onClick={() => { setChave(i.chave); setSobre(null); }}>
            <IconeTema tema={i.tema} tamanho={18} />
            {i.nome}
          </button>
        ))}
      </div>

      <figure className="rg-figura">
        <figcaption className="rg-legenda">
          <h2 className="rg-titulo">{ind.nome}, {ind.ano}</h2>
          <p className="rg-explicacao">{ind.explicacao} <span className="rg-unidade">Unidade: {ind.unidade}.</span></p>
          <p className="rg-chave">
            <span className="rg-chave-item"><span className="rg-ponto" aria-hidden="true" /><span>Cada ponto é uma das {de} regiões da UE com valor publicado.</span></span>
            <span className="rg-chave-item"><span className="rg-ponto rg-ponto-pt" aria-hidden="true" /><span>As de Portugal estão a azul.</span></span>
          </p>
        </figcaption>

        <div className="rg-enxame" ref={caixa} onPointerLeave={() => setSobre(null)}>
          {largura > 0 && (
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${ind.nome}: as regiões da UE num eixo, do valor mais baixo ao mais alto, com as de Portugal assinaladas.`}>
              {/* Eixo e marcas */}
              {ticks.map((t) => (
                <g key={t} className="rg-marca" aria-hidden="true">
                  <line x1={escala(t)} x2={escala(t)} y1={topo - 4} y2={H - 34} />
                  <text x={escala(t)} y={H - 18}>{valorCurto(t, { ...ind, casas: Number.isInteger(t) ? 0 : ind.casas })}</text>
                </g>
              ))}
              <text className="rg-melhor" x={melhorDireita ? W - 2 : 2} y={H - 2} textAnchor={melhorDireita ? "end" : "start"}>
                {melhorDireita ? "melhor →" : "← melhor"}
              </text>

              {/* Média da UE e valor de Portugal, publicados pelo Eurostat */}
              {ind.ue !== null && (
                <g className="rg-referencia" aria-hidden="true">
                  <line x1={escala(ind.ue)} x2={escala(ind.ue)} y1={topo - 6} y2={H - 34} />
                  <text x={escala(ind.ue) + (ueDireita ? 5 : -5)} y={H - 38} textAnchor={ueDireita ? "start" : "end"}>UE {valorCurto(ind.ue, ind)}</text>
                </g>
              )}
              {ind.portugal !== null && (
                <g className="rg-referencia rg-referencia-pt" aria-hidden="true">
                  <line x1={escala(ind.portugal)} x2={escala(ind.portugal)} y1={topo - 6} y2={H - 34} />
                  <text x={escala(ind.portugal) + (ueDireita ? -5 : 5)} y={H - 38} textAnchor={ueDireita ? "end" : "start"}>Portugal {valorCurto(ind.portugal, ind)}</text>
                </g>
              )}

              {/* Ligações dos rótulos às regiões de Portugal */}
              {rotulos.map((l) => (
                <line key={`l-${l.p.codigo}`} className="rg-guia" x1={l.x} y1={l.fila * alturaFila + 18} x2={l.p.x} y2={centro + l.p.y - rPT} aria-hidden="true" />
              ))}

              {pontos.filter((p) => !p.pt).map((p) => (
                <circle
                  key={p.codigo}
                  className={`rg-regiao${p.codigo === destacada ? " rg-destacada" : ""}${p.sinal.includes("u") ? " rg-fraca" : ""}`}
                  cx={p.x}
                  cy={centro + p.y}
                  r={p.codigo === destacada ? r + 2 : r}
                  onPointerEnter={() => setSobre(p.codigo)}
                />
              ))}
              {pontos.filter((p) => p.pt).map((p) => (
                <circle
                  key={p.codigo}
                  className={`rg-regiao rg-pt${escolhida === p.codigo ? " rg-escolhida" : ""}`}
                  cx={p.x}
                  cy={centro + p.y}
                  r={rPT}
                  role="button"
                  tabIndex={0}
                  aria-pressed={escolhida === p.codigo}
                  aria-label={`${nomeDe(p.codigo)}: ${valorCurto(p.valor, ind)}, ${p.lugar}.º lugar entre ${de}`}
                  onPointerEnter={() => setSobre(p.codigo)}
                  onFocus={() => setSobre(p.codigo)}
                  onBlur={() => setSobre(null)}
                  onClick={() => escolher(p.codigo)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolher(p.codigo); } }}
                />
              ))}
              {rotulos.map((l) => (
                <text key={`t-${l.p.codigo}`} className={`rg-rotulo${escolhida === l.p.codigo ? " rg-rotulo-escolhido" : ""}`} x={l.x} y={l.fila * alturaFila + 14} textAnchor="middle" aria-hidden="true">
                  {l.texto}
                </text>
              ))}
              {destacada && (() => {
                const p = pontos.find((x) => x.codigo === destacada)!;
                return (
                  <text className="rg-rotulo rg-rotulo-outra" x={Math.min(Math.max(p.x, 60), W - 60)} y={centro + meia + 2} textAnchor="middle" aria-hidden="true">
                    {nomeDe(p.codigo)}
                  </text>
                );
              })()}
            </svg>
          )}
          {ativo && (
            <div className="rg-dica" style={{ left: Math.min(Math.max(ativo.x, 110), W - 110), top: centro + ativo.y - (ativo.pt ? rPT : r) - 10 }} role="status">
              <span className="rg-dica-nome"><Bandeira pais={ativo.codigo.slice(0, 2)} /> {nomeDe(ativo.codigo)}</span>
              <span className="rg-dica-pais">{NOME_PAIS.get(ativo.codigo.slice(0, 2))}</span>
              <b>{valorCurto(ativo.valor, ind)}</b>
              <span>{ativo.lugar}.º lugar entre {de}{ativo.sinal.includes("p") ? " · provisório" : ""}{ativo.sinal.includes("u") ? " · baixa fiabilidade" : ""}</span>
            </div>
          )}
        </div>

        <div className="rg-outra">
          <label htmlFor="rg-outra">Comparar com outra região da UE</label>
          <ListaEscolha
            id="rg-outra"
            rotulo="Comparar com outra região da UE"
            convite="Escolha uma região"
            valor={outra}
            onEscolher={setOutra}
            opcoes={paisesComRegioes.flatMap((g) => g.regioes.map((c) => ({ valor: c, rotulo: nomeDe(c), grupo: g.nome })))}
          />
          {destacada && (
            <p className="rg-outra-valor">
              <Bandeira pais={destacada.slice(0, 2)} />
              <span>{nomeDe(destacada)}: <b>{valorCurto(porCodigo.get(destacada)!.valor, ind)}</b>, {porCodigo.get(destacada)!.lugar}.º lugar entre {de}</span>
            </p>
          )}
        </div>
      </figure>

      <div className="rg-portugal">
        <figure className="rg-mapa">
          {geo ? (
            <MapaZoom vista={geo.vista.join(" ")} max={5} role="group" aria-label={`Mapa das regiões de Portugal: posição de cada uma entre as regiões da UE em ${ind.nome.toLowerCase()}`}>
              {geo.caixas.map((c) => (
                <g key={c.codigo} aria-hidden="true">
                  <rect className="mapa-caixa" x={c.caixa[0]} y={c.caixa[1]} width={c.caixa[2]} height={c.caixa[3]} rx={6} />
                </g>
              ))}
              {geo.formas.map((f) => {
                const codigo = `PT${f.codigo}`;
                const v = porCodigo.get(codigo);
                return (
                  <path
                    key={f.codigo}
                    d={f.d}
                    fillRule="evenodd"
                    className={`rg-mapa-regiao${v ? ` rg-q${quarto(v.lugar, de)}` : " rg-sem-valor"}`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={escolhida === codigo}
                    aria-label={v ? `${nomeDe(codigo)}: ${v.lugar}.º lugar entre ${de}` : `${nomeDe(codigo)}: sem valor`}
                    onClick={() => escolher(codigo)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolher(codigo); } }}
                  />
                );
              })}
              {escolhida && geo.formas.find((f) => `PT${f.codigo}` === escolhida) && (
                <path className="mapa-realce" d={geo.formas.find((f) => `PT${f.codigo}` === escolhida)!.d} aria-hidden="true" />
              )}
            </MapaZoom>
          ) : (
            <div className="mapa-a-carregar" aria-hidden="true" style={{ aspectRatio: "442 / 536" }} />
          )}
          <figcaption>
            <ul className="rg-quartos">
              {ROTULOS_QUARTO.map((t, k) => (
                <li key={t}><span className={`rg-amostra rg-q${k}`} aria-hidden="true" />{t}</li>
              ))}
            </ul>
          </figcaption>
        </figure>

        <div className="rg-lado">
          {regiaoEscolhida && escolhida ? (
            <div className="rg-cartao">
              <p className="rg-cartao-nome">{nomeDe(escolhida)}</p>
              <p className="rg-cartao-valor">{valorCurto(regiaoEscolhida.valor, ind)}</p>
              <p className="rg-cartao-lugar">
                <b>{regiaoEscolhida.lugar}.º</b> lugar entre {de} regiões da UE
                {regiaoEscolhida.sinal.includes("p") ? " (valor provisório)" : ""}
                {regiaoEscolhida.sinal.includes("u") ? " (baixa fiabilidade)" : ""}
              </p>
              <p className="rg-cartao-sub">Ao lado na tabela da Europa</p>
              <ol className="rg-vizinhas">
                {vizinhas.map(([c, v, l]) => (
                  <li key={c} data-esta={c === escolhida || undefined}>
                    <span className="rg-vizinha-lugar">{l}.º</span>
                    <Bandeira pais={c.slice(0, 2)} />
                    <span className="rg-vizinha-nome">{nomeDe(c)}<small>{NOME_PAIS.get(c.slice(0, 2))}</small></span>
                    <span className="rg-vizinha-valor">{valorCurto(v, ind)}</span>
                  </li>
                ))}
              </ol>
              <button type="button" className="rg-fechar" onClick={() => setEscolhida(null)}>Ver as nove regiões</button>
            </div>
          ) : (
            <div className="rg-cartao">
              <p className="rg-cartao-sub">Regiões de Portugal, da melhor posição para a pior</p>
              <ol className="rg-lista-pt">
                {[...doPT].sort((a, b) => a.lugar - b.lugar).map((x) => (
                  <li key={x.codigo}>
                    <button type="button" onClick={() => escolher(x.codigo)}>
                      <span className={`rg-amostra rg-q${quarto(x.lugar, de)}`} aria-hidden="true" />
                      <span className="rg-vizinha-nome">{nomeDe(x.codigo)}</span>
                      <span className="rg-vizinha-valor">{valorCurto(x.valor, ind)}</span>
                      <span className="rg-vizinha-lugar">{x.lugar}.º</span>
                    </button>
                  </li>
                ))}
              </ol>
              {doPT.length < CODIGOS_PT.length && (
                <p className="rg-nota">Sem valor publicado para {CODIGOS_PT.filter((c) => !porCodigo.has(c)).map(nomeDe).join(", ")}.</p>
              )}
            </div>
          )}
          <p className="rg-nota">
            Fonte: <a href={ind.url}>Eurostat</a>, {ind.ano}. A posição é contada do melhor valor (1.º) para o pior, entre as regiões com valor publicado.
          </p>
        </div>
      </div>

      <section className="rg-retrato" aria-labelledby="rg-retrato">
        <TituloSeccao id="rg-retrato" ler={<>Cada linha é um indicador e cada coluna uma região. O número é a posição entre todas as regiões da União Europeia. A cor representa a mesma informação: quanto mais escura, melhor a posição.</>}>Posição das nove regiões em cada indicador</TituloSeccao>
        <p className="rg-retrato-texto">Posição de cada região de Portugal entre as regiões da UE, em cada indicador. Escolha um valor para o ver no gráfico.</p>
        <div className="rg-tabela-caixa">
          <table className="rg-tabela">
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">Indicador</span></th>
                {CODIGOS_PT.map((c) => <th key={c} scope="col">{nomesPT[c]?.curto ?? nomesPT[c]?.nome ?? c}</th>)}
              </tr>
            </thead>
            <tbody>
              {indicadores.map((i) => (
                <tr key={i.chave}>
                  <th scope="row" title={`${i.nome}, ${i.ano}`}><span><IconeTema tema={i.tema} tamanho={16} />{i.nome}</span></th>
                  {CODIGOS_PT.map((c) => {
                    const x = i.regioes.find((y) => y[0] === c);
                    if (!x) return <td key={c} className="rg-vazio">–</td>;
                    const q = quarto(x[2], i.regioes.length);
                    return (
                      <td key={c}>
                        <button
                          type="button"
                          className={`rg-celula rg-q${q}`}
                          aria-label={`${nomesPT[c]?.nome}, ${i.nome}: ${x[2]}.º lugar entre ${i.regioes.length}`}
                          onClick={() => { setChave(i.chave); setEscolhida(c); document.querySelector(".rg-figura")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                        >
                          {x[2]}.º
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="rg-quartos rg-quartos-linha">
          {ROTULOS_QUARTO.map((t, k) => (
            <li key={t}><span className={`rg-amostra rg-q${k}`} aria-hidden="true" />{t}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
