"use client";

/**
 * O número grande no topo de cada indicador. Acompanha o gráfico: se o leitor
 * passar de trimestral para anual (ou mudar de vista), o número, a variação e
 * a frase passam para a mesma medida, para nunca se lerem duas coisas diferentes.
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState, ViewTransition } from "react";

import { partesDoValor, sufixoFluxo, valorComUnidade } from "@/lib/formato";
import { faceAoPeriodo } from "@/lib/frases";
import { anterior, converter, dataCurta, NOMES_FREQ_PLURAL, periodoLongo, POR_ANO } from "@/lib/periodos";
import type { Agregacao, Frequencia, Ponto, SerieCliente } from "@/lib/tipos";
import { variacaoDe } from "@/lib/variacao";
import { usarSerieViva } from "@/lib/vivo";
import { paginaDaFonte } from "@/lib/fonte";


import { LinhaDestaque } from "./LinhaDestaque";
import { Rolo } from "./Rolo";
import { Variacao } from "./Variacao";

export interface EstadoDestaque {
  /** A série cujos valores se mostram (a oficial, numa frequência com série própria). */
  serie: SerieCliente;
  pontos: Ponto[];
  freq: Frequencia;
  /** Valores calculados por nós a partir dos publicados (ver `metodo` e `origem`). */
  agregada: boolean;
  /** Série oficial publicada para esta frequência. */
  oficial: boolean;
  metodo: Agregacao | null;
  origem: Frequencia;
  /** O que é cada valor nesta frequência, quando é uma série oficial. */
  comoLer: string | null;
}

type Publicar = (e: EstadoDestaque) => void;
const Contexto = createContext<{ estado: EstadoDestaque | null; publicar: Publicar } | null>(null);

export function ProvedorDestaque({ children }: { children: React.ReactNode }) {
  const [estado, setEstado] = useState<EstadoDestaque | null>(null);
  const chave = useRef("");
  const publicar = useCallback<Publicar>((e) => {
    const k = `${e.serie.id}|${e.freq}`;
    if (k === chave.current) return;
    chave.current = k;
    setEstado(e);
  }, []);
  const valor = useMemo(() => ({ estado, publicar }), [estado, publicar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** O que o gráfico está a mostrar (frequência, se é agregado), para outras partes da página. */
export function usarEstadoDestaque(): EstadoDestaque | null {
  return useContext(Contexto)?.estado ?? null;
}

/** Usado pelo gráfico para dizer o que está a mostrar. */
export function usarPublicarDestaque(): Publicar | null {
  return useContext(Contexto)?.publicar ?? null;
}

function deOuDo(freq: Frequencia): string {
  return freq === "trimestral" || freq === "semestral" ? "do" : "de";
}

function notaAgregacao(agregacao: Agregacao | null, periodo: string, freq: Frequencia, freqOriginal: Frequencia): string | null {
  const per = `${deOuDo(freq)} ${periodoLongo(periodo, freq)}`;
  const origem = `a partir dos valores ${NOMES_FREQ_PLURAL[freqOriginal]} publicados pela fonte`;
  if (agregacao === "media") return `Média ${per}, calculada ${origem}.`;
  if (agregacao === "soma") return `Total ${per}, calculado ${origem}.`;
  if (agregacao === "fim") return `Valor no fim ${per} (o último dos valores ${NOMES_FREQ_PLURAL[freqOriginal]}).`;
  return null;
}

const subAnualDe = (f: Frequencia) => f !== "anual" && f !== "letivo";

interface Props {
  slug: string;
  serie: SerieCliente;
  fonte: { entidade: string; url: string | null; urlValor?: string | null };
  publicado: string | null;
}

export function Destaque({ slug, serie: serieGuardada, fonte, publicado }: Props) {
  // O valor mais recente da fonte, pedido ao abrir a página (ver lib/vivo.ts)
  const { serie } = usarSerieViva(serieGuardada);
  const estado = useContext(Contexto)?.estado ?? null;
  const s = estado?.serie ?? serie;
  const freq = estado?.freq ?? s.freq;
  const pontos = estado?.pontos ?? s.pontos;
  const agregada = estado?.agregada ?? false;
  const fonteMostrada = estado?.oficial ? estado.serie.fonte : null;

  const ult = [...pontos].reverse().find((x) => x[1] !== null) ?? serie.pontos[serie.pontos.length - 1];
  const p0 = partesDoValor(ult[1] as number, s.unidade, s.casas);
  const sufixo = sufixoFluxo(p0.sufixo, s.agregacao ?? (estado?.metodo === "soma" ? "soma" : null), freq);
  // Duas comparações: com o período anterior e com o mesmo período do ano anterior (nos anos, só a primeira)
  const opcoes = {
    tipo: s.tipo, freq, casas: s.casas, polaridade: s.polaridade, alvo: s.alvo, unidade: s.unidade,
    quebras: freq === s.freq ? s.quebras : s.quebras.map((q) => converter(q, s.freq, freq)), avaliarQuebra: s.avaliarQuebra,
  };
  const subAnual = subAnualDe(freq);
  // Sem ajustamento sazonal, a diferença face ao período anterior inclui o efeito da época do ano:
  // mostra-se, mas sem dizer se melhorou ou piorou (essa leitura fica para o mesmo período do ano anterior).
  const sazonal = subAnualDe(freq) && s.comparacao === "ano_anterior";
  const comparacoes = [
    { v: variacaoDe(pontos, { ...opcoes, homologa: false, ...(sazonal ? { polaridade: "neutra" as const } : {}) }), rotulo: "Período anterior" },
    ...(subAnual ? [{ v: variacaoDe(pontos, { ...opcoes, homologa: true }), rotulo: "Período homólogo" }] : []),
  ].filter((c): c is { v: NonNullable<typeof c.v>; rotulo: string } => c.v !== null);
  const nota = agregada ? notaAgregacao(estado?.metodo ?? null, ult[0], freq, estado?.origem ?? s.freq) : null;
  // De que período é o número grande; numa taxa de variação homóloga, também com que período compara
  const periodo = periodoLongo(ult[0], freq).replace(/^./, (c) => c.toUpperCase());
  const face = s.taxaFace === "homologa" && freq === s.freq && !agregada ? faceAoPeriodo(anterior(ult[0], freq, POR_ANO[freq]), freq) : null;
  const chave = `${s.id}|${freq}`;
  const mudou = useRef(false);
  if (chave !== `${serie.id}|${serie.freq}`) mudou.current = true;

  const fm = fonteMostrada ?? fonte;
  const url = paginaDaFonte(fm);

  return (
    <div className="indicador-resposta">
      <p className="valor-periodo">
        <span className="valor-periodo-rotulo">Último valor</span>
        <strong>{periodo}</strong>
        {face && <span className="valor-periodo-face">{face}</span>}
        {ult[2] ? <span className="valor-provisorio">provisório</span> : null}
      </p>
      <ViewTransition name={`numero-${slug}`} share="morfar" default="none">
        <p className="numero-grande">
          <Rolo texto={p0.numero} />
          {sufixo && <span className="numero-sufixo">{sufixo}</span>}
        </p>
      </ViewTransition>
      <div className={`indicador-mudanca${mudou.current ? " mudou" : ""}`} key={chave}>
        {nota && <p className="indicador-nota">{nota}{ult[2] ? " Inclui valores provisórios." : ""}</p>}
        {comparacoes.length > 0 && (
          <dl className="indicador-comparacoes">
            {comparacoes.map(({ v, rotulo }) => (
              <div key={rotulo}>
                <dt>{rotulo}<span>{periodoLongo(v.anterior[0], freq).replace(/^./, (c) => c.toUpperCase())}</span></dt>
                <dd className="comparacao-valor">{valorComUnidade(v.anterior[1] as number, s.unidade, s.casas)}</dd>
                <dd className="comparacao-variacao"><Variacao v={v} freq={freq} unidade={s.unidade} deTaxa={s.deTaxa} semTexto /></dd>
              </div>
            ))}
          </dl>
        )}
        <LinhaDestaque pontos={pontos} freq={freq} />
        <p className="indicador-meta">
          Fonte: {url ? <a href={url} rel="noopener">{fm.entidade}</a> : fm.entidade}
          {!fonteMostrada && publicado ? `, publicado a ${dataCurta(publicado)}` : ""}.
        </p>
      </div>
    </div>
  );
}
