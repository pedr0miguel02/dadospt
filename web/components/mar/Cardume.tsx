"use client";

/** O pescado de um ano como um cardume: cada peixe desenhado vale quinhentas toneladas. Ao mudar de ano, uns saem e outros entram. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Especie, milhoes, num, toneladas } from "@/lib/mar";
import { desenho } from "@/lib/peixes";
import { useLargura } from "@/lib/useLargura";

const VALE = 500;
interface Nada { e: number; i: number; x: number; y: number; alvoX: number; alvoY: number; fase: number; morre: boolean; op: number; l: number }
const conta = (t: number) => Math.round(t / VALE);

export function Cardume({ anos, especies }: { anos: number[]; especies: Especie[] }) {
  const [k, setK] = useState(anos.length - 1), [sel, setSel] = useState<string | null>(null), [todas, setTodas] = useState(false), [ref, L] = useLargura<HTMLDivElement>(1200), tela = useRef<HTMLCanvasElement>(null), [dica, setDica] = useState<{ x: number; y: number; e: number } | null>(null);
  const estreito = L < 700, passoX = estreito ? 44 : 62, passoY = estreito ? 25 : 34, W = estreito ? 46 : 62, porLinha = Math.max(4, Math.floor(L / passoX));
  const totais = useMemo(() => anos.map((_, i) => especies.reduce((s, e) => s + (e.t[i] ?? 0), 0)), [anos, especies]);
  const H = useMemo(() => Math.ceil(Math.max(...anos.map((_, i) => especies.reduce((s, e) => s + conta(e.t[i] ?? 0), 0))) / porLinha) * passoY + 26, [anos, especies, porLinha, passoY]);
  const nada = useRef<Nada[]>([]), estado = useRef({ sel }); estado.current.sel = sel;
  const ordem = useMemo(() => especies.map((e, i) => ({ e, i })).sort((a, b) => (b.e.t[k] ?? 0) - (a.e.t[k] ?? 0)), [especies, k]);
  // Quem está em cada lugar neste ano: as espécies seguem-se linha a linha, da maior para a mais pequena
  useEffect(() => {
    const antes = new Map(nada.current.filter((n) => !n.morre).map((n) => [`${n.e}-${n.i}`, n])), novos: Nada[] = [], linhas = Math.max(1, Math.ceil(ordem.reduce((s, { e }) => s + conta(e.t[k] ?? 0), 0) / porLinha)), cada = (H - 26) / linhas; let q = 0; const primeiro = !antes.size;
    for (const { e, i } of ordem) for (let j = 0; j < conta(e.t[k] ?? 0); j++, q++) {
      const l = Math.floor(q / porLinha), c = q % porLinha, x = (c + 0.5 + (l % 2) * 0.5) * (L / porLinha) + Math.sin(q * 12.9) * 5, y = l * cada + cada * 0.5 + 10 + Math.sin(q * 7.1) * Math.min(9, cada * 0.13), a = antes.get(`${i}-${j}`);
      if (a) { a.alvoX = x; a.alvoY = y; a.l = l; novos.push(a); antes.delete(`${i}-${j}`); } else novos.push({ e: i, i: j, x: primeiro ? x : x - L * 0.5, y, alvoX: x, alvoY: y, fase: (q * 2.4) % 6.28, morre: false, op: primeiro ? 1 : 0, l });
    }
    for (const n of antes.values()) { n.morre = true; novos.push(n); }
    nada.current = novos;
  }, [ordem, k, L, H, porLinha]);
  useEffect(() => {
    const t = tela.current, c = t?.getContext("2d"), caixa = ref.current; if (!t || !c || !caixa) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); t.width = L * dpr; t.height = H * dpr;
    const usadas = new Set(especies.flatMap((e, i) => (e.t.some((v) => conta(v) > 0) ? [i] : []))), im = new Map<number, HTMLImageElement>();
    for (const i of usadas) { const g = new Image(); g.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2.4}" height="${W * 1.2}" viewBox="0 0 200 100">${desenho(especies[i].c)}</svg>`)}`; im.set(i, g); }
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches; let id = 0, ve = false, t0 = 0;
    const pinta = (a: number) => {
      const dt = Math.min(48, a - t0 || 16); t0 = a; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, L, H);
      const s = estado.current.sel, anda = quieto ? 0 : a * 0.011;
      nada.current = nada.current.filter((n) => !(n.morre && n.op <= 0));
      for (const n of nada.current) {
        const p = quieto ? 1 : 1 - Math.exp(-dt / 260);
        if (n.morre) { n.x += dt * 0.5; n.op -= dt / 700; } else { n.x += (n.alvoX - n.x) * p; n.y += (n.alvoY - n.y) * p; n.op = Math.min(1, n.op + dt / 500); }
        const x = ((((n.x + anda * (1 + (n.l % 3) * 0.22)) % (L + W)) + L + W) % (L + W)) - W / 2, y = n.y + (quieto ? 0 : Math.sin(a / 900 + n.fase) * 2.6), g = im.get(n.e);
        if (!g?.complete || !g.naturalWidth) continue;
        c.globalAlpha = Math.max(0, n.op) * (s && especies[n.e].c !== s ? 0.13 : 1);
        c.drawImage(g, x - W / 2, y - W / 4, W, W / 2);
      }
      c.globalAlpha = 1; if (ve && !quieto) id = requestAnimationFrame(pinta);
    };
    const o = new IntersectionObserver(([e]) => { ve = e.isIntersecting; cancelAnimationFrame(id); if (ve) { t0 = 0; id = requestAnimationFrame(pinta); } }, { rootMargin: "80px" }); o.observe(t);
    const q = quieto ? window.setInterval(() => pinta(performance.now()), 260) : 0;
    return () => { o.disconnect(); cancelAnimationFrame(id); clearInterval(q); };
  }, [L, H, W, especies, ref]);
  const mexe = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const r = ev.currentTarget.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top, a = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : performance.now() * 0.011; let m: Nada | null = null, d = 26;
    for (const n of nada.current) { const x = ((((n.x + a * (1 + (n.l % 3) * 0.22)) % (L + W)) + L + W) % (L + W)) - W / 2, q = Math.hypot((x - mx) * 0.6, n.y - my); if (q < d) { d = q; m = n; } }
    setDica(m ? { x: Math.min(Math.max(mx, 90), L - 90), y: my, e: m.e } : null);
  };
  const mostra = ordem.filter(({ e }) => (e.t[k] ?? 0) > 0 && !e.n.startsWith("Diversos")).slice(0, todas ? 60 : 12);
  return (
    <section className="oce-cardume" data-fundo="ceu" aria-labelledby="oce-cardume">
      <div className="oce-cardume-topo">
        <h2 id="oce-cardume">O cardume que chegou aos portos<Info rotulo="Como se lê este gráfico"><Ler>Cada peixe desenhado vale 500 toneladas e o desenho é a espécie. Quanto maior o cardume de uma espécie, mais se pescou dela. Mova a barra para ver outros anos.</Ler></Info></h2>
        <p className="oce-grande"><b><Rolo texto={num(totais[k])} sempre /></b> <span>toneladas em {anos[k]}<Info sobre="o pescado descarregado">Pescado fresco ou refrigerado descarregado nos portos portugueses, em peso, segundo o INE e as direções da pesca. Não entra o que os barcos portugueses pescam longe e descarregam congelado ou salgado. Cada desenho vale {VALE} toneladas; as espécies com menos de {VALE / 2} não aparecem no cardume, mas estão na lista. Os desenhos são nossos.</Info></span></p>
      </div>
      <div className="oce-agua" ref={ref}>
        <canvas ref={tela} style={{ height: H }} role="img" aria-label={`Cardume com o pescado de ${anos[k]}: ${mostra.slice(0, 5).map(({ e }) => `${e.n}, ${toneladas(e.t[k])}`).join("; ")}`} onPointerMove={mexe} onPointerDown={mexe} onPointerLeave={() => setDica(null)} onClick={() => dica && setSel(sel === especies[dica.e].c ? null : especies[dica.e].c)} />
        {dica && <p className="oce-aqui" style={{ transform: `translate(${dica.x}px, ${dica.y}px)` }} aria-hidden="true"><span>{especies[dica.e].n} <b>{toneladas(especies[dica.e].t[k])}</b></span></p>}
      </div>
      <p className="oce-vale" aria-hidden="true"><svg viewBox="0 0 200 100" width="52" dangerouslySetInnerHTML={{ __html: desenho("B35") }} /> vale {VALE} toneladas</p>
      <Correr anos={anos} k={k} setK={setK} ms={1100} />
      <ol className="oce-especies">{mostra.map(({ e }) => (
        <li key={e.c}><button type="button" aria-pressed={sel === e.c} onClick={() => setSel(sel === e.c ? null : e.c)}><svg viewBox="0 0 200 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: desenho(e.c) }} /><span><b>{e.n}</b>{toneladas(e.t[k])}<small>{milhoes(e.e[k])}</small></span></button></li>))}</ol>
      <button type="button" className="oce-mais" onClick={() => setTodas(!todas)} data-sem-imagem>{todas ? "Ver menos" : "Ver todas as espécies"}</button>
    </section>
  );
}
