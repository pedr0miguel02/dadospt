"use client";

/**
 * Uma gota de chuva, do sítio onde se toca no mapa até ao mar: o caminho pela rede de rios da APA, que diz de cada troço qual é o seguinte.
 * No mapa, a água corre; ao lado, o rio engrossa de cada vez que entra noutro maior.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente, type OpcaoLista } from "@/components/ListaPendente";
import { MapaZoom } from "@/components/MapaZoom";
import { metros } from "@/lib/relevo";
import { kmTexto, maisPerto, type Passo, type Rede, seguir, traco, type Viagem } from "@/lib/rios";

export type Lugares = Record<string, { nome: string; slug: string }>;
export const VISTA = "-122 -282 288 584";
const LARGURAS = [0, 0, 0, 0.35, 0.55, 0.9, 1.5, 2.3, 3.2];

/** A rede desenhada, por ordem: os rios grandes por cima, mais grossos. */
export function LinhasRede({ rede, min = 3 }: { rede: Rede; min?: number }) {
  const l = useMemo(() => { const d: Record<string, string[]> = {}; rede.t.forEach((t) => { if (t.o >= min) (d[`${t.pt ? "p" : "f"}${t.o}`] ??= []).push(traco(t)); }); return Object.entries(d).sort((a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1))).map(([k, v]) => [k, v.join("")] as const); }, [rede, min]);
  return <>{l.map(([k, d]) => <path key={k} d={d} className="rio-l" data-fora={k[0] === "f" ? "" : undefined} style={{ strokeWidth: LARGURAS[Number(k.slice(1))] * 1.5 }} />)}</>;
}

const nomePasso = (p: Passo) => p.n ?? "Linha de água sem nome";
/** O rio visto de lado: um troço por cada nome, cada vez mais largo. */
function Percurso({ v }: { v: Viagem }) {
  const p = v.passos;
  return (
    <ol className="rio-passos">
      {p.map((x, i) => <li key={`${x.n}-${i}`} style={{ "--w": `${3 + (x.o - 3) * 4.6}px`, "--w2": `${3 + ((p[i + 1]?.o ?? x.o + 1) - 3) * 4.6}px`, "--i": i } as React.CSSProperties}><i aria-hidden="true" /><b>{nomePasso(x)}</b><span>{kmTexto(x.km, x.km < 10 ? 1 : 0)}</span></li>)}
      <li className="rio-mar" style={{ "--i": p.length } as React.CSSProperties}><i aria-hidden="true" /><b>Oceano Atlântico</b><span>0 m</span></li>
    </ol>
  );
}

function Perfil({ v }: { v: Viagem }) {
  const topo = Math.max(60, v.z), d = useMemo(() => { const n = 160; let q = 0, s = ""; for (let i = 0; i <= n; i++) { const k = (v.km * i) / n; while (q < v.kms.length - 1 && v.kms[q] < k) q++; s += `${i ? "L" : "M"}${((i / n) * 300).toFixed(1)} ${(82 - (v.zs[q] / topo) * 74).toFixed(1)}`; } return s; }, [v, topo]);
  return <svg className="rio-perfil" viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label={`A descida, de ${metros(v.z)} até ao nível do mar`}><path d={`${d}L300 84L0 84Z`} className="rio-perfil-fundo" /><path d={d} className="rio-perfil-linha" /></svg>;
}

export function Gota({ rede, contorno, inicial, lugares, pedido }: { rede: Rede | null; contorno: string; inicial: Viagem; lugares: Lugares; /** Uma viagem pedida noutra parte da página (um rio da lista). */ pedido: { troco: number; n: number } | null }) {
  const [v, setV] = useState(inicial), [con, setCon] = useState(""), [foco, setFoco] = useState<[number, number, number, number] | null>(null);
  const gota = useRef<SVGCircleElement>(null), rasto = useRef<SVGPathElement>(null), caixa = useRef<HTMLElement>(null);
  const ir = useCallback((x: Viagem, c = "") => { setV(x); setCon(c); }, []);
  const sorte = useCallback(() => { if (!rede) return; let i = 0; do i = Math.floor(Math.random() * rede.t.length); while (!rede.t[i].pt || rede.t[i].o > 3 || seguir(rede, i).km < 60); ir(seguir(rede, i)); setFoco(null); }, [rede, ir]);
  useEffect(() => { if (rede && pedido) { ir(seguir(rede, pedido.troco)); setFoco(null); caixa.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); } }, [pedido, rede, ir]);
  const noMapa = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!rede) return;
    const s = e.currentTarget, m = s.getScreenCTM(); if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), a = maisPerto(rede, p.x, p.y);
    if (a.d < 14) ir(seguir(rede, a.i, a.p, [p.x, p.y]));
  };
  // A gota anda sempre o mesmo tempo, seja o caminho curto ou comprido
  useEffect(() => {
    const g = gota.current, r = rasto.current; if (!g || !r) return;
    const n = v.xs.length, quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches, dur = 3200 + Math.min(4200, v.km * 14); let id = 0, t0 = 0;
    const cada = v.xs.map((x, i) => `${i ? "L" : "M"}${x.toFixed(2)} ${v.ys[i].toFixed(2)}`);
    const em = (t: number) => { const k = t * v.km; let a = 0, b = n - 1; while (a < b) { const m = (a + b) >> 1; if (v.kms[m] < k) a = m + 1; else b = m; } const q = Math.max(1, a), d = v.kms[q] - v.kms[q - 1] || 1, f = Math.min(1, Math.max(0, (k - v.kms[q - 1]) / d)); const X = v.xs[q - 1] + (v.xs[q] - v.xs[q - 1]) * f, Y = v.ys[q - 1] + (v.ys[q] - v.ys[q - 1]) * f; g.setAttribute("cx", String(X)); g.setAttribute("cy", String(Y)); r.setAttribute("d", `${cada.slice(0, q).join("")}L${X} ${Y}`); };
    if (quieto || n < 2) { em(1); return; }
    const passo = (a: number) => { t0 ||= a; const t = Math.min(1, (a - t0) / dur); em(t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2); if (t < 1) id = requestAnimationFrame(passo); };
    em(0); id = requestAnimationFrame(passo); return () => cancelAnimationFrame(id);
  }, [v]);
  const caminho = useMemo(() => v.xs.map((x, i) => `${i ? "L" : "M"}${x.toFixed(2)} ${v.ys[i].toFixed(2)}`).join(""), [v]);
  const cods = rede?.concelhos, opcoes: OpcaoLista[] = useMemo(() => Object.entries(lugares).map(([c, l]) => ({ valor: c, rotulo: l.nome })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt")), [lugares]);
  const doConcelho = (c: string) => {
    if (!rede || !cods) return;
    const k = cods.indexOf(c), l = rede.t.map((t, i) => ({ t, i })).filter(({ t }) => t.cc.includes(k)).sort((a, b) => (a.t.cc[0] === k ? 0 : 1) - (b.t.cc[0] === k ? 0 : 1) || a.t.o - b.t.o || b.t.z[0] - a.t.z[0])[0];
    if (l) ir(seguir(rede, l.i), c);
  };
  const cc = v.concelhos.map((k) => (cods ? cods[k] : inicialCods(inicial, v, k))).map((c) => (c ? lugares[c] : null)).filter((x) => x !== null);
  return (
    <section className="rio-heroi" data-fundo="azul" aria-labelledby="rio-gota" ref={caixa}>
      <div className="rio-texto">
        <h2 id="rio-gota">Percurso da água da chuva até ao mar<Info rotulo="Como se lê este gráfico"><Ler>Toque em qualquer ponto do mapa: a linha amarela é o percurso da água da chuva até ao mar. O perfil mostra a altitude ao longo do percurso, com a lista dos rios por onde passa.</Ler></Info></h2>
        <p>Toque em qualquer ponto do mapa para ver os rios por onde a água segue até ao mar.</p>
        <div className="rio-comandos"><ListaPendente rotulo="Concelho" opcoes={opcoes} valor={con} onMudar={doConcelho} procurar mostrarRotulo={false} vazio="Escolher um concelho" /><button type="button" onClick={sorte} disabled={!rede}>Ponto aleatório</button></div>
        <div className="rio-viagem" aria-live="polite" key={`${v.i}-${v.xs[0]}`}>
          <p className="rio-grande"><b>{kmTexto(v.km)}</b><span>até ao mar, a partir de {metros(v.z)} de altitude</span></p>
          <Perfil v={v} />
          <Percurso v={v} />
          {cc.length > 0 && <p className="rio-concelhos">{cc.length === 1 ? "Passa por um concelho: " : `Passa por ${cc.length} concelhos: `}{cc.map((l, i) => <span key={l.slug}>{i > 0 && ", "}<Link href={`/concelhos/${l.slug}`}>{l.nome}</Link></span>)}.</p>}
        </div>
      </div>
      <div className="rio-mapa">
        <MapaZoom vista={VISTA} max={12} foco={foco} onClick={noMapa} role="img" aria-label="Mapa dos rios de Portugal continental, com o caminho escolhido até ao mar">
          <path d={contorno} className="rio-terra" />
          {rede && <g className="rio-rede"><LinhasRede rede={rede} /></g>}
          {v.de && <line className="rio-chuva" x1={v.de[0]} y1={v.de[1]} x2={v.xs[0]} y2={v.ys[0]} />}
          <path ref={rasto} d={caminho} className="rio-rasto" />
          <circle cx={v.de[0]} cy={v.de[1]} r={1.7} className="rio-nasce" />
          <circle ref={gota} cx={v.xs[0]} cy={v.ys[0]} r={3.1} className="rio-gota" />
        </MapaZoom>
      </div>
    </section>
  );
}
/** Antes de a rede chegar, os concelhos da viagem inicial vêm do servidor, já com o código. */
const inicialCods = (inicial: Viagem & { cods?: string[] }, v: Viagem, k: number) => (v === inicial ? inicial.cods?.[inicial.concelhos.indexOf(k)] : undefined);
