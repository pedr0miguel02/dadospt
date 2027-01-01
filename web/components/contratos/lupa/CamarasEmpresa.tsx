"use client";

/**
 * As câmaras municipais que contrataram uma empresa: o mapa, com a cor do partido que presidia à câmara na data dos contratos, e quantas são de
 * cada partido. Só descreve o que está nos contratos: não compara, não assinala e a mesma regra serve para todos os partidos.
 */
import { useEffect, useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { MapaZoom } from "@/components/MapaZoom";
import { euros } from "@/lib/euros";
import type { CamarasDaEmpresa, PartidoCurto } from "@/lib/mandatosTipos";
import { geometria, type Geometria } from "@/lib/mapaTerritorio";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
export const cores = (p: PartidoCurto) => ({ "--clara": p[3], "--escura": p[4] }) as React.CSSProperties;

export function CamarasEmpresa({ d }: { d: CamarasDaEmpresa }) {
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [so, setSo] = useState<number | null>(null);
  useEffect(() => { let vivo = true; void geometria("concelho", null, false).then((g) => { if (vivo) setGeo(g); }); return () => { vivo = false; }; }, []);
  const porCamara = useMemo(() => {
    const m = new Map<string, CamarasDaEmpresa["l"]>();
    for (const l of d.l) m.set(l[0], [...(m.get(l[0]) ?? []), l].sort((a, b) => a[1] - b[1]));
    return m;
  }, [d]);
  const contratos = d.l.reduce((t, l) => t + l[2], 0), valor = d.l.reduce((t, l) => t + l[3], 0), maior = d.c[0][1];
  /** Na cor do mapa contam os contratos mais recentes (ou os mais recentes do partido escolhido). */
  const atual = (ls: CamarasDaEmpresa["l"]) => (so === null ? ls[ls.length - 1] : ls.findLast((l) => l[4] === so));
  return (
    <section className="gv cme" aria-label="Câmaras municipais que a contrataram">
      <div className="sn-cabeca">
        <h4>Câmaras municipais que a contrataram<Info sobre="as câmaras e os partidos"><Ler>No mapa, cada concelho com cor é uma câmara que contratou a empresa. A cor é a do partido que presidia à câmara nos contratos mais recentes. Nas barras está o número de câmaras de cada partido.</Ler>São os contratos assinados desde 2012 em que foi a única empresa vencedora. O partido é o que liderava a lista mais votada na eleição anterior à assinatura, e uma coligação conta no partido que a lidera. Uma câmara que mudou de partido, com contratos antes e depois, conta nos dois. Não inclui eleições intercalares. Escolha um partido para ver no mapa só as câmaras dele.</Info></h4>
        <p><b>{n(d.q)}</b> {d.q === 1 ? "câmara" : "câmaras"}, com {n(contratos)} {contratos === 1 ? "contrato" : "contratos"} no total de {euros(valor)}, desde 2012.</p>
      </div>
      <div className="cme-corpo">
        <div className="cme-mapa">
          {geo ? (
            <MapaZoom vista={geo.vista} max={9} role="img" aria-label={`Mapa das ${d.q} câmaras que contrataram a empresa`}>
              {geo.caixas.map((c) => <rect key={c.codigo} className="mapa-caixa" x={c.caixa[0]} y={c.caixa[1]} width={c.caixa[2]} height={c.caixa[3]} rx={6} aria-hidden="true" />)}
              {geo.formas.map((f) => {
                const ls = porCamara.get(f.codigo), l = ls && atual(ls);
                return <path key={f.codigo} d={f.d} fillRule="evenodd" className={l ? "cme-terra com" : "cme-terra"} style={l ? cores(d.p[l[4]]) : undefined}
                  data-dica={ls ? `${f.nome}\n${ls.map((x) => `Mandato de ${x[1]}: ${d.p[x[4]][1]}, ${n(x[2])} ${x[2] === 1 ? "contrato" : "contratos"}, ${euros(x[3])}`).join("\n")}` : `${f.nome}\nSem contratos com esta empresa`} />;
              })}
            </MapaZoom>
          ) : <div className="cme-espera">A carregar o mapa…</div>}
        </div>
        <div className="cme-lado">
          <p>Câmaras por partido</p>
          <ul>
            {d.c.map(([i, camaras, cs, v], k) => (
              <li key={d.p[i][0]} style={cores(d.p[i])}>
                <button type="button" aria-pressed={so === i} onClick={() => setSo(so === i ? null : i)} title={d.p[i][2]}>
                  <span>{d.p[i][1]}</span>
                  <span className="cme-barra" aria-hidden="true"><i style={{ width: `${(camaras / maior) * 100}%`, "--i": k } as React.CSSProperties} /></span>
                  <b>{n(camaras)}</b>
                  <small>{n(cs)} {cs === 1 ? "contrato" : "contratos"}, {euros(v)}</small>
                </button>
              </li>
            ))}
          </ul>
          <p className="gv-nota">{d.c.reduce((t, x) => t + x[1], 0) > d.q && "Uma câmara que mudou de partido conta em cada um. "}Estes números não mostram preferência por um partido. Cada partido tem mais câmaras em certas regiões, e por isso o número de cada um depende sobretudo das regiões onde a empresa trabalha.{d.c.some((x) => d.p[x[0]][0] === "gce") && " GCE são grupos de cidadãos eleitores, diferentes em cada concelho."}</p>
        </div>
      </div>
    </section>
  );
}
