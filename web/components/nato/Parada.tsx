"use client";

/** A abertura: o Atlântico ao fundo e trinta e dois mastros em fila, onde a bandeira de cada país sobe no ano em que ele entrou. */
import { useEffect, useRef, useState } from "react";

import { MapaZoom } from "@/components/MapaZoom";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoBandeira } from "@/lib/bandeirasImagem";
import { ADESOES, NOMES_NATO } from "@/lib/nato";

const lista = (x: string[]) => new Intl.ListFormat("pt-PT").format(x), iso = (c: string) => (c === "EL" ? "GR" : c === "UK" ? "GB" : c);
const MASTROS = ADESOES.flatMap((a, i) => [...a.paises].sort((x, y) => (x === "PT" ? -1 : y === "PT" ? 1 : NOMES_NATO[x].localeCompare(NOMES_NATO[y], "pt"))).map((p, j) => ({ p, i, j, dia: a.dia })));
const MASCULINOS = new Set(["LU", "UK", "CA"]), SEM_ARTIGO = new Set(["PT", "ME"]), artigo = (p: string) => (SEM_ARTIGO.has(p) ? NOMES_NATO[p] : `${MASCULINOS.has(p) ? "o" : "a"} ${NOMES_NATO[p]}`);

export function Parada({ mapa, vista }: { mapa: { paises: { codigo: string; d: string }[]; resto: string; ilhas: [number, number][] }; vista: readonly [number, number, number, number] }) {
  const ultimo = ADESOES.length - 1, [k, setK] = useState(ultimo), [anda, setAnda] = useState(false), caixa = useRef<HTMLElement>(null), viu = useRef(false), fita = useRef<HTMLDivElement>(null);
  useEffect(() => { const f = fita.current, b = f?.children[k] as HTMLElement | undefined; if (f && b && f.scrollWidth > f.clientWidth) f.scrollTo({ left: b.offsetLeft - f.offsetLeft - (f.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); }, [k]);
  // Quando os mastros aparecem, as bandeiras sobem sozinhas, de 1949 até hoje
  useEffect(() => { const c = caixa.current?.querySelector(".nt-parada"); if (!c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; const io = new IntersectionObserver(([x]) => { if (x.isIntersecting && !viu.current) { viu.current = true; io.disconnect(); setK(0); setAnda(true); } }, { threshold: 0.6 }); io.observe(c); return () => io.disconnect(); }, []);
  useEffect(() => { if (!anda) return; if (k >= ultimo) { setAnda(false); return; } const h = setTimeout(() => setK(k + 1), k === 0 ? 1700 : 1000); return () => clearTimeout(h); }, [anda, k, ultimo]);
  const a = ADESOES[k], quantos = MASTROS.filter((m) => m.i <= k).length, entrou = new Map(MASTROS.map((m) => [m.p, m.i]));
  return (
    <section className="nt-abertura" data-fundo="marinho" aria-labelledby="membros" ref={caixa}>
      <div className="nt-cabeca"><h1 data-sem-imagem="">Portugal na NATO</h1><p data-sem-imagem="">Um ataque a um dos países é tratado como um ataque a todos. É o artigo 5.º do tratado que Portugal assinou em Washington, a 4 de abril de 1949.</p></div>
      <div className="nt-membros"><TituloSeccao id="membros" ler={<>Cada bandeira sobe ao mastro no ano em que o país entrou. No mapa, acendem‑se os que já eram membros. Mova a barra para ver a aliança crescer.</>}>Doze países em 1949, trinta e dois hoje</TituloSeccao>
        <div className="nt-adesao" key={a.ano} aria-live={anda ? "off" : "polite"}><b>{quantos}</b><p><span>{a.dia}</span>{k === 0 ? "Doze países fundam a aliança." : `${a.paises.length === 1 ? "Entra" : "Entram"} ${lista(a.paises.map(artigo))}.`}</p></div>
      </div>
      <div className="nt-mapa">
        <MapaZoom vista={vista.join(" ")} max={7} role="img" aria-label={`Os ${quantos} países da NATO em ${a.ano}`}>
          <path d={mapa.resto} className="nt-resto" />
          {mapa.paises.map((p) => { const i = entrou.get(p.codigo)!; return <path key={p.codigo} d={p.d} className="nt-pais" data-dentro={i <= k ? "" : undefined} data-novo={i === k ? "" : undefined} data-pt={p.codigo === "PT" ? "" : undefined} data-dica={`<b>${NOMES_NATO[p.codigo]}</b> desde ${ADESOES[i].dia}`} />; })}
          {mapa.ilhas.map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.6} className="nt-ilha" />)}
        </MapaZoom>
      </div>
      <ul className="nt-parada">{MASTROS.map((m) => <li key={m.p} data-dentro={m.i <= k ? "" : undefined} data-pt={m.p === "PT" ? "" : undefined} data-dica={`<b>${NOMES_NATO[m.p]}</b> desde ${m.dia}`} style={{ "--j": m.j } as React.CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span className="sr-only">{NOMES_NATO[m.p]}, desde {m.dia}</span><i /><img src={enderecoBandeira(iso(m.p))} width={40} height={30} alt="" /></li>)}</ul>
      <div className="nt-anos" data-sem-imagem="">
        <button type="button" className="nt-andar" onClick={() => { viu.current = true; if (anda) { setAnda(false); return; } if (k >= ultimo) setK(0); setAnda(true); }} aria-label={anda ? "Parar" : "Ver as adesões uma a uma"}><svg viewBox="0 0 24 24" aria-hidden="true">{anda ? <path d="M7 6h3.4v12H7zM13.6 6H17v12h-3.4z" /> : <path d="M8 5.2v13.6a.7.7 0 0 0 1.07.6l10.7-6.8a.7.7 0 0 0 0-1.2L9.07 4.6A.7.7 0 0 0 8 5.2z" />}</svg></button>
        <div role="radiogroup" aria-label="Ano da adesão" ref={fita}>{ADESOES.map((x, i) => <button key={x.ano} type="button" role="radio" aria-checked={i === k} data-feito={i <= k ? "" : undefined} onClick={() => { viu.current = true; setAnda(false); setK(i); }}>{x.ano}</button>)}</div>
      </div>
      <p className="org-fonte">Fonte: <a href="https://www.nato.int/en/about-us/organization/nato-member-countries">NATO</a> (datas de adesão); contornos de Natural Earth</p>
    </section>
  );
}
