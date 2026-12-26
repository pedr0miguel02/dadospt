"use client";

/** Onde vive cada animal: as quadrículas de dez quilómetros em que foi registado, por cima dos contornos das áreas protegidas. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { Bicho } from "@/components/areasProtegidas/Bicho";
import { BIO, type DadosAreas, ESTADOS, TENDENCIAS } from "@/lib/areasProtegidasTipos";

export function Especies({ d, onEscolher }: { d: DadosAreas; onEscolher: (id: string) => void }) {
  const [id, setId] = useState("lobo"), e = d.especies.find((x) => x.id === id) ?? d.especies[0], [x0, y0, x1, y1] = d.caixa;
  const onde = d.areas.filter((a) => a.vive.includes(e.id)).sort((a, b) => b.ha! - a.ha!), cont = d.areas.filter((a) => a.regiao === "continente");
  return (
    <section className="ap-especies" aria-labelledby="ap-especies">
      <TituloSeccao id="ap-especies">Espécies registadas<Info sobre="estes mapas"><Ler>Escolha um animal. A amarelo estão os quadrados de dez por dez quilómetros onde foi registado, e a verde os contornos das áreas protegidas em que esses quadrados tocam.</Ler>A distribuição que o Instituto da Conservação da Natureza e das Florestas comunicou à Comissão Europeia para os anos de 2013 a 2018, em quadrículas de 10 por 10 quilómetros. Uma quadrícula com registo não significa que o animal viva em toda a sua extensão, nem dentro da área protegida que ela abrange. O estado de conservação é o que Portugal comunicou, por região biogeográfica do continente. A lista mostra doze das espécies da Diretiva Habitats.</Info></TituloSeccao>
      <div className="ap-bichos" role="group" aria-label="Espécie">{d.especies.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)}><Bicho id={x.id} tamanho={58} /><span>{x.nome}</span></button>)}</div>
      <div className="ap-especie">
        <svg className="ap-especie-mapa" viewBox={`${x0 - 4} ${y0 - 4} ${x1 - x0 + 8} ${y1 - y0 + 8}`} role="img" aria-label={`${e.nome}: ${e.quadriculas} quadrículas de dez quilómetros com registo`}>
          <defs><clipPath id="ap-corte-pais"><use href="#ap-continente" /></clipPath></defs>
          <use href="#ap-continente" className="ap-terra" />
          <g clipPath="url(#ap-corte-pais)"><use key={e.id} href={`#ap-e-${e.id}`} className="ap-quadros" /></g>
          {cont.map((a) => <use key={a.id} href={`#ap-${a.id}`} className="ap-contorno" data-tem={a.vive.includes(e.id) ? "" : undefined} />)}
        </svg>
        <div className="ap-especie-texto" key={e.id}>
          <div className="ap-especie-nome"><Bicho id={e.id} tamanho={150} /><div><h3>{e.nome}</h3><p><i>{e.cient}</i></p></div></div>
          <p className="ap-especie-frase">Registado em <b>{e.quadriculas} quadrículas</b> de dez por dez quilómetros{onde.length ? <>, que tocam em <b>{onde.length} {onde.length === 1 ? "área protegida" : "áreas protegidas"}</b></> : ", fora das áreas protegidas"}.</p>
          <ul className="ap-estados">{Object.entries(e.estado).map(([r, [s, t]]) => <li key={r} data-estado={ESTADOS[s]?.cor}><b>{ESTADOS[s]?.nome ?? s}</b><span>{BIO[r]}, {TENDENCIAS[t] ?? t}</span></li>)}</ul>
          {onde.length > 0 && <div className="ap-especie-areas">{onde.slice(0, 12).map((a) => <button key={a.id} type="button" onClick={() => onEscolher(a.id)}>{a.nome}</button>)}{onde.length > 12 && <span>e mais {onde.length - 12}</span>}</div>}
        </div>
      </div>
    </section>
  );
}
