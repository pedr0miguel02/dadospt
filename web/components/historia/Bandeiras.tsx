"use client";

/** Bandeiras de Portugal do país, uma a uma, ao vento: o pano é desenhado às tiras num canvas e a nova entra pelo lado do mastro. */
import { useEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { BANDEIRAS, HOJE } from "@/lib/historia";

const endereco = (a: number) => `/historia/bandeiras/${a}.svg`;
export function Bandeiras() {
  const [k, setK] = useState(BANDEIRAS.length - 1), [anda, setAnda] = useState(false), tela = useRef<HTMLCanvasElement>(null), agora = useRef(k), muda = useRef<(k: number) => void>(() => {}), b = BANDEIRAS[k], fim = BANDEIRAS[k + 1]?.a;
  useEffect(() => { agora.current = k; muda.current(k); }, [k]);
  useEffect(() => { if (!anda) return; if (k >= BANDEIRAS.length - 1) { setAnda(false); return; } const h = setTimeout(() => setK(k + 1), 2900); return () => clearTimeout(h); }, [anda, k]);
  useEffect(() => {
    const cv = tela.current, c = cv?.getContext("2d"); if (!cv || !c) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches, panos = new Map<number, HTMLCanvasElement>(); let id = 0, ve = false, vivo = true, de = agora.current, para = agora.current, t0 = 0;
    // Cada bandeira passa uma vez para um canvas à parte, com a altura de 480
    const pano = (i: number) => { if (panos.has(i)) return panos.get(i)!; const q = document.createElement("canvas"), h = 480; q.height = h; q.width = BANDEIRAS[i].quadrada ? h : h * 1.5; panos.set(i, q); const img = new Image(); img.onload = () => { q.getContext("2d")!.drawImage(img, 0, 0, q.width, q.height); if (vivo) acorda(); }; img.src = endereco(BANDEIRAS[i].a); return q; };
    const desenha = (t: number) => {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1); if (!w) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
      const p = quieto ? 1 : Math.min(1, (t - t0) / 900), s = 1 - (1 - p) ** 3, A = pano(de), B = pano(para), alt = Math.min(h * 0.74, (w - 60) / 1.56), la = (alt * A.width) / A.height, lb = (alt * B.width) / B.height, L = la + (lb - la) * s, x0 = Math.round(Math.max(26, (w - L) / 2 - 6)), y0 = Math.max(42, h * 0.12), passo = 1, tt = quieto ? 0 : t / 620;
      // O mastro
      c.fillStyle = "#0b2257"; c.beginPath(); c.roundRect(x0 - 11, y0 - 22, 9, h - y0 + 40, 5); c.fill(); c.fillStyle = "#ffc72e"; c.beginPath(); c.arc(x0 - 6.5, y0 - 28, 10, 0, 7); c.fill();
      for (let x = 0; x < Math.floor(L); x += passo) {
        const u = x / L, novo = u <= s, q = novo ? B : A, forca = Math.pow(u, 0.7) * alt * 0.052, f = u * 7.4 - tt * 1.9, dy = Math.sin(f) * forca + Math.sin(f * 0.47 + 1) * forca * 0.7, luz = Math.cos(f) * 0.16 * Math.min(1, u * 5) + Math.cos(f * 0.47 + 1) * 0.07;
        c.drawImage(q, u * q.width, 0, Math.max(1, (passo / L) * q.width), q.height, x0 + x, y0 + dy + 8 * u, passo + 0.6, alt);
        c.fillStyle = luz > 0 ? `rgb(255 255 255 / ${luz.toFixed(3)})` : `rgb(6 14 40 / ${(-luz * 1.25).toFixed(3)})`; c.fillRect(x0 + x, y0 + dy + 8 * u, passo, alt);
      }
      if ((ve && !quieto) || p < 1) id = requestAnimationFrame(desenha);
    };
    const acorda = () => { cancelAnimationFrame(id); id = requestAnimationFrame(desenha); };
    muda.current = (n) => { if (n === para) return; de = para; para = n; pano(n); pano(Math.min(BANDEIRAS.length - 1, n + 1)); t0 = performance.now(); acorda(); };
    const o = new IntersectionObserver(([e]) => { ve = e.isIntersecting; if (ve) { pano(para); acorda(); } else cancelAnimationFrame(id); }, { rootMargin: "80px" }); o.observe(cv);
    return () => { vivo = false; o.disconnect(); cancelAnimationFrame(id); };
  }, []);
  return (
    <section className="hb" data-fundo="ceu" aria-labelledby="hb-titulo">
      <TituloSeccao id="hb-titulo" fonte="Presidência da República, símbolos nacionais">Bandeiras de Portugal<Info sobre="estes desenhos"><Ler>Bandeiras de Portugal estão por ordem cronológica. Toque numa para a ver hasteada e ler a sua história.</Ler>Foram desenhados para esta página a partir das descrições das armas do reino. Até ao fim do século XV eram as armas do rei, num pano quadrado, e não uma bandeira do país como hoje se entende. Os escudos antigos não tinham um desenho fixo: o número de castelos só se fixou em sete no fim do século XVI, e as datas das mudanças são as habitualmente aceites. A atual foi aprovada pelo decreto de 19 de junho de 1911, publicado no Diário do Governo n.º 141.</Info></TituloSeccao>
      <div className="hb-corpo">
        <canvas ref={tela} className="hb-pano" role="img" aria-label={`A bandeira de ${b.a}: ${b.t}`} />
        <div className="hb-texto" key={b.a} aria-live="polite"><p>{b.a} a {fim ?? "hoje"}</p><h3>{b.t}</h3><p className="hb-quem">{b.q}</p><p>{b.x}</p><p className="hb-tempo"><b>{(fim ?? HOJE) - b.a} anos</b></p></div>
      </div>
      <ol className="hb-fila">{BANDEIRAS.map((x, i) => <li key={x.a} style={{ "--n": (BANDEIRAS[i + 1]?.a ?? HOJE) - x.a } as React.CSSProperties}><button type="button" aria-pressed={i === k} onClick={() => { setAnda(false); setK(i); }} aria-label={`${x.a}, ${x.t}`}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={endereco(x.a)} alt="" loading="lazy" width={x.quadrada ? 60 : 90} height={60} /><span>{x.a}</span></button></li>)}</ol>
      <button type="button" className="hb-toca" data-sem-imagem onClick={() => { if (anda) setAnda(false); else { if (k >= BANDEIRAS.length - 1) setK(0); setAnda(true); } }}>{anda ? "Parar" : "Ver em sequência"}</button>
    </section>
  );
}
