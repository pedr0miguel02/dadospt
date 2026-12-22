"use client";

/**
 * Mapa da candidatura mais votada em cada área (círculo, distrito ou concelho). A cor é a do partido;
 * uma coligação tem a cor do partido que a lidera com riscas das cores dos outros; com pontos quando
 * a mais votada não tem a maioria absoluta. Com um partido realçado, só as áreas que ganhou ficam
 * com cor. Ao escolher um distrito, o mapa aproxima-se dos concelhos desse distrito.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { geometria as carregarGeometria, type Geometria, type Nivel } from "@/lib/mapaTerritorio";

export interface AreaMapa {
  /** A cor do partido que ganhou e, numa coligação, as dos outros partidos. */
  cores: string[];
  maioria: boolean;
  rotulo: string;
  /** Partido (ou candidato) que ganhou: para o realce. */
  id: string;
}

export function chavePadrao(cores: string[], maioria: boolean): string | null {
  return cores.length === 1 && maioria ? null : `${cores.join("|")}${maioria ? "" : "|pontos"}`;
}

/** Os padrões (riscas das coligações, pontos sem maioria) de um conjunto de áreas. */
export function Padroes({ areas, passo, prefixo }: { areas: AreaMapa[]; passo: number; prefixo: string }) {
  const unicos = new Map<string, AreaMapa>();
  for (const a of areas) {
    const k = chavePadrao(a.cores, a.maioria);
    if (k && !unicos.has(k)) unicos.set(k, a);
  }
  return (
    <defs>
      {[...unicos.entries()].map(([k, a]) => (
        <pattern key={k} id={`${prefixo}-${idPadrao(k)}`} patternUnits="userSpaceOnUse" width={passo} height={passo} patternTransform="rotate(45)">
          <rect width={passo} height={passo} style={{ fill: a.cores[0] }} />
          {a.cores.slice(1).map((c, i) => (
            <rect key={i} x={passo * (0.5 + i * 0.22)} width={passo * (a.cores.length > 2 ? 0.16 : 0.22)} height={passo} style={{ fill: c }} />
          ))}
          {!a.maioria && <circle cx={passo * 0.24} cy={passo * 0.5} r={passo * 0.12} className="ele-ponto-padrao" />}
        </pattern>
      ))}
    </defs>
  );
}

const ids = new Map<string, string>();
export function idPadrao(k: string): string {
  if (!ids.has(k)) ids.set(k, `p${ids.size}`);
  return ids.get(k)!;
}

export function preenchimento(a: AreaMapa | undefined, prefixo: string, realce: string | null | undefined): React.CSSProperties | undefined {
  if (!a) return undefined;
  if (realce && a.id !== realce) return { fill: "var(--grelha)" };
  const k = chavePadrao(a.cores, a.maioria);
  return { fill: k ? `url(#${prefixo}-${idPadrao(k)})` : a.cores[0] };
}

export function LegendaPadroes({ coligacoes = true }: { coligacoes?: boolean }) {
  return (
    <ul className="ele-maioria" aria-hidden="true">
      <li><svg width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" rx="4" className="ele-amostra-svg" /></svg>Com maioria absoluta</li>
      <li>
        <svg width="16" height="16" viewBox="0 0 16 16">
          <defs><pattern id="leg-pontos" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)"><rect width="5" height="5" className="ele-amostra-svg" /><circle cx="1.2" cy="2.5" r="0.8" className="ele-ponto-padrao" /></pattern></defs>
          <rect width="16" height="16" rx="4" fill="url(#leg-pontos)" />
        </svg>
        Sem maioria absoluta
      </li>
      {coligacoes && (
        <li>
          <svg width="16" height="16" viewBox="0 0 16 16">
            <defs><pattern id="leg-riscas" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)"><rect width="5" height="5" className="ele-amostra-svg" /><rect x="2.6" width="1.5" height="5" className="ele-amostra-svg-2" /></pattern></defs>
            <rect width="16" height="16" rx="4" fill="url(#leg-riscas)" />
          </svg>
          Coligação (riscas com as cores dos parceiros)
        </li>
      )}
    </ul>
  );
}

export function MapaVencedores({ nivel, areas, escolhido, onEscolher, zoom, titulo, realce, coligacoes = true }: {
  nivel: Nivel;
  areas: Record<string, AreaMapa>;
  escolhido: string | null;
  onEscolher: (codigo: string | null) => void;
  /** Só estas áreas (o mapa aproxima-se delas); null = todo o país. */
  zoom: string[] | null;
  titulo: string;
  realce?: string | null;
  coligacoes?: boolean;
}) {
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const caminhos = useRef(new Map<string, SVGPathElement>());
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    let vivo = true;
    carregarGeometria(nivel, null, false).then((g) => { if (vivo) setGeo(g); });
    return () => { vivo = false; };
  }, [nivel]);

  // Enquadramento: a caixa das áreas escolhidas, com uma margem
  useLayoutEffect(() => {
    if (!geo || !zoom || zoom.length === 0) { setVista(null); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of zoom) {
      const el = caminhos.current.get(c);
      if (!el) continue;
      const b = el.getBBox();
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
    }
    if (!isFinite(x0)) { setVista(null); return; }
    const m = Math.max(x1 - x0, y1 - y0) * 0.06 + 2;
    setVista(`${x0 - m} ${y0 - m} ${x1 - x0 + 2 * m} ${y1 - y0 + 2 * m}`);
  }, [geo, zoom]);

  // A aproximação desliza (meio segundo) em vez de saltar
  const alvo = vista ?? (geo ? geo.vista.join(" ") : null);
  const [vistaVisivel, setVistaVisivel] = useState<string | null>(null);
  const vistaAtual = useRef<number[] | null>(null);
  useEffect(() => {
    if (!alvo) return;
    const para = alvo.split(" ").map(Number);
    const de = vistaAtual.current;
    if (!de || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      vistaAtual.current = para;
      setVistaVisivel(alvo);
      return;
    }
    let pedido = 0;
    const t0 = performance.now();
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / 560);
      const e = 1 - Math.pow(1 - k, 3);
      const v = de.map((x, i) => x + (para[i] - x) * e);
      vistaAtual.current = v;
      setVistaVisivel(v.map((x) => x.toFixed(2)).join(" "));
      if (k < 1) pedido = requestAnimationFrame(passo);
    };
    pedido = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(pedido);
  }, [alvo]);

  const visiveis = zoom ? new Set(zoom) : null;
  // A largura das riscas acompanha a aproximação, para terem sempre o mesmo tamanho no ecrã
  const escala = vista && geo ? Number(vista.split(" ")[2]) / geo.vista[2] : 1;
  const passo = (nivel === "concelho" ? 4 : 6) * escala;
  const mostrar = ativo ?? escolhido;
  const formaMostrada = mostrar && geo ? geo.formas.find((f) => f.codigo === mostrar) : undefined;
  const fino = nivel === "concelho";
  const alternar = (c: string) => onEscolher(escolhido === c ? null : c);

  return (
    <figure className={`mapa-distritos ele-mapa${fino ? " mapa-fino" : ""}`}>
      {geo ? (
        <MapaZoom vista={vistaVisivel ?? vista ?? geo.vista.join(" ")} max={8} role="group" aria-label={titulo}>
          <Padroes areas={Object.values(areas)} passo={passo} prefixo={uid} />
          {!vista && geo.caixas.map((r) => (
            <g key={`caixa-${r.codigo}`} aria-hidden="true">
              <rect className="mapa-caixa" x={r.caixa[0]} y={r.caixa[1]} width={r.caixa[2]} height={r.caixa[3]} rx={6} />
              <text className="mapa-caixa-nome" x={r.rotulo[0]} y={r.rotulo[1]}>{r.nomeCurto}</text>
            </g>
          ))}
          <g>
            {geo.formas.map((f) => {
              const a = areas[f.codigo];
              const fora = visiveis && !visiveis.has(f.codigo);
              return (
                <path
                  key={f.codigo}
                  ref={(el) => { if (el) caminhos.current.set(f.codigo, el); else caminhos.current.delete(f.codigo); }}
                  d={f.d}
                  fillRule="evenodd"
                  className={`mapa-distrito${a ? "" : " sem-valor"}${fora ? " ele-fora" : ""}${a && realce && a.id !== realce ? " apagado" : ""}`}
                  style={!fora ? preenchimento(a, uid, null) : undefined}
                  role={fora ? undefined : "button"}
                  tabIndex={fora ? -1 : 0}
                  aria-hidden={fora || undefined}
                  aria-pressed={fora ? undefined : escolhido === f.codigo}
                  aria-label={a ? `${f.nome}: ${a.rotulo}` : `${f.nome}: sem resultados`}
                  onPointerEnter={(e) => { if (e.pointerType === "mouse" && !fora) setAtivo(f.codigo); }}
                  onPointerLeave={(e) => { if (e.pointerType === "mouse") setAtivo(null); }}
                  onFocus={() => setAtivo(f.codigo)}
                  onBlur={() => setAtivo(null)}
                  onClick={() => { if (!fora) alternar(f.codigo); }}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alternar(f.codigo); } }}
                />
              );
            })}
          </g>
          {formaMostrada && <path className="mapa-realce" d={formaMostrada.d} aria-hidden="true" />}
        </MapaZoom>
      ) : (
        <div className="mapa-a-carregar" aria-hidden="true" style={{ aspectRatio: "442 / 536" }} />
      )}
      <figcaption className="ele-mapa-dica" aria-live="polite">
        {mostrar && areas[mostrar] && geo ? <><strong>{geo.formas.find((f) => f.codigo === mostrar)?.nome}</strong> {areas[mostrar].rotulo}</> : " "}
      </figcaption>
      <LegendaPadroes coligacoes={coligacoes} />
    </figure>
  );
}
