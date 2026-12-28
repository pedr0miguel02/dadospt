"use client";

/** O maço das notas que já não valem: vinte e duas, em réis e em escudos, espalhadas numa mesa. Puxam-se com o dedo, viram-se e veem-se à lupa. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ANTIGAS, ESCUDO } from "@/lib/historiaNotas";

const img = (id: string, v = "") => `/historia/notas/${id}${v}.webp`, U = ANTIGAS.length - 1, ZOOM = 2.3, LENTE = 176, commons = (f: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f)}`;
const euros = (v: number) => (v < 0.01 ? "menos de um cêntimo" : `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: v < 100 ? 2 : 0, maximumFractionDigits: v < 100 ? 2 : 0 })}\u00a0€`);
/** O desalinho de cada nota pousada: ângulo e altura, sempre os mesmos. */
const torto = (i: number) => [(((i * 37) % 11) - 5) * 1.7, (((i * 53) % 9) - 4) * 5];

export function NotasAntigas({ precos }: { precos: { ultimo: number; vezes: Record<number, number> } | null }) {
  const [k, setK] = useState(13), [verso, setVerso] = useState(false), [anda, setAnda] = useState(false), [lupa, setLupa] = useState<{ x: number; y: number; l: number; a: number } | null>(null), [comLupa, setComLupa] = useState(false), [vistas, setVistas] = useState(() => new Set([12, 13, 14]));
  const mesa = useRef<HTMLDivElement>(null), pos = useRef(13), vel = useRef(0), alvo = useRef(13), quadro = useRef(0), puxa = useRef<{ x: number; p: number; h: [number, number][]; mexeu: boolean } | null>(null), n = ANTIGAS[k], vezes = precos?.vezes[n.a];

  // Pousa as notas: a escolhida ao centro, as outras a abrir para os lados, mais pequenas e tortas
  const pinta = useCallback(() => {
    const m = mesa.current; if (!m) return;
    const l = m.clientWidth, larga = Math.min(690, l * (l < 700 ? 0.9 : 0.52)), alta = m.clientHeight;
    m.style.setProperty("--l", `${larga}px`); m.style.setProperty("--a", `${alta - (l < 700 ? 44 : 62)}px`);
    // Cada nota tem a sua largura: as do lado encostam-se à que está ao centro
    const de = (i: number) => Math.min(larga, (alta - (l < 700 ? 44 : 62)) * ANTIGAS[Math.max(0, Math.min(U, i))].r), p0 = Math.floor(pos.current), centro = de(p0) + (de(p0 + 1) - de(p0)) * (pos.current - p0);
    m.querySelectorAll<HTMLElement>("[data-i]").forEach((el, i) => {
      const d = i - pos.current, s = Math.sign(d), q = Math.abs(d), c = Math.min(q, 1), [r, y] = torto(i), x = s * (c * (centro / 2 + de(i) * 0.28 - larga * (l < 700 ? 0.05 : 0.02)) + Math.max(0, q - 1) * larga * 0.2);
      el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${(y * c).toFixed(1)}px) rotate(${(r * c).toFixed(2)}deg) scale(${(1 - c * 0.44).toFixed(3)})`;
      el.style.zIndex = String(100 - Math.round(q * 4)); el.style.visibility = q > 4.4 ? "hidden" : "visible"; el.style.opacity = q > 3.4 ? String(Math.max(0, 4.4 - q)) : "1";
    });
  }, []);
  // Uma mola sem ressalto leva a mesa até à nota escolhida, a partir de onde estiver e com a velocidade do dedo
  const mola = useCallback(() => {
    cancelAnimationFrame(quadro.current); let t = 0;
    const passo = (agora: number) => { const dt = Math.min(0.032, t ? (agora - t) / 1000 : 0.016); t = agora; const f = 130 * (alvo.current - pos.current) - 2 * Math.sqrt(130) * vel.current; vel.current += f * dt; pos.current += vel.current * dt; if (Math.abs(alvo.current - pos.current) < 0.002 && Math.abs(vel.current) < 0.02) { pos.current = alvo.current; vel.current = 0; pinta(); return; } pinta(); quadro.current = requestAnimationFrame(passo); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { pos.current = alvo.current; pinta(); } else quadro.current = requestAnimationFrame(passo);
  }, [pinta]);
  const ir = useCallback((i: number) => { const j = Math.max(0, Math.min(U, i)); alvo.current = j; setK(j); setVerso(false); setLupa(null); setVistas((v) => (v.has(j) && v.has(Math.min(U, j + 1)) && v.has(Math.max(0, j - 1)) ? v : new Set([...v, j - 1, j, j + 1]))); mola(); }, [mola]);
  useLayoutEffect(() => { pinta(); const m = mesa.current; if (!m) return; m.dataset.pronta = ""; const o = new ResizeObserver(pinta); o.observe(m); return () => { o.disconnect(); cancelAnimationFrame(quadro.current); }; }, [pinta]);
  useEffect(() => { if (!anda) return; const h = setTimeout(() => { if (n.verso && !verso) setVerso(true); else if (k >= U) setAnda(false); else ir(k + 1); }, n.verso && !verso ? 1700 : 2100); return () => clearTimeout(h); }, [anda, k, verso, n.verso, ir]);

  const espreita = (ev: React.PointerEvent) => { const el = mesa.current?.querySelector<HTMLElement>(`[data-i="${k}"]`); if (!el || !mesa.current) return; const r = el.getBoundingClientRect(), b = mesa.current.getBoundingClientRect(), dentro = ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom; setLupa(dentro ? { x: ev.clientX - r.left, y: ev.clientY - r.top, l: r.width, a: r.height } : null); if (dentro) { mesa.current.style.setProperty("--lx", `${ev.clientX - b.left}px`); mesa.current.style.setProperty("--ly", `${ev.clientY - b.top}px`); } };
  const mexe = (ev: React.PointerEvent) => {
    const p = puxa.current;
    if (!p) { if (ev.pointerType === "mouse") espreita(ev); return; }
    if (comLupa) { espreita(ev); return; }
    const d = ev.clientX - p.x; if (!p.mexeu && Math.abs(d) < 7) return;
    if (!p.mexeu) { p.mexeu = true; mesa.current?.setPointerCapture(ev.pointerId); setLupa(null); setAnda(false); cancelAnimationFrame(quadro.current); }
    const u = (mesa.current!.clientWidth < 700 ? 0.5 : 0.34) * mesa.current!.clientWidth, cru = p.p - d / u; pos.current = cru < 0 ? cru * 0.3 : cru > U ? U + (cru - U) * 0.3 : cru; p.h = [...p.h.slice(-4), [ev.timeStamp, pos.current]]; pinta();
  };
  const larga = () => { const p = puxa.current; puxa.current = null; if (!p?.mexeu) return; const a = p.h[0], b = p.h[p.h.length - 1], v = b && a && b[0] > a[0] ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0; vel.current = v; ir(Math.round(pos.current + v * 0.16)); };
  const troca = n.v / ESCUDO;
  /* eslint-disable @next/next/no-img-element */
  return (
    <section className="hn" aria-labelledby="hn-titulo">
      <TituloSeccao id="hn-titulo" fonte="Banco de Portugal, Wikimedia Commons e INE">Notas portuguesas antigas<Info sobre="as notas antigas"><Ler>As notas estão por ordem cronológica. Mova a barra para mudar de nota e vire‑a para ver o verso. O valor a amarelo é o montante necessário hoje para comprar o mesmo.</Ler>São digitalizações de notas originais, em domínio público ou com licença livre, e não estão à mesma escala. As datas são as que estão impressas em cada uma. Um escudo valia mil réis e um euro vale 200,482 escudos. O poder de compra usa a inflação média anual do INE, que começa em 1949. As últimas notas em escudos puderam trocar-se no Banco de Portugal até 28 de fevereiro de 2022.</Info></TituloSeccao>
      <div className="hn-mesa" ref={mesa} data-lupa={comLupa || undefined} onPointerDown={(ev) => { if (ev.button) return; puxa.current = { x: ev.clientX, p: pos.current, h: [], mexeu: false }; if (comLupa) espreita(ev); }} onPointerMove={mexe} onPointerUp={larga} onPointerCancel={larga} onPointerLeave={(ev) => { if (ev.pointerType === "mouse") setLupa(null); }}>
        {ANTIGAS.map((x, i) => (
          <button key={x.id} type="button" data-i={i} data-centro={i === k || undefined} data-rasgada={x.rasgada || undefined} style={{ "--r": x.r } as React.CSSProperties} tabIndex={i === k ? 0 : -1} data-sem-imagem={Math.abs(i - k) > 2 || undefined} aria-label={i === k ? (x.verso ? `Virar: ${x.n}, ${x.q}` : `${x.n}, ${x.q}, ${x.data}`) : `${x.n}, ${x.a}`} onClick={() => { if (i !== k) { setAnda(false); ir(i); } else if (x.verso && !comLupa) { setAnda(false); setVerso(!verso); setLupa(null); } }}>
            <span data-verso={(i === k && verso) || undefined}><img src={img(x.id, vistas.has(i) ? "" : "-p")} alt={i === k ? `${x.n}, ${x.q}, ${x.a}` : ""} draggable={false} data-sem-imagem={(i === k && verso) || undefined} />{x.verso && vistas.has(i) && <img src={img(x.id, "-v")} alt={`O verso: ${x.n}, ${x.q}`} draggable={false} data-sem-imagem={!(i === k && verso) || undefined} />}</span></button>))}
        {lupa && <i className="hn-lente" aria-hidden="true" style={{ width: LENTE, height: LENTE, backgroundImage: `url(${img(n.id, verso ? "-v" : "")})`, backgroundSize: `${lupa.l * ZOOM}px ${lupa.a * ZOOM}px`, backgroundPosition: `${LENTE / 2 - lupa.x * ZOOM}px ${LENTE / 2 - lupa.y * ZOOM}px` }} />}
      </div>
      <div className="hn-barra" data-sem-imagem>
        <button type="button" className="hn-tocar" onClick={() => { if (anda) setAnda(false); else { if (k >= U) ir(0); setAnda(true); } }}>{anda ? "Parar" : "Folhear"}</button>
        <span className="hn-regua"><input type="range" min={0} max={U} value={k} onChange={(ev) => { setAnda(false); ir(Number(ev.target.value)); }} aria-label="Escolher a nota" aria-valuetext={`${n.n}, ${n.a}`} style={{ "--p": `${(k / U) * 100}%` } as React.CSSProperties} /></span>
        {n.verso && <button type="button" onClick={() => { setAnda(false); setVerso(!verso); }}>{verso ? "Ver a frente" : "Virar"}</button>}
        <button type="button" className="hn-so-toque" aria-pressed={comLupa} onClick={() => { setAnda(false); if (!comLupa && mesa.current) { const el = mesa.current.querySelector<HTMLElement>(`[data-i="${k}"]`)!, r = el.getBoundingClientRect(), b = mesa.current.getBoundingClientRect(); setLupa({ x: r.width * 0.7, y: r.height * 0.45, l: r.width, a: r.height }); mesa.current.style.setProperty("--lx", `${r.left - b.left + r.width * 0.7}px`); mesa.current.style.setProperty("--ly", `${r.top - b.top + r.height * 0.45}px`); } else setLupa(null); setComLupa(!comLupa); }}>Lupa</button>
      </div>
      <div className="hn-ficha" key={n.id} aria-live={anda ? "off" : "polite"}>
        <p className="hn-ano">{n.a}</p>
        <div><h3>{n.n}</h3><p className="hn-quem">{n.q}</p><p>{n.x}</p><p className="hn-credito">Nota de {n.data}. Imagem: <a href={commons(n.f)}>{n.aut}, {n.lic}</a>{n.fv && <> e <a href={commons(n.fv)}>verso</a></>}</p></div>
        <dl><div><dt>À taxa de troca do euro</dt><dd>{euros(troca)}</dd></div>{!vezes && <div><dt>{n.a < 1911 ? "Em escudos, a moeda da República" : "Em réis, a moeda da monarquia"}</dt><dd>{n.a < 1911 ? n.v.toFixed(2).replace(".", "$") : (n.v * 1000).toLocaleString("pt-PT", { useGrouping: "always" })}</dd></div>}{vezes && precos && <div data-forte=""><dt>Poder de compra em {n.a}, a preços de {precos.ultimo}</dt><dd>{euros(troca * vezes)}</dd></div>}</dl>
      </div>
    </section>
  );
  /* eslint-enable @next/next/no-img-element */
}
