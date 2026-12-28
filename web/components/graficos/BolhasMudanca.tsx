"use client";

/**
 * O que mudou de um ano para o outro: cada bolha é uma rubrica. A posição diz quanto cresceu ou encolheu, em percentagem; o
 * tamanho diz quanto dinheiro isso é. Assim distingue-se o que duplicou e pesa pouco do que subiu pouco e vale muito.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { enxame } from "@/lib/desenho";

import "./graficos.css";

export interface Mudou { chave: string; nome: string; onde: string; antes: number; agora: number }

const MARCAS = [-100, -50, -25, 0, 25, 50, 100, 200];
/** Escala da variação: raiz com sinal, para ±10 % não ficar colado ao zero; acima de +200 % fica tudo na última marca. */
const posicao = (p: number) => { const q = Math.max(-100, Math.min(p, 200)); return Math.sign(q) * Math.sqrt(Math.abs(q)); };
const [ESQ, DIR] = [posicao(-100), posicao(200)];

export function BolhasMudanca({ itens, formatar, rotulo }: { itens: Mudou[]; formatar: (v: number) => string; rotulo: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(900);
  const [ativa, setAtiva] = useState<string | null>(null);
  useEffect(() => {
    if (!caixa.current) return;
    const ro = new ResizeObserver(([e]) => setLargura(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(caixa.current);
    return () => ro.disconnect();
  }, []);
  const { bolhas, altura } = useMemo(() => {
    const max = Math.max(...itens.map((m) => Math.abs(m.agora - m.antes)), 1);
    const rMax = Math.min(largura * 0.075, 58);
    const margem = rMax + 4;
    const pontos = itens.map((m) => {
      const pct = m.antes > 0 ? (m.agora / m.antes - 1) * 100 : 200;
      return {
        m, pct, nova: m.antes <= 0,
        x: margem + ((posicao(pct) - ESQ) / (DIR - ESQ)) * (largura - 2 * margem),
        r: Math.max(Math.sqrt(Math.abs(m.agora - m.antes) / max) * rMax, 2.5),
      };
    });
    const y = enxame(pontos, 1.5);
    const meio = Math.max(...pontos.map((p, i) => Math.abs(y[i]) + p.r), 60) + 6;
    return { bolhas: pontos.map((p, i) => ({ ...p, y: y[i] + meio })), altura: meio * 2 };
  }, [itens, largura]);
  const margem = Math.min(largura * 0.075, 58) + 4;
  const xDe = (p: number) => margem + ((posicao(p) - ESQ) / (DIR - ESQ)) * (largura - 2 * margem);
  const a = bolhas.find((b) => b.m.chave === ativa);
  const variacao = (b: (typeof bolhas)[number]) => (b.nova ? "não existia no ano anterior" : `${b.pct >= 0 ? "mais" : "menos"} ${Math.abs(b.pct).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: Math.abs(b.pct) < 10 ? 1 : 0 })} %`);
  // As maiores levam o nome dentro, mas só quando cabe inteiro: a palavra mais comprida na largura e as linhas na altura
  const letra = (r: number) => Math.max(9.5, Math.min(13, r / 4.1));
  const cabe = (b: (typeof bolhas)[number]) => {
    const t = letra(b.r) * 0.57, l = b.r * 1.72; let linhas = 1, x = 0;
    for (const p of b.m.nome.split(" ")) { const w = p.length * t; if (w > l) return false; if (x && x + t + w > l) { linhas++; x = w; } else x += (x ? t : 0) + w; }
    return linhas <= Math.floor((b.r * 1.2) / (letra(b.r) * 1.12));
  };
  const comNome = [...bolhas].sort((p, q) => q.r - p.r).filter((b) => b.r > 26 && cabe(b)).slice(0, 10);
  return (
    <div className="bm" ref={caixa}>
      <p className="mc-quadro" aria-live="polite">
        {a ? <><b>{a.m.nome}</b><span>{a.m.onde && <>{a.m.onde}. </>}De {formatar(a.m.antes)} para {formatar(a.m.agora)}, {variacao(a)}.</span></>
          : <span>Cada círculo é uma rubrica: à direita as que aumentaram e à esquerda as que diminuíram. Quanto maior o círculo, maior a variação em euros.</span>}
      </p>
      <svg width={largura} height={altura + 26} viewBox={`0 0 ${largura} ${altura + 26}`} role="group" aria-label={rotulo} onPointerLeave={() => setAtiva(null)}>
        {MARCAS.filter((p) => largura > 560 || [-100, 0, 50, 200].includes(p)).map((p) => (
          <g key={p} className={p === 0 ? "bm-zero" : "bm-marca"}>
            <line x1={xDe(p)} x2={xDe(p)} y1={0} y2={altura} />
            <text x={xDe(p)} y={altura + 18} textAnchor="middle">{p === 0 ? "igual" : p === 200 ? (largura > 560 ? "+200 % ou mais" : "+200 %") : `${p > 0 ? "+" : "−"}${Math.abs(p)} %`}</text>
          </g>
        ))}
        {bolhas.map((b) => (
          <circle
            key={b.m.chave}
            cx={b.x} cy={b.y} r={b.r}
            className={`bm-bolha ${b.m.agora >= b.m.antes ? "sobe" : "desce"}${b.m.chave === ativa ? " ativa" : ""}`}
            tabIndex={b.r > 8 ? 0 : -1}
            role="img"
            aria-label={`${b.m.nome}: de ${formatar(b.m.antes)} para ${formatar(b.m.agora)}, ${variacao(b)}`}
            onPointerEnter={() => setAtiva(b.m.chave)}
            onPointerDown={() => setAtiva(b.m.chave)}
            onFocus={() => setAtiva(b.m.chave)}
          />
        ))}
        {comNome.map((b) => (
          <foreignObject key={b.m.chave} x={b.x - b.r * 0.86} y={b.y - b.r * 0.6} width={b.r * 1.72} height={b.r * 1.2} className="bm-nome" aria-hidden="true">
            <div style={{ fontSize: letra(b.r) }}><span>{b.m.nome}</span></div>
          </foreignObject>
        ))}
      </svg>
    </div>
  );
}
