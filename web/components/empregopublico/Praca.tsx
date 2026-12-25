"use client";

/**
 * Uma praça cheia de gente: cada figura são mil postos de trabalho. Muda‑se a pergunta e a multidão rearruma‑se a pé; anda‑se no tempo e
 * entra ou sai quem falta. O chão, os nomes e os números são HTML; só as figuras são desenhadas num canvas.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CORPO_HOMEM, CORPO_MULHER } from "@/components/Pictogramas";
import { TituloSeccao } from "@/components/TituloSeccao";
import { NOME_TRIMESTRE, type Vista } from "@/lib/empregoPublicoTipos";
import { useLargura } from "@/lib/useLargura";

const MIL = 1000;
const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT");
interface Lugar { x: number; y: number; w: number; cols: number; g: number; linha: number }

/** Quantas figuras tem cada parte, para que a soma dê o total arredondado (o método do maior resto). */
function figuras(valores: number[]): number[] {
  const alvo = Math.round(valores.reduce((a, b) => a + b, 0) / MIL), l = valores.map((v) => Math.floor(v / MIL));
  const resto = valores.map((v, i) => [v / MIL - l[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0, f = alvo - l.reduce((a, b) => a + b, 0); k < f; k++) l[resto[k % resto.length][1]]++;
  return l;
}

/** Arruma os grupos em linhas: numa só, lado a lado, se couberem; em ecrãs estreitos, os grandes ficam com uma linha inteira. */
function arrumar(vista: Vista, W: number): { lugares: Lugar[]; passo: number; alto: number; H: number } {
  const maximos = vista.grupos.map((g) => Math.ceil(Math.max(...g.h.map((h, i) => (h + g.m[i]) / MIL)) + 1));
  const largo = W >= 760, passo = largo ? Math.min(15.4, W / 72) : Math.min(11.6, W / 30), figura = passo * 2.15, desce = passo * 1.13, folga = largo ? 26 : 18, minimo = largo ? 124 : 100;
  const linhas: number[][] = [];
  if (largo) linhas.push(maximos.map((_, i) => i));
  else { let atual: number[] = []; maximos.forEach((m, i) => { if (m > 60) { if (atual.length) linhas.push(atual); linhas.push([i]); atual = []; } else { atual.push(i); if ((atual.length + 1) * minimo + atual.length * folga > W) { linhas.push(atual); atual = []; } } }); if (atual.length) linhas.push(atual); }
  const lugares: Lugar[] = []; let y = 0;
  linhas.forEach((ids, k) => {
    // O menor número de filas com que a linha inteira cabe na largura
    let filas = 2, larg: number[] = [];
    for (; filas < 90; filas++) { larg = ids.map((i) => Math.max(minimo, Math.ceil(maximos[i] / filas) * passo + passo)); if (larg.reduce((a, b) => a + b, 0) + folga * (ids.length - 1) <= W) break; }
    const sobra = ids.length > 1 ? (W - larg.reduce((a, b) => a + b, 0) - folga * (ids.length - 1)) / ids.length : 0;
    const altura = figura + desce * (Math.max(...ids.map((i, j) => Math.ceil(maximos[i] / Math.max(1, Math.floor((larg[j] + sobra - passo) / passo))))) - 1);
    let x = 0; y += altura + 8;
    ids.forEach((i, j) => { const w = ids.length > 1 ? larg[j] + sobra : W; lugares[i] = { x, y, w, cols: Math.max(1, Math.floor((w - passo) / passo)), g: i, linha: k }; x += w + folga; });
    y += largo ? 74 : ids.length > 1 ? 88 : 66;
  });
  return { lugares, passo, alto: figura, H: Math.ceil(y) };
}

interface Pessoa { x: number; y: number; vx: number; vy: number; tx: number; ty: number; f: number; a: number; ta: number; g: number; cor: string; m: boolean; salto: number }

export function Praca({ trimestres, vistas, total, fonte, children }: { trimestres: string[]; vistas: Vista[]; total: number[]; fonte: React.ReactNode; children: React.ReactNode }) {
  const fim = trimestres.length - 1, [v, setV] = useState(0), [t, setT] = useState(fim), [anda, setAnda] = useState(false), [perto, setPerto] = useState<number | null>(null);
  const [caixa, W] = useLargura<HTMLDivElement>(1160), tela = useRef<HTMLCanvasElement>(null), gente = useRef<Pessoa[]>([]), ciclo = useRef(0), rato = useRef<{ x: number; y: number } | null>(null), luz = useRef<number | null>(null);
  const vista = vistas[v], chao = useMemo(() => arrumar(vista, W), [vista, W]);

  // A multidão: tantas mulheres e tantos homens quantos a DGAEP conta; cada uma recebe um lugar no grupo que lhe calha
  const desenhar = useCallback(() => {
    const c = tela.current; if (!c) return; const g = c.getContext("2d")!; const { passo, alto, H } = chao, d = Math.min(2, window.devicePixelRatio || 1), k = alto / 48;
    if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const corpo = { m: new Path2D(CORPO_MULHER), h: new Path2D(CORPO_HOMEM) }, quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cancelAnimationFrame(ciclo.current); let antes = performance.now();
    const passoDe = (agora: number) => {
      const dt = Math.min(0.034, (agora - antes) / 1000); antes = agora; let vivo = false; const l = gente.current, r = rato.current;
      for (const p of l) {
        if (quieto) { p.x = p.tx; p.y = p.ty; p.a = p.ta; p.vx = p.vy = 0; continue; }
        // Quem está junto ao cursor afasta‑se um pouco, como quem dá passagem
        let ex = 0, ey = 0; if (r) { const dx = p.tx - r.x, dy = p.ty - alto / 2 - r.y, q = Math.hypot(dx, dy); if (q < 46) { ex = (dx / (q || 1)) * (46 - q) * 0.55; ey = (dy / (q || 1)) * (46 - q) * 0.4; } }
        const ax = (p.tx + ex - p.x) * p.f * p.f - 2 * p.f * p.vx, ay = (p.ty + ey - p.y) * p.f * p.f - 2 * p.f * p.vy;
        p.vx += ax * dt; p.vy += ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += (p.ta - p.a) * Math.min(1, dt * 7);
        if (Math.abs(p.vx) + Math.abs(p.vy) > 0.6 || Math.abs(p.tx + ex - p.x) > 0.3 || Math.abs(p.ta - p.a) > 0.01) vivo = true;
      }
      l.sort((a, b) => a.y - b.y); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      for (const p of l) {
        if (p.a < 0.02) continue;
        const pressa = Math.min(1, Math.hypot(p.vx, p.vy) / 90), ginga = Math.sin(agora / 62 + p.salto) * pressa; g.globalAlpha = luz.current === null || luz.current === p.g ? p.a : p.a * 0.24;
        g.setTransform(d * k, 0, 0, d * k, d * p.x, d * (p.y - alto - Math.abs(ginga) * passo * 0.16)); g.translate(12, 47); g.rotate(ginga * 0.11); g.translate(-12, -47);
        // Um contorno da cor do chão separa quem está à frente de quem está atrás
        g.lineWidth = 3.2; g.lineJoin = "round"; g.strokeStyle = "#ffc72e"; g.stroke(p.m ? corpo.m : corpo.h); g.beginPath(); g.arc(12, 5.6, 4.9, 0, 7); g.stroke();
        g.fillStyle = p.cor; g.fill(); g.fill(p.m ? corpo.m : corpo.h);
      }
      g.globalAlpha = 1; if (vivo) ciclo.current = requestAnimationFrame(passoDe); else ciclo.current = 0;
    };
    ciclo.current = requestAnimationFrame(passoDe);
  }, [chao, W]);

  useEffect(() => {
    const { lugares, passo } = chao, partes = figuras(vista.grupos.flatMap((g) => [g.h[t], g.m[t]])), l = gente.current, nova = !l.length;
    const vagas: { g: number; m: boolean; x: number; y: number }[] = [];
    vista.grupos.forEach((_, i) => {
      const h = partes[i * 2], m = partes[i * 2 + 1], q = h + m, L = lugares[i];
      // Homens e mulheres misturados na praça, na proporção do grupo
      let fh = 0; for (let j = 0; j < q; j++) { const homem = Math.floor(((j + 1) * h) / q + 1e-9) > fh; if (homem) fh++; const fila = Math.floor(j / L.cols), col = j % L.cols; vagas.push({ g: i, m: !homem, x: L.x + col * passo + (fila % 2 ? passo / 2 : 0), y: L.y - fila * passo * 1.13 }); }
    });
    const livres = { m: l.filter((p) => p.m && p.ta > 0), h: l.filter((p) => !p.m && p.ta > 0) }, fora = l.filter((p) => p.ta === 0);
    for (const q of vagas) {
      let p = (q.m ? livres.m : livres.h).shift();
      if (!p) { p = fora.find((x) => x.m === q.m); if (p) fora.splice(fora.indexOf(p), 1); else { p = { x: nova ? q.x + (Math.random() - 0.5) * W * 0.5 : W + 30, y: nova ? q.y + (Math.random() - 0.5) * 150 : q.y, vx: 0, vy: 0, tx: 0, ty: 0, f: 3.4 + Math.random() * 2.8, a: 0, ta: 1, g: 0, cor: "", m: q.m, salto: Math.random() * 6 }; l.push(p); } if (!nova) { p.x = W + 20 + Math.random() * 40; p.y = q.y; } }
      p.tx = q.x; p.ty = q.y; p.g = q.g; p.cor = vista.grupos[q.g].cor; p.ta = 1;
    }
    for (const p of [...livres.m, ...livres.h]) { p.ta = 0; p.tx = -60; }
    desenhar(); return () => cancelAnimationFrame(ciclo.current);
  }, [vista, t, chao, desenhar, W]);

  useEffect(() => { if (!anda) return; const id = setInterval(() => setT((x) => { if (x >= fim) { setAnda(false); return x; } return x + 1; }), 170); return () => clearInterval(id); }, [anda, fim]);
  const acorda = useCallback(() => { if (!ciclo.current) desenhar(); }, [desenhar]);
  useEffect(() => { luz.current = perto; acorda(); }, [perto, acorda]);

  const mexe = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (e.pointerType === "mouse") { rato.current = { x, y }; acorda(); }
    const L = chao.lugares.find((q, i) => { const g = vista.grupos[i], alt = Math.ceil((g.h[t] + g.m[t]) / MIL / q.cols) * chao.passo * 1.13 + chao.alto; return x >= q.x - 6 && x <= q.x + q.w && y <= q.y + 60 && y >= q.y - alt; }); setPerto(L ? L.g : null);
  };
  const sai = () => { rato.current = null; setPerto(null); acorda(); };
  const quem = perto === null ? null : vista.grupos[perto], soma = quem ? quem.h[t] + quem.m[t] : 0;

  return (
    <div className="ep-praca" data-fundo="amarelo">
      <header className="ep-cabeca">{children}
        <p className="ep-total" aria-live="off"><b>{n0(total[t])}</b><span>postos de trabalho no fim de {NOME_TRIMESTRE(trimestres[t])}</span></p></header>
      <section data-fundo="amarelo" aria-labelledby="ep-praca">
      <TituloSeccao id="ep-praca" ler={<>Cada figura são mil postos de trabalho e cada multidão é uma área do Estado. Quanto maior a multidão, mais gente trabalha ali. Os botões mostram as mulheres e os homens, ou para quem trabalham. A barra anda no tempo.</>}>{`${vista.nome}, em ${NOME_TRIMESTRE(trimestres[t])}`}</TituloSeccao>
      <div className="ep-vistas" role="radiogroup" aria-label="Como se arruma a praça" data-sem-imagem="">{vistas.map((x, i) => <button key={x.id} type="button" role="radio" aria-checked={i === v} onClick={() => { setPerto(null); setV(i); }}>{x.nome}</button>)}</div>
      <div className="ep-chao" ref={caixa} style={{ height: chao.H }} onPointerMove={mexe} onPointerDown={mexe} onPointerLeave={sai}>
        <canvas ref={tela} role="img" aria-label={`${vista.nome}: ${vista.grupos.map((g) => `${g.nome}, ${n0(g.h[t] + g.m[t])}`).join("; ")}. Cada figura vale mil postos de trabalho.`} style={{ width: W, height: chao.H }} />
        {chao.lugares.map((L, i) => { const g = vista.grupos[i]; return <p key={g.id} className="ep-nome" data-longe={perto !== null && perto !== i ? "" : undefined} style={{ transform: `translate(${L.x}px, ${L.y}px)`, width: L.w, "--c": g.cor } as React.CSSProperties}><b>{n0(g.h[t] + g.m[t])}</b><span>{g.nome}</span></p>; })}
      </div>
      <div className="ep-tempo" data-sem-imagem="">
        <button type="button" className="ep-andar" aria-label={anda ? "Parar" : `Ver de ${trimestres[0].slice(0, 4)} até hoje`} onClick={() => { if (anda) { setAnda(false); return; } if (t >= fim) setT(0); setAnda(true); }}><svg viewBox="0 0 24 24" aria-hidden="true">{anda ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}</svg></button>
        <label style={{ "--p": t / fim } as React.CSSProperties}><span className="sr-only">Trimestre</span><input type="range" min={0} max={fim} value={t} aria-valuetext={NOME_TRIMESTRE(trimestres[t])} onChange={(e) => { setAnda(false); setT(+e.target.value); }} /></label>
        <output>{NOME_TRIMESTRE(trimestres[t])}</output>
      </div>
      <p className="ep-legenda" aria-live="polite">{quem ? <><b>{quem.nome}</b>: {n0(soma)} pessoas, {Math.round((quem.m[t] / soma) * 100)} em cada 100 são mulheres</> : <><svg viewBox="0 0 56 48" aria-hidden="true"><g><circle cx="12" cy="5.6" r="4.9" /><path d={CORPO_MULHER} /></g><g transform="translate(30 0)"><circle cx="12" cy="5.6" r="4.9" /><path d={CORPO_HOMEM} /></g></svg>Cada figura são mil postos de trabalho, de mulheres ou de homens.</>}</p>
      <p className="org-fonte">{fonte}</p>
      </section>
    </div>
  );
}
