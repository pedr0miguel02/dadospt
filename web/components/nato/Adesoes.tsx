"use client";

/** De doze países a trinta e dois: o mapa dos aliados, com o Atlântico ao centro, que se enche a cada adesão. */
import { useEffect, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { MapaZoom } from "@/components/MapaZoom";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ADESOES, NOMES_NATO } from "@/lib/nato";

const lista = (x: string[]) => new Intl.ListFormat("pt-PT").format(x);

export function Adesoes({ mapa, vista }: { mapa: { paises: { codigo: string; d: string }[]; resto: string; ilhas: [number, number][] }; vista: readonly [number, number, number, number] }) {
  const ultimo = ADESOES.length - 1, [k, setK] = useState(ultimo), [anda, setAnda] = useState(false), caixa = useRef<HTMLElement>(null), viu = useRef(false);
  const fita = useRef<HTMLDivElement>(null);
  useEffect(() => { const f = fita.current, b = f?.children[k] as HTMLElement | undefined; if (f && b && f.scrollWidth > f.clientWidth) f.scrollTo({ left: b.offsetLeft - f.offsetLeft - (f.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); }, [k]);
  const a = ADESOES[k], quantos = ADESOES.slice(0, k + 1).reduce((s, x) => s + x.paises.length, 0), entrou = new Map(ADESOES.flatMap((x, i) => x.paises.map((p) => [p, i] as const)));
  // A primeira vez que o mapa aparece, conta a história sozinho
  useEffect(() => { const c = caixa.current; if (!c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; const io = new IntersectionObserver(([x]) => { if (x.isIntersecting && !viu.current) { viu.current = true; io.disconnect(); setK(0); setAnda(true); } }, { threshold: 0.45 }); io.observe(c); return () => io.disconnect(); }, []);
  useEffect(() => { if (!anda) return; if (k >= ultimo) { setAnda(false); return; } const h = setTimeout(() => setK(k + 1), k === 0 ? 1500 : 1050); return () => clearTimeout(h); }, [anda, k, ultimo]);
  return (
    <section className="nt-adesoes" data-fundo="marinho" aria-labelledby="membros" ref={caixa}>
      <div className="nt-adesoes-topo"><TituloSeccao id="membros">Doze países em 1949, trinta e dois hoje</TituloSeccao></div>
      <div className="nt-mapa">
        <MapaZoom vista={vista.join(" ")} max={7} role="img" aria-label={`Os ${quantos} países da NATO em ${a.ano}`}>
          <path d={mapa.resto} className="nt-resto" />
          {mapa.paises.map((p) => { const i = entrou.get(p.codigo)!; return <path key={p.codigo} d={p.d} className="nt-pais" data-dentro={i <= k ? "" : undefined} data-novo={i === k ? "" : undefined} data-pt={p.codigo === "PT" ? "" : undefined} data-dica={`<b>${NOMES_NATO[p.codigo]}</b> desde ${ADESOES[i].dia}`} />; })}
          {mapa.ilhas.map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.6} className="nt-ilha" />)}
        </MapaZoom>
      </div>
      <div className="nt-adesao" key={a.ano} aria-live={anda ? "off" : "polite"}>
        <p className="nt-conta"><b>{quantos}</b><span>{a.dia}</span></p>
        <p className="nt-entra">{k === 0 ? "Fundaram a aliança: " : a.paises.length === 1 ? "Entrou " : "Entraram "}{k === 0 ? lista(a.paises.map((p) => NOMES_NATO[p])) : lista(a.paises.map(artigo))}.</p>
        <p className="nt-bandeiras" aria-hidden="true">{a.paises.map((p) => <BandeiraPais key={p} pais={p} largura={34} redonda />)}</p>
      </div>
      <div className="nt-anos" data-sem-imagem="">
        <button type="button" className="nt-andar" onClick={() => { if (anda) { setAnda(false); return; } if (k >= ultimo) setK(0); setAnda(true); }} aria-label={anda ? "Parar" : "Ver as adesões uma a uma"}><svg viewBox="0 0 24 24" aria-hidden="true">{anda ? <path d="M7 6h3.4v12H7zM13.6 6H17v12h-3.4z" /> : <path d="M8 5.2v13.6a.7.7 0 0 0 1.07.6l10.7-6.8a.7.7 0 0 0 0-1.2L9.07 4.6A.7.7 0 0 0 8 5.2z" />}</svg></button>
        <div role="radiogroup" aria-label="Ano da adesão" ref={fita}>{ADESOES.map((x, i) => <button key={x.ano} type="button" role="radio" aria-checked={i === k} data-feito={i <= k ? "" : undefined} onClick={() => { viu.current = true; setAnda(false); setK(i); }}>{x.ano}</button>)}</div>
      </div>
      <p className="org-fonte">Fonte: <a href="https://www.nato.int/en/about-us/organization/nato-member-countries">NATO</a> (datas de adesão); contornos de Natural Earth</p>
    </section>
  );
}
const MASCULINOS = new Set(["MK", "LU", "ME", "UK", "CA"]), SEM_ARTIGO = new Set(["PT", "MK", "ME"]);
const artigo = (p: string) => (p === "MK" ? "a Macedónia do Norte" : SEM_ARTIGO.has(p) ? NOMES_NATO[p] : `${MASCULINOS.has(p) ? "o" : "a"} ${NOMES_NATO[p]}`);
