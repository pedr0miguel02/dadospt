"use client";

/**
 * Página do concelho: os impostos municipais (quatro cartões que seguem o mesmo ano) e o Fundo de
 * Financiamento da Descentralização (um ano de cada vez).
 */
import { useRef, useState } from "react";

import { indicePonteiro, usePeriodo } from "@/components/GraficosPeriodo";
import { SeletorPeriodo } from "@/components/SeletorPeriodo";

const eur = (v: number) => (v >= 999_995_000
  ? `${(v / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 2 })} mil M€`
  : v >= 999_950
    ? `${(v / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 1 })} M€`
    : v >= 1e3
      ? `${Math.round(v / 1e3).toLocaleString("pt-PT").replace(/\s/g, " ")} mil €`
      : `${Math.round(v).toLocaleString("pt-PT")} €`);

export interface SerieImposto { chave: string; rotulo: string; valores: (number | null)[] }

function Mini({ serie, anos, atual, estado }: { serie: SerieImposto; anos: string[]; atual: number; estado: ReturnType<typeof usePeriodo> }) {
  const fila = useRef<HTMLSpanElement>(null);
  const max = Math.max(...serie.valores.map((v) => v ?? 0), 1);
  const v = serie.valores[atual];
  return (
    <li className="cm-imposto">
      <span className="cm-impostos-nome">{serie.rotulo}</span>
      <span className="cm-impostos-valor">{v !== null && v !== undefined ? eur(v) : "sem dados"}</span>
      <span
        ref={fila}
        className="cm-impostos-serie"
        aria-hidden="true"
        onPointerMove={(e) => estado.setSobre(indicePonteiro(e, fila.current, anos.length))}
        onPointerDown={(e) => { const k = indicePonteiro(e, fila.current, anos.length); if (k !== null) estado.setFixo(k); }}
        onPointerLeave={() => estado.setSobre(null)}
      >
        {serie.valores.map((x, k) => (
          <span key={anos[k]} className={k === atual ? "ativo" : undefined}>
            <i style={{ height: `${Math.max(((x ?? 0) / max) * 100, x ? 3 : 0)}%` }} />
          </span>
        ))}
      </span>
      <span className="cm-impostos-anos">
        {atual === 0 ? <b>{anos[0]}</b> : <span>{anos[0]}</span>}
        {atual > 0 && atual < anos.length - 1 && <b>{anos[atual]}</b>}
        {atual === anos.length - 1 ? <b>{anos[atual]}</b> : <span>{anos[anos.length - 1]}</span>}
      </span>
    </li>
  );
}

/** Quatro cartões (IMI, IMT, IUC, derrama): passar por um ano num deles muda os quatro. */
export function ImpostosCamara({ anos, series }: { anos: string[]; series: SerieImposto[] }) {
  const estado = usePeriodo(anos.length, anos.length - 1);
  const texto = `${anos[estado.atual]}: ${series.map((s) => `${s.rotulo} ${s.valores[estado.atual] != null ? eur(s.valores[estado.atual]!) : "sem dados"}`).join("; ")}`;
  return (
    <div
      className="cm-impostos-caixa"
      role="slider"
      tabIndex={0}
      aria-label="Impostos municipais cobrados em cada ano. Use as setas para mudar de ano."
      aria-valuemin={0}
      aria-valuemax={anos.length - 1}
      aria-valuenow={estado.atual}
      aria-valuetext={texto}
      onKeyDown={estado.teclas}
    >
      <ul className="cm-impostos">
        {series.map((s) => <Mini key={s.chave} serie={s} anos={anos} atual={estado.atual} estado={estado} />)}
      </ul>
    </div>
  );
}

export interface FfdAno { ano: string; areas: { area: string; valor: number }[] }

/** O que o Estado transfere para a câmara em cada área, um ano de cada vez. */
export function FfdCamara({ anos }: { anos: FfdAno[] }) {
  const [ano, setAno] = useState(anos[anos.length - 1].ano);
  const atual = anos.find((a) => a.ano === ano) ?? anos[anos.length - 1];
  // A mesma escala em todos os anos, para a barra crescer ou encolher de um ano para o outro
  const max = Math.max(...anos.flatMap((a) => a.areas.map((x) => x.valor)), 1);
  const todas = [...new Set(anos.flatMap((a) => a.areas.map((x) => x.area)))];
  return (
    <div className="cm-ffd-caixa">
      {anos.length > 1 && <SeletorPeriodo legenda="Ano" opcoes={anos.map((a) => ({ valor: a.ano, rotulo: a.ano }))} valor={atual.ano} onMudar={setAno} />}
      <ul className="cm-ffd" aria-live="polite">
        {todas.map((area) => {
          const v = atual.areas.find((x) => x.area === area)?.valor;
          return (
            <li key={area} className={v ? undefined : "vazio"}>
              <span>{area}</span>
              <span className="cm-ffd-barra"><span style={{ width: `${((v ?? 0) / max) * 100}%` }} /></span>
              <b>{v ? eur(v) : "sem verba"}</b>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
