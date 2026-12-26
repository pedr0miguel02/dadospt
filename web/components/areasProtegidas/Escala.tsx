"use client";

/** Todas as áreas à mesma escala, da maior para a mais pequena: as que quase não se veem ficam juntas, no fim. */
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Area, areaTexto, grupoDe, nomeInteiro } from "@/lib/areasProtegidasTipos";

function Forma({ a, nome, id, onEscolher }: { a: Area; nome?: boolean; id: string; onEscolher: (id: string) => void }) {
  const [x0, y0, x1, y1] = a.caixa, w = x1 - x0, h = y1 - y0;
  return (
    <button type="button" className="ap-silhueta" data-grupo={grupoDe(a.tipo)} aria-pressed={a.id === id} aria-label={`${nomeInteiro(a)}, ${areaTexto(a.ha!)}`} data-dica={`${nomeInteiro(a)}\n${areaTexto(a.ha!)}`} onClick={() => onEscolher(a.id)} style={{ "--w": w.toFixed(2), "--h": h.toFixed(2) } as React.CSSProperties}>
      <svg viewBox={`${x0} ${y0} ${w} ${h}`} aria-hidden="true"><use href={`#ap-${a.id}`} /></svg>{nome && <span>{a.nome}<small>{areaTexto(a.ha!)}</small></span>}
    </button>
  );
}

export function Escala({ areas, id, onEscolher }: { areas: Area[]; id: string; onEscolher: (id: string) => void }) {
  const l = areas.filter((a) => a.ha !== null && !/edificio-vulcanico/.test(a.id)).sort((a, b) => b.ha! - a.ha!), grandes = l.filter((a) => a.ha! >= 4500), resto = l.filter((a) => !grandes.includes(a));
  return (
    <section className="ap-escala" aria-labelledby="ap-escala">
      <TituloSeccao id="ap-escala">Dimensão das áreas protegidas<Info sobre="estas silhuetas"><Ler>Cada forma é o contorno de uma área protegida, e todas estão desenhadas à mesma escala. A cor é o tipo de proteção.</Ler>Os contornos incluem a área marítima protegida, que representa quase toda a superfície das Ilhas Selvagens e das Berlengas. Os parques de ilha dos Açores não estão incluídos, porque os seus limites não estão disponíveis em dados abertos.</Info></TituloSeccao>
      <div className="ap-silhuetas">
        <span className="ap-regua" aria-hidden="true"><i /><small>10 km</small></span>
        {grandes.map((a) => <Forma key={a.id} id={id} onEscolher={onEscolher} a={a} nome />)}
      </div>
      <p className="ap-escala-resto">As outras {resto.length}, com menos de 45 km² cada uma:</p>
      <div className="ap-silhuetas ap-miudas">{resto.map((a) => <Forma key={a.id} id={id} onEscolher={onEscolher} a={a} />)}</div>
    </section>
  );
}
