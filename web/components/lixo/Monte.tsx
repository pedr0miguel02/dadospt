"use client";

/** O lixo que uma pessoa faz num ano, saco a saco: os sacos caem e amontoam-se à frente de quem os fez. Cada saco são dez quilos. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { COMUM, CONTENTORES, type LixoLugar, num } from "@/lib/lixo";
import { useLargura } from "@/lib/useLargura";

const VALE = 10;
interface Saco { x: number; y: number; px: number; py: number; r: number; cor: string; a: number; va: number; sai: number }
export function Monte({ lugares, ano }: { lugares: { c: string; n: string; l: LixoLugar }[]; ano: number }) {
  const [c, setC] = useState("PT"), e = lugares.find((x) => x.c === c) ?? lugares[0], pt = lugares.find((x) => x.c === "PT")!.l, [ref, L] = useLargura<HTMLDivElement>(1240), tela = useRef<HTMLCanvasElement>(null), sacos = useRef<Saco[]>([]), acorda = useRef<() => void>(() => {});
  const curto = L < 700, H = curto ? 330 : 430, r = curto ? 15 : 30, chao = H - 8, pessoa = curto ? 74 : 170;
  // Os quilos por pessoa repartem-se como as toneladas do concelho
  const partes = useMemo(() => { const f = e.l.kg / e.l.t, sel = e.l.m.map((v) => v * f), soma = sel.reduce((s, v) => s + v, 0); return [{ ...COMUM, kg: e.l.kg - soma }, ...CONTENTORES.map((x, i) => ({ ...x, kg: sel[i] }))]; }, [e]);
  const lista = useMemo(() => { const l = partes.flatMap((p) => Array.from({ length: Math.round(p.kg / VALE) }, () => p.cor)); let s = 11; for (let i = l.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }, [partes]);
  useEffect(() => {
    const velhos = sacos.current.map((s) => ({ ...s, sai: s.sai || 1 })).slice(-90), larg = Math.min(L - pessoa - 20, curto ? 240 : 420), x0 = pessoa + (L - pessoa) * (curto ? 0.5 : 0.46) - larg / 2; let s = 5; const ale = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    sacos.current = [...velhos, ...lista.map((cor, i) => { const x = x0 + larg * (0.25 + ale() * 0.5), y = -30 - i * (curto ? 15 : 19); return { x, y, px: x, py: y, r: r * (0.88 + ale() * 0.24), cor, a: ale() * 0.8 - 0.4, va: 0, sai: 0 }; })];
    acorda.current();
  }, [lista, L, r, pessoa, curto]);
  useEffect(() => {
    const t = tela.current, k = t?.getContext("2d"); if (!t || !k) return; const dpr = Math.min(2, window.devicePixelRatio || 1); t.width = L * dpr; t.height = H * dpr;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches; let id = 0, ve = false, parado = 0, passos = 0;
    const saco = new Path2D("M-3-17q-4-6 0-8 3 3 6 0 4 2 0 8 9 3 14 13 5 11-1 18-6 6-16 6t-16-6Q-22 7-17-4-12-14-3-17z"), brilho = new Path2D("M-10-2q2-7 7-9M-13 6q-1-3 0-5");
    const anda = () => {
      const l = sacos.current; let mexe = 0;
      for (const o of l) { const vx = (o.x - o.px) * 0.985, vy = (o.y - o.py) * 0.992; o.px = o.x; o.py = o.y; o.x += vx; o.y += Math.min(16, vy + 0.52); if (o.sai) o.y += o.sai++ * 0.9; o.va = o.va * 0.9 + vx * 0.004; o.a += o.va; }
      const vivos = l.filter((o) => !o.sai), toca = new Set<Saco>();
      // Grelha para só comparar vizinhos
      for (let it = 0; it < 5; it++) {
        const g = new Map<number, Saco[]>(), C = r * 2.5, ch = (x: number, y: number) => Math.floor(x / C) * 4096 + Math.floor((y + 4000) / C); for (const o of vivos) { const h = ch(o.x, o.y); const v = g.get(h); if (v) v.push(o); else g.set(h, [o]); }
        for (const o of vivos) {
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const p of g.get(ch(o.x + dx * C, o.y + dy * C)) ?? []) { if (p === o) continue; const x = p.x - o.x, y = p.y - o.y, d2 = x * x + y * y, m = (o.r + p.r) * 0.94; if (d2 < m * m && d2 > 0.01) { const d = Math.sqrt(d2), q = ((m - d) / d) * 0.5; o.x -= x * q; o.y -= y * q; p.x += x * q; p.y += y * q; toca.add(o); toca.add(p); } }
          if (it === 4 && toca.has(o)) { o.x -= (o.x - o.px) * 0.42; } if (o.y > chao - o.r * 0.86) { o.y = chao - o.r * 0.86; o.x -= (o.x - o.px) * 0.55; } if (o.x < pessoa + o.r) o.x = pessoa + o.r; if (o.x > L - o.r) o.x = L - o.r;
        }
      }
      for (const o of vivos) mexe = Math.max(mexe, Math.abs(o.y - o.py) + Math.abs(o.x - o.px)); sacos.current = l.filter((o) => o.y < H + 60); return mexe;
    };
    const pinta = () => {
      k.setTransform(dpr, 0, 0, dpr, 0, 0); k.clearRect(0, 0, L, H);
      for (const o of sacos.current) { if (o.y < -40) continue; k.save(); k.translate(o.x, o.y); k.rotate(o.a); const z = o.r / 17.5; k.scale(z, z); k.fillStyle = o.cor; k.fill(saco); k.strokeStyle = "rgba(255,255,255,0.42)"; k.lineWidth = 1.8; k.lineCap = "round"; k.stroke(brilho); k.restore(); }
    };
    const ciclo = () => { const m = anda(); passos++; pinta(); parado = m < 0.34 ? parado + 1 : 0; if (ve && parado < 30 && passos < 1500) id = requestAnimationFrame(ciclo); };
    acorda.current = () => { parado = 0; passos = 0; if (quieto) { for (let i = 0; i < 700; i++) anda(); pinta(); } else if (ve) { cancelAnimationFrame(id); id = requestAnimationFrame(ciclo); } };
    const o = new IntersectionObserver(([x]) => { ve = x.isIntersecting; if (ve) acorda.current(); else cancelAnimationFrame(id); }, { rootMargin: "20px" }); o.observe(t); pinta();
    return () => { o.disconnect(); cancelAnimationFrame(id); };
  }, [L, H, r, chao, pessoa]);
  const abana = () => { for (const s of sacos.current) { s.py = s.y + 9 + Math.random() * 9; s.px = s.x + (Math.random() - 0.5) * 12; } acorda.current(); };
  return (
    <section className="lix-heroi" data-fundo="verde" aria-labelledby="lix-monte">
      <TituloSeccao id="lix-monte">O monte de cada um<Info sobre="este monte"><Ler>O monte é o lixo que cada pessoa faz num ano, ao pé de uma pessoa do mesmo tamanho. A cor do saco é o tipo de lixo: escuro para o comum e as cores dos ecopontos para o que foi separado.</Ler>Os resíduos urbanos recolhidos em {ano}, divididos pelos habitantes, segundo o INE. São os das casas, mas também os do comércio, dos restaurantes e das ruas: por isso, os concelhos com muitos turistas parecem fazer mais lixo do que os outros. Cada saco são dez quilos e a cor é a do que foi recolhido em separado.</Info></TituloSeccao>
      <div className="lix-topo">
        <ListaPendente rotulo="Lugar" valor={e.c} onMudar={setC} procurar opcoes={lugares.map((x) => ({ valor: x.c, rotulo: x.n }))} />
        <p className="lix-grande" aria-live="polite"><b><Rolo texto={num(e.l.kg)} sempre /></b><span>quilos por pessoa em {ano}, {num(e.l.kg / 365, 1)} por dia{e.c === "PT" ? "" : e.l.kg === pt.kg ? ", tanto como no país" : `. No país são ${num(pt.kg)}`}</span></p>
      </div>
      <div className="lix-monte" ref={ref} style={{ height: H }}>
        <svg viewBox="0 0 90 210" className="lix-pessoa" style={{ height: curto ? 176 : 300 }} aria-hidden="true"><circle cx={45} cy={23} r={20} fill="#ffc72e" /><path d="M45 48c18 0 30 11 30 29v45a7 7 0 0 1-14 0V84h-2v117a9 9 0 0 1-18 0" fill="#fff" /><path d="M45 48c-18 0-30 11-30 29v45a7 7 0 0 0 14 0V84h2v117a7 9 0 0 0 14 0v-65h2V48z" fill="#fff" /><path d="M45 136v72" stroke="#0a6257" strokeWidth={2.6} /></svg>
        <canvas ref={tela} style={{ width: L, height: H }} onClick={abana} data-dica="Cada saco são 10 kg" role="img" aria-label={`${num(e.l.kg)} quilos de lixo por pessoa em ${ano}, ${e.n}`} />
      </div>
      <ul className="lix-partes">{partes.map((p) => <li key={p.n}><i style={{ background: p.cor }} /><b>{num(p.kg)} kg</b>{p.n}</li>)}</ul>
    </section>
  );
}
