"use client";

/** As terras fora da Europa num globo que roda até cada uma, ano a ano, e o preço que outros pagaram: as pessoas escravizadas. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { num, type Terra, TERRAS } from "@/lib/historia";

const ORDEM = [...TERRAS].sort((a, b) => a[3] - b[3]), G = Math.PI / 180;
export function Mundo({ trafico }: { trafico: [number, number, number][] }) {
  const [k, setK] = useState(() => ORDEM.findIndex((t) => t[0] === "Brasil")), [anda, setAnda] = useState(false), tela = useRef<HTMLCanvasElement>(null), t = ORDEM[k], ano = t[3];
  const alvo = useRef<[number, number]>([t[1], t[2]]), vista = useRef<[number, number]>([-20, 20]), sel = useRef(k), arrasta = useRef<{ x: number; y: number; v: [number, number] } | null>(null), pinta = useRef<() => void>(() => {});
  sel.current = k;
  const ativas = useMemo(() => ORDEM.filter((x) => x[3] <= ano && (x[4] === null || x[4] > ano)).length, [ano]);
  useEffect(() => { alvo.current = [t[1], Math.max(-38, Math.min(42, t[2] * 0.75))]; pinta.current(); }, [t]);
  useEffect(() => { if (!anda) return; if (k >= ORDEM.length - 1) { setAnda(false); return; } const h = setTimeout(() => setK(k + 1), 1900); return () => clearTimeout(h); }, [anda, k]);
  useEffect(() => {
    const cv = tela.current, c = cv?.getContext("2d"); if (!cv || !c) return;
    let terras: number[][] = [], id = 0, ve = false, vivo = true, antes = 0; const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fetch("/dados/historia/mundo.json").then((r) => r.json()).then((d) => { if (vivo) { terras = d as number[][]; acorda(); } }).catch(() => {});
    const desenha = (a: number) => {
      const dt = Math.min(50, a - antes || 16); antes = a; const w = cv.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1); if (!w) return;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, w); const R = w * 0.47, m = w / 2;
      if (!arrasta.current) { let dl = alvo.current[0] - vista.current[0]; dl = ((dl + 540) % 360) - 180; const q = quieto ? 1 : 1 - Math.exp(-dt / 420); vista.current = [vista.current[0] + dl * q, vista.current[1] + (alvo.current[1] - vista.current[1]) * q]; }
      const [L0, F0] = vista.current, sf = Math.sin(F0 * G), cf = Math.cos(F0 * G);
      const pr = (lo: number, la: number): [number, number, number] => { const l = (lo - L0) * G, f = la * G, cl = Math.cos(f); return [m + R * cl * Math.sin(l), m - R * (cf * Math.sin(f) - sf * cl * Math.cos(l)), sf * Math.sin(f) + cf * cl * Math.cos(l)]; };
      const g = c.createRadialGradient(m - R * 0.35, m - R * 0.4, R * 0.1, m, m, R * 1.05); g.addColorStop(0, "#4b8df7"); g.addColorStop(0.6, "#1d55c9"); g.addColorStop(1, "#12337f"); c.fillStyle = g; c.beginPath(); c.arc(m, m, R, 0, 7); c.fill();
      c.save(); c.beginPath(); c.arc(m, m, R, 0, 7); c.clip(); c.strokeStyle = "rgb(255 255 255 / 0.09)"; c.lineWidth = 1;
      for (let lo = -180; lo < 180; lo += 20) { c.beginPath(); let on = false; for (let la = -80; la <= 80; la += 5) { const p = pr(lo, la); if (p[2] > 0) { if (on) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); on = true; } else on = false; } c.stroke(); }
      c.fillStyle = "#0b2257"; c.globalAlpha = 0.78;
      for (const t of terras) { let frente = false; const pts: [number, number][] = []; for (let i = 0; i < t.length; i += 2) { const p = pr(t[i], t[i + 1]); if (p[2] > 0) { frente = true; pts.push([p[0], p[1]]); } else { const dx = p[0] - m, dy = p[1] - m, h = Math.hypot(dx, dy) || 1; pts.push([m + (dx / h) * R, m + (dy / h) * R]); } } if (!frente) continue; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }
      c.globalAlpha = 1; const S = ORDEM[sel.current], Y = S[3], lx = pr(-9.1, 38.7);
      // O caminho de Lisboa até à terra escolhida, pelo círculo máximo
      const n = 40, u = (lo: number, la: number) => [Math.cos(la * G) * Math.cos(lo * G), Math.cos(la * G) * Math.sin(lo * G), Math.sin(la * G)], A = u(-9.1, 38.7), B = u(S[1], S[2]), om = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]))) || 0.001;
      c.strokeStyle = "#ffc72e"; c.lineWidth = 2; c.setLineDash([2, 7]); c.lineCap = "round"; c.lineDashOffset = quieto ? 0 : -a / 40; c.beginPath(); let on = false;
      for (let i = 0; i <= n; i++) { const q = i / n, s1 = Math.sin((1 - q) * om) / Math.sin(om), s2 = Math.sin(q * om) / Math.sin(om), v = [0, 1, 2].map((j) => A[j] * s1 + B[j] * s2), p = pr(Math.atan2(v[1], v[0]) / G, Math.asin(Math.max(-1, Math.min(1, v[2]))) / G); if (p[2] > 0) { if (on) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); on = true; } else on = false; }
      c.stroke(); c.setLineDash([]); c.restore();
      ORDEM.forEach((x, i) => { const p = pr(x[1], x[2]); if (p[2] < 0.05 || x[3] > Y) return; const vive = x[4] === null || x[4] > Y, e = i === sel.current; c.beginPath(); c.arc(p[0], p[1], e ? 8 : 5, 0, 7); c.fillStyle = e ? "#ffc72e" : vive ? "#fff" : "rgb(255 255 255 / 0)"; c.fill(); c.lineWidth = e ? 3 : 1.6; c.strokeStyle = e ? "#0b2257" : vive ? "#0b2257" : "rgb(255 255 255 / 0.55)"; c.stroke(); });
      if (lx[2] > 0) { c.beginPath(); c.arc(lx[0], lx[1], 5, 0, 7); c.fillStyle = "#f2593d"; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 1.6; c.stroke(); }
      if (ve && !quieto) id = requestAnimationFrame(desenha);
    };
    const acorda = () => { cancelAnimationFrame(id); antes = 0; id = requestAnimationFrame(desenha); }; pinta.current = acorda;
    const o = new IntersectionObserver(([e]) => { ve = e.isIntersecting; if (ve) acorda(); else cancelAnimationFrame(id); }, { rootMargin: "60px" }); o.observe(cv);
    return () => { vivo = false; o.disconnect(); cancelAnimationFrame(id); };
  }, []);
  const tot = trafico.reduce((s, x) => s + x[1], 0), todos = trafico.reduce((s, x) => s + x[2], 0), mt = Math.max(...trafico.map((x) => x[1])), De = 1400, Ate = 2030, X = (a: number) => ((a - De) / (Ate - De)) * 100;
  return (
    <section className="hh-mundo" data-fundo="marinho" aria-labelledby="hh-mundo">
      <div className="hh-mundo-topo">
        <div className="hh-globo"><canvas ref={tela} role="img" aria-label={`Globo com ${t[0]}`} onPointerDown={(e) => { arrasta.current = { x: e.clientX, y: e.clientY, v: vista.current }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { const q = arrasta.current; if (!q) return; const f = 170 / e.currentTarget.clientWidth; vista.current = [q.v[0] - (e.clientX - q.x) * f, Math.max(-70, Math.min(70, q.v[1] + (e.clientY - q.y) * f))]; pinta.current(); }} onPointerUp={() => { if (arrasta.current) { alvo.current = vista.current; arrasta.current = null; } }} onPointerCancel={() => { arrasta.current = null; }} /></div>
        <div className="hh-mundo-texto">
          <h2 id="hh-mundo">De Ceuta a Macau, 584 anos</h2>
          <div className="hh-terra" key={t[0]} aria-live="polite"><p><b>{ano}</b></p><h3>{t[0]}<small>{t[5]}</small></h3><p>{t[4] ? `Ficou sob administração portuguesa ${t[4] - t[3]} anos, até ${t[4]}.` : "Continua a ser Portugal."} Nesse ano, Portugal administrava {ativas === 1 ? "só esta" : `${ativas}`} das terras desta lista.</p></div>
          <div className="hh-mundo-passos" data-sem-imagem><button type="button" onClick={() => { if (anda) setAnda(false); else { if (k >= ORDEM.length - 1) setK(0); setAnda(true); } }}>{anda ? "Parar" : "Dar a volta"}</button><button type="button" aria-label="Terra anterior" disabled={k === 0} onClick={() => { setAnda(false); setK(k - 1); }}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" /></svg></button><button type="button" aria-label="Terra seguinte" disabled={k === ORDEM.length - 1} onClick={() => { setAnda(false); setK(k + 1); }}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6" /></svg></button><Info sobre="esta lista">São as principais praças, feitorias e territórios com administração portuguesa, com o ano em que começou e acabou. As datas são as mais usadas nas obras de história; em vários sítios, o domínio real foi mais curto ou ficou pela costa. Ceuta ficou com Espanha depois da Restauração. A independência da Guiné foi reconhecida em 1974 e a de Timor em 2002.</Info></div>
        </div>
      </div>
      <ol className="hh-faixas">{ORDEM.map((x, i) => <li key={x[0]}><button type="button" aria-pressed={i === k} onClick={() => { setAnda(false); setK(i); }}><span>{x[0]}</span><i><u style={{ left: `${X(x[3])}%`, width: `${X(x[4] ?? 2026) - X(x[3])}%` }} data-hoje={x[4] === null ? "" : undefined} /></i><b>{x[3]} a {x[4] ?? "hoje"}</b></button></li>)}</ol>
      <div className="hh-trafico">
        <div><p><b>{num(tot / 1e6, 1)} milhões</b> de pessoas escravizadas foram metidas à força em navios de bandeira portuguesa ou brasileira para atravessar o Atlântico, entre 1501 e 1866. São {num((tot / todos) * 100)} em cada 100 das que fizeram essa viagem.<Info sobre="o tráfico de escravizados">Estimativas da base de dados Voyages, feita por universidades de vários países a partir de 36 mil viagens documentadas. Contam as pessoas embarcadas em África. A base junta as bandeiras de Portugal e do Brasil, independente desde 1822. Muitas morreram no mar. Não entram as que foram levadas para a Europa, para as ilhas ou pelo Índico.</Info></p></div>
        <div className="hh-trafico-barras" role="img" aria-label="Pessoas embarcadas por cada 25 anos">{trafico.map(([a, v]) => <i key={a} style={{ height: `${Math.max(1, (v / mt) * 100)}%` }} data-dica={`${a} a ${a + 24}\n${num(v)} pessoas`} />)}<span>1501</span><span>1866</span></div>
      </div>
    </section>
  );
}
