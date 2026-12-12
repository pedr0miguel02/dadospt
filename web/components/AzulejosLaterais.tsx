"use client";

/**
 * Azulejos nas margens da página inicial, de cima a baixo, espalhados ao acaso (mas sempre da
 * mesma maneira: o sorteio tem semente fixa). Só aparecem quando sobra espaço dos lados do
 * conteúdo; em ecrãs estreitos não há margens e não se desenha nada.
 *
 * Cada azulejo é o mesmo desenho: nos cantos, um quarto de gráfico circular; a meio dos lados,
 * meia coroa de barras; ao centro, quatro pétalas feitas como linhas de um gráfico. Quando dois
 * azulejos se tocam, as metades juntam-se, como num painel verdadeiro.
 *
 * O desenho vai como imagem de fundo (uma só imagem, repetida), com uma versão para o tema claro
 * e outra para o escuro; o CSS escolhe qual (.azulejos-laterais em globals.css).
 */
import { useEffect, useRef, useState } from "react";

const PALETAS = {
  claro: { cobalto: "#2443b5", claro: "#93a6ef", vidrado: "#fbfbf8", junta: "#d6dbe3" },
  escuro: { cobalto: "#8da2ff", claro: "#3d56b8", vidrado: "#161d25", junta: "#0b0f14" },
};

const r2 = (n: number) => Math.round(n * 100) / 100;

function arco(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const p = (r: number, a: number) => `${r2(cx + r * Math.cos(a))} ${r2(cy + r * Math.sin(a))}`;
  return `M${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
}

/** O azulejo em SVG (200 por 200), com as cores de uma paleta. */
function desenho(c: (typeof PALETAS)["claro"]): string {
  const T = 200;
  const f: string[] = [`<rect width="${T}" height="${T}" fill="${c.vidrado}"/>`];
  // Cantos: um quarto de anel, em três fatias, com um círculo fino à volta e o miolo cheio
  for (const [cx, cy, a] of [[0, 0, 0], [T, 0, Math.PI / 2], [T, T, Math.PI], [0, T, 1.5 * Math.PI]]) {
    f.push(`<circle cx="${cx}" cy="${cy}" r="78" fill="none" stroke="${c.claro}" stroke-width="3"/>`);
    const cortes = [0, 0.38, 0.62, 1];
    for (let i = 0; i < 3; i++) {
      const b0 = a + (Math.PI / 2) * cortes[i] + 0.035;
      const b1 = a + (Math.PI / 2) * cortes[i + 1] - 0.035;
      f.push(`<path d="${arco(cx, cy, 36, 62, b0, b1)}" fill="${i === 1 ? c.claro : c.cobalto}"/>`);
    }
    f.push(`<circle cx="${cx}" cy="${cy}" r="22" fill="${c.cobalto}"/>`);
  }
  // Meios dos lados: cinco barras em leque
  const alturas = [16, 26, 34, 26, 16];
  for (const [mx, my, a] of [[T / 2, 0, Math.PI / 2], [T, T / 2, Math.PI], [T / 2, T, 1.5 * Math.PI], [0, T / 2, 0]]) {
    alturas.forEach((h, i) => {
      const ang = a + (i - 2) * 0.36;
      f.push(`<line x1="${r2(mx + 10 * Math.cos(ang))}" y1="${r2(my + 10 * Math.sin(ang))}" x2="${r2(mx + (10 + h) * Math.cos(ang))}" y2="${r2(my + (10 + h) * Math.sin(ang))}" stroke="${c.cobalto}" stroke-width="7" stroke-linecap="round"/>`);
    });
  }
  // Centro: quatro pétalas, cada uma a curva de uma série, espelhada
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
    const P = (t: number, w: number) => `${r2(T / 2 + ux * t + vx * w)} ${r2(T / 2 + uy * t + vy * w)}`;
    f.push(`<path d="M${P(12, 0)}C${P(22, 15)} ${P(40, 13)} ${P(50, 0)}C${P(40, -13)} ${P(22, -15)} ${P(12, 0)}Z" fill="${c.claro}" stroke="${c.cobalto}" stroke-width="3" stroke-linejoin="round"/>`);
    const [px, py] = [T / 2 + ux * 59, T / 2 + uy * 59];
    f.push(`<circle cx="${r2(px)}" cy="${r2(py)}" r="4.5" fill="${c.cobalto}"/>`);
  }
  f.push(`<circle cx="100" cy="100" r="13" fill="${c.cobalto}"/><circle cx="100" cy="100" r="5" fill="${c.vidrado}"/>`);
  f.push(`<rect x="0.75" y="0.75" width="198.5" height="198.5" fill="none" stroke="${c.junta}" stroke-width="1.5"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T} ${T}">${f.join("")}</svg>`;
}

const imagem = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const IMAGENS = { claro: imagem(desenho(PALETAS.claro)), escuro: imagem(desenho(PALETAS.escuro)) };

/** Gerador de números ao acaso com semente fixa: o padrão é sempre o mesmo. */
function sorteio(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruído suave ao longo das filas, para os azulejos aparecerem em manchas e não salpicados. */
function ruido(semente: number, n: number, passo: number): number[] {
  const r = sorteio(semente);
  const nos = Array.from({ length: Math.ceil(n / passo) + 2 }, () => r() * 2 - 1);
  return Array.from({ length: n }, (_, i) => {
    const x = i / passo, k = Math.floor(x), t = x - k, u = t * t * (3 - 2 * t);
    return nos[k] * (1 - u) + nos[k + 1] * u;
  });
}

const LADO = 72;        // tamanho de cada azulejo, em píxeis
const AFASTAMENTO = 28; // espaço livre entre os azulejos e o conteúdo

interface Peca { x: number; y: number }

function espalhar(colunas: number, filas: number, semente: number): { c: number; f: number }[] {
  const r = sorteio(semente);
  const manchas = ruido(semente + 7, filas, 5);
  const fora: { c: number; f: number }[] = [];
  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < colunas; c++) {
      // Mais azulejos junto à borda do ecrã, cada vez menos para dentro; as manchas fazem variar ao longo da página
      const base = 0.82 - 0.2 * c;
      const p = base + 0.38 * manchas[f] - 0.1 * (c / Math.max(1, colunas - 1));
      if (r() < p) fora.push({ c, f });
    }
  }
  return fora;
}

export function AzulejosLaterais() {
  const camada = useRef<HTMLDivElement>(null);
  const [pecas, setPecas] = useState<Peca[]>([]);
  const [caixa, setCaixa] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useEffect(() => {
    const el = camada.current;
    const pagina = el?.closest<HTMLElement>(".pagina");
    if (!el || !pagina) return;
    let pedido = 0;
    const medir = () => {
      cancelAnimationFrame(pedido);
      pedido = requestAnimationFrame(() => {
        const largura = document.documentElement.clientWidth;
        const rp = pagina.getBoundingClientRect();
        const pai = (el.offsetParent as HTMLElement | null) ?? document.body;
        const ra = pai.getBoundingClientRect();
        const margem = rp.left - AFASTAMENTO;
        const colunas = Math.max(0, Math.min(5, Math.floor(margem / LADO)));
        const altura = pagina.offsetHeight;
        const filas = Math.floor(altura / LADO);
        setCaixa({ left: -ra.left, top: rp.top - ra.top, width: largura, height: altura });
        if (!colunas || !filas) { setPecas([]); return; }
        const esq = espalhar(colunas, filas, 1906).map(({ c, f }) => ({ x: c * LADO, y: f * LADO }));
        const dir = espalhar(colunas, filas, 2026).map(({ c, f }) => ({ x: largura - (c + 1) * LADO, y: f * LADO }));
        setPecas([...esq, ...dir]);
      });
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(pagina);
    window.addEventListener("resize", medir);
    return () => { ro.disconnect(); window.removeEventListener("resize", medir); cancelAnimationFrame(pedido); };
  }, []);

  return (
    <div
      ref={camada}
      className={`azulejos-laterais${pecas.length ? " pronto" : ""}`}
      aria-hidden="true"
      style={{
        ...(caixa ? { left: caixa.left, top: caixa.top, width: caixa.width, height: caixa.height } : {}),
        "--az-claro": IMAGENS.claro,
        "--az-escuro": IMAGENS.escuro,
        "--az-lado": `${LADO}px`,
      } as React.CSSProperties}
    >
      {pecas.map((p) => <i key={`${p.x}-${p.y}`} style={{ left: p.x, top: p.y }} />)}
    </div>
  );
}
