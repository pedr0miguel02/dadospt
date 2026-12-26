"use client";

/** O mapa do fundo do mar português: a profundidade de toda a zona económica exclusiva, os seus limites e a plataforma continental para lá dela. */
import { useEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { type Caixa, type Lugar, MapaZoom } from "@/components/MapaZoom";
import { Rolo } from "@/components/Rolo";
import { type DadosMar, ESCALA_AGUA, type Fundo as F, num, type Parte, PARTES, pedirFundo, profundidade } from "@/lib/mar";

/** O mapa deixa sempre folga à volta da caixa que se lhe pede; aqui diz-se a que se quer ver. */
const ver = (x: number, y: number, w: number, h: number): Caixa => [x + w * 0.13, y + h * 0.13, w * 0.74, h * 0.74];
const VISTA: Caixa = [-2230, -1420, 3850, 2405], ZEE = ver(-1370, -770, 2690, 1660);
type Escolha = Parte | "tudo" | "plataforma";
const nomeParte = (p: Parte | null) => (p ? PARTES.find((x) => x.k === p)!.nome : "");

export function Fundo({ d }: { d: DadosMar }) {
  const [f, setF] = useState<F | null>(null), [k, setK] = useState<Escolha>("tudo"), [aqui, setAqui] = useState<{ x: number; y: number; p: number; n: string } | null>(null), caixa = useRef<HTMLDivElement>(null);
  useEffect(() => { let v = true; pedirFundo().then((x) => { if (v) setF(x); }).catch(() => {}); return () => { v = false; }; }, []);
  const parte = PARTES.find((p) => p.k === k), mar = parte ? d.partes[parte.k].km2 : PARTES.reduce((s, p) => s + d.partes[p.k].km2, 0), terra = parte ? parte.terra : PARTES.reduce((s, p) => s + p.terra, 0);
  const media = parte ? d.partes[parte.k].media : Math.round(PARTES.reduce((s, p) => s + d.partes[p.k].media * d.partes[p.k].km2, 0) / mar), max = parte ? d.partes[parte.k].max : Math.max(...PARTES.map((p) => d.partes[p.k].max));
  const lugares: Lugar[] = d.nomes.map(([nome, x, y, o]) => ({ nome, x, y, r: o === 1 ? 270 : 40, principal: o === 1 }));
  const mexe = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = caixa.current?.querySelector("svg.mapa-zoom-svg") as SVGSVGElement | null, m = s?.getScreenCTM(); if (!f || !m || !caixa.current) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), q = profundidade(f, p.x, p.y), r = caixa.current.getBoundingClientRect();
    setAqui(q ? { x: Math.min(Math.max(e.clientX - r.left, 70), r.width - 70), y: e.clientY - r.top, p: q.p, n: nomeParte(q.parte) } : null);
  };
  return (
    <section className="oce-heroi" data-fundo="marinho" aria-labelledby="oce-fundo">
      <div className="oce-topo">
        <div>
          <h2 id="oce-fundo">{k === "plataforma" ? "Plataforma continental proposta às Nações Unidas" : `${num(mar / terra, mar / terra < 10 ? 1 : 0)} vezes mais mar do que terra`}<Info rotulo="Como se lê este gráfico"><Ler>A cor é a profundidade: quanto mais escuro, mais fundo. As três áreas são o mar do continente, dos Açores e da Madeira; a terra está a amarelo, à mesma escala. Os botões permitem ver cada uma.</Ler></Info></h2>
          <p>{k === "plataforma" ? "A linha tracejada é o limite da plataforma continental que Portugal propôs às Nações Unidas: nessa área, Portugal teria direitos sobre o fundo e o subsolo, mas não sobre a água nem sobre os peixes."
            : `A zona económica exclusiva${parte ? ` ${parte.k === "acores" ? "dos Açores" : parte.k === "madeira" ? "da Madeira" : "do continente"}` : ""} vai até 200 milhas da costa. Nessa área, Portugal tem direitos sobre os recursos da água e do fundo, e a pesca segue as regras comuns da União Europeia.`}
            <Info sobre="a zona económica exclusiva">A zona económica exclusiva é o mar até 200 milhas náuticas (370 quilómetros) da costa, ou até meio caminho quando há outro país mais perto. As áreas e as profundidades foram medidas no modelo do Instituto Hidrográfico, que inclui o mar territorial. O modelo tem um valor a cada 460 metros, por isso o topo de um monte submarino estreito pode estar mais perto da superfície do que o mapa mostra.</Info></p>
        </div>
        <dl className="oce-numeros" aria-live="polite">
          {k === "plataforma" ? <><div><dt>Com a plataforma proposta</dt><dd><Rolo texto="4,1 milhões" sempre /> <small>km²</small></dd></div><div><dt>Proposta entregue em</dt><dd><Rolo texto="2009" sempre /></dd></div></>
            : <><div><dt>Área de mar</dt><dd><Rolo texto={num(mar)} sempre /> <small>km²</small></dd></div><div><dt>Profundidade média</dt><dd><Rolo texto={num(media)} sempre /> <small>m</small></dd></div><div><dt>Ponto mais fundo</dt><dd><Rolo texto={num(max)} sempre /> <small>m</small></dd></div></>}
        </dl>
      </div>
      <div className="oce-escolhas" role="group" aria-label="Área a mostrar" data-sem-imagem>{([["tudo", "Tudo"], ...PARTES.map((p) => [p.k, p.nome]), ["plataforma", "Plataforma continental"]] as [Escolha, string][]).map(([v, n]) => <button key={v} type="button" aria-pressed={k === v} onClick={() => { setK(v); setAqui(null); }}>{n}</button>)}</div>
      <div className="oce-mapa" ref={caixa} onPointerMove={mexe} onPointerDown={mexe} onPointerLeave={() => setAqui(null)} data-k={k}>
        <MapaZoom vista={VISTA} foco={k === "plataforma" ? null : parte ? ver(...parte.caixa) : ZEE} max={14} lugares={lugares} role="img" aria-label="Mapa da profundidade do mar português">
          <path d={d.outros} className="oce-outros" />
          {f && <image href={f.url} x={f.x0} y={-f.y1} width={f.w * f.c} height={f.h * f.c} preserveAspectRatio="none" className="oce-imagem" />}
          <path d={d.plataforma} className="oce-plataforma" />
          {PARTES.map((p) => <path key={p.k} d={d.zee[p.k]} className="oce-limite" data-fora={parte && p.k !== k ? "" : undefined} />)}
          <path d={d.portugal} className="oce-portugal" />
        </MapaZoom>
        {aqui && <p className="oce-aqui" style={{ transform: `translate(${aqui.x}px, ${aqui.y}px)` }} aria-hidden="true"><span><b>{num(aqui.p)} m</b> {aqui.n}</span></p>}
      </div>
      <p className="oce-escala" aria-hidden="true"><span>0 m</span><i style={{ background: ESCALA_AGUA }} /><span>{num(6000)} m</span></p>
    </section>
  );
}
