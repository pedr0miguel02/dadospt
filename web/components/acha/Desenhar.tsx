"use client";

/** Responder a desenhar: o resto de uma linha, um círculo com a área certa, e um concelho no mapa. */
import { useEffect, useRef, useState } from "react";

import { MapaZoom } from "@/components/MapaZoom";
import type { PLinha, PMapa, PTamanho } from "@/lib/achaTipos";
import { numero } from "@/lib/formato";
import { geometria, type Geometria } from "@/lib/mapaTerritorio";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import { com, limitar, pontuar, type Props } from "./comum";

export function Linha({ p, r, dar }: Props<PLinha>) {
  const [caixa, L] = useLargura<HTMLDivElement>(600), svg = useRef<SVGSVGElement>(null), [d, setD] = useState<Record<number, number>>({}), [ativo, setAtivo] = useState(false), A = L < 480 ? 300 : 400, casasY = p.max < 10 ? 1 : 0, M = { e: 14 + 8 * numero(p.max, casasY).length, d: 14, t: 26, b: 30 };
  const a0 = p.pontos[0][0], a1 = p.pontos[p.pontos.length - 1][0], x = (a: number) => M.e + ((a - a0) / (a1 - a0)) * (L - M.e - M.d), y = (v: number) => A - M.b - (v / p.max) * (A - M.t - M.b), sabidos = p.pontos.filter(([a]) => a <= p.corte), falta = p.pontos.filter(([a]) => a > p.corte), vc = sabidos[sabidos.length - 1][1], fim = p.pontos[p.pontos.length - 1], feitos = Object.keys(d).map(Number).sort((m, n) => m - n), completo = feitos.length > 0 && feitos[feitos.length - 1] === a1;
  // Preenche os anos saltados com uma reta, para o traço não ficar com buracos
  const por = (a: number, v: number) => setD((o) => { const n = { ...o, [a]: v }, antes = Object.keys(n).map(Number).filter((z) => z < a).sort((m, q) => q - m)[0] ?? p.corte, va = antes === p.corte ? vc : n[antes]; for (let z = antes + 1; z < a; z++) if (n[z] === undefined) n[z] = va + ((v - va) * (z - antes)) / (a - antes); return n; });
  const marcar = (e: React.PointerEvent) => { const b = svg.current!.getBoundingClientRect(), a = Math.round(a0 + ((((e.clientX - b.left) / b.width) * L - M.e) / (L - M.e - M.d)) * (a1 - a0)); if (a <= p.corte) return; por(Math.min(a, a1), limitar(((A - M.b - ((e.clientY - b.top) / b.height) * A) / (A - M.t - M.b)) * p.max, 0, p.max)); };
  const tecla = (e: React.KeyboardEvent) => { if (r) return; const u = feitos[feitos.length - 1] ?? p.corte, v = d[u] ?? vc; if (e.key === "ArrowRight" && u < a1) { e.preventDefault(); por(u + 1, v); } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && u > p.corte) { e.preventDefault(); por(u, limitar(v + (e.key === "ArrowUp" ? 1 : -1) * (p.max / 50), 0, p.max)); } };
  const caminho = (l: [number, number][]) => l.map(([a, v], i) => `${i ? "L" : "M"}${x(a).toFixed(1)} ${y(v).toFixed(1)}`).join(""), meu = caminho([[p.corte, vc], ...feitos.map((a) => [a, d[a]] as [number, number])]), certo = caminho([[p.corte, vc], ...falta]);
  // O último valor escreve-se junto da linha certa, por cima ou por baixo, onde não passe a do leitor
  const canto = falta.filter(([a]) => x(a) > x(a1) - com(fim[1], p.casas, p.sufixo).length * 9.4 - 8), ys = canto.map(([, v]) => y(v)), meus = canto.map(([a]) => y(d[a] ?? vc)), livre = (yt: number) => yt > 16 && yt < A - M.b - 4 && meus.every((m) => m < yt - 22 || m > yt + 8), sitios = [Math.min(...ys) - 14, Math.max(...ys) + 27], yFim = sitios.find(livre) ?? Math.max(16, Math.min(...ys, ...meus) - 14);
  const confirmar = () => { const erro = falta.reduce((s, [a, v]) => s + Math.abs((d[a] ?? vc) - v), 0) / falta.length / Math.max(...p.pontos.map((q) => q[1])); dar({ pontos: pontuar(erro, 0.03, 0.42), disse: `${com(d[a1] ?? vc, p.casas, p.sufixo)} em ${a1}`, era: `${com(fim[1], p.casas, p.sufixo)} em ${a1}` }); };
  return (
    <div className="aq-linha" ref={caixa}>
      <svg data-denso ref={svg} viewBox={`0 0 ${L} ${A}`} width={L} height={A} role={r ? "img" : "application"} tabIndex={r ? -1 : 0} aria-label={r ? `A linha correta termina em ${com(fim[1], p.casas, p.sufixo)}, em ${a1}.` : `Gráfico para desenhar a partir de ${p.corte}. Com o teclado: seta para a direita passa ao ano seguinte, para cima e para baixo muda o valor.`} onKeyDown={tecla} onPointerDown={(e) => { if (r) return; e.currentTarget.setPointerCapture(e.pointerId); setAtivo(true); marcar(e); }} onPointerMove={(e) => { if (ativo && !r) marcar(e); }} onPointerUp={() => setAtivo(false)} onPointerCancel={() => setAtivo(false)}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f} className="aq-eixo"><path d={`M${M.e} ${y(f * p.max)}H${L - M.d}`} /><text x={M.e - 8} y={y(f * p.max) + 4.5} textAnchor="end">{numero(f * p.max, f * p.max % 1 ? Math.max(1, casasY) : casasY)}</text></g>)}
        <rect className="zona" x={x(p.corte)} y={M.t} width={x(a1) - x(p.corte)} height={A - M.t - M.b} rx={10} />
        {!r && !feitos.length && <text className="aqui" x={(x(p.corte) + x(a1)) / 2} y={(M.t + A - M.b) / 2} textAnchor="middle">{x(a1) - x(p.corte) > 110 ? "Desenhe aqui" : "Aqui"}</text>}
        {[a0, p.corte, a1].map((a) => <text key={a} x={x(a)} y={A - 7} textAnchor={a === a0 ? "start" : a === a1 ? "end" : "middle"}>{a}</text>)}
        <path className="sabida" d={caminho(sabidos)} />
        {feitos.length > 0 && <path className="minha" d={meu} data-r={r ? "" : undefined} />}
        {r && <path className="certa" d={certo} pathLength={1} />}
        <circle cx={x(p.corte)} cy={y(vc)} r={7} />
        {r && <text className="fim" x={x(a1)} y={yFim} textAnchor="end">{com(fim[1], p.casas, p.sufixo)}</text>}
      </svg>
      {!r && <button type="button" className="aq-botao" disabled={!feitos.length} onClick={confirmar}>{completo ? "Resposta certa" : feitos.length ? "Complete a linha até ao fim" : "Desenhe a linha"}</button>}
    </div>
  );
}

export function Tamanho({ p, r, dar }: Props<PTamanho>) {
  const [caixa, L] = useLargura<HTMLDivElement>(600), A = L < 480 ? 330 : 440, base = A - 44, R = Math.min(L * 0.12, base * 0.155), RM = Math.min(R * 3.15, L / 2 - R - 14, base / 2 - 4), certo = R * Math.sqrt(p.alvo[1] / p.ref[1]), [raio, setRaio] = useState(18), [tocou, setTocou] = useState(false), pega = useRef(false), svg = useRef<SVGSVGElement>(null), cx = L - RM - 8, visto = useAnimado(r ? certo : raio, r ? 900 : 0), area = (q: number) => p.ref[1] * (q / R) ** 2;
  const ir = (e: React.PointerEvent) => { const b = svg.current!.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * L, py = ((e.clientY - b.top) / b.height) * A; setRaio(limitar(Math.max(Math.abs(px - cx), (base - py) / 2), 6, RM)); setTocou(true); };
  return (
    <div className="aq-tamanho" ref={caixa}>
      <svg data-denso ref={svg} viewBox={`0 0 ${L} ${A}`} width={L} height={A} aria-hidden="true" onPointerDown={(e) => { if (r) return; pega.current = true; e.currentTarget.setPointerCapture(e.pointerId); ir(e); }} onPointerMove={(e) => { if (pega.current && !r) ir(e); }} onPointerUp={() => { pega.current = false; }} onPointerCancel={() => { pega.current = false; }}>
        <path className="chao" d={`M0 ${base}H${L}`} />
        <circle cx={R + 6} cy={base - R} r={R} fill="var(--c3)" /><text x={R + 6} y={base + 26} textAnchor="middle">{p.ref[0]}</text>
        <circle className="alvo" cx={cx} cy={base - visto} r={visto} fill="var(--c1)" />
        {!r && <g className="puxar"><circle cx={cx} cy={base - 2 * raio} r={13} /><path d={`M${cx - 5} ${base - 2 * raio - 3}l5-5 5 5M${cx - 5} ${base - 2 * raio + 3}l5 5 5-5`} /></g>}
        {r && <circle className="palpite" cx={cx} cy={base - raio} r={raio} />}
        <text x={cx} y={base + 26} textAnchor="middle">{p.alvo[0]}</text>
        <text className="num" x={R + 6} y={base - 2 * R - 14} textAnchor="middle">{com(p.ref[1], p.casas, p.sufixo)}</text>
        {r && <text className="num" x={cx} y={base - 2 * Math.max(visto, raio) - 14 < 18 ? base - visto + 6 : base - 2 * Math.max(visto, raio) - 14} data-dentro={base - 2 * Math.max(visto, raio) - 14 < 18 ? "" : undefined} textAnchor="middle">{com(p.alvo[1], p.casas, p.sufixo)}</text>}
      </svg>
      <input type="range" min={6} max={Math.round(RM)} value={raio} disabled={!!r} aria-label={p.pergunta} onChange={(e) => { setRaio(Number(e.target.value)); setTocou(true); }} />
      {r ? <p className="aq-disse">O seu círculo corresponde a {com(area(raio), p.casas, p.sufixo)}</p> : <button type="button" className="aq-botao" disabled={!tocou} onClick={() => dar({ pontos: pontuar(Math.abs(Math.log(area(raio) / p.alvo[1])), 0.06, 1.1), disse: com(area(raio), p.casas, p.sufixo), era: com(p.alvo[1], p.casas, p.sufixo) })}>{tocou ? "Resposta certa" : "Arraste o círculo"}</button>}
    </div>
  );
}

export function Mapa({ p, r, dar }: Props<PMapa>) {
  const [geo, setGeo] = useState<Geometria | null>(null), [e, setE] = useState<string | null>(null);
  useEffect(() => { let vivo = true; void geometria("concelho", null, false).then((g) => { if (vivo) setGeo(g); }); return () => { vivo = false; }; }, []);
  const nome = (c: string) => geo?.formas.find((f) => f.codigo === c)?.nome ?? "", lugar = e ? p.ordem.indexOf(e) : -1, n = p.ordem.length;
  const cor = (c: string) => { const k = p.ordem.indexOf(c); return k < 0 ? undefined : `color-mix(in srgb, var(--c1) ${Math.round(92 * (1 - k / n) ** 1.6 + 4)}%, var(--f))`; };
  return (
    <div className="aq-mapa">
      {geo ? (
        <MapaZoom vista={geo.vista} max={9} role="group" aria-label={p.pergunta}>
          {geo.caixas.map((c) => <rect key={c.codigo} className="mapa-caixa" x={c.caixa[0]} y={c.caixa[1]} width={c.caixa[2]} height={c.caixa[3]} rx={6} aria-hidden="true" />)}
          {geo.formas.map((f) => <path key={f.codigo} d={f.d} fillRule="evenodd" data-e={f.codigo === e ? "" : undefined} data-certo={r && f.codigo === p.ordem[0] ? "" : undefined} style={r ? { fill: cor(f.codigo) } : undefined} data-dica={r ? `${f.nome}\n${p.ordem.includes(f.codigo) ? com(p.valores[p.ordem.indexOf(f.codigo)], p.casas, p.sufixo) : "Sem dados"}` : f.nome} onClick={() => { if (!r) setE(f.codigo); }} />)}
          {(r ? [p.ordem[0], e] : [e]).map((c) => { const f = c && geo.formas.find((z) => z.codigo === c); return f && <path key={`r${c}`} d={f.d} className={r && c === p.ordem[0] ? "certo" : "meu"} />; })}
        </MapaZoom>
      ) : <div className="aq-espera" />}
      {r ? <p className="aq-disse">{nome(e ?? "")} {lugar < 0 ? "não tem valor publicado" : `está em ${lugar + 1}.º entre ${n}: ${com(p.valores[lugar], p.casas, p.sufixo)}`}. O 1.º é {nome(p.ordem[0])}: {com(p.valores[0], p.casas, p.sufixo)}.</p> : <button type="button" className="aq-botao" disabled={!e} onClick={() => dar({ pontos: lugar < 0 ? 0 : pontuar(lugar, 0, 125), disse: nome(e!), era: nome(p.ordem[0]) })}>{e ? `É ${nome(e)}` : "Toque num concelho"}</button>}
    </div>
  );
}
