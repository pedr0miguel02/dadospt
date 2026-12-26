"use client";

/** A cena de abertura: a maquete grande, o que ali se decide e, por baixo, os sete edifícios lado a lado à mesma escala, que servem de escolha. */
import { useRef, useState } from "react";

import Link from "@/components/Ligacao";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { CIDADES, EDIFICIOS, edificio, type EmPortugal, type IdEdificio } from "@/lib/edificios";

import { Maquete } from "./Maquete";

export function Praca({ portugal }: { portugal: Partial<Record<IdEdificio, EmPortugal>> }) {
  const [id, setId] = useState<IdEdificio>("berlaymont"), e = edificio(id), p = portugal[id], fila = useRef<HTMLDivElement>(null);
  const escolher = (n: IdEdificio, foco = false) => { setId(n); const b = fila.current?.querySelector<HTMLElement>(`[data-id="${n}"]`); if (!b) return; if (foco) b.focus({ preventScroll: true }); const f = fila.current!; f.scrollTo({ left: b.offsetLeft - (f.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); };
  const tecla = (x: React.KeyboardEvent) => { const k = x.key === "ArrowRight" ? 1 : x.key === "ArrowLeft" ? -1 : 0; if (!k) return; x.preventDefault(); escolher(EDIFICIOS[(EDIFICIOS.findIndex((o) => o.id === id) + k + EDIFICIOS.length) % EDIFICIOS.length].id, true); };
  return (
    <section className="edf-praca" data-fundo="ceu" aria-labelledby="edf-sete">
      <TituloSeccao id="edf-sete" base="Os edifícios da União Europeia" fonte="Paradigm (Bruxelas), Ville et Eurométropole de Strasbourg, ACT Luxemburgo e HVBG Hessen, modelos oficiais em 3D">Edifícios das instituições<Info sobre="as maquetes">As formas e as medidas são as dos modelos em três dimensões publicados pelas entidades oficiais de cartografia de cada cidade. {e.foto ? "As fachadas deste edifício são fotografias aéreas do próprio modelo oficial." : "O telhado deste edifício é fotografia aérea oficial; as fachadas são desenhadas, porque o modelo oficial não inclui fotografias."} As árvores e as ruas próximas não estão representadas.</Info></TituloSeccao>
      <div className="edf-palco">
        <Maquete id={id} />
        <div className="edf-ficha" key={id} aria-live="polite">
          <p className="edf-casa">{e.casa === e.nome ? CIDADES[e.cidade].nome : `${e.casa}, ${CIDADES[e.cidade].nome}`}</p>
          <h3>{e.nome}</h3>
          <p className="edf-faz">{e.faz}</p>
          <dl>
            <div><dt>{e.preside.cargo}</dt><dd><a href={e.preside.url} suppressHydrationWarning>{e.preside.nome}</a></dd></div>
            <div><dt>Altura</dt><dd>{e.altura.url ? <a href={e.altura.url}>{e.altura.m} metros</a> : <>{e.altura.m} metros</>}{e.altura.modelo && <Info sobre="esta altura">Medida no modelo oficial em três dimensões, do chão ao ponto mais alto. Não há um valor publicado pela instituição.</Info>}</dd></div>
            <div><dt>Abertura</dt><dd>{e.ano}</dd></div>
          </dl>
          <p className="edf-nota">{e.nota}</p>
          {p && <div className="edf-pt"><h4>Efeitos em Portugal</h4><p>{p.texto}</p>{p.href && (p.href.startsWith("/") ? <Link href={p.href}>{p.ligacao}</Link> : <a href={p.href}>{p.ligacao}</a>)}</div>}
        </div>
      </div>
      <div className="edf-fila" role="radiogroup" aria-label="Edifício" ref={fila} onKeyDown={tecla} data-rolar="">
        {EDIFICIOS.map((o, i) => (
          <button key={o.id} type="button" role="radio" aria-checked={o.id === id} tabIndex={o.id === id ? 0 : -1} data-id={o.id} style={{ "--l": o.recorte[0], "--a": o.recorte[1], "--i": i } as React.CSSProperties} onClick={() => escolher(o.id)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/maquetes/${o.id}-recorte.webp`} width={o.recorte[0]} height={o.recorte[1]} alt="" draggable={false} />
            <b>{o.id === "bei" ? "BEI" : o.id === "bce" ? "BCE" : o.nome}</b><small>{o.altura.m} m</small>
          </button>
        ))}
      </div>
      <p className="edf-escala">Os sete edifícios à mesma escala. Toque num edifício para ver os detalhes.</p>
    </section>
  );
}
