"use client";

/** O chão do continente a aparecer: o mapa geológico pinta-se pela ordem em que as rochas se formaram, da mais antiga para a de hoje. */
import { memo, useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { type Caixa, MapaZoom } from "@/components/MapaZoom";
import { CAIXA, usePais } from "@/components/relevo/MapaTerreno";
import { anosTexto, type DadosGeologia, horas, IDADES, idadeTexto, type MapaGeologia, num, pedirMapa, ROCHAS } from "@/lib/chao";

const VISTA: Caixa = [CAIXA.x + 2, CAIXA.y - 4, CAIXA.w - 2, CAIXA.h + 8];
/** A luz do relevo por cima do mapa: sombra a preto e claro a branco, meio transparentes. */
export function useLuz(ref: React.RefObject<HTMLElement | null>): string | null {
  const pais = usePais(ref), [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!pais) return;
    const { g, z, luz } = pais, t = document.createElement("canvas"); t.width = g.w; t.height = g.h;
    const c = t.getContext("2d")!, im = c.createImageData(g.w, g.h), d = im.data;
    for (let k = 0; k < z.length; k++) { if (z[k] < 0) continue; const l = luz[k], v = l < 0 ? 0 : 255; d[k * 4] = d[k * 4 + 1] = v; d[k * 4 + 2] = l < 0 ? 30 : 255; d[k * 4 + 3] = Math.min(150, Math.abs(l) * (l < 0 ? 330 : 300)); }
    c.putImageData(im, 0, 0); setUrl(t.toDataURL("image/png"));
  }, [pais]);
  return url;
}
const Unidades = memo(function Unidades({ mapa, d, passo, modo }: { mapa: MapaGeologia; d: DadosGeologia; passo: number; modo: "idade" | "rocha" }) {
  return <>{d.unidades.map((u, i) => <path key={i} d={mapa.unidades[i]} fill={modo === "idade" ? IDADES[u.s] : ROCHAS[u.r].cor} className="gg-u" data-fora={u.s > passo ? "" : undefined} data-dica={`${u.n}\n${idadeTexto(u, d.sistemas)}\n${u.ma ? `Pelo menos ${anosTexto(u.ma)}` : "Em formação"}`} />)}</>;
});

export function Nascimento({ d }: { d: DadosGeologia }) {
  const [mapa, setMapa] = useState<MapaGeologia | null>(null), [passo, setPasso] = useState(12), [anda, setAnda] = useState(false), [modo, setModo] = useState<"idade" | "rocha">("idade"), [falhas, setFalhas] = useState(false), ref = useRef<HTMLElement>(null), visto = useRef(false), luz = useLuz(ref);
  useEffect(() => { let v = true; pedirMapa().then((m) => { if (v) setMapa(m); }).catch(() => {}); return () => { v = false; }; }, []);
  // Da primeira vez que se vê, o país nasce sozinho
  useEffect(() => {
    const el = ref.current; if (!mapa || !el || visto.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting && !visto.current) { visto.current = true; setPasso(0); setAnda(true); } }, { threshold: 0.35 }); o.observe(el); return () => o.disconnect();
  }, [mapa]);
  useEffect(() => { if (!anda) return; if (passo >= 12) { setAnda(false); return; } const t = setTimeout(() => setPasso(passo + 1), passo === 0 ? 1500 : 1150); return () => clearTimeout(t); }, [anda, passo]);
  const s = d.sistemas[passo], tot = useMemo(() => d.unidades.reduce((t, u) => t + u.km2, 0), [d]), feito = d.unidades.filter((u) => u.s <= passo).reduce((t, u) => t + u.km2, 0), novas = d.unidades.filter((u) => u.s === passo).sort((a, b) => b.km2 - a.km2);
  const pinta = useMemo(() => { const t = new Map<number, number>(); for (const u of novas) t.set(u.r, (t.get(u.r) ?? 0) + u.km2); return [...t].filter(([, a]) => a > 60).sort((a, b) => b[1] - a[1]); }, [novas]);
  const largo = d.sistemas.map(([, a, b]) => Math.max(9, Math.min(100, a - b)));
  return (
    <section className="gg-heroi" data-fundo="ceu" aria-labelledby="gg-nasce" ref={ref}>
      <div className="gg-texto">
        <h2 id="gg-nasce">{passo === 12 ? "Rochas atuais do território" : passo === 0 ? "Rochas mais antigas de Portugal" : `Rochas que já existiam no ${s[0]}`}<Info rotulo="Como se lê este gráfico"><Ler>Mova a barra do tempo. A cores estão as rochas que já existiam nessa altura; as restantes ainda não se tinham formado. A cor indica a idade da rocha.</Ler></Info></h2>
        <p className="gg-quando" aria-live="polite"><span>{passo === 12 ? "Hoje, no" : passo === 0 ? "No fim do" : "No fim do"} {s[0]}{passo < 12 ? <>, há</> : ""}</span>{passo < 12 ? <><b>{num(s[2], s[2] < 10 ? 1 : 0)}</b> milhões de anos</> : <><b>100{"\u00a0"}%</b> do território já formado</>}</p>
        <div className="gg-fita" role="group" aria-label="Tempo geológico">
          <button type="button" className="gg-toca" onClick={() => { if (anda) setAnda(false); else { if (passo >= 12) setPasso(0); setAnda(true); } }} aria-label={anda ? "Parar" : "Ver a formação do território"}>{anda ? <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.6" height="12" rx="1.4" /><rect x="11.4" y="4" width="3.6" height="12" rx="1.4" /></svg> : <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.8v12.4a1 1 0 0 0 1.5.9l9.4-6.2a1 1 0 0 0 0-1.7L7.5 2.9A1 1 0 0 0 6 3.8z" /></svg>}</button>
          <div>{d.sistemas.map(([nome, a, b], i) => <button key={nome} type="button" aria-pressed={i === passo} data-passou={i <= passo ? "" : undefined} onClick={() => { setAnda(false); setPasso(i); }} style={{ flexGrow: largo[i], "--c": IDADES[i] } as React.CSSProperties} data-dica={`${nome}\nde há ${num(a, a < 10 ? 1 : 0)} a ${b ? `${num(b, b < 10 ? 1 : 0)} milhões de anos` : "hoje"}`} aria-label={nome} />)}</div>
        </div>
        <div className="gg-novas"><p>{passo === 12 ? "Do Quaternário são" : "Deste período ficaram"} <b>{num((novas.reduce((t, u) => t + u.km2, 0) / tot) * 100, 1)}{"\u00a0"}%</b> do território do continente{passo > 0 && passo < 12 ? <>; com o que já havia, <b>{num((feito / tot) * 100)}{"\u00a0"}%</b></> : null}.<Info sobre="as idades">A idade é a do fim da formação de cada rocha, segundo o Mapa Geológico de Espanha e Portugal, do Laboratório Nacional de Energia e Geologia e do instituto geológico espanhol. As datas de cada período são as da Tabela Cronostratigráfica Internacional. O mapa mostra a rocha que está à superfície, à escala de um para um milhão: por baixo há quase sempre outras. As ilhas não fazem parte deste mapa.</Info></p>
          <ul>{pinta.slice(0, 4).map(([r, a]) => <li key={r}><i style={{ background: modo === "idade" ? IDADES[passo] : ROCHAS[r].cor }} />{ROCHAS[r].nome} <b>{num(a)} km²</b></li>)}</ul></div>
        <p className="gg-relogio"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" /><path d={`M24 24L${(24 + 11 * Math.sin((Number(horas(s[2]).slice(0, 2)) % 12 + Number(horas(s[2]).slice(3, 5)) / 60) / 12 * 6.2832)).toFixed(1)} ${(24 - 11 * Math.cos((Number(horas(s[2]).slice(0, 2)) % 12 + Number(horas(s[2]).slice(3, 5)) / 60) / 12 * 6.2832)).toFixed(1)}`} /><path d={`M24 24L${(24 + 16 * Math.sin(Number(horas(s[2]).slice(3, 5)) / 60 * 6.2832)).toFixed(1)} ${(24 - 16 * Math.cos(Number(horas(s[2]).slice(3, 5)) / 60 * 6.2832)).toFixed(1)}`} /></svg><span>Se a idade da Terra correspondesse a 24 horas, {passo === 12 ? "seria agora meia-noite" : <>seriam <b>{horas(s[2]).slice(0, 5)}</b></>}.</span></p>
      </div>
      <div className="gg-mapa">
        <MapaZoom vista={VISTA} max={12} role="img" aria-label="Mapa geológico de Portugal continental, pela idade das rochas">
          {mapa && <><path d={mapa.contorno} className="gg-contorno" /><Unidades mapa={mapa} d={d} passo={passo} modo={modo} />{luz && <image href={luz} x={CAIXA.x} y={CAIXA.y} width={CAIXA.w} height={CAIXA.h} preserveAspectRatio="none" className="gg-luz" />}{falhas && <g className="gg-falhas"><path d={mapa.falhas.f} /><path d={mapa.falhas.c} data-c="" /></g>}</>}
        </MapaZoom>
        <div className="gg-escolhas" data-sem-imagem><button type="button" aria-pressed={modo === "idade"} onClick={() => setModo("idade")}>Idade</button><button type="button" aria-pressed={modo === "rocha"} onClick={() => setModo("rocha")}>Rocha</button><button type="button" aria-pressed={falhas} onClick={() => setFalhas(!falhas)}>Falhas</button></div>
      </div>
    </section>
  );
}
