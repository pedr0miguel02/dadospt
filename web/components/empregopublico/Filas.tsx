"use client";

/** Uma fila de gente para cada parte do Estado: a cheio quem lá está, a coral quem veio desde 2011 e em contorno quem deixou de estar. */
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Area } from "@/lib/empregoPublicoTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }), pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v))}\u00a0%`;

function Fila({ a, i, W, largo, cada }: { a: Area; i: number; W: number; largo: boolean; cada: number }) {
  const passo = largo ? 17.4 : 12.4, fig = largo ? 15.5 : 11, alto = fig * 2, maior = Math.max(a.de, a.ate) / cada, comum = Math.min(a.de, a.ate) / cada, porFila = Math.floor(W / passo), q = Math.ceil(maior), linhas = Math.ceil(q / porFila), H = linhas * (alto + 4), cresceu = a.ate >= a.de, id = `ep-f${i}`;
  // A última figura pode ser só uma parte: corta‑se à largura certa
  const corte = (ini: number, fim: number, nome: string) => <clipPath id={`${id}${nome}`}>{Array.from({ length: linhas }, (_, l) => { const de = Math.max(ini, l * porFila) - l * porFila, ate = Math.min(fim, (l + 1) * porFila) - l * porFila; return ate > de ? <rect key={l} x={de * passo} y={l * (alto + 4)} width={(ate - de) * passo} height={alto + 4} /> : null; })}</clipPath>;
  const figuras = Array.from({ length: q }, (_, j) => <use key={j} href={(j * 7 + i) % 10 < 6 ? "#ep-mulher" : "#ep-homem"} x={(j % porFila) * passo + 1} y={Math.floor(j / porFila) * (alto + 4) + 2} width={fig} height={alto} style={{ "--d": `${Math.min(900, j * 16)}ms` } as React.CSSProperties} />);
  return <svg data-denso className="ep-fila" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><defs>{corte(0, comum, "a")}{corte(comum, maior, "b")}</defs><g clipPath={`url(#${id}a)`}>{figuras}</g><g clipPath={`url(#${id}b)`} data-parte={cresceu ? "veio" : "foi"}>{figuras}</g></svg>;
}

export function Filas({ areas, fonte }: { areas: Area[]; fonte: React.ReactNode }) {
  const [ref, W] = useLargura<HTMLOListElement>(1160), [caixa, visto] = useVisto<HTMLDivElement>(0.05), largo = W >= 700, cada = 5000, grandes = areas.filter((a) => Math.max(a.de, a.ate) > 60000), resto = areas.filter((a) => !grandes.includes(a));
  const linha = (a: Area, i: number, w: number) => <li key={a.nome}><p><b>{a.nome}</b><span>{n0(a.ate)}{a.de > 0 && <small data-sobe={a.ate >= a.de ? "" : undefined}>{pct((a.ate / a.de - 1) * 100)}</small>}</span></p><Fila a={a} i={i} W={w} largo={largo} cada={cada} /></li>;
  const gov = areas.filter((a) => a.governo), maior = gov.reduce((a, b) => (b.ate - b.de > a.ate - a.de ? b : a)), menor = gov.reduce((a, b) => (b.ate - b.de < a.ate - a.de ? b : a));
  return (
    <section className="ep-filas" aria-labelledby="ep-filas">
      <TituloSeccao id="ep-filas" ler={<>Cada figura representa 5 mil pessoas e cada grupo é uma área do Governo. As figuras vermelhas são o aumento desde 2011 e as que só têm contorno são a diminuição.</>}>Trabalhadores por área do Governo</TituloSeccao>
      <p className="ep-abre">Desde o fim de 2011, a área do Governo com maior aumento foi a da {maior.nome}, com mais {n0(maior.ate - maior.de)} pessoas. A área com maior diminuição foi a da {menor.nome}, com menos {n0(menor.de - menor.ate)}.</p>
      <ul className="ep-chave ep-chave-filas"><li><svg viewBox="0 0 24 48" aria-hidden="true"><use href="#ep-mulher" /></svg>5 mil pessoas</li><li data-parte="veio"><svg viewBox="0 0 24 48" aria-hidden="true"><use href="#ep-homem" /></svg>a mais do que em 2011</li><li data-parte="foi"><svg viewBox="-1 -1 26 50" aria-hidden="true"><use href="#ep-mulher" /></svg>a menos do que em 2011</li></ul>
      <div ref={caixa} data-visto={visto ? "" : undefined}><ol ref={ref}>{grandes.map((a, i) => linha(a, i, largo ? W - 270 : W))}</ol><ol className="ep-resto" start={grandes.length + 1}>{resto.map((a, i) => linha(a, i + grandes.length, largo ? 210 : 150))}</ol></div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
