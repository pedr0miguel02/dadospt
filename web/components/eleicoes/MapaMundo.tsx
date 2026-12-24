"use client";

/**
 * Os votos no estrangeiro, num mapa do mundo, com as mesmas unidades dos resultados do MAI: cada
 * país que o MAI mostra à parte (França, Brasil, Estados Unidos...) e cada grupo ("países de
 * África", "restantes países da América"...). Os países de um grupo juntam-se numa só forma, sem
 * fronteiras por dentro: as linhas no mapa separam só as unidades com resultados próprios. Cada
 * unidade tem a cor da candidatura mais votada lá; Portugal fica a cinzento-escuro, como
 * referência; os países sem votos ficam claros. Carregar numa unidade escolhe-a.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { geoEqualEarth, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { useEffect, useId, useMemo, useState } from "react";
import { feature, merge } from "topojson-client";
import type { GeometryCollection, GeometryObject } from "topojson-specification";

import { BandeiraPais } from "@/components/BandeiraPais";
import { GRUPOS_PAISES, nomePais, PAISES } from "@/lib/paisesMundo";

import { type AreaMapa, Padroes, preenchimento } from "./MapaVencedores";

type Modulo = typeof import("@/lib/mapaMundo");

interface Forma { chave: string; d: string }
interface Ponto { chave: string; x: number; y: number }

const LARGURA = 1000;

/** As formas de cada unidade (país ou grupo), para um conjunto de unidades com resultados. */
function desenhar(m: Modulo, unidades: string[]): { vista: string; formas: Forma[]; pontos: Ponto[] } {
  const col = m.MUNDO.objects.paises as GeometryCollection;
  const todos = feature(m.MUNDO, col) as unknown as GeoPermissibleObjects;
  const proj = geoEqualEarth().rotate([-10, 0]).fitWidth(LARGURA, todos);
  const caminho = geoPath(proj).digits(1);
  const [[x0, y0], [x1, y1]] = caminho.bounds(todos);
  const tem = new Set(unidades);
  const grupos = unidades.filter((k) => GRUPOS_PAISES[k]);
  const unidadeDe = (cc: string): string => {
    if (cc === "PT") return "PT";
    if (tem.has(cc)) return cc;
    const reg = PAISES[cc]?.[1];
    return grupos.find((g) => reg && GRUPOS_PAISES[g].regioes.includes(reg)) ?? "_sem";
  };
  const porUnidade = new Map<string, GeometryObject[]>();
  for (const g of col.geometries) {
    const k = unidadeDe(String(g.id));
    porUnidade.set(k, [...(porUnidade.get(k) ?? []), g]);
  }
  const formas: Forma[] = [];
  for (const [chave, gs] of porUnidade) {
    const d = caminho(merge(m.MUNDO, gs as never) as unknown as GeoPermissibleObjects);
    if (d) formas.push({ chave, d });
  }
  // Primeiro os países sem votos e Portugal, por baixo; as unidades com resultados por cima
  formas.sort((a, b) => Number(a.chave !== "_sem" && a.chave !== "PT") - Number(b.chave !== "_sem" && b.chave !== "PT"));
  const pontos: Ponto[] = [];
  for (const cc of unidades) {
    const ll = m.PONTOS_MUNDO[cc];
    if (!ll || porUnidade.has(cc)) continue;
    const p = proj(ll);
    if (p) pontos.push({ chave: cc, x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10 });
  }
  return { vista: `${Math.floor(x0)} ${Math.floor(y0)} ${Math.ceil(x1 - x0)} ${Math.ceil(y1 - y0)}`, formas, pontos };
}

export function MapaMundo({ areas, escolhido, onEscolher, realce, titulo }: {
  /** Por código de país (ISO) ou de grupo (XEU, XAF, XAM, XAS, XAA). */
  areas: Record<string, AreaMapa>;
  escolhido: string | null;
  onEscolher: (codigo: string | null) => void;
  realce?: string | null;
  titulo: string;
}) {
  const [mod, setMod] = useState<Modulo | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    let vivo = true;
    import("@/lib/mapaMundo").then((m) => { if (vivo) setMod(m); });
    return () => { vivo = false; };
  }, []);

  const chaveUnidades = Object.keys(areas).sort().join(",");
  const desenho = useMemo(() => (mod ? desenhar(mod, chaveUnidades ? chaveUnidades.split(",") : []) : null), [mod, chaveUnidades]);
  const mostrar = ativo ?? escolhido;

  const props = (k: string) => {
    const a = areas[k];
    if (!a) return { className: `mundo-pais ${k === "PT" ? "portugal" : "sem-valor"}`, "aria-hidden": true as const };
    return {
      className: `mundo-pais${k === mostrar ? " marcado" : ""}${realce && a.id !== realce ? " apagado" : ""}`,
      style: preenchimento(a, uid, null),
      role: "button",
      tabIndex: 0,
      "aria-pressed": escolhido === k,
      "aria-label": `${nomePais(k)}: ${a.rotulo}`,
      onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setAtivo(k); },
      onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setAtivo(null); },
      onFocus: () => setAtivo(k),
      onBlur: () => setAtivo(null),
      onClick: () => onEscolher(k),
      onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onEscolher(k); } },
    };
  };

  return (
    <figure className="ele-mundo">
      {desenho ? (
        <MapaZoom vista={desenho.vista} max={12} role="group" aria-label={titulo}>
          <Padroes areas={Object.values(areas)} passo={7} prefixo={uid} />
          <g>{desenho.formas.map((f) => <path key={f.chave} d={f.d} {...props(f.chave)} />)}</g>
          <g>{desenho.pontos.map((p) => <circle key={p.chave} cx={p.x} cy={p.y} r={3.4} {...props(p.chave)} />)}</g>
          {/* A unidade escolhida (ou sob o rato) com o contorno por cima de tudo */}
          {mostrar && desenho.formas.filter((f) => f.chave === mostrar).map((f) => <path key="contorno" d={f.d} className="mundo-contorno" aria-hidden="true" />)}
        </MapaZoom>
      ) : (
        <div className="mapa-a-carregar" aria-hidden="true" style={{ aspectRatio: "1000 / 469" }} />
      )}
      <figcaption className="ele-mapa-dica" aria-live="polite">
        {mostrar && areas[mostrar] ? <><BandeiraPais pais={mostrar} largura={20} /> <strong>{nomePais(mostrar)}</strong> {areas[mostrar].rotulo}</> : "Carregue num país ou num grupo de países para ver os resultados."}
      </figcaption>
    </figure>
  );
}
