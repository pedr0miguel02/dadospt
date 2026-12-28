"use client";

/**
 * O mapa do indicador escolhido, de duas maneiras: o globo, centrado em Portugal, que se arrasta com o
 * dedo ou o rato (continua a rodar um pouco quando se larga, como um globo a sério) e roda sozinho até
 * ao país que se escolhe; e o mapa-mundo plano. As cores são cinco grupos de valores, do mais baixo
 * (claro) ao mais alto (escuro).
 */
import { MapaZoom } from "@/components/MapaZoom";
import { geoArea, geoCentroid, geoDistance, geoEqualEarth, geoGraticule10, geoOrthographic, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection } from "topojson-specification";

type Modulo = typeof import("@/lib/mapaMundo");
type Forma = GeoPermissibleObjects & { id?: string };

const R = 240;
const M = 6;
const PORTUGAL: [number, number] = [-8.2, 39.6];
/** Quantos graus roda o globo por cada píxel arrastado. */
const GRAUS_POR_PX = 180 / (Math.PI * R);
const reduzido = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function MapaMundo({ classe, pais, onPais, modo, dizer }: {
  classe: Map<string, number>;
  pais: string;
  onPais: (iso: string) => void;
  modo: "globo" | "mapa";
  /** «Espanha: 34 900 €, 32.º de 190», para o balão junto ao cursor. */
  dizer: (iso: string) => string;
}) {
  const [mod, setMod] = useState<Modulo | null>(null);
  useEffect(() => {
    let vivo = true;
    import("@/lib/mapaMundo").then((m) => { if (vivo) setMod(m); });
    return () => { vivo = false; };
  }, []);
  const geo = useMemo(() => {
    if (!mod) return null;
    const col = mod.MUNDO.objects.paises as GeometryCollection;
    const todos = feature(mod.MUNDO, col) as unknown as { features: Forma[] };
    const formas = todos.features.filter((f) => f.id && String(f.id) !== "AQ");
    const ids = new Set(formas.map((f) => String(f.id)));
    // Os países pequenos sem forma no mapa (ilhas) ficam como pontos
    const ilhas = Object.entries(mod.PONTOS_MUNDO).filter(([k]) => !ids.has(k) && classe.has(k)).map(([id, ll]) => ({ id, ll }));
    return { todos, formas, ilhas };
  }, [mod, classe]);

  if (!geo) return <div className="mapa-a-carregar mn-mapa-vazio" aria-hidden="true" />;
  return modo === "globo"
    ? <Globo geo={geo} classe={classe} pais={pais} onPais={onPais} dizer={dizer} />
    : <Plano geo={geo} classe={classe} pais={pais} onPais={onPais} dizer={dizer} />;
}

/** O centro da maior parte de um país (o de França fica em França, e não a meio caminho da Guiana). */
function centro(f: Forma): [number, number] {
  const g = (f as unknown as { geometry?: { type: string; coordinates: unknown[] } }).geometry;
  if (g?.type !== "MultiPolygon") return geoCentroid(f);
  const partes = g.coordinates.map((coordinates) => ({ type: "Polygon", coordinates }) as unknown as GeoPermissibleObjects);
  return geoCentroid(partes.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a)));
}

interface Geo { todos: { features: Forma[] }; formas: Forma[]; ilhas: { id: string; ll: [number, number] }[] }

type Dizer = (iso: string) => string;
/** Portugal e o país escolhido desenham-se no fim: os vizinhos tapavam-lhes metade do contorno. */
const porCima = <T,>(l: T[], id: (x: T) => string, pais: string) => {
  const peso = (x: T) => (id(x) === pais ? 2 : id(x) === "PT" ? 1 : 0);
  return [...l].sort((a, b) => peso(a) - peso(b));
};
function atributos(id: string, classe: Map<string, number>, pais: string, dizer: Dizer) {
  const c = classe.get(id);
  return { "data-c": c === undefined ? "sem" : String(c), "data-pt": id === "PT" || undefined, "data-sel": id === pais || undefined, "data-dica": dizer(id) };
}

function Plano({ geo, classe, pais, onPais, dizer }: { geo: Geo; classe: Map<string, number>; pais: string; onPais: (iso: string) => void; dizer: Dizer }) {
  const desenho = useMemo(() => {
    const proj = geoEqualEarth().rotate([-10, 0]).fitWidth(1000, geo.todos as unknown as GeoPermissibleObjects);
    const caminho = geoPath(proj).digits(1);
    const [[x0, y0], [x1, y1]] = caminho.bounds({ type: "FeatureCollection", features: geo.formas } as unknown as GeoPermissibleObjects);
    return {
      vista: `${Math.floor(x0)} ${Math.floor(y0)} ${Math.ceil(x1 - x0)} ${Math.ceil(y1 - y0)}`,
      formas: geo.formas.map((f) => ({ id: String(f.id), d: caminho(f) ?? "" })).filter((f) => f.d),
      ilhas: geo.ilhas.map((p) => { const xy = proj(p.ll); return xy ? { id: p.id, x: xy[0], y: xy[1] } : null; }).filter((p) => p !== null),
    };
  }, [geo]);
  return (
    <MapaZoom className="mn-plano" vista={desenho.vista} max={14} role="img" aria-label="Mapa do mundo com os valores de cada país">
      {porCima(desenho.formas, (f) => f.id, pais).map((f) => <path key={f.id} d={f.d} className="mn-pais" {...atributos(f.id, classe, pais, dizer)} onClick={() => classe.has(f.id) && onPais(f.id)} />)}
      {desenho.ilhas.map((p) => <circle key={p.id} cx={p.x} cy={p.y} r={4.5} className="mn-pais" {...atributos(p.id, classe, pais, dizer)} onClick={() => onPais(p.id)} />)}
    </MapaZoom>
  );
}

const ZOOM_GLOBO = 6;
function Globo({ geo, classe, pais, onPais, dizer }: { geo: Geo; classe: Map<string, number>; pais: string; onPais: (iso: string) => void; dizer: Dizer }) {
  const [z, setZ] = useState(1);
  const zAlvo = useRef(1);
  const svg = useRef<SVGSVGElement>(null);
  const rot = useRef<[number, number]>([-PORTUGAL[0], -PORTUGAL[1] + 4]);
  const vel = useRef<[number, number]>([0, 0]);
  const anim = useRef<number | null>(null);
  const rodou = useRef(false);
  const arrasto = useRef<{ x: number; y: number; t: number; mexeu: number } | null>(null);
  /** Os dedos no ecrã, para aproximar com dois. */
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const porId = useMemo(() => new Map(geo.formas.map((f) => [String(f.id), f])), [geo]);
  const proj = useMemo(() => geoOrthographic().scale(R).translate([R + M, R + M]).clipAngle(90).precision(0.6), []);
  const caminho = useMemo(() => geoPath(proj), [proj]);
  const grelha = useMemo(() => geoGraticule10(), []);

  // As formas desenham-se fora do React (a cada imagem enquanto roda); o React só muda as cores
  const desenhar = () => {
    const el = svg.current;
    if (!el) return;
    // Aproximar não faz crescer o globo para fora do desenho (ficava um quadrado): o círculo é sempre o mesmo e mostra
    // uma parte cada vez mais pequena da Terra, com mais pormenor
    const abertura = Math.asin(Math.min(1, 1 / z));
    proj.scale(R * z).clipAngle((abertura * 180) / Math.PI).rotate([rot.current[0], rot.current[1], 0]);
    el.querySelectorAll<SVGPathElement>("path[data-id]").forEach((p) => {
      const f = porId.get(p.dataset.id!);
      p.setAttribute("d", (f && caminho(f)) || "");
    });
    el.querySelector<SVGPathElement>(".mn-grelha-globo")?.setAttribute("d", caminho(grelha) || "");
    const meio: [number, number] = [-rot.current[0], -rot.current[1]];
    el.querySelectorAll<SVGCircleElement>("circle[data-ilha]").forEach((c) => {
      const ll = geo.ilhas.find((x) => x.id === c.dataset.ilha)?.ll;
      const xy = ll && geoDistance(ll, meio) < abertura - 0.02 / z ? proj(ll) : null;
      if (xy) { c.setAttribute("cx", String(xy[0])); c.setAttribute("cy", String(xy[1])); c.style.display = ""; } else c.style.display = "none";
    });
  };
  useLayoutEffect(desenhar);

  const parar = () => { if (anim.current !== null) cancelAnimationFrame(anim.current); anim.current = null; };
  useEffect(() => parar, []);

  // Rodar até ao país escolhido (pelo caminho mais curto)
  useEffect(() => {
    if (!pais) return;
    const f = porId.get(pais);
    const ll = f ? centro(f) : geo.ilhas.find((x) => x.id === pais)?.ll;
    if (!ll) return;
    const alvo: [number, number] = [-ll[0], Math.max(-60, Math.min(60, -ll[1]))];
    const de: [number, number] = [...rot.current];
    let d0 = ((alvo[0] - de[0] + 540) % 360) - 180;
    if (Math.abs(d0) < 0.01) d0 = 0;
    parar();
    // Ao abrir a página, o globo aparece logo virado para o país (sem rodar: a animação de abertura
    // redesenhava todos os países em cada imagem enquanto a página ainda estava a carregar)
    const primeira = !rodou.current;
    rodou.current = true;
    if (primeira || reduzido()) { rot.current = [de[0] + d0, alvo[1]]; desenhar(); return; }
    const t0 = performance.now(), dur = 900;
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      rot.current = [de[0] + d0 * e, de[1] + (alvo[1] - de[1]) * e];
      desenhar();
      anim.current = k < 1 ? requestAnimationFrame(passo) : null;
    };
    anim.current = requestAnimationFrame(passo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pais]);

  const abaixo = (e: React.PointerEvent<SVGSVGElement>) => {
    parar();
    e.currentTarget.setPointerCapture(e.pointerId);
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // Com o segundo dedo deixa de rodar e passa a aproximar
    if (dedos.current.size > 1) { arrasto.current = null; return; }
    arrasto.current = { x: e.clientX, y: e.clientY, t: performance.now(), mexeu: 0 };
    vel.current = [0, 0];
  };
  const afastados = () => { const [p, q] = [...dedos.current.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
  const mexer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dedos.current.size > 1 && dedos.current.has(e.pointerId)) {
      const antes = afastados();
      dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (antes > 20) { zAlvo.current = Math.min(ZOOM_GLOBO, Math.max(1, zAlvo.current * (afastados() / antes))); setZ(zAlvo.current); }
      return;
    }
    const a = arrasto.current;
    if (!a) return;
    const escalaEcra = (svg.current?.getBoundingClientRect().width ?? 2 * (R + M)) / (2 * (R + M));
    const dx = (e.clientX - a.x) / escalaEcra, dy = (e.clientY - a.y) / escalaEcra;
    const agora = performance.now(), dt = Math.max(8, agora - a.t);
    const gx = (dx * GRAUS_POR_PX) / z, gy = (-dy * GRAUS_POR_PX) / z;
    rot.current = [rot.current[0] + gx, Math.max(-70, Math.min(70, rot.current[1] + gy))];
    vel.current = [0.8 * (gx / dt) + 0.2 * vel.current[0], 0.8 * (gy / dt) + 0.2 * vel.current[1]];
    arrasto.current = { x: e.clientX, y: e.clientY, t: agora, mexeu: a.mexeu + Math.abs(dx) + Math.abs(dy) };
    desenhar();
  };
  const largar = (e: React.PointerEvent<SVGSVGElement>) => { dedos.current.delete(e.pointerId); };
  const acima = (e: React.PointerEvent<SVGSVGElement>) => {
    largar(e);
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    if (a.mexeu < 5) {
      // Um toque, não um arrasto: o país que está debaixo do dedo
      const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGElement>("[data-id],[data-ilha]");
      const id = alvo?.dataset.id ?? alvo?.dataset.ilha;
      if (id && classe.has(id)) onPais(id);
      return;
    }
    if (reduzido() || performance.now() - a.t > 80) return;
    let ultimo = performance.now();
    const inercia = (t: number) => {
      const dt = t - ultimo; ultimo = t;
      const atrito = Math.pow(0.94, dt / 16);
      vel.current = [vel.current[0] * atrito, vel.current[1] * atrito];
      rot.current = [rot.current[0] + vel.current[0] * dt, Math.max(-70, Math.min(70, rot.current[1] + vel.current[1] * dt))];
      desenhar();
      anim.current = Math.hypot(...vel.current) > 0.002 ? requestAnimationFrame(inercia) : null;
    };
    anim.current = requestAnimationFrame(inercia);
  };

  // Ctrl (ou ⌘) com a roda aproxima, como nos outros mapas
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zAlvo.current = Math.min(ZOOM_GLOBO, Math.max(1, zAlvo.current * Math.exp(-Math.max(-50, Math.min(50, e.deltaY)) * 0.01)));
      setZ(zAlvo.current);
    };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  }, []);
  const aproximar = (f: number) => {
    const de = z, ate = Math.min(ZOOM_GLOBO, Math.max(1, zAlvo.current * f));
    zAlvo.current = ate;
    if (reduzido()) { setZ(ate); return; }
    const t0 = performance.now();
    const passo = (t: number) => { const k = Math.min(1, (t - t0) / 260), e = 1 - (1 - k) ** 3; setZ(de * (ate / de) ** e); if (k < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  };

  return (
    <div className="mapa-zoom mn-globo-caixa">
    <svg ref={svg} className="mn-globo" viewBox={`0 0 ${2 * (R + M)} ${2 * (R + M)}`} role="img" aria-label="Globo com os valores de cada país; arraste para rodar"
      onPointerDown={abaixo} onPointerMove={mexer} onPointerUp={acima} onPointerCancel={(e) => { largar(e); arrasto.current = null; }}
      // De longe, deslizar o dedo para cima ou para baixo continua a mover a página; de perto, move o globo
      style={{ touchAction: z > 1.01 ? "none" : "pan-y" }}>
      <defs>
        <radialGradient id="mn-luz" cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="60%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.18" />
        </radialGradient>
      </defs>
      <circle cx={R + M} cy={R + M} r={R} className="mn-mar" />
      <path className="mn-grelha-globo" />
      {porCima(geo.formas, (f) => String(f.id), pais).map((f) => <path key={String(f.id)} data-id={String(f.id)} className="mn-pais" {...atributos(String(f.id), classe, pais, dizer)} />)}
      {geo.ilhas.map((p) => <circle key={p.id} data-ilha={p.id} r={4.5} className="mn-pais" {...atributos(p.id, classe, pais, dizer)} />)}
      <circle cx={R + M} cy={R + M} r={R} fill="url(#mn-luz)" pointerEvents="none" />
      <circle cx={R + M} cy={R + M} r={R} className="mn-orla" pointerEvents="none" />
    </svg>
      <div className="mapa-zoom-botoes" role="group" aria-label="Aproximar ou afastar o globo">
        <button type="button" onClick={() => aproximar(1.7)} disabled={z >= ZOOM_GLOBO * 0.99} aria-label="Aproximar"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2.5v11M2.5 8h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
        <button type="button" onClick={() => aproximar(1 / 1.7)} disabled={z <= 1.01} aria-label="Afastar"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2.5 8h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
      </div>
    </div>
  );
}
