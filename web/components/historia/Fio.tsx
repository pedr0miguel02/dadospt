"use client";

/** O fio de nove séculos: arrasta-se o ano e muda tudo ao mesmo tempo, da paisagem a quem governava. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { ACONTECIMENTOS, CAPITAIS, COMECO, desde, type Governante, HABITANTES, HOJE, MOEDAS, num, periodoDe, PERIODOS } from "@/lib/historia";

import { Paisagem } from "./Paisagem";

export function Fio({ governantes, censos }: { governantes: Governante[]; censos: [number, number][] }) {
  const [ano, setAno] = useState(1147), [anda, setAnda] = useState(false), relogio = useRef(0), caixa = useRef<HTMLDivElement>(null), arrasta = useRef(false), agora = useRef(ano); agora.current = ano;
  const p = periodoDe(ano), i = useMemo(() => { let k = 0; ACONTECIMENTOS.forEach((e, j) => { if (e.a <= ano) k = j; }); return k; }, [ano]), e = ACONTECIMENTOS[i], X = (a: number) => ((a - COMECO) / (HOJE - COMECO)) * 100;
  const g = [...governantes].reverse().find((x) => ano >= x.de && (ano < x.ate || (x.ate === x.de && ano === x.de) || x.ate > HOJE)) ?? null;
  const pop = useMemo(() => { const c = [...censos].reverse().find(([a]) => ano >= a); if (c) return `${num(c[1] / 1e6, 1)} milhões`; const h = HABITANTES; if (ano < h[0][0] - 60) return null; const j = h.findIndex(([a]) => a > ano), v = j < 0 ? h[h.length - 1][1] : j === 0 ? h[0][1] : h[j - 1][1] + (h[j][1] - h[j - 1][1]) * ((ano - h[j - 1][0]) / (h[j][0] - h[j - 1][0])); return `Cerca de ${v < 1.05 ? "1 milhão" : `${num(v, 1)} milhões`}`; }, [ano, censos]);
  // Vai de um ano a outro como quem puxa o fio
  const ir = useCallback((ate: number, ms = 900) => {
    cancelAnimationFrame(relogio.current); const de = agora.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || de === ate) { setAno(ate); return; }
    const t0 = performance.now(), passo = (t: number) => { const k = Math.min(1, (t - t0) / ms), s = 1 - (1 - k) ** 3; setAno(Math.round(de + (ate - de) * s)); if (k < 1) relogio.current = requestAnimationFrame(passo); };
    relogio.current = requestAnimationFrame(passo);
  }, []);
  useEffect(() => () => cancelAnimationFrame(relogio.current), []);
  useEffect(() => {
    if (!anda) return; const k = ACONTECIMENTOS.findIndex((x) => x.a > ano); if (k < 0) { setAnda(false); return; }
    const t = setTimeout(() => ir(ACONTECIMENTOS[k].a), ano === ACONTECIMENTOS[0].a ? 2600 : 3300); return () => clearTimeout(t);
    // O relógio só conta depois de o fio parar num acontecimento
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anda, e.a === ano ? ano : null, ir]);
  const noFio = (ev: React.PointerEvent<HTMLDivElement>) => { const r = caixa.current!.getBoundingClientRect(); cancelAnimationFrame(relogio.current); setAnda(false); setAno(Math.round(COMECO + Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * (HOJE - COMECO))); };
  return (
    <section className="hf" aria-labelledby="hf-ano">
      <div className="hf-cena"><Paisagem ano={ano} />
        <div className="hf-ano" id="hf-ano"><b>{ano}</b><span style={{ "--c": p.cor } as React.CSSProperties}>{p.nome}</span></div>
      </div>
      <div className="hf-comandos" data-sem-imagem>
        <button type="button" className="hf-toca" onClick={() => { if (anda) setAnda(false); else { if (ano >= HOJE) setAno(COMECO); else ir(ACONTECIMENTOS[i].a, 500); setAnda(true); } }} aria-label={anda ? "Parar" : "Percorrer a história"}>{anda ? <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.6" height="12" rx="1.4" /><rect x="11.4" y="4" width="3.6" height="12" rx="1.4" /></svg> : <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.8v12.4a1 1 0 0 0 1.5.9l9.4-6.2a1 1 0 0 0 0-1.7L7.5 2.9A1 1 0 0 0 6 3.8z" /></svg>}</button>
        <div className="hf-fio" ref={caixa} onPointerDown={(ev) => { arrasta.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); noFio(ev); }} onPointerMove={(ev) => { if (arrasta.current) noFio(ev); }} onPointerUp={() => { arrasta.current = false; }} onPointerCancel={() => { arrasta.current = false; }}>
          <div className="hf-linha">{PERIODOS.map((x) => <i key={x.nome} style={{ left: `${X(x.de)}%`, width: `${X(Math.min(x.ate, HOJE)) - X(x.de)}%`, background: x.cor }} />)}</div>
          {ACONTECIMENTOS.map((x) => <u key={x.a} style={{ left: `${X(x.a)}%` }} data-passou={x.a <= ano ? "" : undefined} />)}
          <s style={{ left: `${X(ano)}%` }} />
          <input type="range" min={COMECO} max={HOJE} value={ano} onChange={(ev) => { cancelAnimationFrame(relogio.current); setAnda(false); setAno(Number(ev.target.value)); }} aria-label="Ano" />
          {[1200, 1400, 1600, 1800, 2000].map((a) => <span key={a} style={{ left: `${X(a)}%` }}>{a}</span>)}
        </div>
        <div className="hf-passos"><button type="button" disabled={i === 0 && ano <= COMECO} onClick={() => { setAnda(false); ir(e.a < ano ? e.a : ACONTECIMENTOS[Math.max(0, i - 1)].a, 600); }} aria-label="Acontecimento anterior"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" /></svg></button><button type="button" disabled={i === ACONTECIMENTOS.length - 1} onClick={() => { setAnda(false); ir(ACONTECIMENTOS[i + 1].a, 600); }} aria-label="Acontecimento seguinte"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6" /></svg></button></div>
      </div>
      <div className="hf-texto">
        <div className="hf-facto" key={e.a}><p>{e.a}</p><h2>{e.t}</h2><p>{e.x}{i === 0 && <Info sobre="esta linha do tempo">As datas dos presidentes são as do Museu da Presidência da República, as das constituições são as da Assembleia da República e as da fundação do reino são as do Arquivo Nacional da Torre do Tombo. As restantes são as que os livros de história costumam dar. Os habitantes são os dos recenseamentos do INE desde 1864; antes, são estimativas da base de dados de Maddison. A paisagem é inventada: serve para mostrar o que ia aparecendo.</Info>}</p></div>
        <dl className="hf-ficha">
          <div><dt>{p.regime === "Condado de Leão" ? "Governa" : ano >= 1910 ? "Presidente" : "Reina"}</dt><dd>{ano < 1143 ? "Afonso Henriques" : g?.n ?? "Ninguém: trono vago"}{g && ano >= 1143 && ano < 1910 && <small>{g.c}</small>}{ano >= 1932 && ano < 1968 && <small>Chefe do governo: Salazar</small>}{ano >= 1968 && ano < 1974 && <small>Chefe do governo: Marcello Caetano</small>}</dd></div>
          <div><dt>Regime</dt><dd>{p.regime}</dd></div>
          <div><dt>{ano >= 1808 && ano < 1821 ? "Corte" : "Capital"}</dt><dd>{desde(CAPITAIS, ano)}</dd></div>
          <div><dt>Moeda</dt><dd>{desde(MOEDAS, ano)}</dd></div>
          <div><dt>Habitantes</dt><dd>{pop ?? "Não se sabe"}</dd></div>
        </dl>
      </div>
    </section>
  );
}
