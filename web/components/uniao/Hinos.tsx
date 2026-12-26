"use client";

/** Hinos dos 27 países: a bandeira ondula com a força da música, a onda por baixo é o volume da própria gravação e serve para ir para qualquer ponto. */
import { useEffect, useMemo, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import { Pano } from "@/components/organizacoes/Pano";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ficheiroHino, HINOS, somHino } from "@/lib/hinos";
import { SOM } from "@/lib/hinosDados";

import { useHino } from "./tocar";

const tempo = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function Hinos({ nomes }: { nomes: Record<string, { nome: string; de: string }> }) {
  const [k, setK] = useState(0), [seg, setSeg] = useState(0), h = HINOS[k], som = SOM[somHino(h.pais)], dura = som.length / 10, sopro = useRef(0), caixa = useRef<HTMLDivElement>(null), [n, setN] = useState(160);
  const { toca, falhou, tocar, parar, mudar, ir } = useHino(ficheiroHino(h.pais), (s) => { sopro.current = +(som[Math.floor(s * 10)] ?? 0) / 9; setSeg((v) => (Math.floor(v * 10) === Math.floor(s * 10) ? v : s)); });
  useEffect(() => { if (!toca) sopro.current = 0; }, [toca]);
  useEffect(() => { const c = caixa.current; if (!c) return; const ro = new ResizeObserver(() => setN(Math.max(60, Math.floor(c.clientWidth / 6)))); ro.observe(c); return () => ro.disconnect(); }, []);
  const barras = useMemo(() => Array.from({ length: n }, (_, i) => { const a = Math.floor((i / n) * som.length), b = Math.max(a + 1, Math.floor(((i + 1) / n) * som.length)); let m = 0; for (let j = a; j < b; j++) m += +som[j]; return m / (b - a) / 9; }), [som, n]);
  const escolher = (i: number) => { setK(i); setSeg(0); mudar(ficheiroHino(HINOS[i].pais)); }, onde = (x: number) => { const r = caixa.current!.getBoundingClientRect(); return Math.max(0, Math.min(0.995, (x - r.left) / r.width)) * dura; }, nome = nomes[h.pais];
  return (
    <section className="hin" aria-labelledby="hinos">
      <TituloSeccao id="hinos">Hinos dos 27 países<Info sobre="as gravações">O hino português é a gravação publicada pela Presidência da República. As outras são da Banda da Marinha dos Estados Unidos, que gravou os hinos do mundo para as cerimónias oficiais e os disponibilizou em domínio público.</Info></TituloSeccao>
      <div className="hin-palco">
        <Pano iso={h.pais} nome={nome.de} sopro={sopro} />
        <div className="hin-texto" aria-live="polite"><p className="hin-pais">{nome.nome}</p><p className="hin-titulo" lang={h.pais === "PT" ? undefined : ""}>{h.titulo}</p>{h.traducao && <p className="hin-traducao">{h.traducao}</p>}<p className="hin-autores">{h.autores}</p>
          <button type="button" className="hin-tocar" data-sem-imagem="" onClick={() => (toca ? parar() : tocar())} aria-label={toca ? "Parar" : `Ouvir o hino ${nome.de}`}><svg viewBox="0 0 24 24" aria-hidden="true">{toca ? <path d="M7 6h3.4v12H7zM13.6 6H17v12h-3.4z" /> : <path d="M8 5.2v13.6a.7.7 0 0 0 1.07.6l10.7-6.8a.7.7 0 0 0 0-1.2L9.07 4.6A.7.7 0 0 0 8 5.2z" />}</svg><span>{toca || seg > 0 ? `${tempo(seg)} de ${tempo(dura)}` : `Ouvir, ${tempo(dura)}`}</span></button>
          {falhou && <p className="hin-aviso" role="status">Não foi possível reproduzir este hino.</p>}
        </div>
      </div>
      <div className="hin-onda" ref={caixa} role="slider" tabIndex={0} aria-label="Ir para outro ponto do hino" aria-valuemin={0} aria-valuemax={Math.round(dura)} aria-valuenow={Math.round(seg)} aria-valuetext={`${tempo(seg)} de ${tempo(dura)}`} data-toca={toca ? "" : undefined}
        onClick={(e) => ir(onde(e.clientX))} onKeyDown={(e) => { const p = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]; if (p) { e.preventDefault(); ir(Math.max(0, Math.min(dura - 0.5, seg + p))); } else if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (toca) parar(); else tocar(); } }}>
        {barras.map((v, i) => <i key={i} style={{ "--v": Math.round((0.05 + v * 0.95) * 1000) / 1000, "--i": i } as React.CSSProperties} data-ja={(i + 0.5) / n <= seg / dura ? "" : undefined} />)}
      </div>
      <div className="hin-fila" role="radiogroup" aria-label="País" data-sem-imagem="">{HINOS.map((x, i) => <button key={x.pais} type="button" role="radio" aria-checked={i === k} aria-label={nomes[x.pais].nome} data-dica={nomes[x.pais].nome} onClick={() => escolher(i)}><BandeiraPais pais={x.pais} largura={34} redonda /></button>)}</div>
      <p className="org-fonte">Fontes: <a href="https://www.presidencia.pt/presidente-da-republica/a-presidencia/simbolos-nacionais/hino-nacional/">Presidência da República</a> e <a href="https://www.navyband.navy.mil/media/ceremonial">Banda da Marinha dos Estados Unidos</a> (domínio público, no <a href="https://archive.org/details/us-navy-band-national-anthems-public-domain">Internet Archive</a>)</p>
    </section>
  );
}
