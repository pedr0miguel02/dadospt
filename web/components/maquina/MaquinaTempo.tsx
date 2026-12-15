"use client";

/**
 * A máquina do tempo: arrasta-se a fita dos anos por baixo da agulha (ou carrega-se num dos anos marcados) e cada
 * indicador mostra o valor desse ano ao lado do mais recente, numa régua que vai do valor mais baixo ao mais alto da
 * série.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import Link from "@/components/Ligacao";
import { numero } from "@/lib/formato";
import { GRUPOS_MAQUINA, type IndicadorMaquina } from "@/lib/maquinaTipos";
import { TituloSeccao } from "@/components/TituloSeccao";

const PX_ANO = 18;
const MARCOS = [
  { ano: 1974, rotulo: "25 de Abril" },
  { ano: 1986, rotulo: "Entrada na CEE" },
  { ano: 1999, rotulo: "Chegada do euro" },
  { ano: 2011, rotulo: "Pedido de ajuda" },
  { ano: 2020, rotulo: "Pandemia" },
];

function Fita({ ano, min, max, onAno }: { ano: number; min: number; max: number; onAno: (a: number) => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(600);
  const [arrasto, setArrasto] = useState<{ x0: number; a0: number; px: number } | null>(null);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLargura(el.clientWidth));
    ro.observe(el);
    setLargura(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  // Enquanto se arrasta, a fita segue o dedo ao píxel; ao largar, encaixa no ano mais perto
  const posicao = arrasto ? arrasto.px : ano;
  const deslocar = largura / 2 - (posicao - min) * PX_ANO;
  const anos = [];
  for (let a = min; a <= max; a++) anos.push(a);
  return (
    <div className="mq-fita" ref={caixa} data-arrasto={arrasto ? "" : undefined}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setArrasto({ x0: e.clientX, a0: ano, px: ano }); }}
      onPointerMove={(e) => {
        if (!arrasto) return;
        const px = Math.min(max, Math.max(min, arrasto.a0 - (e.clientX - arrasto.x0) / PX_ANO));
        setArrasto({ ...arrasto, px });
        const r = Math.round(px);
        if (r !== ano) onAno(r);
      }}
      onPointerUp={() => setArrasto(null)} onPointerCancel={() => setArrasto(null)}>
      <div className="mq-fita-anos" style={{ transform: `translateX(${deslocar}px)` }} aria-hidden="true">
        {anos.map((a) => (
          <span key={a} className="mq-fita-ano" data-decada={a % 10 === 0 ? "" : undefined} data-marco={MARCOS.some((m) => m.ano === a) ? "" : undefined}
            style={{ left: (a - min) * PX_ANO }}>
            <i />
            {a % 10 === 0 && <b>{a}</b>}
          </span>
        ))}
      </div>
      <span className="mq-agulha" aria-hidden="true" />
    </div>
  );
}

export function MaquinaTempo({ indicadores }: { indicadores: IndicadorMaquina[] }) {
  const max = useMemo(() => Math.max(...indicadores.flatMap((i) => Object.keys(i.valores).map(Number))), [indicadores]);
  const min = 1960;
  const [ano, setAno] = useState(1986);
  const comDados = indicadores.filter((i) => i.valores[ano] !== undefined).length;

  return (
    <div className="mq">
      <section className="mq-comando" aria-labelledby="mq-ano">
        <TituloSeccao id="mq-ano" base="mq-ano">
          <span className="sr-only">Ano escolhido: </span>
          {String(ano).split("").map((c, k) => <span key={`${k}-${c}`} className="mq-digito">{c}</span>)}
        </TituloSeccao>
        <p className="mq-resumo">
          {comDados} dos {indicadores.length} indicadores têm um valor de {ano}. Do lado direito, o valor mais recente de cada um.
        </p>
        <div className="mq-fita-caixa">
          <Fita ano={ano} min={min} max={max} onAno={setAno} />
          {/* O cursor do teclado (setas) e dos leitores de ecrã; a fita é a sua cara */}
          <input className="mq-cursor" type="range" min={min} max={max} step={1} value={ano} aria-label="Ano"
            onChange={(e) => setAno(Number(e.target.value))} />
        </div>
        <div className="mq-marcos" role="group" aria-label="Anos marcados">
          {MARCOS.map((m) => (
            <button key={m.ano} type="button" onClick={() => setAno(m.ano)} aria-pressed={ano === m.ano}>
              <strong>{m.ano}</strong><span>{m.rotulo}</span>
            </button>
          ))}
        </div>
      </section>

      {GRUPOS_MAQUINA.map((g) => {
        const lista = indicadores.filter((i) => i.grupo === g);
        if (!lista.length) return null;
        return (
          <section key={g} className="mq-grupo" aria-labelledby={`mq-${g}`}>
            <TituloSeccao id={`mq-${g}`}>{g}</TituloSeccao>
            <ul className="mq-linhas">
              {lista.map((i) => {
                const v = i.valores[ano];
                const anos = Object.keys(i.valores).map(Number);
                const primeiro = Math.min(...anos);
                const pos = (x: number) => ((x - i.min) / (i.max - i.min || 1)) * 100;
                const fmt = (x: number) => `${numero(x, i.casas)}${i.sufixo}`;
                return (
                  <li key={i.id} className="mq-linha" data-sem={v === undefined ? "" : undefined}>
                    <Link href={i.href} className="mq-nome">{i.nome}</Link>
                    <div className="mq-entao">
                      <span className="mq-quando">{i.qual ? `${i.qual} de ${ano}` : ano}</span>
                      <span className="mq-valor">{v === undefined ? (ano < primeiro ? `Só desde ${primeiro}` : "Sem valor") : fmt(v)}</span>
                    </div>
                    <div className="mq-regua" aria-hidden="true">
                      <span className="mq-regua-linha" />
                      {v !== undefined && (
                        <span className="mq-regua-entre" style={{ left: `${Math.min(pos(v), pos(i.agora.v))}%`, width: `${Math.abs(pos(i.agora.v) - pos(v))}%` }} />
                      )}
                      {v !== undefined && <span className="mq-ponto mq-ponto-entao" style={{ left: `${pos(v)}%` }} />}
                      <span className="mq-ponto mq-ponto-agora" style={{ left: `${pos(i.agora.v)}%` }} />
                      <span className="mq-regua-min">{numero(i.min, i.casas)}</span>
                      <span className="mq-regua-max">{numero(i.max, i.casas)}</span>
                    </div>
                    <div className="mq-agora">
                      <span className="mq-quando">{i.agora.quando}</span>
                      <span className="mq-valor">{fmt(i.agora.v)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
