"use client";

/**
 * O dinheiro anda à roda: o aro é tudo o que se apostou num ano e volta a ser apostado; o fio que sai em baixo é o que fica, com a grossura
 * na mesma proporção.
 */
import { useState } from "react";

import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type AnoJogo, eur, num } from "@/lib/jogo";

const ARO = 58, R = 128, MOEDAS = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 2 * Math.PI; return [200 + R * Math.sin(a), 186 - R * Math.cos(a), (a * 180) / Math.PI].map((v) => Math.round(v * 10) / 10); });
const mil = (v: number) => (v >= 1000 ? `${num(v / 1000, 1)} mil milhões` : `${num(v)} milhões`);

export function Roda({ ano, partes, imposto }: { ano: number; partes: AnoJogo[]; imposto: number }) {
  const [q, setQ] = useState<AnoJogo["id"]>("tudo"), p = partes.find((x) => x.id === q)!, fio = Math.max(1.2, (ARO * p.fica) / 100), voltam = 100 - p.fica;
  return (
    <section className="jog-heroi" aria-labelledby="jog-roda">
      <div className="jog-heroi-texto">
        <TituloSeccao id="jog-roda" fonte="SRIJ, Turismo de Portugal, atividade do jogo online" ler={<>A roda é tudo o que se apostou em {ano}: anda à volta porque quem ganha volta a apostar. O fio que sai por baixo é o que fica nas casas de jogo, com a grossura na mesma proporção: se a roda valesse 100 euros, o fio valeria {num(p.fica, 2)}.</>}>De cada 100 euros apostados, ficam {num(p.fica, 2)}</TituloSeccao>
        <div className="jog-escolha"><Seletor legenda="Ver" valor={q} onMudar={(v) => setQ(v as AnoJogo["id"])} opcoes={partes.map((x) => ({ valor: x.id, rotulo: x.nome, curto: x.id === "desporto" ? "Desporto" : undefined }))} /></div>
        <p>Em {ano} apostaram‑se <b>{mil(p.apostado)} de euros</b>{q === "desporto" ? " em jogos e provas desportivas" : q === "casino" ? " no casino online" : " nos sítios de jogo autorizados"}. Não é tudo dinheiro novo: quem ganha volta a apostar, e cada aposta conta outra vez.</p>
        <dl>
          <div><dt>Voltaram em prémios</dt><dd>{mil(p.premios)} de euros</dd></div>
          <div><dt>Ficaram nas casas de jogo</dt><dd>{num(p.receita, 1)} milhões de euros</dd></div>
          {q === "tudo" && <div><dt>Desses, foram para o imposto do jogo</dt><dd>{num(imposto, 1)} milhões de euros</dd></div>}
        </dl>
      </div>
      <div className="jog-roda">
        <svg viewBox="0 0 400 440" role="img" aria-label={`De cada 100 euros apostados em ${ano}, ${num(voltam, 2)} voltaram em prémios e ${num(p.fica, 2)} ficaram nas casas de jogo`}>
          <circle cx={200} cy={186} r={R} className="jog-aro" strokeWidth={ARO} />
          <g className="jog-gira">{MOEDAS.map(([x, y, g], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${g})`} className="jog-moeda"><circle r={21} /><circle r={15.5} /><path d="M6 -6.5A8.5 8.5 0 1 0 6 6.5M-11 -2.2H2.5M-11 2.2H1.5" /></g>)}</g>
          <path d="M200 316V420" className="jog-fio" strokeWidth={fio} /><path d="M200 316V420" className="jog-gotas" strokeWidth={Math.min(7, fio)} />
          <text x={200} y={176} textAnchor="middle" className="jog-centro">{eur(voltam, 2)}</text><text x={200} y={204} textAnchor="middle" className="jog-centro-2">voltam</text>
        </svg>
        <p className="jog-fica"><b><Rolo texto={num(p.fica, 2)} sempre />{"\u00a0"}€</b> ficam</p>
      </div>
    </section>
  );
}
