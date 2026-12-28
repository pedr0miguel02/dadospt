"use client";

/**
 * Receitas e despesas de uma câmara: à esquerda, as receitas cobradas por capítulo;
 * ao centro, a câmara; à direita, as despesas pagas. A espessura de cada fita é o valor. No telemóvel, as
 * duas colunas viram duas barras empilhadas com a lista por baixo.
 *
 * Ao passar o rato (ou tocar) numa fita, numa barra ou numa linha da lista, o quadro por cima dá o valor
 * e o peso dessa parte; com vários anos, escolhe-se o ano.
 */
import { useState } from "react";

import { Leitura } from "@/components/GraficosPeriodo";
import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import type { Parcela } from "@/lib/contasCamaras";

const W = 1000;
const H = 440;
const ALTURA = 392; // altura útil das colunas
const TOPO = 24;
const ESPACO = 5; // entre parcelas
const XE = 262; // coluna das receitas
const XC = 486; // a câmara
const XD = 706; // coluna das despesas
const LARG = 14;
const LARGC = 28;

const eur = (v: number) => (v >= 999_995_000
  ? `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })} mil M€`
  : v >= 999_950
    ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} M€`
    : `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ")} mil €`);
const pct = (v: number, t: number) => `${Math.round((v / t) * 100)} %`;

export interface ContasAno { ano: string; receitas: Parcela[]; despesas: Parcela[] }

interface Bloco { p: Parcela; y0: number; y1: number; c0: number; c1: number }

function dispor(ps: Parcela[], escala: number, c0: number): Bloco[] {
  const n = ps.length;
  const total = ps.reduce((t, p) => t + p.valor, 0) * escala + ESPACO * (n - 1);
  let y = TOPO + (ALTURA - total) / 2;
  let c = c0;
  return ps.map((p) => {
    const h = Math.max(p.valor * escala, 1);
    const b = { p, y0: y, y1: y + h, c0: c, c1: c + h };
    y += h + ESPACO;
    c += h;
    return b;
  });
}

function fita(xa: number, a0: number, a1: number, xb: number, b0: number, b1: number): string {
  const m = (xa + xb) / 2;
  return `M${xa},${a0} C${m},${a0} ${m},${b0} ${xb},${b0} L${xb},${b1} C${m},${b1} ${m},${a1} ${xa},${a1} Z`;
}

/** Os nomes das parcelas pequenas encolhem-se ou somem, para não se sobreporem. */
function rotulo(b: Bloco) {
  const h = b.y1 - b.y0;
  return h >= 26 ? "inteiro" : h >= 12 ? "curto" : "nenhum";
}

export function FluxoDinheiro({ anos, nome }: { anos: ContasAno[]; nome: string }) {
  const [ano, setAno] = useState(anos[anos.length - 1].ano);
  const [fixo, setFixo] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const atual = anos.find((a) => a.ano === ano) ?? anos[anos.length - 1];
  const { receitas, despesas } = atual;
  const foco = sobre ?? fixo;
  const tr = receitas.reduce((t, p) => t + p.valor, 0);
  const td = despesas.reduce((t, p) => t + p.valor, 0);
  const escala = (ALTURA - ESPACO * (Math.max(receitas.length, despesas.length) - 1)) / Math.max(tr, td, 1);
  const centro = Math.max(tr, td) * escala;
  const yc = TOPO + (ALTURA - centro) / 2;
  const re = dispor(receitas, escala, yc + (centro - tr * escala) / 2);
  const de = dispor(despesas, escala, yc + (centro - td * escala) / 2);
  const descricao = `${nome}, ${atual.ano}. Receita cobrada: ${receitas.map((p) => `${p.nome} ${eur(p.valor)}`).join("; ")}. Despesa paga: ${despesas.map((p) => `${p.nome} ${eur(p.valor)}`).join("; ")}.`;

  // O que está em foco: "r:impostos_diretos" ou "d:pessoal"
  const [lado, chave] = foco ? foco.split(":") : [null, null];
  const lista = lado === "r" ? receitas : lado === "d" ? despesas : [];
  const emFoco = lista.find((p) => p.chave === chave);
  const indice = emFoco ? lista.indexOf(emFoco) : -1;
  const linhas = emFoco
    ? [{ nome: emFoco.nome, valor: `${eur(emFoco.valor)}, ${pct(emFoco.valor, lado === "r" ? tr : td)} da ${lado === "r" ? "receita cobrada" : "despesa paga"}`, cor: `fx-${lado}${Math.min(indice, 5)}` }]
    : [
        { nome: "Receita cobrada", valor: eur(tr), cor: "fx-r1" },
        { nome: "Despesa paga", valor: eur(td), cor: "fx-d1" },
      ];
  const eventos = (id: string) => ({
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setSobre(id); },
    onPointerLeave: () => setSobre(null),
    onClick: () => setFixo((f) => (f === id ? null : id)),
  });
  const classe = (id: string) => (foco === id ? " ativo" : "");

  return (
    <figure className={`fx${emFoco ? " fx-focado" : ""}`}>
      {anos.length > 1 && (
        <div className="fx-anos">
          <SeletorPeriodo legenda="Ano" opcoes={anos.map((a) => ({ valor: a.ano, rotulo: a.ano }))} valor={atual.ano} onMudar={setAno} />
        </div>
      )}
      <Leitura periodo={atual.ano} linhas={linhas} classe="fx-leitura" />
      <figcaption className="sr-only">{descricao}</figcaption>
      <svg className="fx-largo" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {re.map((b, k) => (
          <path key={`fr-${b.p.chave}`} className={`fx-fita fx-r fx-r${Math.min(k, 5)}${classe(`r:${b.p.chave}`)}`} d={fita(XE + LARG, b.y0, b.y1, XC, b.c0, b.c1)} {...eventos(`r:${b.p.chave}`)} />
        ))}
        {de.map((b, k) => (
          <path key={`fd-${b.p.chave}`} className={`fx-fita fx-d fx-d${Math.min(k, 5)}${classe(`d:${b.p.chave}`)}`} d={fita(XC + LARGC, b.c0, b.c1, XD, b.y0, b.y1)} {...eventos(`d:${b.p.chave}`)} />
        ))}
        <rect className="fx-camara" x={XC} y={yc} width={LARGC} height={centro} rx={3} />
        {re.map((b, k) => (
          <g key={`r-${b.p.chave}`} className={`fx-item${classe(`r:${b.p.chave}`)}`} {...eventos(`r:${b.p.chave}`)}>
            <rect className="fx-alvo" x={XE - 230} y={b.y0 - 2} width={230 + LARG} height={b.y1 - b.y0 + 4} />
            <rect className={`fx-bloco fx-r${Math.min(k, 5)}`} x={XE} y={b.y0} width={LARG} height={b.y1 - b.y0} rx={2} />
            {rotulo(b) !== "nenhum" && (
              <text className="fx-rotulo" x={XE - 10} y={(b.y0 + b.y1) / 2 + (rotulo(b) === "inteiro" ? -2 : 4)} textAnchor="end">
                <tspan className="fx-nome">{b.p.nome}</tspan>
                {rotulo(b) === "inteiro"
                  ? <tspan className="fx-valor" x={XE - 10} dy={15}>{eur(b.p.valor)}, {pct(b.p.valor, tr)}</tspan>
                  : <tspan className="fx-valor"> {eur(b.p.valor)}</tspan>}
              </text>
            )}
          </g>
        ))}
        {de.map((b, k) => (
          <g key={`d-${b.p.chave}`} className={`fx-item${classe(`d:${b.p.chave}`)}`} {...eventos(`d:${b.p.chave}`)}>
            <rect className="fx-alvo" x={XD} y={b.y0 - 2} width={230 + LARG} height={b.y1 - b.y0 + 4} />
            <rect className={`fx-bloco fx-d${Math.min(k, 5)}`} x={XD} y={b.y0} width={LARG} height={b.y1 - b.y0} rx={2} />
            {rotulo(b) !== "nenhum" && (
              <text className="fx-rotulo" x={XD + LARG + 10} y={(b.y0 + b.y1) / 2 + (rotulo(b) === "inteiro" ? -2 : 4)}>
                <tspan className="fx-nome">{b.p.nome}</tspan>
                {rotulo(b) === "inteiro"
                  ? <tspan className="fx-valor" x={XD + LARG + 10} dy={15}>{eur(b.p.valor)}, {pct(b.p.valor, td)}</tspan>
                  : <tspan className="fx-valor"> {eur(b.p.valor)}</tspan>}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className="fx-estreito" aria-hidden="true">
        {[{ titulo: "Receita cobrada", total: tr, ps: receitas, lado: "r" }, { titulo: "Despesa paga", total: td, ps: despesas, lado: "d" }].map((col) => (
          <div key={col.lado} className="fx-col">
            <p className="fx-col-titulo">{col.titulo} <b>{eur(col.total)}</b></p>
            <div className="fx-barra">
              {col.ps.map((p, k) => <span key={p.chave} className={`fx-${col.lado}${Math.min(k, 5)}${classe(`${col.lado}:${p.chave}`)}`} style={{ flexGrow: p.valor }} {...eventos(`${col.lado}:${p.chave}`)} />)}
            </div>
            <ul>
              {col.ps.map((p, k) => (
                <li key={p.chave} className={classe(`${col.lado}:${p.chave}`).trim() || undefined} {...eventos(`${col.lado}:${p.chave}`)}>
                  <span className={`fx-ponto fx-${col.lado}${Math.min(k, 5)}`} />{p.nome}<b>{eur(p.valor)}</b>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </figure>
  );
}
