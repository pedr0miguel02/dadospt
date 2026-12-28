"use client";

/**
 * O mapa do país escolhido: o relevo, os rios e as cidades; o globo que se vira para lá; e o país ao lado de Portugal, à mesma escala, com o
 * mais pequeno dos dois a poder arrastar-se por cima do outro.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { Globo, type Arco, type Pele } from "@/components/globo/Globo";
import type { Ponto } from "@/components/globo/geo";
import { MapaZoom } from "@/components/MapaZoom";
import { TituloSeccao } from "@/components/TituloSeccao";
import { AREAS, LUSOS, OITO, ORDEM, type Luso, type MapaLuso } from "@/lib/lusofoniaTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }), vezes = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: v < 10 ? 1 : 0 });
const PELE: Pele = { mar: "#2a69cf", terra: "#8fb4ec", fronteira: "#2a69cf", grelha: "rgb(255 255 255 / 0.16)", casa: "#ffc72e", carga: "#ffffff", aro: "#2a69cf" };
const capital = (c: Luso) => (c === "CV" ? "A Praia" : LUSOS[c].capital.split(",")[0]);

/** As horas de lá, a partir do relógio de quem está a ver, e a diferença para Lisboa. */
function useHora(fuso: string) {
  const [agora, setAgora] = useState<Date | null>(null);
  useEffect(() => { const f = () => setAgora(new Date()); f(); const t = setInterval(f, 5000); return () => clearInterval(t); }, []);
  if (!agora) return null;
  const minutos = (tz: string) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "numeric", year: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(agora).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / 6e4; };
  const la = minutos(fuso), d = (la - minutos("Europe/Lisbon")) / 60, h = Math.floor((la % 1440) / 60), m = la % 60;
  return { hora: `${h}h${String(m).padStart(2, "0")}`, texto: d === 0 ? "a mesma hora de Lisboa" : `${d > 0 ? "mais" : "menos"} ${Math.abs(d)} ${Math.abs(d) === 1 ? "hora" : "horas"} do que em Lisboa` };
}

type Caixa = [number, number, number, number];
type Nome = { nome: string; x: number; y: number; lado: string; cabe: boolean };
/**
 * De que lado do ponto fica cada nome, para nenhum tapar outro nem sair do mapa: primeiro a capital, depois as cidades e por fim as ilhas, cada uma do
 * lado preferido ou, se esse estiver tomado, do primeiro livre. O que não couber de lado nenhum só aparece quando se aproxima o mapa.
 */
function arrumar(m: MapaLuso, cidades: MapaLuso["cidades"], W: number, px: number): { cidades: Nome[]; ilhas: Nome[] } {
  const P = (v: number) => (v / 100) * W, ponto = (x: number, y: number): Caixa => [P(x) - 6, P(y) - 6, P(x) + 6, P(y) + 6];
  const tomado: Caixa[] = [[W - 58, W - 96, W, W]], pontos = cidades.map((x) => ponto(x[3], x[4]));
  const caixa = (nome: string, x: number, y: number, lado: string, t: number): Caixa => {
    const l = nome.length * t * 0.55, X = P(x), Y = P(y);
    if (lado === "d") return [X + 9, Y - t * 0.55, X + 11 + l, Y + t * 0.5];
    if (lado === "e") return [X - 11 - l, Y - t * 0.55, X - 9, Y + t * 0.5];
    if (lado === "r") return [X - 16, Y + 21 - t * 0.8, X - 16 + l, Y + 21 + t * 0.25];
    if (lado === "c") return [X - l / 2, Y - 11 - t * 0.85, X + l / 2, Y - 11 + t * 0.2];
    if (lado === "b") return [X - l / 2, Y + 21 - t * 0.85, X + l / 2, Y + 21 + t * 0.25];
    if (lado === "T") return [X - l / 2, Y - 3 * t, X + l / 2, Y - 2 * t];
    return [X - l / 2, Y + 1.9 * t, X + l / 2, Y + 2.9 * t];
  };
  const bate = (a: Caixa, b: Caixa) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const por = (nome: string, x: number, y: number, lados: string[], t: number, eu: number): Nome => {
    for (const lado of lados) { const q = caixa(nome, x, y, lado, t); if (q[0] < 3 || q[1] < 3 || q[2] > W - 3 || q[3] > W - 3 || tomado.some((o) => bate(q, o)) || pontos.some((o, i) => i !== eu && bate(q, o))) continue; tomado.push(q); return { nome, x, y, lado, cabe: true }; }
    return { nome, x, y, lado: lados[0], cabe: false };
  };
  const ordem = cidades.map((x, i) => [x, i] as const).sort((a, b) => a[0][1] - b[0][1] || a[1] - b[1]), feitas: Nome[] = [];
  for (const [[nome, imp, de, x, y], i] of ordem) feitas[i] = por(nome, x, y, [...new Set([de, "d", "e", "b", "c"])], imp === 0 ? px * 1.12 : px, i);
  return { cidades: feitas, ilhas: m.ilhas.map(([nome, x, y, de]) => por(nome, x, y, de === "b" ? ["B", "T"] : ["T", "B"], px, -1)) };
}

function Terreno({ c, m }: { c: Luso; m: MapaLuso }) {
  const [caixa, W] = useLargura<HTMLDivElement>(640), u = 1000 / W, px = W < 460 ? 12.5 : 14, letra = px * u, cidades = useMemo(() => m.cidades.filter((x) => x[1] < 2 || W >= 560), [m, W]), nomes = useMemo(() => arrumar(m, cidades, W, px), [m, cidades, W, px]);
  // A régua: a medida redonda que ocupa perto de um quinto do mapa
  const km = [5, 10, 20, 50, 100, 200, 500, 1000].find((v) => v / m.km >= 0.17) ?? 1000;
  return (
    <div className="lu-terreno" ref={caixa}>
      <MapaZoom key={c} vista="0 0 1000 1000" max={4} role="img" aria-label={`Mapa ${LUSOS[c].de}: ${m.cidades.map((x) => x[0]).join(", ")}`}>
        <image href={`/mapas/lusofonia/${c.toLowerCase()}.webp`} width={1000} height={1000} />
        <path d={m.contorno} transform={`scale(${1000 / m.km})`} pathLength={1} className="lu-costa" />
        {m.caixas.map(([x, y, l, a]) => <rect key={x + y * 7} x={x * 10} y={y * 10} width={l * 10} height={a * 10} rx={10} className="lu-caixa" />)}
        {nomes.ilhas.map(({ nome, x, y, lado, cabe }) => <g key={nome} transform={`translate(${x * 10} ${y * 10})`}><g className="lu-fixo"><text className="lu-ilha" data-perto={cabe ? undefined : ""} fontSize={letra} y={(lado === "B" ? 2.7 : -2.2) * letra} textAnchor="middle">{nome}</text></g></g>)}
        {cidades.map(([nome, imp, , x, y], i) => { const { lado, cabe } = nomes.cidades[i]; return <g key={nome} transform={`translate(${x * 10} ${y * 10})`} className="lu-cidade" data-capital={imp === 0 ? "" : undefined} style={{ "--d": `${500 + i * 60}ms` } as React.CSSProperties}><g className="lu-fixo">
          <circle r={(imp === 0 ? 6.4 : 3.8) * u} />
          <text data-perto={cabe ? undefined : ""} fontSize={imp === 0 ? letra * 1.12 : letra} x={lado === "d" ? 10 * u : lado === "e" ? -10 * u : lado === "r" ? -16 * u : 0} y={lado === "c" ? -11 * u : lado === "b" || lado === "r" ? 21 * u : 4.6 * u} textAnchor={lado === "d" || lado === "r" ? "start" : lado === "e" ? "end" : "middle"}>{nome}</text></g></g>; })}
      </MapaZoom>
      <div className="lu-regua"><span className="lu-altitude"><i aria-hidden="true" />0 a 3000 m de altitude</span><span className="lu-escala" aria-hidden="true" style={{ "--l": `${(km / m.km) * 100}%` } as React.CSSProperties}>{km} km</span></div>
    </div>
  );
}

/** Portugal e o país, com os mesmos quilómetros por ponto. O mais pequeno arrasta-se. */
function Tamanho({ c, mapas }: { c: Luso; mapas: Record<Luso, MapaLuso> }) {
  const a = mapas[c].forma, p = mapas.PT.forma, lado = Math.max(a.l, a.a, p.l, p.a) * 1.06, menor = AREAS[c] > AREAS.PT ? "PT" : "outro", f = menor === "PT" ? p : a, [pos, setPos] = useState<Ponto>([0, 0]), dedo = useRef<{ x: number; y: number; de: Ponto } | null>(null), svg = useRef<SVGSVGElement>(null);
  const prender = (x: number, y: number): Ponto => [Math.max(-(lado - f.l) / 2, Math.min((lado - f.l) / 2, x)), Math.max(-(lado - f.a) / 2, Math.min((lado - f.a) / 2, y))];
  const solto = (
    <g className="lu-solto" transform={`translate(${pos[0]} ${pos[1]})`} tabIndex={0} role="img" aria-label={`${menor === "PT" ? "Portugal continental" : LUSOS[c].nome}: arraste ou use as setas para o mudar de lugar`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedo.current = { x: e.clientX, y: e.clientY, de: pos }; }}
      onPointerMove={(e) => { const d = dedo.current; if (!d) return; const k = lado / svg.current!.getBoundingClientRect().width; setPos(prender(d.de[0] + (e.clientX - d.x) * k, d.de[1] + (e.clientY - d.y) * k)); }}
      onPointerUp={() => { dedo.current = null; }} onPointerCancel={() => { dedo.current = null; }}
      onKeyDown={(e) => { const s = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (s) { e.preventDefault(); setPos((q) => prender(q[0] + s[0] * lado * 0.03, q[1] + s[1] * lado * 0.03)); } }}>
      <circle r={Math.max(f.l, f.a, lado * 0.13) / 2} fill="transparent" /><path d={f.d} data-pt={menor === "PT" ? "" : undefined} />
    </g>
  );
  return <svg ref={svg} viewBox={`${-lado / 2} ${-lado / 2} ${lado} ${lado}`} className="lu-tamanho" data-denso="">{menor === "PT" ? <path d={a.d} /> : <path d={p.d} data-pt="" />}{solto}</svg>;
}

// Com Portugal escolhido, os nove lado a lado: o canto de cada um, em quilómetros
const LUGARES: Record<Luso, Ponto> = { BR: [2180, 2200], AO: [5250, 800], MZ: [7150, 960], PT: [5000, 2500], GW: [7000, 2380], GQ: [5000, 3260], TL: [7000, 3200], CV: [5000, 3930], ST: [7000, 3900] };
function Todos({ mapas }: { mapas: Record<Luso, MapaLuso> }) {
  return <svg viewBox="0 0 8900 4400" className="lu-tamanho lu-todos" data-denso="" role="img" aria-label="Os nove países à mesma escala, do Brasil, o maior, a São Tomé e Príncipe, o mais pequeno">{ORDEM.map((c) => { const [x, y] = LUGARES[c], f = mapas[c].forma, grande = f.a > 1000; return <g key={c} transform={`translate(${x} ${y})`}><path d={f.d} data-pt={c === "PT" ? "" : undefined} data-pequeno={f.a < 60 ? "" : undefined} /><text x={grande ? 0 : 240} y={grande ? (c === "BR" ? -200 : f.a / 2 + 250) : 60} textAnchor={grande ? "middle" : "start"} data-claro={c === "BR" ? "" : undefined}>{c === "ST" ? "São Tomé" : c === "GQ" ? "Guiné Eq." : LUSOS[c].nome}</text></g>; })}</svg>;
}

export function Mapa({ c, mapas, aoEscolher, fonte }: { c: Luso; mapas: Record<Luso, MapaLuso>; aoEscolher: (c: Luso) => void; fonte: React.ReactNode }) {
  const casa = c === "PT", f = LUSOS[c], m = mapas[c], hora = useHora(f.fuso), [caixa, visto] = useVisto<HTMLDivElement>(0.15), razao = AREAS[c] / AREAS.PT;
  const arcos = useMemo<Arco[]>(() => (casa ? OITO.filter((x) => x !== "TL") : [c]).map((x) => ({ id: x, de: mapas.PT.capital, para: mapas[x].capital, peso: 2.6, cor: "#ffffff" })), [c, casa, mapas]), olhar = useMemo<Ponto>(() => (casa ? [-8, 14] : [m.centro[0] * 0.86 - 1.1, m.centro[1] * 0.8 + 5]), [casa, m]);
  return (
    <section className="lu-mapa" aria-labelledby="lu-mapa">
      <TituloSeccao id="lu-mapa" ler={<>As cores indicam a altitude, do verde, junto ao mar, ao castanho, nas zonas mais altas, com a mesma escala nos nove países. Os países vizinhos estão a cinzento. O ponto maior é a capital. As ilhas dentro de uma caixa estão à mesma escala, mas ficam mais longe do que aparentam. Na comparação de áreas, os dois países estão à mesma escala.</>}>{`O mapa ${f.de}`}</TituloSeccao>
      <div className="lu-atlas" ref={caixa} data-visto={visto ? "" : undefined}>
        <Terreno c={c} m={m} />
        <div className="lu-onde">
          <h3>Localização</h3>
          <p>{casa ? <>Das oito outras capitais, a mais próxima de Lisboa é a Praia, a {n0(mapas.CV.lisboa)} km. A mais distante é Díli, a {n0(mapas.TL.lisboa)} km.</> : <>{capital(c)} fica a <b>{n0(m.lisboa)} km</b> de Lisboa, em linha reta.{hora && <span data-sem-imagem=""> Lá {hora.hora.startsWith("1h") ? "é" : "são"} agora <b>{hora.hora}</b>, {hora.texto}.</span>}</>}</p>
          <Globo arcos={arcos} pele={PELE} cor={(x) => (x === c ? "#ffc72e" : ORDEM.includes(x as Luso) ? "#ffffff" : undefined)} olhar={olhar} lado={290} carga="aviao" chave={c} escolhido={casa ? null : c} rotulo={casa ? "Globo com Lisboa ligada às capitais dos outros países" : `Globo virado para ${f.o}`} dizer={(x) => (ORDEM.includes(x as Luso) ? LUSOS[x as Luso].nome : null)} aoEscolher={(x) => { if (x && ORDEM.includes(x as Luso)) aoEscolher(x as Luso); }} />
        </div>
        <div className="lu-quanto">
          <h3>{casa ? "Os nove países à mesma escala" : "Comparação com Portugal"}</h3>
          <p>{casa ? <>Os outros oito têm, juntos, {n0(OITO.reduce((s, x) => s + AREAS[x], 0))} km²: <b>{n0(OITO.reduce((s, x) => s + AREAS[x], 0) / AREAS.PT)} vezes</b> a área de Portugal.</> : razao > 1 ? <>Tem {n0(AREAS[c])} km²: <b>{vezes(razao)} vezes</b> a área de Portugal.<span data-sem-imagem=""> Arraste Portugal para comparar.</span></> : <>Tem {n0(AREAS[c])} km²: Portugal é <b>{vezes(1 / razao)} vezes</b> maior.<span data-sem-imagem=""> Arraste o país para comparar.</span></>}</p>
          {casa ? <Todos mapas={mapas} /> : <Tamanho key={c} c={c} mapas={mapas} />}
        </div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
