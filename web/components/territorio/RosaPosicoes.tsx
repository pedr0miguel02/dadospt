"use client";

/**
 * A impressão digital de um território: uma pétala por indicador, tanto mais comprida quanto mais alto é o seu lugar entre os
 * outros territórios (a ponta é o 1.º, o valor mais alto; junto ao centro, o mais baixo). As pétalas da mesma cor são do
 * mesmo tema. Mais comprida não significa melhor: significa que o valor é mais alto.
 */
import { useState } from "react";

import Link from "@/components/Ligacao";

import "@/components/graficos/graficos.css";
import "./territorio.css";

export interface Petala { chave: string; nome: string; curto: string; tema: string; cor: number; posicao: number; de: number; valor: string; periodo: string; href: string }

export function RosaPosicoes({ petalas, entre }: { petalas: Petala[]; entre: string }) {
  const [ativa, setAtiva] = useState(0);
  const n = petalas.length;
  const [C, R0, R1] = [250, 46, 178];
  const passo = (2 * Math.PI) / n;
  const p = (a: number, r: number) => [C + r * Math.sin(a), C - r * Math.cos(a)].map((v) => Math.round(v * 10) / 10);
  const raio = (q: Petala) => R0 + ((q.de - q.posicao + 1) / q.de) * (R1 - R0);
  const petala = (i: number, r: number) => {
    const [a0, a1] = [(i - 0.5) * passo + 0.03, (i + 0.5) * passo - 0.03];
    const [x0, y0] = p(a0, R0); const [x1, y1] = p(a0, r); const [x2, y2] = p(a1, r); const [x3, y3] = p(a1, R0);
    return `M${x0} ${y0}L${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${R0} ${R0} 0 0 0 ${x0} ${y0}z`;
  };
  const a = petalas[ativa];
  const grupos = [...new Map(petalas.map((q) => [q.tema, q.cor])).entries()];
  return (
    <div className="rp">
      <svg className="rp-rosa" viewBox="-34 24 568 452" role="group" aria-label={`Posição em cada indicador, entre ${entre}`}>
        {[0.25, 0.5, 0.75, 1].map((f) => <circle key={f} cx={C} cy={C} r={R0 + f * (R1 - R0)} className="rp-anel" />)}
        {petalas.map((q, i) => {
          const meio = i * passo; // a primeira pétala aponta para cima
          const [tx, ty] = p(meio, R1 + 13);
          const lado = Math.sin(meio);
          return (
            <g key={q.chave} className={`rp-petala gc-${q.cor}${i === ativa ? " ativa" : ""}`} tabIndex={0} role="img" aria-label={`${q.nome}: ${q.valor}, ${q.posicao}.º de ${q.de}`} onPointerEnter={() => setAtiva(i)} onPointerDown={() => setAtiva(i)} onFocus={() => setAtiva(i)}>
              <path d={petala(i, R1)} className="rp-fundo" />
              <path d={petala(i, raio(q))} className="rp-forma" />
              <text x={tx} y={ty + 4} textAnchor={Math.abs(lado) < 0.1 ? "middle" : lado > 0 ? "start" : "end"}>{q.curto}</text>
            </g>
          );
        })}
        <text x={C} y={C - 2} textAnchor="middle" className="rp-lugar">{a.posicao}.º</text>
        <text x={C} y={C + 18} textAnchor="middle" className="rp-de">de {a.de}</text>
      </svg>
      <div className="rp-lado">
        <div className="rp-ficha" aria-live="polite">
          <p className="rp-tema"><span className={`gc-ponto gc-${a.cor}`} />{a.tema}</p>
          <p className="rp-nome"><Link href={a.href}>{a.nome}</Link></p>
          <p className="rp-valor"><b>{a.valor}</b><span>{a.periodo}</span></p>
          <p className="rp-pos">{a.posicao === 1 ? `O valor mais alto entre ${entre}` : a.posicao === a.de ? `O valor mais baixo entre ${entre}` : `${a.posicao}.º valor mais alto entre ${entre}`}</p>
        </div>
        <ul className="rp-temas">{grupos.map(([t, c]) => <li key={t}><span className={`gc-ponto gc-${c}`} />{t}</li>)}</ul>
        <p className="rp-nota">Quanto mais comprida a pétala, mais alto o valor. Um valor mais alto não significa um resultado melhor.</p>
      </div>
    </div>
  );
}
