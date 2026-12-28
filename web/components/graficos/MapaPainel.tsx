"use client";

/**
 * O mapa por concelho com o painel ao lado: escolhe-se a medida, o ano e o concelho. O painel diz o valor em palavras, mostra o lugar do concelho entre
 * todos (um ponto por concelho, empilhados pelo valor) e as pontas da lista.
 */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { classesMapa } from "@/lib/escalaMapa";
import { useLargura } from "@/lib/useLargura";

import { Correr } from "./Correr";
import { MapaValores } from "./MapaValores";

import "./painel.css";

export interface MedidaMapa {
  id: string; nome: string; curto?: string;
  /** O título da secção com esta medida: «Rendimento mediano em cada concelho». */
  titulo: string;
  anos: (number | string)[];
  /** Por concelho, um valor por ano. */
  v: Record<string, (number | null)[]>;
  pais: (number | null)[];
  /** O nome do valor do país: «Portugal», «Média do país». */
  nomePais?: string;
  casas?: number;
  /** Texto a seguir ao número nos balões e nas listas: «€», «%», «bombeiros». */
  un?: string;
  /** As cores do mapa com os mesmos limites em todos os anos (valores que se comparam de ano para ano). Sem isto, os limites são os de cada ano. */
  fixa?: boolean;
  /** O que o valor mede, para o «i». */
  nota?: React.ReactNode;
}

export function MapaPainel({ id, medidas, nomes, fonte, frase, info, inicial = "1106", sel: selFora, setSel: setSelFora, semDado = "Sem valor publicado" }: {
  id: string; medidas: MedidaMapa[]; nomes: Record<string, string>; fonte: string;
  /** A frase do painel: recebe a medida, o nome do concelho, o valor já escrito e o ano. */
  frase: (m: MedidaMapa, nome: string, valor: string, ano: number | string, codigo: string, i: number) => React.ReactNode;
  info?: React.ReactNode; inicial?: string; sel?: string; setSel?: (c: string) => void; semDado?: string;
}) {
  const [qual, setQual] = useState(medidas[0].id), m = medidas.find((x) => x.id === qual)!, [ano, setAno] = useState<number | string>(m.anos.at(-1)!), i = Math.max(0, m.anos.indexOf(ano)), k = m.anos.includes(ano) ? i : m.anos.length - 1, [selDentro, setSelDentro] = useState(inicial), sel = selFora ?? selDentro, setSel = setSelFora ?? setSelDentro, [caixa, L] = useLargura<HTMLDivElement>(520);
  const un = m.un ? `\u00a0${m.un}` : "", f = (v: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: m.casas ?? 0, maximumFractionDigits: m.casas ?? 0, useGrouping: "always" }), com = (v: number) => `${f(v)}${un}`;
  const { porCodigo, classes } = useMemo(() => classesMapa(Object.entries(m.v).flatMap(([c, l]) => l.flatMap((v, j) => (v === null || (!m.fixa && j !== k) ? [] : [{ codigo: `${c}|${j}`, valor: v }])))), [m, k]);
  const valores = useMemo(() => Object.fromEntries(Object.entries(m.v).map(([c, l]) => [c, l[k] ?? null])), [m, k]), ord = useMemo(() => Object.entries(valores).filter((x): x is [string, number] => x[1] !== null).sort((a, b) => b[1] - a[1]), [valores]), v = valores[sel] ?? null, pais = m.pais[k] ?? null, lugar = v === null ? 0 : ord.findIndex((x) => x[1] === v) + 1;
  /** Um ponto por concelho: agrupam-se em degraus iguais do valor, com as pontas muito afastadas encostadas à borda. */
  const pontos = useMemo(() => {
    const todos = Object.values(m.v).flatMap((l) => (m.fixa ? l : [l[k]])).filter((x): x is number => x !== null && x !== undefined).sort((a, b) => a - b), q = (p: number) => todos[Math.round(p * (todos.length - 1))], lo = Math.min(q(0.004), pais ?? Infinity), hi = Math.max(q(0.995), pais ?? -Infinity), n = Math.max(24, Math.floor(L / 11)), pilha = new Array<number>(n).fill(0), onde = (x: number) => Math.max(0, Math.min(n - 1, Math.floor(((x - lo) / (hi - lo || 1)) * n)));
    const l = [...ord].reverse().map(([c, x]) => { const b = onde(x); return { c, x, b, h: pilha[b]++ }; }), alto = Math.max(...pilha, 1), passo = Math.min(9, 150 / alto), r = Math.min(4.2, passo * 0.47, (L / n) * 0.44);
    return { l, n, passo, r, A: alto * passo + 14, xPais: pais === null ? null : ((onde(pais) + 0.5) / n) * L };
  }, [m, k, ord, pais, L]);
  const nome = nomes[sel] ?? sel, linha = ([c, x]: [string, number]) => <li key={c}><button type="button" aria-pressed={c === sel} onClick={() => setSel(c)}><span>{nomes[c] ?? c}</span><b>{com(x)}</b></button></li>;
  return (
    <section className="pgn-seccao" aria-labelledby={id}>
      <TituloSeccao id={id} fonte={fonte}>
        {m.titulo} em {m.anos[k]}
        <Info sobre="este mapa"><Ler>Quanto mais escuro o concelho, mais alto o valor. {m.anos.length > 1 ? (m.fixa ? "As cores têm os mesmos limites em todos os anos. " : "Os limites das cores são os de cada ano. ") : ""}Ao lado do mapa, cada ponto é um concelho, do valor mais baixo, à esquerda, para o mais alto, à direita; o ponto vermelho é o concelho escolhido e a linha é o valor do país.</Ler>{m.nota}{info}</Info>
      </TituloSeccao>
      <div className="pgn-escolhas">
        {medidas.length > 1 && <Seletor legenda="Mostrar" valor={qual} onMudar={setQual} opcoes={medidas.map((x) => ({ valor: x.id, rotulo: x.nome, curto: x.curto }))} />}
        {m.anos.length > 1 && <Correr anos={m.anos} k={k} setK={(j) => setAno(m.anos[j])} ms={1100} />}
      </div>
      <div className="mpp-lado">
        <MapaValores valores={valores} classe={(c) => porCodigo.get(`${c}|${k}`)} escolhido={sel} aoEscolher={setSel} rotulo={`${m.titulo} em ${m.anos[k]}`} dica={(_, x) => (x === null ? semDado : com(x))}
          legenda={<ul className="mpp-classes" aria-label="Cores do mapa">{classes.map((c) => <li key={c.rotulo}><i className={`mapa-${c.indice + 1}`} />{c.rotulo}</li>)}{ord.length < 308 && <li><i className="mpp-vazio" />{semDado}</li>}</ul>} />
        <div className="mpp-painel">
          <div className="mpp-escolher" data-sem-imagem=""><ListaPendente rotulo="Concelho" procurar valor={sel} onMudar={setSel} opcoes={Object.entries(nomes).sort((a, b) => a[1].localeCompare(b[1], "pt")).map(([c, n]) => ({ valor: c, rotulo: n }))} /></div>
          <p className="pgn-frase" aria-live="polite">{v === null ? <>Não há valor publicado para {nome} em {m.anos[k]}.</> : <>{frase(m, nome, com(v), m.anos[k], sel, k)} {pais !== null && <>{m.nomePais ?? "No país"}: {com(pais)}. </>}É o {lugar.toLocaleString("pt-PT", { useGrouping: "always" })}.º valor mais alto de {ord.length} concelhos.</>}</p>
          <div ref={caixa} className="mpp-pontos"><svg viewBox={`0 0 ${L} ${pontos.A + 22}`} width={L} height={pontos.A + 22} role="img" aria-label={`Lugar de ${nome} entre os concelhos`}>
            {pontos.xPais !== null && <g className="mpp-pais"><line x1={pontos.xPais} x2={pontos.xPais} y1={12} y2={pontos.A} /><text x={pontos.xPais} y={9} textAnchor={pontos.xPais < 50 ? "start" : pontos.xPais > L - 50 ? "end" : "middle"}>País: {com(pais!)}</text></g>}
            <line className="mpp-base" x1={0} x2={L} y1={pontos.A} y2={pontos.A} />
            {pontos.l.map((p) => <circle key={p.c} r={p.c === sel ? Math.max(5, pontos.r + 1) : pontos.r} cx={((p.b + 0.5) / pontos.n) * L} cy={pontos.A - 3 - (p.h + 0.5) * pontos.passo} data-eu={p.c === sel || undefined} data-dica={`${nomes[p.c] ?? p.c}\n${com(p.x)}`} onClick={() => setSel(p.c)} />)}
            <text x={0} y={pontos.A + 16}>{com(ord.at(-1)?.[1] ?? 0)}</text><text x={L} y={pontos.A + 16} textAnchor="end">{com(ord[0]?.[1] ?? 0)}</text>
          </svg></div>
          <div className="mpp-pontas"><div><h3>Mais alto</h3><ol>{ord.slice(0, 5).map(linha)}</ol></div><div><h3>Mais baixo</h3><ol>{ord.slice(-5).reverse().map(linha)}</ol></div></div>
        </div>
      </div>
    </section>
  );
}
