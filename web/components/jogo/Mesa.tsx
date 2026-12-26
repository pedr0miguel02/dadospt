"use client";

/**
 * Quem perde e quem ganha: uma mesa de jogo vista de frente, com cem fichas de um euro. Os jogadores põem as cem na mesa, recebem quase todas
 * em prémios e o que falta vai para as casas de jogo e para o Estado. As fichas são desenhadas num canvas; os nomes e os saldos são texto.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { andou, FIM, type Lugar, montar, PASSOS, type Peca, saldos } from "@/lib/fichas";
import { type AnoJogo, eur, num } from "@/lib/jogo";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";
import { naVistaLarga } from "@/lib/vistaLarga";

type P = [number, number];
interface Medidas { H: number; rx: number; ry: number; alt: number; jogadores: P[]; mesa: P[]; resto: P[]; casas: P[]; estado: P[]; pote: [number, number, number, number]; largo: boolean }
const fila = (cx: number, y: number, n: number, passo: number): P[] => Array.from({ length: n }, (_, i) => [cx + (i - (n - 1) / 2) * passo, y]);

/** Onde fica cada monte: numa mesa larga, os jogadores numa fila de dez; num telemóvel, em duas de cinco, com o monte incompleto atrás, à vista. */
function medir(L: number, perde: number, junto: boolean): Medidas {
  const n = Math.max(1, Math.ceil(perde / 10 - 1e-6));
  if (L >= 600) {
    const s = Math.min(1.12, Math.max(0.57, L / 1052)), passo = 74 * s, px = 76 * s, fim = L - 52 * s, meio = 176 * s, cx = L * (junto ? 0.62 : 0.5); // sem o monte do Estado, o lugar das apostas chega-se à direita
    return { H: 446 * s, rx: 33 * s, ry: 12.5 * s, alt: 10.4 * s, largo: true, jogadores: fila(fim - 4.5 * px, 414 * s, 10, px), mesa: [...fila(cx, meio - 20 * s, 5, passo), ...fila(cx, meio + 18 * s, 5, passo)], resto: fila(cx, meio, n, passo), casas: Array.from({ length: n }, (_, i) => [L * (junto ? 0.262 : 0.235) + i * 71 * s, 122 * s] as P), estado: [[L * 0.765, 122 * s]], pote: [cx, meio, 214 * s, 76 * s] };
  }
  const s = Math.min(1.5, Math.max(0.86, L / 310)), passo = 45 * s, atras = fila(L / 2, 416 * s, 5, 52 * s), frente = fila(L / 2, 462 * s, 5, 52 * s);
  return { H: 484 * s + 88, rx: 20 * s, ry: 7.8 * s, alt: 6.5 * s, largo: false, jogadores: [...frente, ...atras], mesa: [...fila(L / 2, 278 * s, 5, passo), ...fila(L / 2, 256 * s, 5, passo)], resto: fila(L / 2, 268 * s, n, passo), casas: Array.from({ length: n }, (_, i) => [31 * s + i * 43 * s, 152 * s] as P), estado: [[L * 0.54 + 31 * s, 152 * s]], pote: [L / 2, 268 * s, 134 * s, 46 * s] };
}

const AMARELA = { lado: "#f3ae00", escuro: "#b97c00", topo: "#ffd257", marca: "#fff7de", miolo: "#fff0c4", letra: "#8a5a00" }, CORAL = { lado: "#f2593d", escuro: "#a62d15", topo: "#ff8a70", marca: "#fff1ec", miolo: "#ffe0d7", letra: "#8f1f08" };
/** Uma ficha pousada em (x, y), com h da altura de uma ficha inteira. */
function ficha(c: CanvasRenderingContext2D, m: Medidas, x: number, y: number, h: number, volta: number, cor: typeof CORAL, letra: string) {
  const { rx, ry } = m, a = m.alt * h, t = y - a, g = c.createLinearGradient(x - rx, 0, x + rx, 0);
  g.addColorStop(0, cor.escuro); g.addColorStop(0.28, cor.lado); g.addColorStop(0.62, cor.lado); g.addColorStop(1, cor.escuro);
  c.fillStyle = g; c.beginPath(); c.moveTo(x - rx, t); c.lineTo(x - rx, y); c.ellipse(x, y, rx, ry, 0, Math.PI, 0, true); c.lineTo(x + rx, t); c.closePath(); c.fill();
  c.fillStyle = cor.marca;
  for (let k = 0; k < 6; k++) {
    const q = volta + (k * Math.PI) / 3, de = Math.max(0, q - 0.19), ate = Math.min(Math.PI, q + 0.19);
    if (ate <= de) continue;
    c.beginPath(); c.moveTo(x + rx * Math.cos(de), t + ry * Math.sin(de)); c.lineTo(x + rx * Math.cos(de), y + ry * Math.sin(de)); c.ellipse(x, y, rx, ry, 0, de, ate); c.lineTo(x + rx * Math.cos(ate), t + ry * Math.sin(ate)); c.ellipse(x, t, rx, ry, 0, ate, de, true); c.closePath(); c.fill();
  }
  c.strokeStyle = cor.escuro; c.globalAlpha *= 0.55; c.lineWidth = 0.9; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI); c.stroke(); c.globalAlpha /= 0.55;
  c.fillStyle = cor.topo; c.beginPath(); c.ellipse(x, t, rx, ry, 0, 0, 7); c.fill();
  c.fillStyle = cor.marca;
  for (let k = 0; k < 6; k++) { const q = volta + (k * Math.PI) / 3; c.beginPath(); c.ellipse(x, t, rx, ry, 0, q - 0.19, q + 0.19); c.ellipse(x, t, rx * 0.76, ry * 0.76, 0, q + 0.19, q - 0.19, true); c.closePath(); c.fill(); }
  c.fillStyle = cor.miolo; c.beginPath(); c.ellipse(x, t, rx * 0.64, ry * 0.64, 0, 0, 7); c.fill();
  c.strokeStyle = cor.lado; c.lineWidth = 1; c.stroke();
  if (rx > 24) { c.save(); c.translate(x, t); c.scale(1, ry / rx); c.fillStyle = cor.letra; c.font = `700 ${rx * 0.62}px ${letra}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("1 €", 0, rx * 0.04); c.restore(); }
}

const mistura = (a: number, b: number, t: number) => a + (b - a) * t;
const monte = (l: P[], fundo: number, h: number): [number, number, number] => { const k = Math.min(l.length - 1, Math.floor((fundo + h / 2) / 10)); return [l[k][0], l[k][1], fundo - k * 10]; };

function desenhar(c: CanvasRenderingContext2D, m: Medidas, L: number, pecas: Peca[], t: number, junto: boolean, carimbo: (coral: boolean, k: number) => CanvasImageSource, letra: string, margem: number) {
  c.clearRect(0, 0, L, m.H);
  // O que está impresso no pano: o lugar das apostas, os três montes e os caminhos entre eles
  const tinta = (o: number) => `rgb(241 255 248 / ${o})`, [px, py, prx, pry] = m.pote, u = m.rx / 33;
  c.lineWidth = 2; c.strokeStyle = tinta(0.34); c.beginPath(); c.ellipse(px, py, prx, pry, 0, 0, 7); c.stroke(); c.strokeStyle = tinta(0.16); c.beginPath(); c.ellipse(px, py, prx - 9 * u, pry - 6 * u, 0, 0, 7); c.stroke();
  const chao = (l: P[]) => { const x0 = l[0][0], x1 = l[l.length - 1][0], y0 = Math.min(...l.map((q) => q[1])), y1 = Math.max(...l.map((q) => q[1])), rx = m.rx + 13 * u, ry = m.ry + 8 * u; c.beginPath(); c.moveTo(x0, y0 - ry); c.lineTo(x1, y0 - ry); c.ellipse(x1, y0, rx, ry, 0, -Math.PI / 2, 0); c.lineTo(x1 + rx, y1); c.ellipse(x1, y1, rx, ry, 0, 0, Math.PI / 2); c.lineTo(x0, y1 + ry); c.ellipse(x0, y1, rx, ry, 0, Math.PI / 2, Math.PI); c.lineTo(x0 - rx, y0); c.ellipse(x0, y0, rx, ry, 0, Math.PI, 1.5 * Math.PI); c.stroke(); };
  c.strokeStyle = tinta(0.34); chao(m.jogadores); chao(m.casas); if (!junto) chao(m.estado);
  const seta = (a: P, b: P, x: P) => { c.setLineDash([2, 7]); c.lineCap = "round"; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...x, ...b); c.stroke(); c.setLineDash([]); const q = Math.atan2(b[1] - x[1], b[0] - x[0]), k = 9 * Math.max(0.8, u); c.beginPath(); c.moveTo(b[0] - k * Math.cos(q - 0.6), b[1] - k * Math.sin(q - 0.6)); c.lineTo(...b); c.lineTo(b[0] - k * Math.cos(q + 0.6), b[1] - k * Math.sin(q + 0.6)); c.stroke(); };
  c.strokeStyle = tinta(0.5); c.lineWidth = 2.2;
  const cas = m.casas[m.casas.length - 1], jy = m.jogadores[9][1] - 10 * m.alt - m.ry;
  if (m.largo) {
    seta([px - prx - 10 * u, py], [m.casas[0][0] + (cas[0] - m.casas[0][0]) / 2, cas[1] + m.ry + 16 * u], [m.casas[0][0] + (cas[0] - m.casas[0][0]) / 2, py + 2 * u]);
    if (!junto) seta([px + prx + 10 * u, py], [m.estado[0][0], m.estado[0][1] + m.ry + 16 * u], [m.estado[0][0], py + 2 * u]);
  } else {
    seta([px - prx * 0.72, py - pry * 0.84], [m.casas[0][0] + 4 * u, cas[1] + m.ry + 17 * u], [m.casas[0][0] + 6 * u, py - pry]);
    if (!junto) seta([px + prx * 0.5, py - pry * 0.98], [m.estado[0][0] + 4 * u, m.estado[0][1] + m.ry + 17 * u], [m.estado[0][0] + 6 * u, py - pry * 1.1]);
  }
  if (jy - py - pry > 16) seta([px, py + pry + 5 * u], [px, jy - 5 * u], [px, py + pry + 12 * u]);
  const s = saldos(pecas, t), vazia = 1 - Math.min(1, s.mesa / 3);
  if (vazia > 0) { c.fillStyle = tinta(0.85 * vazia); c.textAlign = "center"; c.textBaseline = "middle"; const f = m.largo ? 27 * u : 19 * (m.rx / 20); c.font = `660 ${f}px ${letra}`; c.fillText("100 €", px, py - f * 0.42); c.fillStyle = tinta(0.6 * vazia); c.font = `460 ${f * 0.66}px ${letra}`; c.fillText("apostados", px, py + f * 0.55); }
  // O que falta no monte dos jogadores, a tracejado
  const recebeu = pecas.filter((p) => p.vai === "jogadores").reduce((a, p) => a + p.h * andou(p, t)[1], 0), falta = Math.max(0, Math.min(1, (t - PASSOS[1][1] + 0.5) / 0.5)), perde = pecas.reduce((a, p) => a + (p.vai === "jogadores" ? 0 : p.h), 0);
  const buracos = () => { if (!falta || recebeu < 1) return; c.save(); c.globalAlpha = falta; c.strokeStyle = "#ffb3a2"; c.lineWidth = 1.7; c.setLineDash([4, 4]); for (let k = Math.floor((100 - perde) / 10); k < 10; k++) { const [x, y] = m.jogadores[k], de = Math.max(0, 100 - perde - k * 10) * m.alt, ate = 10 * m.alt; c.beginPath(); c.ellipse(x, y - ate, m.rx, m.ry, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x - m.rx, y - ate); c.lineTo(x - m.rx, y - de); if (de) c.moveTo(x - m.rx, y - de); else c.ellipse(x, y, m.rx, m.ry, 0, Math.PI, 0, true); c.moveTo(x + m.rx, y - ate); c.lineTo(x + m.rx, y - de); c.stroke(); } c.restore(); };
  // As fichas, de trás para a frente
  const feitas = pecas.map((p) => {
    const [a, b, k] = andou(p, t), j = monte(m.jogadores, p.de, p.h), n = monte(m.mesa, p.de, p.h);
    let q: [number, number, number] = [mistura(j[0], n[0], a), mistura(j[1], n[1], a), mistura(j[2], n[2], a)], ar = 0;
    if (p.vai === "jogadores") q = [mistura(q[0], j[0], b), mistura(q[1], j[1], b), mistura(q[2], j[2], b)];
    else { const r = monte(m.resto, p.resto, p.h), f = monte(m[p.vai], p.fim, p.h); q = [mistura(mistura(q[0], r[0], b), f[0], k), mistura(mistura(q[1], r[1], b), f[1], k), mistura(mistura(q[2], r[2], b), f[2], k)]; ar = Math.sin(Math.PI * k) * 62 * Math.max(0.7, u) + Math.sin(Math.PI * b) * 10 * u; }
    return { p, x: q[0], y: q[1], z: q[2] * m.alt + ar, ar, cor: p.vai === "jogadores" ? 0 : Math.min(1, Math.max(0, (t - PASSOS[1][0] - 0.9) / 0.5)), mexe: (a > 0 && a < 1) || (b > 0 && b < 1) || (k > 0 && k < 1) };
  }).sort((a, b) => a.y - b.y || a.z - b.z);
  c.fillStyle = "rgb(0 30 20 / 0.3)";
  for (const f of feitas) if (f.z < m.alt * 0.9 || f.ar > 2) { c.globalAlpha = f.ar > 2 ? 0.5 : 1; c.beginPath(); c.ellipse(f.x + 5 * u, f.y + 5 * u, m.rx * 1.04, m.ry * 1.06, 0, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  let furos = false;
  for (const f of feitas) {
    if (!furos && f.y > m.jogadores[9][1] + 1) { buracos(); furos = true; }
    const y = f.y - f.z, inteira = f.p.h > 0.999, k = Math.round(f.p.volta / (Math.PI / 18)) % 6;
    for (const [coral, o] of [[false, f.cor < 1 ? 1 : 0], [true, f.cor]] as [boolean, number][]) {
      if (!o) continue;
      c.globalAlpha = o;
      if (inteira) c.drawImage(carimbo(coral, k), f.x - m.rx - margem, y - m.alt - m.ry - margem, 2 * (m.rx + margem), m.alt + 2 * (m.ry + margem)); else ficha(c, m, f.x, y, f.p.h, f.p.volta, coral ? CORAL : AMARELA, letra);
    }
    c.globalAlpha = 1;
  }
  if (!furos) buracos();
}

const sinal = (v: number) => (Math.abs(v) < 0.005 ? "0 €" : `${v < 0 ? "−" : "+"}${eur(Math.abs(v), 2)}`);
const DE_QUE: Record<AnoJogo["id"], string> = { tudo: "", desporto: " em apostas desportivas", casino: " no casino" };
const SEGUNDOS = 365 * 86400;

/** Quanto se perdeu desde que a página abriu, ao ritmo médio do ano. */
function Ritmo({ ano, porSegundo }: { ano: number; porSegundo: number }) {
  const ref = useRef<HTMLElement>(null), inicio = useRef(0);
  useEffect(() => {
    inicio.current ||= performance.now();
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const por = () => { if (ref.current) ref.current.textContent = eur(((performance.now() - inicio.current) / 1000) * porSegundo, 0); };
    por(); const t = setInterval(por, calmo ? 5000 : 120); return () => clearInterval(t);
  }, [porSegundo]);
  return <p className="jog-ritmo"><span>Ao ritmo de {ano}, os jogadores perdem <b>{eur(porSegundo, 0)} por segundo</b>.</span><span data-sem-imagem="">Desde que abriu esta página: <b ref={ref} className="jog-conta">0{"\u00a0"}€</b></span></p>;
}

export function Mesa({ ano, partes, imposto }: { ano: number; partes: AnoJogo[]; imposto: number }) {
  const [q, setQ] = useState<AnoJogo["id"]>("tudo"), p = partes.find((x) => x.id === q)!, junto = q !== "tudo", perde = p.fica, estado = junto ? 0 : (imposto / p.apostado) * 100, casas = perde - estado;
  const [passo, setPasso] = useState(3), [caixa, L] = useLargura<HTMLDivElement>(1052), [aqui, visto] = useVisto<HTMLDivElement>(0.35), tela = useRef<HTMLCanvasElement>(null), textos = useRef<Partial<Record<Lugar, HTMLElement | null>>>({});
  const pecas = useMemo(() => montar(perde, estado), [perde, estado]), m = useMemo(() => medir(L, perde, junto), [L, perde, junto]);
  // t: o instante mostrado; ate: onde parar
  const rel = useRef<{ t: number; ate: number }>({ t: FIM, ate: FIM }), pintar = useRef<() => void>(() => {}), quadro = useRef(0);

  useEffect(() => {
    const cv = tela.current, c = cv?.getContext("2d");
    if (!cv || !c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1), letra = getComputedStyle(cv).fontFamily, margem = 2, feitos = new Map<string, HTMLCanvasElement>();
    cv.width = Math.round(L * dpr); cv.height = Math.round(m.H * dpr);
    const carimbo = (coral: boolean, k: number) => {
      const id = `${coral}${k}`; let s = feitos.get(id);
      if (!s) { s = document.createElement("canvas"); s.width = Math.ceil(2 * (m.rx + margem) * dpr); s.height = Math.ceil((m.alt + 2 * (m.ry + margem)) * dpr); const x = s.getContext("2d")!; x.scale(s.width / (2 * (m.rx + margem)), s.height / (m.alt + 2 * (m.ry + margem))); ficha(x, m, m.rx + margem, m.alt + m.ry + margem, 1, k * (Math.PI / 18), coral ? CORAL : AMARELA, letra); feitos.set(id, s); }
      return s;
    };
    pintar.current = () => {
      const { t } = rel.current; c.setTransform(dpr, 0, 0, dpr, 0, 0); desenhar(c, m, L, pecas, t, junto, carimbo, letra, margem);
      const s = t >= FIM ? { jogadores: -perde, casas, estado } : saldos(pecas, t);
      for (const k of ["jogadores", "casas", "estado"] as const) { const e = textos.current[k]; if (e) { const v = sinal(s[k]); if (e.textContent !== v) e.textContent = v; e.parentElement!.toggleAttribute("data-espera", k === "jogadores" ? t < PASSOS[1][1] : s[k] < 0.005); } }
    };
    pintar.current(); let vivo = true; document.fonts?.ready.then(() => { if (vivo) { feitos.clear(); pintar.current(); } });
    return () => { vivo = false; };
  }, [L, m, pecas, junto, perde, casas, estado]);

  const andar = useRef((de: number, ate: number) => {
    cancelAnimationFrame(quadro.current); rel.current = { t: de, ate };
    if (naVistaLarga() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { rel.current.t = ate; setPasso(ate >= FIM ? 3 : ate >= PASSOS[1][1] ? 2 : 1); pintar.current(); return; }
    let antes = 0;
    const um = (agora: number) => {
      const r = rel.current; r.t = Math.min(r.ate, r.t + (antes ? Math.min(0.05, (agora - antes) / 1000) : 0)); antes = agora;
      setPasso(r.t < PASSOS[1][0] ? 1 : r.t < PASSOS[2][0] ? 2 : 3); pintar.current();
      if (r.t < r.ate) quadro.current = requestAnimationFrame(um);
    };
    quadro.current = requestAnimationFrame(um);
  });
  useEffect(() => { if (visto) andar.current(0, FIM); return () => cancelAnimationFrame(quadro.current); }, [visto, q]);
  const irPara = (k: number) => andar.current(PASSOS[k - 1][0], k === 3 ? FIM : PASSOS[k - 1][1]);

  const lista = [
    ["Apostam 100 €", "O conjunto dos jogadores aposta 100 euros."],
    [`Recebem ${eur(100 - perde, 2)}`, "É o valor pago em prémios, distribuído de forma desigual entre os jogadores."],
    [`Perdem ${eur(perde, 2)}`, junto ? "É a diferença. Fica nas casas de jogo, que pagam o imposto ao Estado." : `É a diferença: ${eur(casas, 2)} ficam nas casas de jogo e ${eur(estado, 2)} são imposto pago ao Estado.`],
  ];
  const lugar = (k: Lugar, nome: string, v: number, ano_: string) => <div className="jog-lugar" data-l={k} data-s={v < 0 ? "perde" : "ganha"}><b>{nome}</b><strong ref={(e) => { textos.current[k] = e; }}>{sinal(v)}</strong><span>{ano_}</span></div>;
  return (
    <section className="jog-heroi" aria-labelledby="jog-mesa" onPointerDownCapture={(e) => { if ((e.target as Element).closest(".partilhar-seccao")) { cancelAnimationFrame(quadro.current); rel.current = { t: FIM, ate: FIM }; setPasso(3); pintar.current(); } }}>
      <TituloSeccao id="jog-mesa" fonte="SRIJ, Turismo de Portugal, atividade do jogo online">
        Em {ano}, os jogadores perderam {num(p.receita)} milhões de euros{DE_QUE[q]}
        <Info sobre="esta conta"><Ler>Cada ficha representa 1 euro. Os jogadores apostam 100 euros, recebem uma parte em prémios e perdem o restante. A perda dos jogadores é igual à soma do que recebem as casas de jogo e o Estado.</Ler>Os valores são do conjunto dos jogadores: numa aposta isolada, o resultado pode ser um ganho elevado ou a perda total. O total apostado inclui prémios que voltaram a ser apostados. A perda dos jogadores corresponde ao que o regulador designa receita bruta: com a sua parte, as casas de jogo pagam ainda os custos e outros impostos.</Info>
      </TituloSeccao>
      <p className="jog-abre">Apostaram {num(p.apostado)} milhões e receberam {num(p.premios)} milhões em prémios. A diferença corresponde às perdas dos jogadores e reparte‑se entre as casas de jogo e o Estado. Por cada 100 euros apostados:</p>
      <div className="jog-escolha"><Seletor legenda="Contar" valor={q} onMudar={(v) => setQ(v as AnoJogo["id"])} opcoes={partes.map((x) => ({ valor: x.id, rotulo: x.nome, curto: x.id === "desporto" ? "Desporto" : undefined }))} /></div>
      <div ref={aqui} className="jog-mesa" data-junto={junto ? "" : undefined} data-largo={m.largo ? "" : undefined}>
        <div ref={caixa}><canvas ref={tela} style={{ width: "100%", height: m.H }} role="img" aria-label={`De cada 100 euros apostados, os jogadores recebem ${num(100 - perde, 2)} em prémios e perdem ${num(perde, 2)}${junto ? "" : `: ${num(casas, 2)} para as casas de jogo e ${num(estado, 2)} para o Estado`}`} /></div>
        {lugar("casas", junto ? "Casas de jogo e Estado" : "Casas de jogo", casas, `${num(junto ? p.receita : p.receita - imposto, 1)} milhões`)}
        {!junto && lugar("estado", "Estado", estado, `${num(imposto, 1)} milhões, em imposto`)}
        {lugar("jogadores", "Jogadores", -perde, `${num(p.receita, 1)} milhões em ${ano}`)}
      </div>
      <ol className="jog-passos">{lista.map(([t, x], i) => <li key={i}><button type="button" aria-pressed={passo === i + 1} onClick={() => irPara(i + 1)}><i>{i + 1}</i><b>{t}</b><span>{x}</span></button></li>)}</ol>
      <Ritmo ano={ano} porSegundo={(p.receita * 1e6) / SEGUNDOS} />
    </section>
  );
}
