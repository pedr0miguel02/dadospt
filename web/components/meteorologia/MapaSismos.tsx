"use client";

/**
 * Os epicentros dos sismos em mapa, nas duas zonas em que o IPMA os separa: o continente e a Madeira, e os Açores
 * (cada uma no seu mapa, com a mesma projeção). Os pontos têm as cores, o tamanho e os anéis do gráfico ao lado, e a
 * escolha é a mesma: passar o rato ou tocar num ponto, no mapa ou no gráfico, acende-o nos dois. O mar tem a
 * profundidade em faixas, para se ver onde ficam a plataforma continental, os bancos e as fossas.
 *
 * O desenho (terra e mar, cerca de 190 KB) só se carrega quando a secção chega perto do ecrã.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { MapaZoom, type Caixa } from "@/components/MapaZoom";
import type { Sismo } from "@/lib/meteorologia";
import { pontoSismo, xDaLongitude, yDaLatitude, ZONAS_SISMOS, type ZonaSismos } from "@/lib/zonasSismos";

type Modulo = typeof import("@/lib/mapaSismos");

const NOME_ZONA: Record<ZonaSismos, string> = { continente: "Continente e Madeira", acores: "Açores" };
const ZONA_DA_AREA: Record<string, ZonaSismos> = { "Continente e Madeira": "continente", "Açores": "acores" };
/** Raio no ecrã (píxeis) de um ponto com esta magnitude: um pouco menor do que no gráfico, porque o mapa é mais denso. */
export const raioMapa = (m: number) => 1.8 + Math.max(0, m) * 1.45;
const ESPACO = 12;
/** Meridianos e paralelos da quadrícula, de 5 em 5 graus. */
const MERIDIANOS = [-30, -25, -20, -15, -10, -5, 0];
const PARALELOS = [35, 40];
/** Meia largura (no desenho) da caixa de que o mapa se aproxima quando se escolhe um sismo na lista: cerca de 0,65°. */
const RAIO_VOO = 30;

/** A zona alargada para ter este formato (largura / altura), sem sair do desenho. */
function enquadrar(zona: ZonaSismos, aspeto: number): Caixa {
  const [x, y, w, h] = ZONAS_SISMOS[zona].zona;
  const [rx, ry, rw, rh] = ZONAS_SISMOS[zona].recorte;
  let nw = w, nh = h;
  if (w / h < aspeto) nw = h * aspeto; else nh = w / aspeto;
  nw = Math.min(nw, rw);
  nh = Math.min(nh, rh);
  const nx = Math.min(Math.max(x + w / 2 - nw / 2, rx), rx + rw - nw);
  const ny = Math.min(Math.max(y + h / 2 - nh / 2, ry), ry + rh - nh);
  return [nx, ny, nw, nh];
}

const aspetoNatural = (z: ZonaSismos) => ZONAS_SISMOS[z].zona[2] / ZONAS_SISMOS[z].zona[3];

export interface PedidoVoo { i: number; vez: number }

export function MapaSismos({ sismos, area, ativo, onSobre, onEscolher, voo }: {
  /** Os sismos da zona escolhida (os mesmos índices do gráfico). */
  sismos: Sismo[];
  area: string;
  ativo: number | null;
  onSobre: (i: number | null) => void;
  onEscolher: (i: number | null) => void;
  /** Um sismo escolhido fora do mapa (na lista dos sentidos): o mapa aproxima-se dele. */
  voo: PedidoVoo | null;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [mod, setMod] = useState<Modulo | null>(null);

  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setW(Math.round(el.clientWidth));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // O desenho só se pede quando a secção está quase à vista
  useEffect(() => {
    const el = caixa.current;
    if (!el || mod) return;
    let vivo = true;
    const carregar = () => import("@/lib/mapaSismos").then((m) => { if (vivo) setMod(m); });
    if (!("IntersectionObserver" in window)) { carregar(); return () => { vivo = false; }; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); carregar(); } }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => { vivo = false; io.disconnect(); };
  }, [mod]);

  const zonas: ZonaSismos[] = area === "todas" ? ["continente", "acores"] : [ZONA_DA_AREA[area] ?? "continente"];
  const estreito = W > 0 && W < 640;
  // Tamanho de cada mapa: lado a lado com a mesma altura em ecrãs largos; um por baixo do outro nos estreitos
  const paineis = useMemo(() => {
    if (!W) return [];
    const maxH = estreito ? Math.round(W * 1.02) : 520;
    if (zonas.length === 2 && !estreito) {
      const a = zonas.map(aspetoNatural);
      const soma = a[0] + a[1];
      const h = Math.min(maxH, Math.round((W - ESPACO) / soma));
      return zonas.map((z, k) => {
        const w = Math.floor(((W - ESPACO) * a[k]) / soma);
        return { zona: z, w, h, vista: enquadrar(z, w / h) };
      });
    }
    // Uma zona só (ou ecrã estreito): toda a largura, mas sem esticar mais de 1,6 vezes o formato da zona
    return zonas.map((z) => {
      const alta = estreito ? maxH : 600;
      const h = Math.min(alta, Math.round(W / aspetoNatural(z)));
      const w = estreito ? W : Math.min(W, Math.round(h * aspetoNatural(z) * 1.6));
      return { zona: z, w, h, vista: enquadrar(z, w / h) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, estreito, zonas.join()]);

  return (
    <div ref={caixa} className="sm-mapas" data-lado={zonas.length === 2 && !estreito ? "" : undefined}>
      {paineis.map((p) => (
        <Painel key={p.zona} {...p} mod={mod} sismos={sismos} ativo={ativo} onSobre={onSobre} onEscolher={onEscolher} voo={voo} />
      ))}
    </div>
  );
}

function Painel({ zona, w, h, vista, mod, sismos, ativo, onSobre, onEscolher, voo }: {
  zona: ZonaSismos; w: number; h: number; vista: Caixa; mod: Modulo | null;
  sismos: Sismo[]; ativo: number | null; onSobre: (i: number | null) => void; onEscolher: (i: number | null) => void; voo: PedidoVoo | null;
}) {
  const desenho = useRef<SVGGElement>(null);
  const ppu = w / vista[2];
  const daqui = useMemo(
    () => sismos.flatMap((s, i) => (ZONA_DA_AREA[s.area] === zona && s.lat !== null && s.lon !== null ? [{ s, i, p: pontoSismo(s.lat, s.lon) }] : [])),
    [sismos, zona],
  );
  // Os maiores por baixo, para os pequenos não ficarem tapados; os sentidos por cima
  const ordem = useMemo(() => [...daqui].sort((a, b) => Number(a.s.sentido) - Number(b.s.sentido) || b.s.magnitude - a.s.magnitude), [daqui]);
  const sel = ativo !== null ? daqui.find((d) => d.i === ativo) : undefined;

  // Aproximar do sismo escolhido na lista dos sentidos (só se for desta zona)
  const [foco, setFoco] = useState<Caixa | null>(null);
  useEffect(() => {
    if (!voo) return;
    const d = daqui.find((x) => x.i === voo.i);
    if (!d) return;
    // Um desvio mínimo, alternado, para o mapa voltar ao sismo mesmo que seja o mesmo da última vez
    const x = d.p[0] - RAIO_VOO + (voo.vez % 2) * 0.02;
    setFoco([x, d.p[1] - RAIO_VOO, 2 * RAIO_VOO, 2 * RAIO_VOO]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voo?.vez]);

  /** O sismo mais perto do ponteiro, no ecrã, se estiver a menos de `limite` píxeis. */
  const maisPerto = (cx: number, cy: number, limite: number): number | null => {
    const g = desenho.current;
    const m = g?.getScreenCTM();
    if (!m) return null;
    let melhor: number | null = null, dist = limite;
    for (const d of daqui) {
      const sx = m.a * d.p[0] + m.c * d.p[1] + m.e;
      const sy = m.b * d.p[0] + m.d * d.p[1] + m.f;
      const dd = Math.hypot(sx - cx, sy - cy) - raioMapa(d.s.magnitude) * 0.5;
      if (dd < dist) { dist = dd; melhor = d.i; }
    }
    return melhor;
  };

  const geo = mod?.DESENHO_SISMOS[zona];
  const fundo = useMemo(() => {
    if (!geo) return null;
    const [rx, ry, rw, rh] = ZONAS_SISMOS[zona].recorte;
    return (
      <g aria-hidden="true">
        <rect className="sm-mar" x={rx} y={ry} width={rw} height={rh} />
        {geo.mar.map((c, k) => <path key={c.m} className={`sm-fundo sm-fundo-${k + 1}`} d={c.d} fillRule="evenodd" />)}
        <g className="sm-quadricula">
          {MERIDIANOS.map((lon) => { const x = xDaLongitude(lon); return x > rx && x < rx + rw ? <line key={`m${lon}`} x1={x} x2={x} y1={ry} y2={ry + rh} /> : null; })}
          {PARALELOS.map((lat) => { const y = yDaLatitude(lat); return y > ry && y < ry + rh ? <line key={`p${lat}`} x1={rx} x2={rx + rw} y1={y} y2={y} /> : null; })}
        </g>
        <path className="sm-terra-outros" d={geo.terraOutros} fillRule="evenodd" />
        <path className="sm-fronteira" d={geo.fronteiras} />
        <path className="sm-terra-pt" d={geo.terraPortugal} fillRule="evenodd" />
        {geo.nomes.map((n) => (
          <g key={n.nome} transform={`translate(${n.x} ${n.y})`}><text className="sm-nome mapa-zoom-fixo">{n.nome}</text></g>
        ))}
      </g>
    );
  }, [geo, zona]);

  // As coordenadas da quadrícula, junto às margens da zona
  const graus = useMemo(() => {
    const [x, y, zw, zh] = vista;
    const rot: { t: string; x: number; y: number; a: "start" | "end" }[] = [];
    for (const lat of PARALELOS) { const yy = yDaLatitude(lat); if (yy > y + 14 / ppu && yy < y + zh - 14 / ppu) { const yt = yy - 4 / ppu; /* sem escrever por cima do nome de um mar ou de um país */ if (!geo?.nomes.some((o) => Math.abs(o.y - yt) < 17 / ppu && o.x - o.nome.length * 3.6 / ppu < x + 48 / ppu && o.x > x)) rot.push({ t: `${lat}° N`, x: x + 6 / ppu, y: yt, a: "start" }); } }
    // Os meridianos em baixo, à esquerda dos botões de aproximar (o nome da zona está em cima)
    for (const lon of MERIDIANOS) { const xx = xDaLongitude(lon); if (xx > x + 30 / ppu && xx < x + zw - 70 / ppu) rot.push({ t: lon === 0 ? "0°" : `${Math.abs(lon)}° O`, x: xx - 4 / ppu, y: y + zh - 8 / ppu, a: "end" }); }
    return rot;
  }, [vista, ppu, geo]);

  const n = daqui.length;
  const sentidos = daqui.filter((d) => d.s.sentido).length;
  return (
    <figure className="sm-painel" style={{ width: w }}>
      <figcaption className="sm-painel-nome">
        {NOME_ZONA[zona]} <small>{n.toLocaleString("pt-PT", { useGrouping: "always" })} {n === 1 ? "sismo" : "sismos"}</small>
      </figcaption>
      {!geo && <div className="sm-painel-vazio" style={{ height: h }} aria-hidden="true" />}
      {geo && (
        <MapaZoom
          vista={vista}
          foco={foco}
          max={10}
          maxFoco={6}
          lugares={geo.lugares}
          role="img"
          aria-label={`Mapa dos epicentros dos ${n} sismos na zona ${NOME_ZONA[zona]}${sentidos ? `, ${sentidos} sentidos pela população` : ""}. Segue-se a lista dos sismos sentidos.`}
          className="sm-mapa"
          style={{ height: h }}
          onPointerMove={(e) => { if (e.pointerType === "mouse") onSobre(maisPerto(e.clientX, e.clientY, 14)); }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") onSobre(null); }}
          onClick={(e) => onEscolher(maisPerto(e.clientX, e.clientY, 22))}
        >
          {fundo}
          <g ref={desenho}>
            {graus.map((g) => (
              <g key={g.t} transform={`translate(${g.x} ${g.y})`} aria-hidden="true"><text className="sm-grau mapa-zoom-fixo" textAnchor={g.a}>{g.t}</text></g>
            ))}
            {ordem.map(({ s, i, p }) => (
              <circle
                key={`${s.hora}-${i}`}
                className={`sm-ponto${s.area === "Açores" ? " acores" : ""}${s.sentido ? " sentido" : ""}`}
                cx={p[0]}
                cy={p[1]}
                r={raioMapa(s.magnitude) / ppu}
              />
            ))}
            {sel && (
              <g key={`sel-${sel.i}`} aria-hidden="true">
                <circle className="sm-onda" cx={sel.p[0]} cy={sel.p[1]} r={raioMapa(sel.s.magnitude) / ppu} />
                <circle className="sm-onda sm-onda-2" cx={sel.p[0]} cy={sel.p[1]} r={raioMapa(sel.s.magnitude) / ppu} />
                <circle className={`sm-ponto ativo${sel.s.sentido ? " sentido" : ""}`} cx={sel.p[0]} cy={sel.p[1]} r={(raioMapa(sel.s.magnitude) + 1.5) / ppu} />
              </g>
            )}
          </g>
        </MapaZoom>
      )}
    </figure>
  );
}
