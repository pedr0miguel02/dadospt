"use client";

/**
 * O relevo da população: a idade num lado, o ano no outro e as pessoas na altura. Uma geração é um caminho na diagonal: nasce na
 * encosta das crianças e vai envelhecendo com os anos. Escolhe-se a geração e o caminho dela acende-se, com um ponto de cinco em cinco
 * anos, que é quando os grupos de idade publicados são exatamente os mesmos que nasceram nesses anos.
 */
import { useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { letraDentro, rampa, suave, useCena3D, type Projecao } from "@/lib/cena3d";
import type { Piramides } from "@/lib/maquinaTipos";

import "./cena3d.css";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }).replace(/\s/g, "\u00a0"), mil = (v: number) => `${n0(Math.round(v / 1000))}\u00a0mil`;

export function Relevo3D({ p }: { p: Piramides }) {
  // O último grupo (85 ou mais) junta várias idades e faria uma parede: fica fora do desenho
  const G = p.grupos.length - 1, N = p.anos.length, V = useMemo(() => p.anos.map((_, i) => p.h[i].slice(0, G).map((h, j) => h + p.m[i][j])), [p, G]), max = useMemo(() => Math.max(...V.flat()), [V]);
  const a0 = p.anos[0], aN = p.anos[N - 1], ult = aN - (aN % 5), geracoes = useMemo(() => { const r: number[] = []; for (let b = 1925; b + 5 <= ult - 5; b += 5) r.push(b); return r; }, [ult]);
  const [ger, setGer] = useState(1970), [em, setEm] = useState<{ i: number; j: number } | null>(null), etiqueta = useRef<HTMLDivElement>(null), alvo = useRef(em);
  alvo.current = em;
  // Os pontos da geração: no ano B+5+5g, o grupo g é quem nasceu de B a B+4
  const caminho = useMemo(() => { const r: { i: number; j: number; v: number }[] = []; for (let j = 0; j < G; j++) { const i = ger + 5 + 5 * j - a0; if (i >= 0 && i < N) r.push({ i, j, v: V[i][j] }); } return r; }, [ger, G, N, V, a0]);
  const X = (i: number) => (i / (N - 1)) * 2 - 1, Y = (j: number) => 1 - (j / (G - 1)) * 2, primeiro = caminho[0], ultimo = caminho[caminho.length - 1], auge = caminho.reduce((a, b) => (b.v > a.v ? b : a), caminho[0]);
  const desenhar = (c: CanvasRenderingContext2D, q: Projecao) => {
    const cores = [q.css("--r3-0"), q.css("--r3-1"), q.css("--r3-2"), q.css("--r3-3")], junta = q.css("--r3-junta"), tinta = q.css("--tinta-2"), sobe = (i: number) => suave((q.t - (i / N) * 0.7) / 1.1), alt = (i: number, j: number) => (V[i][j] / max) * sobe(i);
    c.lineJoin = "round"; c.lineCap = "round";
    // De trás para a frente: em cada sentido, começa-se pelo lado mais longe
    const ii = Array.from({ length: N - 1 }, (_, i) => i), jj = Array.from({ length: G - 1 }, (_, j) => j);
    if (q.fundo(1, 0) < q.fundo(-1, 0)) ii.reverse();
    if (q.fundo(0, 1) > q.fundo(0, -1)) jj.reverse();
    const porAno = Math.abs(q.fundo(1, 0)) > Math.abs(q.fundo(0, 1)), pares = porAno ? ii.flatMap((i) => jj.map((j) => [i, j])) : jj.flatMap((j) => ii.map((i) => [i, j]));
    const luz = (i: number, j: number) => { const dx = (V[Math.min(N - 1, i + 1)][j] - V[i][j]) / max, dy = (V[i][j + 1] - V[i][j]) / max; return Math.max(-0.12, Math.min(0.12, dx * 2.2 + dy * 0.9)); };
    for (const [i, j] of pares) {
      const z = [alt(i, j), alt(i + 1, j), alt(i + 1, j + 1), alt(i, j + 1)], P = [q.p(X(i), Y(j), z[0]), q.p(X(i + 1), Y(j), z[1]), q.p(X(i + 1), Y(j + 1), z[2]), q.p(X(i), Y(j + 1), z[3])], m = (V[i][j] + V[i + 1][j] + V[i + 1][j + 1] + V[i][j + 1]) / 4 / max;
      c.fillStyle = rampa(cores, m ** 1.5 + luz(i, j)); c.beginPath(); P.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = 0.8; c.stroke();
      if (p.anos[i] % 10 === 0) { c.strokeStyle = junta; c.lineWidth = 1; c.beginPath(); c.moveTo(...P[0]); c.lineTo(...P[3]); c.stroke(); }
      if (j % 2 === 0) { c.strokeStyle = junta; c.lineWidth = 1; c.beginPath(); c.moveTo(...P[0]); c.lineTo(...P[1]); c.stroke(); }
    }
    // As paredes da frente, do chão ao relevo
    const parede = (l: [number, number, number][]) => { c.fillStyle = q.css("--r3-parede"); c.beginPath(); l.forEach(([x, y, z], k) => { const [a, b] = q.p(x, y, z); if (k) c.lineTo(a, b); else c.moveTo(a, b); }); const f = l[l.length - 1], i = l[0]; c.lineTo(...q.p(f[0], f[1], 0)); c.lineTo(...q.p(i[0], i[1], 0)); c.closePath(); c.fill(); };
    const ladoA = q.fundo(1, 0) > q.fundo(-1, 0) ? N - 1 : 0, ladoI = q.fundo(0, 1) > q.fundo(0, -1) ? 0 : G - 1;
    parede(V[ladoA].map((_, j) => [X(ladoA), Y(j), alt(ladoA, j)])); parede(V.map((_, i) => [X(i), Y(ladoI), alt(i, ladoI)]));
    // Os nomes dos eixos, no chão da frente
    c.font = `500 ${q.L < 600 ? 11.5 : 13}px ${q.css("--letra")}`; c.fillStyle = tinta; c.textBaseline = "middle"; c.textAlign = "center";
    for (let i = 0; i < N; i++) if (p.anos[i] % (q.L < 600 ? 20 : 10) === 0) { const y = Y(ladoI) * 1.13, [a, b] = q.p(X(i), y, 0); letraDentro(c, String(p.anos[i]), a, b + 4, q.L); }
    for (let j = q.L < 600 ? 4 : 2; j < G; j += q.L < 600 ? 4 : 2) { const [a, b] = q.p(X(ladoA) * 1.14, Y(j), 0); letraDentro(c, `${j * 5}${j <= 4 ? " anos" : ""}`, a, b + 4, q.L); }
    // A geração escolhida
    const quanto = suave((q.t - 1) / 1.1), n = caminho.length * quanto;
    c.strokeStyle = q.css("--r3-pino"); c.lineWidth = 8; const traco = () => { c.beginPath(); caminho.forEach((k, m) => { if (m > n) return; const [a, b] = q.p(X(k.i), Y(k.j), alt(k.i, k.j) + 0.012); if (m) c.lineTo(a, b); else c.moveTo(a, b); }); c.stroke(); }; traco(); c.strokeStyle = "#ffc72e"; c.lineWidth = 4.5; traco();
    caminho.forEach((k, m) => { if (m > n) return; const [a, b] = q.p(X(k.i), Y(k.j), alt(k.i, k.j) + 0.012); c.beginPath(); c.arc(a, b, m === 0 || m === caminho.length - 1 ? 6.5 : 3.6, 0, 7); c.fillStyle = "#ffc72e"; c.fill(); c.lineWidth = 2; c.strokeStyle = q.css("--r3-pino"); c.stroke(); });
    const e = alvo.current, el = etiqueta.current;
    if (el) {
      const s = e ?? (quanto > 0.9 ? { i: auge.i, j: auge.j } : null);
      if (s) { const [a, b] = q.p(X(s.i), Y(s.j), alt(s.i, s.j)); c.beginPath(); c.moveTo(a, b - 8); c.lineTo(a, b - 40); c.lineWidth = 3; c.strokeStyle = q.css("--tinta"); c.stroke(); if (e) { c.beginPath(); c.arc(a, b, 6, 0, 7); c.fillStyle = q.css("--pedra"); c.fill(); c.lineWidth = 3; c.strokeStyle = q.css("--tinta"); c.stroke(); } el.style.opacity = "1"; el.style.transform = `translate(${Math.max(4, Math.min(q.L - el.offsetWidth - 4, a - el.offsetWidth / 2))}px, ${Math.max(2, b - el.offsetHeight - 38)}px)`; } else el.style.opacity = "0";
    }
  };
  const apontar = (x: number, y: number, q: Projecao, dedo: boolean) => {
    let m: { i: number; j: number } | null = null, d = dedo ? 34 : 22;
    for (let i = 0; i < N; i++) for (let j = 0; j < G; j++) { const [a, b] = q.p(X(i), Y(j), V[i][j] / max), k = Math.hypot(a - x, b - y) - q.fundo(X(i), Y(j)) * 1.5; if (k < d) { d = k; m = { i, j }; } }
    setEm((v) => (v?.i === m?.i && v?.j === m?.j ? v : m));
  };
  const { caixa, tela } = useCena3D({ desenhar, apontar }, { roda: -0.62, inclina: 0.52, alto: 0.72, entrada: 2.4, extremos: () => V.flatMap((r, i) => (i % 3 ? [] : r.map((v, j) => [X(i), Y(j), v / max] as [number, number, number]))) });
  const mostra = em ?? { i: auge.i, j: auge.j }, idade = p.grupos[mostra.j].replace("–", " a "), noCaminho = !em;
  return (
    <section className="c3d-seccao" aria-labelledby="mq-relevo">
      <TituloSeccao id="mq-relevo">População por idade, de {a0} a {aN}<Info sobre="este relevo"><Ler>A altura é o número de pessoas. Num eixo estão os anos e no outro as idades. A linha amarela segue as pessoas nascidas no mesmo período ao longo dos anos. Arraste para rodar.</Ler>A altura é o número de pessoas de cada grupo de cinco anos de idade, em cada ano, a 1 de janeiro. O grupo de 85 ou mais anos não está incluído, por reunir várias idades. Passe o rato ou toque no gráfico para ver o valor.</Info></TituloSeccao>
      <div className="c3d-topo">
        <p className="c3d-frase" aria-live="polite">Pessoas nascidas <b>de {ger} a {ger + 4}</b>: eram <b>{mil(primeiro.v)}</b> com {p.grupos[primeiro.j].replace("–", " a ")} anos, em {p.anos[primeiro.i]}, e <b>{mil(ultimo.v)}</b> com {p.grupos[ultimo.j].replace("–", " a ")}, em {p.anos[ultimo.i]}.</p>
        <label className="c3d-regua" data-sem-imagem>Seguir uma geração<input type="range" min={0} max={geracoes.length - 1} value={geracoes.indexOf(ger)} onChange={(e) => { setEm(null); setGer(geracoes[Number(e.target.value)]); }} aria-valuetext={`Nascidos de ${ger} a ${ger + 4}`} style={{ "--p": geracoes.indexOf(ger) / (geracoes.length - 1) } as React.CSSProperties} /><span><i>{geracoes[0]}</i><i>{geracoes[geracoes.length - 1] + 4}</i></span></label>
      </div>
      <div className="c3d c3d-relevo" ref={caixa} role="img" aria-label={`Relevo com a população por idade e por ano. ${`Pessoas nascidas de ${ger} a ${ger + 4}: ${caminho.map((k) => `${p.anos[k.i]}, ${mil(k.v)}`).join("; ")}`}`}>
        <canvas ref={tela} aria-hidden="true" />
        <div className="c3d-etiqueta" ref={etiqueta} aria-hidden="true">{noCaminho ? `O máximo, em ${p.anos[mostra.i]}` : `${p.anos[mostra.i]}, ${idade} anos`}<b>{mil(V[mostra.i][mostra.j])}</b></div>
      </div>
      <p className="parlamento-nota c3d-nota">Arraste para rodar.</p>
    </section>
  );
}
