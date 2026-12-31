"use client";

/**
 * As pessoas em situação de sem-abrigo em cada inquérito da ENIPSSA. Cada ano é uma parede de azulejos, um por cada cem pessoas: os
 * escuros são pessoas sem teto e os claros pessoas sem casa. Ao escolher um ano, ao lado ficam as regiões e o que é preciso saber sobre
 * essa contagem: quantos concelhos entraram, quais ficaram de fora e a variação só nos concelhos comparáveis.
 */
import { useEffect, useRef, useState } from "react";

import { numero, numeroComSinal } from "@/lib/formato";
import { REGIOES_SEM_ABRIGO, type AnoSemAbrigo, type DadosSemAbrigo } from "@/lib/semAbrigoTipos";

import "./semAbrigo.css";

const NB = "\u00a0";
const LADO = 8, PASSO = 10;

/** Um azulejo por cada cem pessoas, a contar de baixo: primeiro as pessoas sem casa, depois as sem teto. */
function Parede({ a, porLinha, alto }: { a: AnoSemAbrigo; porLinha: number; alto: number }) {
  const casa = Math.round(a.semCasa / 100), n = casa + Math.round(a.semTeto / 100);
  return (
    <svg className="sab-parede" viewBox={`0 0 ${porLinha * PASSO - 2} ${alto * PASSO - 2}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={(i % porLinha) * PASSO} y={(alto - 1 - Math.floor(i / porLinha)) * PASSO} width={LADO} height={LADO} rx="1.6"
          data-teto={i >= casa || undefined} style={{ "--l": Math.floor(i / porLinha) } as React.CSSProperties} />
      ))}
    </svg>
  );
}

export function SemAbrigo({ d }: { d: DadosSemAbrigo }) {
  const [k, setK] = useState(d.anos.length - 1);
  const [visivel, setVisivel] = useState(false);
  const [largo, setLargo] = useState(true);
  const raiz = useRef<HTMLDivElement>(null), botoes = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisivel(true); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el);
    const ro = new ResizeObserver(() => setLargo(el.clientWidth >= 620));
    ro.observe(el);
    return () => { io.disconnect(); ro.disconnect(); };
  }, []);

  const a = d.anos[k];
  const porLinha = largo ? 7 : 5;
  const alto = Math.max(...d.anos.map((x) => Math.ceil((Math.round(x.semCasa / 100) + Math.round(x.semTeto / 100)) / porLinha)));
  const maxRegiao = Math.max(...d.anos.flatMap((x) => Object.values(x.regioes).map((r) => r[0])));
  const maxSaidas = Math.max(...d.anos.map((x) => x.saidas ?? 0));
  const tecla = (e: React.KeyboardEvent) => {
    const novo = e.key === "ArrowRight" || e.key === "ArrowDown" ? k + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? k - 1 : e.key === "Home" ? 0 : e.key === "End" ? d.anos.length - 1 : null;
    if (novo === null) return;
    e.preventDefault();
    const n = Math.max(0, Math.min(d.anos.length - 1, novo));
    setK(n);
    botoes.current[n]?.focus();
  };

  return (
    <div className="sab" ref={raiz} data-visivel={visivel || undefined}>
      <div className="sab-esquerda">
        <p className="sab-legenda"><span><i data-teto aria-hidden="true" />Sem teto</span><span><i aria-hidden="true" />Sem casa</span><span className="sab-escala">Cada quadrado: cerca de 100 pessoas</span></p>
        <div className="sab-anos" role="radiogroup" aria-label="Ano do inquérito" onKeyDown={tecla} style={{ "--n": d.anos.length } as React.CSSProperties}>
          {d.anos.map((x, i) => (
            <button key={x.ano} ref={(el) => { botoes.current[i] = el; }} type="button" role="radio" aria-checked={i === k} tabIndex={i === k ? 0 : -1} onClick={() => setK(i)}
              aria-label={`${x.ano}: ${numero(x.total, 0)} pessoas, ${numero(x.semTeto, 0)} sem teto e ${numero(x.semCasa, 0)} sem casa`}>
              <Parede a={x} porLinha={porLinha} alto={alto} />
              <b>{numero(x.total, 0)}</b>
              <span>{x.ano}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="sab-ficha" aria-live="polite">
        <h3>31 de dezembro de {a.ano}</h3>
        <dl className="sab-valores">
          <div><dt><i data-teto aria-hidden="true" />Sem teto</dt><dd>{numero(a.semTeto, 0)}</dd></div>
          <div><dt><i aria-hidden="true" />Sem casa</dt><dd>{numero(a.semCasa, 0)}</dd></div>
          <div><dt>Total</dt><dd>{numero(a.total, 0)}</dd></div>
        </dl>
        <ol className="sab-regioes" aria-label={`Pessoas em situação de sem-abrigo por região em ${a.ano}`}>
          {REGIOES_SEM_ABRIGO.map(([id, nome]) => {
            const [t, teto, casa] = a.regioes[id], mil = a.porMil?.[id];
            return (
              <li key={id} data-dica={`${nome}: ${numero(teto, 0)} sem teto e ${numero(casa, 0)} sem casa`}>
                <span className="sab-regiao">{nome}{mil !== undefined && <small>{numero(mil, 2)} por mil residentes</small>}</span>
                <b>{numero(t, 0)}</b>
                <span className="sab-barra" aria-hidden="true"><i data-teto style={{ width: `${(teto / maxRegiao) * 100}%` }} /><i style={{ width: `${(casa / maxRegiao) * 100}%` }} /></span>
              </li>
            );
          })}
        </ol>
        <div className="sab-contagem">
          <p><b>{numero(a.contadas, 0)} dos {numero(d.concelhos, 0)} concelhos do continente contados.</b> {a.nota}</p>
          {a.variacao && (
            <p>
              Nos concelhos com resposta em {a.ano - 1} e em {a.ano}, a ENIPSSA calculou uma variação de <b>{numeroComSinal(a.variacao[0], 0)}{NB}%</b>:{" "}
              {numeroComSinal(a.variacao[1], 0)}{NB}% nas pessoas sem teto e {numeroComSinal(a.variacao[2], 0)}{NB}% nas pessoas sem casa.
            </p>
          )}
          <p><a href={a.url} target="_blank" rel="noreferrer">Relatório de {a.ano} (PDF)</a></p>
        </div>
      </div>

      {maxSaidas > 0 && (
        <div className="sab-saidas">
          <h3>Pessoas que passaram a ter habitação permanente</h3>
          <ol style={{ "--n": d.anos.length } as React.CSSProperties}>
            {d.anos.map((x, i) => (
              <li key={x.ano} data-aqui={i === k || undefined}>
                <div style={{ "--h": (x.saidas ?? 0) / maxSaidas } as React.CSSProperties}><i aria-hidden="true" /><b>{x.saidas === null ? "–" : numero(x.saidas, 0)}</b></div>
                <span>{x.ano}</span>
              </li>
            ))}
          </ol>
          <p>Número de pessoas que deixaram a situação de sem-abrigo durante o ano e obtiveram uma habitação permanente.</p>
        </div>
      )}
    </div>
  );
}
