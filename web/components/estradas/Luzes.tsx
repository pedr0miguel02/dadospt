"use client";

/** Cada luz é uma pessoa que morreu num acidente de viação. As luzes juntam-se por veículo, por idade, por estrada ou pelo que aconteceu, e mudam com o ano. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEstradas, GRUPOS, num, pct } from "@/lib/estradas";
import { useLargura } from "@/lib/useLargura";

const OURO = Math.PI * (3 - Math.sqrt(5));
interface Luz { x: number; y: number; ax: number; ay: number; op: number; vive: boolean; fase: number }
export function Luzes({ anos, dims }: Pick<DadosEstradas, "anos" | "dims">) {
  const [k, setK] = useState(anos.length - 1), [g, setG] = useState(0), [ref, L] = useLargura<HTMLDivElement>(1240), tela = useRef<HTMLCanvasElement>(null), luzes = useRef<Luz[]>([]);
  const G = GRUPOS[g], dim = dims[G.k], total = (dims.nat.v[String(anos[k])].M as number[]).reduce((s, v) => s + v, 0), curto = L < 700;
  // Os valores em segredo estatístico não se deduzem: juntam-se todos num só grupo
  const grupos = useMemo(() => {
    const v = dim.v[String(anos[k])].M!, sabe = v.flatMap((n, i) => (n === null ? [] : [{ n, nome: G.nomes[i] }])), resto = v.flatMap((n, i) => (n === null ? [G.nomes[i]] : []));
    if (resto.length) sabe.push({ n: total - sabe.reduce((s, o) => s + o.n, 0), nome: resto.join(" ou ").replace("Sem informação", "sem informação") });
    return sabe.filter((o) => o.n > 0);
  }, [dim, anos, k, G, total]);
  // Arruma os grupos em linhas: cada um é um girassol de luzes com a área à medida das pessoas. O espaço fica o mesmo em todos os anos
  const passo = curto ? 6.4 : 9.2, raio = (n: number) => passo * 0.56 * Math.sqrt(n) * 1.12 + 4;
  const { postos, H } = useMemo(() => {
    const largo = L, topo = 8, larg = (n: number) => Math.max(raio(n) * 2, curto ? 104 : 122), porLinha: number[][] = []; let linha: number[] = [], w = 0;
    grupos.forEach((o, i) => { const a = larg(o.n) + (curto ? 6 : 12); if (linha.length && w + a > largo) { porLinha.push(linha); linha = []; w = 0; } linha.push(i); w += a; }); if (linha.length) porLinha.push(linha);
    let y = topo; const p: { x: number; y: number; r: number }[] = [];
    for (const l of porLinha) { const soma = l.reduce((s, i) => s + larg(grupos[i].n), 0), sobra = (largo - soma) / l.length, alto = Math.max(...l.map((i) => raio(grupos[i].n))); let x = sobra / 2; for (const i of l) { const c = larg(grupos[i].n); p[i] = { x: x + c / 2, y: y + alto, r: raio(grupos[i].n) }; x += c + sobra; } y += alto * 2 + (curto ? 62 : 74); }
    return { postos: p, H: y };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grupos, L, curto]);
  useEffect(() => {
    const l = luzes.current, alvos: [number, number][] = [];
    grupos.forEach((o, i) => { for (let j = 0; j < o.n; j++) { const r = passo * 0.56 * Math.sqrt(j + 0.5) * 1.06, a = j * OURO; alvos.push([postos[i].x + Math.cos(a) * r, postos[i].y + Math.sin(a) * r]); } });
    const primeira = !l.length;
    alvos.forEach(([x, y], i) => { if (l[i]) { l[i].ax = x; l[i].ay = y; l[i].vive = true; } else l.push({ x: primeira ? x : L / 2, y: primeira ? y : H + 20, ax: x, ay: y, op: primeira ? 1 : 0, vive: true, fase: (i * 2.399) % 6.28 }); });
    for (let i = alvos.length; i < l.length; i++) l[i].vive = false;
  }, [grupos, postos, passo, L, H]);
  useEffect(() => {
    const t = tela.current, c = t?.getContext("2d"); if (!t || !c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); t.width = L * dpr; t.height = H * dpr;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches, R = passo * 0.36, brilho = document.createElement("canvas"), B = Math.ceil(R * 7 * dpr); brilho.width = brilho.height = B * 2;
    const b = brilho.getContext("2d")!, gr = b.createRadialGradient(B, B, 0, B, B, B); gr.addColorStop(0, "rgba(255,199,46,0.42)"); gr.addColorStop(0.35, "rgba(255,199,46,0.12)"); gr.addColorStop(1, "rgba(255,199,46,0)"); b.fillStyle = gr; b.fillRect(0, 0, B * 2, B * 2);
    let id = 0, ve = false, antes = 0;
    const pinta = (a: number) => {
      const dt = Math.min(48, a - antes || 16), p = quieto ? 1 : 1 - Math.exp(-dt / 210); antes = a; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, L, H);
      const l = luzes.current; for (const o of l) { if (o.vive) { o.x += (o.ax - o.x) * p; o.y += (o.ay - o.y) * p; o.op = Math.min(1, o.op + dt / 450); } else o.op = quieto ? 0 : Math.max(0, o.op - dt / 700); }
      for (const o of l) { if (o.op <= 0) continue; const v = quieto ? 1 : 0.82 + Math.sin(a / 620 + o.fase) * 0.18; c.globalAlpha = o.op * v; c.drawImage(brilho, o.x - (B / dpr), o.y - (B / dpr), (B * 2) / dpr, (B * 2) / dpr); }
      c.fillStyle = "#ffdf8a"; for (const o of l) { if (o.op <= 0) continue; c.globalAlpha = o.op; c.beginPath(); c.arc(o.x, o.y, R, 0, 6.29); c.fill(); }
      c.globalAlpha = 1; if (ve && !quieto) id = requestAnimationFrame(pinta);
    };
    const o = new IntersectionObserver(([e]) => { ve = e.isIntersecting; cancelAnimationFrame(id); if (ve) { antes = 0; id = requestAnimationFrame(pinta); } }, { rootMargin: "60px" }); o.observe(t);
    const q = quieto ? window.setInterval(() => pinta(performance.now()), 260) : 0;
    return () => { o.disconnect(); cancelAnimationFrame(id); clearInterval(q); };
  }, [L, H, passo]);
  return (
    <section className="est-heroi" data-fundo="marinho" aria-labelledby="est-luzes">
      <TituloSeccao id="est-luzes">Não chegaram ao destino<Info sobre="estas contas">Cada luz é uma pessoa que morreu num acidente de viação, no local ou nos 30 dias seguintes, em todo o país. É a conta que a União Europeia usa para comparar países. Por segredo estatístico, a ANSR não divulga alguns números pequenos: esses grupos aparecem juntos.</Info></TituloSeccao>
      <p className="est-total" aria-live="polite"><b><Rolo texto={num(total)} sempre /></b><span>pessoas morreram nas estradas portuguesas em {anos[k]}</span></p>
      <div className="est-comandos"><Seletor legenda="Juntar por" valor={String(g)} onMudar={(v) => setG(Number(v))} opcoes={GRUPOS.map((o, i) => ({ valor: String(i), rotulo: o.n, curto: o.curto }))} /><Correr anos={anos} k={k} setK={setK} ms={1500} /></div>
      <div className="est-luzes" ref={ref} style={{ height: H }}>
        <canvas ref={tela} style={{ width: L, height: H }} aria-hidden="true" />
        {grupos.map((o, i) => <p key={o.nome} style={{ transform: `translate(${postos[i].x.toFixed(1)}px, ${(postos[i].y + postos[i].r + 8).toFixed(1)}px)` }}><span><b>{num(o.n)}</b>{o.nome}<em>{pct((o.n / total) * 100)}</em></span></p>)}
      </div>
    </section>
  );
}
