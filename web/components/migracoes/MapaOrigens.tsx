"use client";

/**
 * De onde vêm os estrangeiros que vivem em Portugal: cada país pintado pelo número de residentes dessa
 * nacionalidade (Eurostat), com arcos dos países mais representados até Portugal. Carregar num país
 * mostra o número.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { geoCentroid, geoEqualEarth, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { useEffect, useMemo, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection } from "topojson-specification";

import { BandeiraPais } from "@/components/BandeiraPais";
import { nomePais } from "@/lib/paisesMundo";

type Modulo = typeof import("@/lib/mapaMundo");

/** Eurostat → ISO (os códigos do mapa). */
const ISO: Record<string, string> = { EL: "GR", UK: "GB" };
const iso = (c: string) => ISO[c] ?? c;

export const CLASSES_ORIGEM = [
  { min: 100_000, rotulo: "100 mil ou mais" },
  { min: 20_000, rotulo: "20 mil a 100 mil" },
  { min: 5_000, rotulo: "5 mil a 20 mil" },
  { min: 1_000, rotulo: "1 mil a 5 mil" },
  { min: 1, rotulo: "Menos de mil" },
];
const classe = (v: number) => CLASSES_ORIGEM.findIndex((c) => v >= c.min);
const fmt = new Intl.NumberFormat("pt-PT", { useGrouping: "always" });

const LARGURA = 1000;

export function MapaOrigens({ paises, ano, destaques = 10 }: { paises: Record<string, number>; ano: string; destaques?: number }) {
  const [mod, setMod] = useState<Modulo | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    import("@/lib/mapaMundo").then((m) => { if (vivo) setMod(m); });
    return () => { vivo = false; };
  }, []);

  const porIso = useMemo(() => Object.fromEntries(Object.entries(paises).map(([k, v]) => [iso(k), v])), [paises]);
  const topo = useMemo(() => Object.entries(porIso).sort((a, b) => b[1] - a[1]).slice(0, destaques), [porIso, destaques]);

  const desenho = useMemo(() => {
    if (!mod) return null;
    const col = mod.MUNDO.objects.paises as GeometryCollection;
    const todos = feature(mod.MUNDO, col) as unknown as { features: (GeoPermissibleObjects & { id?: string })[] };
    const proj = geoEqualEarth().rotate([-10, 0]).fitWidth(LARGURA, todos as unknown as GeoPermissibleObjects);
    const caminho = geoPath(proj).digits(1);
    const [[x0, y0], [x1, y1]] = caminho.bounds(todos as unknown as GeoPermissibleObjects);
    const formas = todos.features.map((f) => ({ id: String(f.id), d: caminho(f) ?? "" })).filter((f) => f.d);
    const centro = (id: string): [number, number] | null => {
      const f = todos.features.find((x) => String(x.id) === id);
      const ll = f ? geoCentroid(f) : mod.PONTOS_MUNDO[id];
      const p = ll ? proj(ll as [number, number]) : null;
      return p ? [p[0], p[1]] : null;
    };
    const pt = proj([-8.6, 39.6]) as [number, number];
    const arcos = topo.map(([id, v]) => {
      const c = centro(id);
      if (!c) return null;
      const [x, y] = c;
      const mx = (x + pt[0]) / 2;
      const my = (y + pt[1]) / 2 - Math.hypot(x - pt[0], y - pt[1]) * 0.28;
      return { id, v, d: `M${x.toFixed(1)},${y.toFixed(1)}Q${mx.toFixed(1)},${my.toFixed(1)} ${pt[0].toFixed(1)},${pt[1].toFixed(1)}`, x, y };
    }).filter((a) => a !== null);
    const pontos = Object.keys(porIso).filter((id) => !formas.some((f) => f.id === id)).map((id) => {
      const ll = mod.PONTOS_MUNDO[id];
      const p = ll ? proj(ll) : null;
      return p ? { id, x: p[0], y: p[1] } : null;
    }).filter((p) => p !== null);
    return { vista: `${Math.floor(x0)} ${Math.floor(y0)} ${Math.ceil(x1 - x0)} ${Math.ceil(y1 - y0)}`, formas, arcos, pontos, pt };
  }, [mod, porIso, topo]);

  const maximo = topo[0]?.[1] ?? 1;
  const atributos = (id: string) => {
    const v = porIso[id];
    return {
      "data-c": id === "PT" ? "pt" : v ? String(classe(v)) : "sem",
      "data-dica": id === "PT" ? "Portugal" : `${nomePais(id)}: ${v ? `${fmt.format(v)} residentes em ${ano}` : "sem valor publicado"}`,
      onPointerEnter: () => setAtivo(id),
      onPointerLeave: () => setAtivo(null),
      onClick: () => setAtivo(id),
    };
  };

  return (
    <figure className="mg-mapa">
      {desenho ? (
        <MapaZoom vista={desenho.vista} max={12} role="img" aria-label={`Estrangeiros residentes em Portugal em ${ano}, por nacionalidade: ${topo.slice(0, 5).map(([id, v]) => `${nomePais(id)} ${fmt.format(v)}`).join(", ")}`}>
          <g>{desenho.formas.map((f) => <path key={f.id} d={f.d} className="mg-pais" {...atributos(f.id)} />)}</g>
          <g>{desenho.pontos.map((p) => <circle key={p.id} cx={p.x} cy={p.y} r={2.6} className="mg-pais" {...atributos(p.id)} />)}</g>
          <g className="mg-arcos" aria-hidden="true">
            {desenho.arcos.map((a, k) => (
              <path key={a.id} d={a.d} className="mg-arco" style={{ strokeWidth: 0.8 + 6 * Math.sqrt(a.v / maximo), "--k": k } as React.CSSProperties} />
            ))}
          </g>
          <g aria-hidden="true">
            {desenho.arcos.map((a) => <circle key={a.id} cx={a.x} cy={a.y} r={2.4 + 6 * Math.sqrt(a.v / maximo)} className="mg-ponto-origem" />)}
            <circle cx={desenho.pt[0]} cy={desenho.pt[1]} r={6} className="mg-portugal" />
          </g>
        </MapaZoom>
      ) : (
        <div className="mapa-a-carregar" aria-hidden="true" style={{ aspectRatio: "1000 / 469" }} />
      )}
      <figcaption className="mg-mapa-rodape">
        <span className="mg-dica" aria-live="polite">
          {ativo && ativo !== "PT" ? (
            porIso[ativo] ? <><BandeiraPais pais={ativo} largura={20} /> <strong>{nomePais(ativo)}</strong> {fmt.format(porIso[ativo])} residentes</> : <><BandeiraPais pais={ativo} largura={20} /> <strong>{nomePais(ativo)}</strong> sem valor publicado</>
          ) : "Passe o rato ou toque num país."}
        </span>
        <span className="mg-legenda">
          {CLASSES_ORIGEM.map((c, k) => <span key={c.rotulo}><i data-c={k} aria-hidden="true" />{c.rotulo}</span>)}
        </span>
      </figcaption>
    </figure>
  );
}
