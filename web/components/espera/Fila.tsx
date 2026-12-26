"use client";

/** A lista de inscritos para cirurgia como uma fila de pessoas à porta do hospital: cada boneco são mil pessoas, e os da frente com o prazo ultrapassado. */
import { useEffect, useRef, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { mesCurto, mesLongo, num } from "@/lib/espera";
import { useLargura } from "@/lib/useLargura";

const VALE = 1000;
export function Fila({ meses, total, dentro }: { meses: string[]; total: number[]; dentro: number[] }) {
  const u = meses.length - 1, [k, setK] = useState(u), [ref, L] = useLargura<HTMLDivElement>(1240), tela = useRef<HTMLCanvasElement>(null);
  const curta = L < 700, passo = curta ? 15.5 : 27, h = curta ? 41 : 66, F = curta ? 0.74 : 1.28, porta = curta ? 62 : 128, topo = curta ? 42 : 76, r = h / 2, largo = L - 2 * r - 12, primeira = largo - porta;
  // A fila serpenteia: a primeira linha começa à porta, as outras dão a volta nas pontas
  const volta = passo * 2.2, comprimento = (Math.max(...total) / VALE) * passo, linhas = 1 + Math.ceil(Math.max(0, comprimento - primeira) / (largo + volta)), H = topo + (linhas - 1) * h + (curta ? 18 : 28);
  const alvo = useRef({ n: total[u] / VALE, f: (total[u] - dentro[u]) / VALE }), agora = useRef({ n: total[u] / VALE, f: (total[u] - dentro[u]) / VALE });
  alvo.current = { n: total[k] / VALE, f: (total[k] - dentro[k]) / VALE };
  useEffect(() => {
    const t = tela.current, c = t?.getContext("2d"); if (!t || !c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); t.width = L * dpr; t.height = H * dpr;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches; let id = 0, ve = false, antes = 0;
    const onde = (s: number): [number, number] => {
      if (s <= primeira) return [r + 6 + porta + s, topo];
      let q = s - primeira, l = 0; while (q > volta + largo) { q -= volta + largo; l++; }
      const dir = l % 2 === 0, x0 = dir ? r + 6 + largo : r + 6, y = topo + l * h;
      if (q <= volta) { const a = (q / volta) * Math.PI; return [x0 + (dir ? 1 : -1) * Math.sin(a) * r, y + r - Math.cos(a) * r]; }
      return [x0 + (dir ? -1 : 1) * (q - volta), y + h];
    };
    const pinta = (a: number) => {
      const dt = Math.min(60, a - antes || 16); antes = a; const p = quieto ? 1 : 1 - Math.exp(-dt / 480), g = agora.current; g.n += (alvo.current.n - g.n) * p; g.f += (alvo.current.f - g.f) * p;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, L, H);
      const anda = quieto ? 0 : (a * 0.0036) % passo, N = Math.ceil(g.n) + 1;
      for (let i = 0; i < N; i++) {
        const s = i * passo - anda + passo * 0.5; if (s < 0) continue;
        const [x, y] = onde(s), z = Math.sin((i + (quieto ? 0 : Math.floor((a * 0.0036) / passo))) * 91.7) * 43758.5453, v = z - Math.floor(z), alt = F * (0.88 + v * 0.22), pos = s / passo;
        c.globalAlpha = Math.max(0, Math.min(1, g.n - pos + 0.5)) * Math.min(1, s / 14);
        const b = quieto ? 0 : Math.sin(a / 340 + i * 1.7) * 0.7 * F;
        c.fillStyle = pos < g.f ? "#ff7a5c" : "#8db6fa";
        c.beginPath(); c.arc(x, y - 19 * alt + b, 4.7 * alt, 0, 6.29); c.fill();
        c.beginPath(); c.roundRect(x - 5.6 * alt, y - 13 * alt + b, 11.2 * alt, 17 * alt - b, [5.6 * alt, 5.6 * alt, 2.4 * alt, 2.4 * alt]); c.fill();
      }
      c.globalAlpha = 1; if (ve && !quieto) id = requestAnimationFrame(pinta);
    };
    const o = new IntersectionObserver(([e]) => { ve = e.isIntersecting; cancelAnimationFrame(id); if (ve) { antes = 0; id = requestAnimationFrame(pinta); } }, { rootMargin: "60px" }); o.observe(t);
    const q = quieto ? window.setInterval(() => pinta(performance.now()), 260) : 0;
    return () => { o.disconnect(); cancelAnimationFrame(id); clearInterval(q); };
  }, [L, H, F, h, largo, passo, porta, primeira, r, topo, volta]);
  const fora = total[k] - dentro[k];
  return (
    <section className="esp-heroi" data-fundo="marinho" aria-labelledby="esp-fila">
      <div className="esp-topo">
        <TituloSeccao id="esp-fila">Inscritos para cirurgia<Info sobre="a fila"><Ler>Cada figura representa mil pessoas inscritas. As de cor coral esperam há mais tempo do que o prazo legal. Mova a barra para ver a evolução.</Ler>Os inscritos na lista de cirurgia dos hospitais do SNS, no fim de cada mês. O prazo é o tempo máximo de resposta garantido por lei, que depende da prioridade: 180 dias numa cirurgia com prioridade normal e menos nas restantes. Este prazo aplica-se desde janeiro de 2018. Os meses mais recentes são provisórios.</Info></TituloSeccao>
        <dl className="esp-conta" aria-live="polite">
          <div><dt>Inscritos em {mesLongo(meses[k])}</dt><dd><Rolo texto={num(total[k])} sempre /></dd></div>
          <div data-fora><dt>Com o prazo ultrapassado</dt><dd><Rolo texto={num(fora)} sempre /></dd></div>
        </dl>
      </div>
      <Correr anos={meses.map(mesCurto)} k={k} setK={setK} ms={800} rotulo="Mês" />
      <div className="esp-fila" ref={ref} style={{ height: H }} data-dica="Cada figura representa 1 000 pessoas" role="img" aria-label={`${num(total[k])} pessoas inscritas para cirurgia em ${mesLongo(meses[k])}; ${num(fora)} com o prazo ultrapassado.`}>
        <canvas ref={tela} style={{ width: L, height: H }} />
        <svg className="esp-porta" viewBox="0 0 120 96" width={curta ? 58 : 118} height={curta ? 46.4 : 94.4} style={{ top: topo + 5 * F - (curta ? 46.4 : 94.4) }} aria-hidden="true"><path d="M6 96V30a8 8 0 0 1 8-8h22V10a6 6 0 0 1 6-6h36a6 6 0 0 1 6 6v12h22a8 8 0 0 1 8 8v66z" fill="#fff" /><path d="M55 10h10v8h8v10h-8v8H55v-8h-8V18h8z" fill="#f2593d" /><path d="M16 42h14v13H16zM90 42h14v13H90zM16 64h14v13H16zM90 64h14v13H90z" fill="#8db6fa" /><path d="M44 96V58a5 5 0 0 1 5-5h22a5 5 0 0 1 5 5v38z" fill="#0b2257" /><path d="M59 53h2v43h-2z" fill="#fff" /></svg>
      </div>
      <p className="esp-vale"><i />Cada figura representa mil pessoas <i data-fora />Os que têm o prazo ultrapassado estão à frente</p>
    </section>
  );
}
