"use client";

/**
 * As partes de um total ao longo dos anos, em camadas: a altura de cada camada é o valor (ou o peso) da parte e o topo é o
 * total. Passar por um ano mostra os valores desse ano; carregar numa camada isola-a, assente no zero. As camadas mais
 * grossas levam o nome no próprio desenho.
 */
import { area, curveMonotoneX, line } from "d3-shape";
import { useMemo } from "react";

import { marcasEixo } from "@/lib/desenho";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import "./graficos.css";

export interface Camada {
  chave: string;
  nome: string;
  /** Número da cor (1 a 6); 0 é o cinzento das «outras». */
  cor: number;
  /** Cor própria (ex.: a de um partido), em vez das seis do gráfico. */
  fundo?: string;
  valores: (number | null)[];
}

const L = 1000;
const A = 320;

export function AreasEmpilhadas({ anos, camadas, atual, aoMudar, escolhida, aoEscolher, peso = false, formatar, rotulo, altura = 300, passo, eixo, faixa }: {
  anos: string[];
  camadas: Camada[];
  atual: number;
  /** Um troço em destaque (um ano nos dados mensais), em vez do traço de um só período. */
  faixa?: [number, number];
  aoMudar: (k: number) => void;
  escolhida: string | null;
  aoEscolher: (chave: string | null) => void;
  /** Cada ano soma 100 % em vez do valor. */
  peso?: boolean;
  formatar: (v: number) => string;
  rotulo: string;
  altura?: number;
  /** De quantos em quantos se escreve um rótulo no eixo (por omissão, conforme o número de anos). */
  passo?: number;
  /** O que se escreve no eixo em cada posição, em vez do rótulo (ex.: só o ano, em janeiro, numa série mensal). */
  eixo?: (string | null)[];
}) {
  const [caixa, largura] = useLargura<HTMLDivElement>(620);
  const n = anos.length;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * L : L / 2);
  const totais = useMemo(() => anos.map((_, i) => (camadas.some((c) => c.valores[i] !== null) ? camadas.reduce((t, c) => t + Math.max(c.valores[i] ?? 0, 0), 0) : null)), [anos, camadas]);
  // Quanto vale cada camada em cada ano, com a escolhida sozinha quando há uma
  const { alvo, marcas } = useMemo(() => {
    const v = camadas.map((c) => anos.map((_, i) => {
      const q = Math.max(c.valores[i] ?? 0, 0);
      const val = peso ? (totais[i] ? (q / totais[i]!) * 100 : 0) : q;
      return escolhida && c.chave !== escolhida ? 0 : val;
    }));
    const max = Math.max(...anos.map((_, i) => v.reduce((t, c) => t + c[i], 0)), 0);
    const ms = peso && !escolhida ? [25, 50, 75, 100] : marcasEixo(max);
    const t = ms[ms.length - 1];
    return { alvo: v.flat().map((q) => q / t), marcas: ms };
  }, [camadas, anos, totais, peso, escolhida]);
  const animado = useAnimadoLista(alvo);
  const val = (c: number, i: number) => animado[c * n + i] ?? alvo[c * n + i] ?? 0;

  // Os anos seguidos com dados: onde falta um ano, o desenho interrompe-se
  const trechos: number[][] = [];
  totais.forEach((t, i) => { if (t === null) return; const u = trechos[trechos.length - 1]; if (u && u[u.length - 1] === i - 1) u.push(i); else trechos.push([i]); });

  const base = anos.map(() => 0);
  const formas = camadas.map((c, k) => {
    const de = [...base];
    anos.forEach((_, i) => { base[i] += val(k, i); });
    const ate = [...base];
    const d = trechos.map((t) => (t.length > 1
      ? area<number>().digits(1).curve(curveMonotoneX).x(x).y0((i) => A - de[i] * A).y1((i) => A - ate[i] * A)(t) ?? ""
      : `M${x(t[0]) - 4} ${A - de[t[0]] * A}h8V${A - ate[t[0]] * A}h-8z`)).join("");
    const topoLinha = trechos.filter((t) => t.length > 1).map((t) => line<number>().digits(1).curve(curveMonotoneX).x(x).y((i) => A - ate[i] * A)(t) ?? "").join("");
    return { c, k, de, ate, d, topoLinha };
  });
  // O nome vai onde a camada tem mais folga em toda a largura do nome (nunca sai para fora da mancha)
  const pilha = anos.map(() => 0);
  const nomes = camadas.length < 2 || n < 3 ? [] : formas.flatMap((f, k) => {
    const deFim = [...pilha];
    anos.forEach((_, i) => { pilha[i] += alvo[k * n + i] ?? 0; });
    const ateFim = [...pilha];
    const meio = Math.ceil((((f.c.nome.length * 7.4 + 12) / 2) / largura) * (n - 1) * 10) / 10;
    let folga = 0, x = 0, y = 0;
    // À esquerda ficam os números do eixo: o nome só começa depois deles
    const eixo = (44 / largura) * (n - 1);
    for (let i = Math.min(meio + eixo, n - 1 - meio); i <= n - 1 - meio; i += 0.5) {
      const de = Math.floor(i - meio), ate = Math.ceil(i + meio);
      let baixo = 0, cima = 1;
      for (let j = Math.max(0, de); j <= Math.min(n - 1, ate); j++) {
        if (totais[j] === null) { cima = -1; break; }
        baixo = Math.max(baixo, deFim[j]); cima = Math.min(cima, ateFim[j]);
      }
      if (cima - baixo > folga) { folga = cima - baixo; x = (i / (n - 1)) * 100; y = (1 - (cima + baixo) / 2) * 100; }
    }
    return folga * altura > 19 ? [{ chave: f.c.chave, nome: f.c.nome, x, y }] : [];
  });
  const indice = (e: React.PointerEvent) => {
    const r = caixa.current?.getBoundingClientRect();
    return r ? Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))) : atual;
  };
  const teclas = (e: React.KeyboardEvent) => {
    const passo = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (passo) { e.preventDefault(); aoMudar(Math.max(0, Math.min(n - 1, atual + passo))); }
    if (e.key === "Home") { e.preventDefault(); aoMudar(0); }
    if (e.key === "End") { e.preventDefault(); aoMudar(n - 1); }
  };
  const linhas = marcas.map((m) => ({ f: m / marcas[marcas.length - 1], texto: peso ? `${m.toLocaleString("pt-PT", { useGrouping: "always" })} %` : formatar(m) }));
  const passoEixo = passo ?? (n > 14 ? (n > 24 ? 5 : 4) : n > 8 ? 2 : 1);
  return (
    <div className="ge">
      <div
        ref={caixa}
        className="ge-area"
        style={{ height: altura }}
        role="slider"
        tabIndex={0}
        aria-label={`${rotulo}. Use as setas para mudar de ano.`}
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={atual}
        aria-valuetext={`${anos[atual]}: ${camadas.filter((c) => c.valores[atual]).map((c) => `${c.nome} ${formatar(c.valores[atual]!)}`).join("; ") || "sem dados"}`}
        onKeyDown={teclas}
        onPointerMove={(e) => aoMudar(indice(e))}
        onPointerDown={(e) => aoMudar(indice(e))}
      >
        {linhas.map((l) => <span key={l.f} className="ge-grelha" style={{ bottom: `${l.f * 100}%` }}><small>{l.texto}</small></span>)}
        <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" aria-hidden="true">
          {formas.map((f) => (
            <g key={f.c.chave} className={`ge-camada gc-${f.c.cor}`} style={f.c.fundo ? { "--gc": f.c.fundo } as React.CSSProperties : undefined} onClick={() => aoEscolher(escolhida === f.c.chave ? null : f.c.chave)}>
              <path d={f.d} className="ge-forma" />
              <path d={f.topoLinha} className="ge-separador" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </svg>
        {nomes.map((q) => <span key={q.chave} className="ge-nome" style={{ left: `${q.x}%`, top: `${q.y}%` }}>{q.nome}</span>)}
        {faixa ? <span className="ge-faixa" style={{ left: `${(faixa[0] / (n - 1)) * 100}%`, width: `${((faixa[1] - faixa[0]) / (n - 1)) * 100}%` }} /> : <span className="ge-cursor" style={{ left: `${(atual / (n - 1)) * 100}%` }} />}
      </div>
      <div className="ge-eixo" aria-hidden="true">
        {anos.map((a, i) => {
          const texto = i === atual && !faixa ? a : eixo ? eixo[i] : (n - 1 - i) % passoEixo === 0 ? a : null, f = n > 1 ? i / (n - 1) : 0.5;
          if (!texto) return null;
          // Um rótulo que tocaria no do ano escolhido dá-lhe o lugar; nas pontas, encosta-se à margem em vez de sair dela
          const perto = !faixa && i !== atual && (Math.abs(i - atual) / Math.max(1, n - 1)) * largura < (texto.length + anos[atual].length) * 3.6 + 12 + (atual === n - 1 || atual === 0 ? anos[atual].length * 3 : 0);
          return <span key={a} className={i === atual && !faixa ? "ativo" : undefined} hidden={perto} style={{ left: `${f * 100}%`, translate: f < 0.03 ? "0 0" : f > 0.97 ? "-100% 0" : "-50% 0" }}>{texto}</span>;
        })}
      </div>
    </div>
  );
}
