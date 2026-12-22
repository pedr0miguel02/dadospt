"use client";

/**
 * O dinheiro do Estado num só desenho: à esquerda de onde vem, ao centro o ano, à direita para onde vai. A largura de cada faixa é o
 * valor. Quando se gasta mais do que se recebe, a diferença entra à esquerda como dívida nova; quando sobra, sai à direita. Mudar de
 * ano faz as faixas deslizar; passar por uma delas mostra o valor; carregar escolhe-a, e a página explica-a por baixo.
 */
import { useMemo, useState } from "react";

import type { DadosContas, GrupoReceita } from "@/lib/contasEstadoTipos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

export const COR_GRUPO: Record<GrupoReceita, string> = { contribuicoes: "var(--cat-2)", consumo: "var(--cat-1)", rendimento: "var(--cat-4)", resto: "var(--cat-0)" };
export const COR_FUNCAO: Record<string, string> = {
  GF10: "var(--cat-2)", GF07: "var(--cat-3)", GF01: "var(--cat-0)", GF09: "var(--cat-1)", GF04: "var(--cat-5)", GF03: "var(--cat-4)", GF02: "var(--s-oliva)", GF08: "var(--cat-6)", GF05: "var(--cst-verde)", GF06: "var(--s-castanho)",
};

interface No { id: string; nome: string; valor: number; cor: string; tipo: "receita" | "despesa" | "saldo" }

/** As alturas de cada lado: as faixas pequenas guardam pelo menos a altura de uma linha de texto. */
function empilhar(valores: number[], k: number, topo: number, altura: number, linha: number) {
  const vaga = valores.map((v) => (v > 0 ? Math.max(v * k, linha) : 0));
  const usados = vaga.reduce((s, v) => s + v, 0), n = vaga.filter((v) => v > 0).length;
  const folga = n > 1 ? Math.min((altura - usados) / (n - 1), 14) : 0;
  let y = topo + Math.max(0, (altura - usados - folga * (n - 1)) / 2);
  return valores.map((v, i) => { const y0 = y + (vaga[i] - v * k) / 2; if (vaga[i] > 0) y += vaga[i] + folga; return y0; });
}

export function Fluxo({ dados, k, modo, escolhido, aoEscolher, formatar }: {
  dados: DadosContas; k: number; modo: "e" | "p"; escolhido: string | null; aoEscolher: (id: string) => void; formatar: (v: number) => string;
}) {
  const [ref, L] = useLargura<HTMLDivElement>(1160);
  const [em, setEm] = useState<string | null>(null);
  const estreito = L < 860;
  const H = estreito ? 940 : 640;
  const saldo = dados.saldo[modo][k];
  const nos = useMemo(() => {
    const esq: No[] = dados.origens.map((o) => ({ id: o.id, nome: estreito ? o.curto : o.nome, valor: o[modo][k], cor: COR_GRUPO[o.grupo], tipo: "receita" }));
    const dir: No[] = [...dados.funcoes].sort((a, b) => b.e[dados.anos.length - 1] - a.e[dados.anos.length - 1]).map((f) => ({ id: f.id, nome: f.nome, valor: f[modo][k], cor: COR_FUNCAO[f.id] ?? "var(--cat-0)", tipo: "despesa" }));
    esq.push({ id: "defice", nome: estreito ? "Défice" : "Défice, pago com dívida nova", valor: Math.max(-saldo, 0), cor: "var(--agravamento)", tipo: "saldo" });
    dir.push({ id: "excedente", nome: "Excedente", valor: Math.max(saldo, 0), cor: "var(--melhoria)", tipo: "saldo" });
    return { esq, dir };
  }, [dados, k, modo, estreito, saldo]);
  const nE = nos.esq.length;
  const vivos = useAnimadoLista(useMemo(() => [...nos.esq, ...nos.dir].map((n) => n.valor), [nos]), 620);
  const vE = vivos.slice(0, nE), vD = vivos.slice(nE);
  const total = Math.max(vE.reduce((s, v) => s + v, 0), vD.reduce((s, v) => s + v, 0), 0.001);
  const linha = estreito ? 31 : 21;
  // A escala deixa espaço para os rótulos das faixas pequenas
  const topo = 10, util = H - 20;
  const escala = (() => {
    let e = (util * 0.86) / total;
    for (let i = 0; i < 12; i++) {
      const uso = (vs: number[]) => vs.filter((v) => v > 0).reduce((s, v) => s + Math.max(v * e, linha) + 3, 0);
      if (Math.max(uso(vE), uso(vD)) <= util) break;
      e *= 0.95;
    }
    return e;
  })();
  const yE = empilhar(vE, escala, topo, util, linha), yD = empilhar(vD, escala, topo, util, linha);
  const barra = estreito ? 7 : 12;
  // À esquerda os nomes são mais compridos («Fundos europeus e outras transferências»)
  const [textoE, textoD] = estreito ? [0, 0] : [326, 246];
  const xE = textoE, xD = L - textoD - barra;
  const centroW = estreito ? 10 : 128;
  const xC = (xE + barra + xD) / 2 - centroW / 2;
  const hC = total * escala, yC = topo + (util - hC) / 2;
  const acum = (vs: number[]) => { let y = yC; return vs.map((v) => { const y0 = y; y += v * escala; return y0; }); };
  const cE = acum(vE), cD = acum(vD);
  const faixa = (x0: number, y0: number, x1: number, y1: number, h: number) => {
    const m = (x0 + x1) / 2;
    return `M${x0} ${y0}C${m} ${y0} ${m} ${y1} ${x1} ${y1}V${y1 + h}C${m} ${y1 + h} ${m} ${y0 + h} ${x0} ${y0 + h}Z`;
  };
  const ativo = em ?? escolhido;
  const no = (n: No, i: number, lado: "e" | "d") => {
    const v = lado === "e" ? vE[i] : vD[i];
    if (v <= 0.0001) return null;
    const h = Math.max(v * escala, 0.8);
    const y = lado === "e" ? yE[i] : yD[i], yc = lado === "e" ? cE[i] : cD[i];
    const apagado = em !== null && em !== n.id;
    const clica = n.tipo !== "saldo";
    const d = lado === "e" ? faixa(xE + barra, y, xC, yc, h) : faixa(xC + centroW, yc, xD, y, h);
    const meio = y + h / 2;
    const xT = estreito ? (lado === "e" ? barra + 7 : L - barra - 7) : (lado === "e" ? xE - 12 : xD + barra + 12);
    const ancora = estreito ? (lado === "e" ? "start" : "end") : (lado === "e" ? "end" : "start");
    const duas = estreito;
    return (
      <g
        key={n.id} className={`cst-no${apagado ? " apagado" : ""}${ativo === n.id ? " ativo" : ""}`} data-dica={`${n.nome}: ${formatar(n.valor)}`}
        role={clica ? "button" : undefined} tabIndex={clica ? 0 : undefined} aria-pressed={clica ? escolhido === n.id : undefined} aria-label={`${n.nome}: ${formatar(n.valor)}`}
        onPointerEnter={() => setEm(n.id)} onPointerLeave={() => setEm(null)} onFocus={() => setEm(n.id)} onBlur={() => setEm(null)}
        onClick={() => clica && aoEscolher(n.id)} onKeyDown={(e) => { if (clica && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); aoEscolher(n.id); } }}
      >
        <path d={d} className="cst-faixa" style={{ fill: n.cor }} />
        <rect x={lado === "e" ? xE : xD} y={y} width={barra} height={h} rx={Math.min(3, h / 2)} style={{ fill: n.cor }} />
        <rect x={estreito ? (lado === "e" ? 0 : L / 2 + centroW) : lado === "e" ? 0 : xD} y={Math.min(y, meio - linha / 2)} width={estreito ? L / 2 - centroW : (lado === "e" ? textoE : textoD) + barra} height={Math.max(h, linha)} fill="transparent" />
        <text x={xT} y={meio} textAnchor={ancora} className="cst-rotulo">
          {duas ? <><tspan x={xT} dy="-0.25em">{n.nome}</tspan><tspan x={xT} dy="1.2em" className="cst-valor">{formatar(v)}</tspan></>
            : <><tspan dy="0.35em">{n.nome}</tspan><tspan className="cst-valor" dx="6">{formatar(v)}</tspan></>}
        </text>
      </g>
    );
  };
  return (
    <div ref={ref} className="cst-fluxo">
      <svg data-denso width={L} height={H} viewBox={`0 0 ${L} ${H}`} role="group" aria-label={`De onde vem e para onde vai o dinheiro do Estado em ${dados.anos[k]}`}>
        {nos.esq.map((n, i) => no(n, i, "e"))}
        {nos.dir.map((n, i) => no(n, i, "d"))}
        <rect x={xC} y={yC} width={centroW} height={hC} rx={estreito ? 4 : 6} className="cst-centro" />
        {!estreito && (
          <g className="cst-centro-texto" textAnchor="middle">
            <text x={xC + centroW / 2} y={H / 2 - 74} className="cst-ano">{dados.anos[k]}</text>
            <text x={xC + centroW / 2} y={H / 2 - 36}>Recebeu</text><text x={xC + centroW / 2} y={H / 2 - 16} className="forte">{formatar(dados.receita[modo][k])}</text>
            <text x={xC + centroW / 2} y={H / 2 + 14}>Gastou</text><text x={xC + centroW / 2} y={H / 2 + 34} className="forte">{formatar(dados.despesa[modo][k])}</text>
            <text x={xC + centroW / 2} y={H / 2 + 64}>{saldo < 0 ? "Faltou" : "Sobrou"}</text><text x={xC + centroW / 2} y={H / 2 + 84} className="forte">{formatar(Math.abs(saldo))}</text>
          </g>
        )}
      </svg>
    </div>
  );
}
