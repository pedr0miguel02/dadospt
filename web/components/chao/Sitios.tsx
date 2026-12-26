"use client";

/** Os geossítios do inventário oficial: no mapa e numa lista que se procura pelo nome ou pelo concelho. */
import { useEffect, useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { type Caixa, MapaZoom } from "@/components/MapaZoom";
import { CAIXA } from "@/components/relevo/MapaTerreno";
import { TituloSeccao } from "@/components/TituloSeccao";
import { IDADES, type MapaGeologia, pedirMapa, type Sitio, type Unidade } from "@/lib/chao";

const VISTA: Caixa = [CAIXA.x + 2, CAIXA.y - 4, CAIXA.w - 2, CAIXA.h + 8], simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function Sitios({ sitios, unidades, nomes, ilhas }: { sitios: Sitio[]; unidades: Unidade[]; nomes: Record<string, string>; /** Os das ilhas já no mapa do mar, com o contorno. */ ilhas: { d: string; pontos: [number, number, number][] } }) {
  const [mapa, setMapa] = useState<MapaGeologia | null>(null), [q, setQ] = useState(""), [sel, setSel] = useState<number | null>(null);
  useEffect(() => { let v = true; pedirMapa().then((m) => { if (v) setMapa(m); }).catch(() => {}); return () => { v = false; }; }, []);
  const nasIlhas = new Set(ilhas.pontos.map((x) => x[0])), onde = (s: Sitio, i: number) => (s[3] ? nomes[s[3]] ?? "" : nasIlhas.has(i) ? (s[2] > 35 ? "Açores" : "Madeira") : ""), lista = useMemo(() => { const p = simples(q.trim()); return sitios.map((s, i) => ({ s, i, o: onde(s, i) })).filter(({ s, o }) => !p || simples(`${s[0]} ${o}`).includes(p)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [sitios, q, nomes]);
  const dentro = new Set(lista.map((x) => x.i)), foco: Caixa | null = sel !== null && sitios[sel][3] ? [sitios[sel][1] - 18, sitios[sel][2] - 36, 36, 72] : null;
  const pequeno = (x: number, y: number, w: number, h: number, c: string) => <svg viewBox={`${x} ${y} ${w} ${h}`} className={c} aria-hidden="true"><path d={ilhas.d} />{ilhas.pontos.map(([i, a, b]) => <circle key={i} cx={a} cy={b} r={w / 62} data-fora={dentro.has(i) ? undefined : ""} aria-current={i === sel ? "true" : undefined} onClick={() => setSel(i)} data-dica={`${sitios[i][0]}\n${onde(sitios[i], i)}`} />)}</svg>;
  return (
    <section className="gg-seccao" aria-labelledby="gg-sitios">
      <TituloSeccao id="gg-sitios" fonte="ICNF, inventário de geossítios; LNEG e IGME">Geossítios do inventário nacional<Info sobre="os geossítios"><Ler>Cada ponto é um geossítio, um local com elevado interesse geológico. A cor do fundo é a idade das rochas. Procure por nome ou concelho, ou toque num ponto.</Ler>Os geossítios são locais onde se observa bem a história geológica, como falhas, dobras, pegadas fósseis ou grutas. A lista é a do inventário nacional, publicada pelo Instituto da Conservação da Natureza e das Florestas, com o nome e a localização de cada um. Alguns ficam em propriedade privada.</Info></TituloSeccao>
      <div className="gg-sitios">
        <div className="gg-sitios-mapa">
          <div className="gg-sitios-ilhas">{pequeno(-918, -362, 600, 370, "gg-acores")}{pequeno(336, 408, 122, 98, "gg-madeira")}</div>
          <MapaZoom vista={VISTA} max={14} foco={foco} role="img" aria-label="Mapa dos geossítios do continente">
            {mapa && <>{unidades.map((u, i) => <path key={i} d={mapa.unidades[i]} fill={IDADES[u.s]} className="gg-fundo" />)}</>}
            {sitios.map((s, i) => (!nasIlhas.has(i) ? <circle key={i} cx={s[1]} cy={s[2]} r="3.4" className="gg-sitio" data-fora={dentro.has(i) ? undefined : ""} aria-current={i === sel ? "true" : undefined} onClick={() => setSel(i)} data-dica={`${s[0]}\n${onde(s, i)}`} /> : null))}
          </MapaZoom>
        </div>
        <div className="gg-sitios-lado">
          <p className="gg-frase"><b>{lista.length}</b> {q ? `de ${sitios.length} ` : ""}sítios no inventário nacional.</p>
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setSel(null); }} placeholder="Procurar por nome ou concelho" aria-label="Procurar um geossítio" data-sem-imagem />
          <ul>{lista.map(({ s, i, o }) => <li key={i}><button type="button" aria-pressed={i === sel} onClick={() => setSel(i === sel ? null : i)}><span>{s[0]}</span><small>{o}</small></button></li>)}</ul>
          <p className="gg-parques">Sete territórios têm o selo de Geoparque Mundial da UNESCO: Naturtejo, Arouca, Açores, Terras de Cavaleiros, Estrela, Oeste e, desde 2026, Algarvensis.</p>
        </div>
      </div>
    </section>
  );
}
