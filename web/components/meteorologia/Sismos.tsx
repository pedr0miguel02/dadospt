"use client";

/**
 * Os sismos localizados pelo IPMA nos últimos dias, em mapa (o epicentro de cada um, components/meteorologia/
 * MapaSismos.tsx) e como num sismograma: cada sismo é um ponto, na data em que aconteceu (na horizontal) e com a sua
 * magnitude (na vertical); o tamanho também cresce com a magnitude. Os sentidos pela população têm um anel. Ao passar
 * o rato ou tocar num ponto, no mapa ou no gráfico, o quadro dá o pormenor e o ponto acende-se nos dois.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import { MapaSismos, type PedidoVoo } from "@/components/meteorologia/MapaSismos";
import { Seletor } from "@/components/Seletor";
import type { Sismo } from "@/lib/meteorologia";

const DATA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });
const DATA_CURTA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "short" });
const HORA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" });
const mag = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const quando = (h: string) => { const d = new Date(`${h}Z`); return `${DATA.format(d)}, ${HORA.format(d)} UTC`; };
const onde = (s: Sismo) => s.local ?? s.regiao.replace(/\s+/g, " ");
const grau = (v: number) => Math.abs(v).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const coordenadas = (s: Sismo) =>
  s.lat !== null && s.lon !== null ? `${grau(s.lat)}° ${s.lat >= 0 ? "N" : "S"}, ${grau(s.lon)}° ${s.lon < 0 ? "O" : "E"}` : null;
const reduzido = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Sismos({ sismos }: { sismos: Sismo[] }) {
  const [area, setArea] = useState("todas");
  const [sobre, setSobre] = useState<number | null>(null);
  const [fixo, setFixo] = useState<number | null>(null);
  const [voo, setVoo] = useState<PedidoVoo | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const mapas = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(900);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setW(Math.max(300, Math.round(el.clientWidth)));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const lista = useMemo(() => sismos.filter((s) => area === "todas" || s.area === area), [sismos, area]);
  const H = W < 560 ? 240 : 300;
  const M = { e: 34, d: 14, c: 16, b: 28 };
  const t = (h: string) => new Date(`${h}Z`).getTime();
  const t1 = Math.max(...sismos.map((s) => t(s.hora)));
  const t0 = Math.min(...sismos.map((s) => t(s.hora)));
  const maxM = Math.max(4, Math.ceil(Math.max(...sismos.map((s) => s.magnitude))));
  const minM = Math.min(0, Math.floor(Math.min(...sismos.map((s) => s.magnitude))));
  const x = (h: string) => M.e + ((t(h) - t0) / Math.max(t1 - t0, 1)) * (W - M.e - M.d);
  const y = (v: number) => M.c + (1 - (v - minM) / (maxM - minM)) * (H - M.c - M.b);
  const r = (v: number) => 2 + Math.max(0, v) * 1.6;
  // Marcas no eixo do tempo: o primeiro dia de cada semana
  const marcas: number[] = [];
  for (let d = new Date(t0); d.getTime() <= t1; d = new Date(d.getTime() + 86400000)) {
    const meia = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    if (meia >= t0 && new Date(meia).getUTCDay() === 1) marcas.push(meia);
  }
  const ativo = sobre ?? fixo;
  const sel = ativo !== null ? lista[ativo] : null;
  const perto = (e: React.PointerEvent) => {
    const rr = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rr.left) / rr.width) * W;
    const py = ((e.clientY - rr.top) / rr.height) * H;
    let melhor: { i: number; d: number } | null = null;
    lista.forEach((s, i) => {
      const d = Math.hypot(x(s.hora) - px, y(s.magnitude) - py);
      if (!melhor || d < melhor.d) melhor = { i, d };
    });
    return melhor && (melhor as { i: number; d: number }).d < 28 ? (melhor as { i: number; d: number }).i : null;
  };
  const sentidos = lista.flatMap((s, i) => (s.sentido ? [{ s, i }] : []));
  /** Escolher um sismo da lista: acende-se no mapa e no gráfico, e o mapa aproxima-se dele. */
  const verNoMapa = (i: number) => {
    setFixo(i);
    setSobre(null);
    setVoo((v) => ({ i, vez: (v?.vez ?? 0) + 1 }));
    const el = mapas.current;
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ behavior: reduzido() ? "auto" : "smooth", block: "center" });
    }
  };
  const maior = lista.reduce<Sismo | null>((a, s) => (!a || s.magnitude > a.magnitude ? s : a), null);
  const dias = Math.round((t1 - t0) / 86400000);
  return (
    <div className="sm">
      <div className="sm-topo">
        <Seletor
          legenda="Zona"
          opcoes={[{ valor: "todas", rotulo: "Todas" }, { valor: "Continente e Madeira", rotulo: "Continente e Madeira" }, { valor: "Açores", rotulo: "Açores" }]}
          valor={area}
          onMudar={(v) => { setArea(v); setFixo(null); setSobre(null); setVoo(null); }}
        />
        <dl className="sm-numeros">
          <div><dt>Sismos em {dias} dias</dt><dd>{lista.length.toLocaleString("pt-PT", { useGrouping: "always" })}</dd></div>
          <div><dt>Sentidos pela população</dt><dd>{sentidos.length}</dd></div>
          {maior && <div><dt>Maior magnitude</dt><dd>{mag(maior.magnitude)}<small>{onde(maior)}, {DATA_CURTA.format(new Date(`${maior.hora}Z`)).replace(".", "")}</small></dd></div>}
        </dl>
      </div>
      <div className="sm-quadro" aria-live="polite">
        {sel ? (
          <p>
            <b>Magnitude {mag(sel.magnitude)}</b> ({sel.tipo === "L" ? "magnitude local" : sel.tipo ? `magnitude ${sel.tipo}` : "magnitude"}), {onde(sel)}.{" "}
            {quando(sel.hora)}{sel.profundidade !== null ? `, a ${Math.round(sel.profundidade)} km de profundidade` : ""}.
            {coordenadas(sel) && <> Epicentro em {coordenadas(sel)}.</>}
            {sel.sentido && <> Sentido pela população{sel.intensidade ? `, com intensidade máxima ${sel.intensidade} (escala de Mercalli modificada)` : ""}.</>}
          </p>
        ) : <p className="sm-ajuda">Passe o rato ou toque num ponto, no mapa ou no gráfico, para ver o sismo.</p>}
      </div>
      <div ref={mapas} className="sm-mapas-caixa">
        <MapaSismos sismos={lista} area={area} ativo={ativo} onSobre={setSobre} onEscolher={setFixo} voo={voo} />
        <p className="sm-mar-legenda" aria-hidden="true">
          <span>Profundidade do mar</span>
          <span className="sm-mar-escala">
            {["0", "200", "1000", "2000", "3000", "4000 m"].map((t, k) => <span key={t} className={`sm-mar-faixa sm-fundo-${k}`}><small>{t}</small></span>)}
          </span>
        </p>
      </div>
      <div ref={caixa} className="sm-grafico">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Sismos localizados pelo IPMA nos últimos ${dias} dias: ${lista.length}, dos quais ${sentidos.length} sentidos pela população.`}
          onPointerMove={(e) => setSobre(perto(e))}
          onPointerLeave={() => setSobre(null)}
          onPointerDown={(e) => setFixo(perto(e))}
        >
          {Array.from({ length: maxM - minM + 1 }, (_, i) => minM + i).map((v) => (
            <g key={v}>
              <line className="sm-grelha" x1={M.e} x2={W - M.d} y1={y(v)} y2={y(v)} />
              <text className="sm-eixo" x={M.e - 8} y={y(v) + 4} textAnchor="end">{v}</text>
            </g>
          ))}
          {marcas.map((m) => {
            const h = new Date(m).toISOString().slice(0, 19);
            return <text key={m} className="sm-eixo" x={x(h)} y={H - 8} textAnchor="middle">{DATA_CURTA.format(new Date(m)).replace(".", "")}</text>;
          })}
          {lista.map((s, i) => (
            <circle
              key={`${s.hora}-${i}`}
              className={`sm-ponto${s.area === "Açores" ? " acores" : ""}${s.sentido ? " sentido" : ""}${ativo === i ? " ativo" : ""}`}
              cx={x(s.hora)}
              cy={y(s.magnitude)}
              r={r(s.magnitude)}
            />
          ))}
        </svg>
      </div>
      <p className="sm-legenda" aria-hidden="true">
        <span><i className="sm-chave-cont" />Continente e Madeira</span>
        <span><i className="sm-chave-acores" />Açores</span>
        <span><i className="sm-chave-sentido" />Sentido pela população</span>
        <span>O tamanho cresce com a magnitude, que no gráfico está na vertical</span>
      </p>
      {sentidos.length > 0 && (
        <ul className="sm-sentidos">
          {sentidos.map(({ s, i }) => (
            <li key={s.hora}>
              <button type="button" aria-pressed={fixo === i} onClick={() => verNoMapa(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setSobre(i); }} onPointerLeave={() => setSobre(null)}>
                <b>{mag(s.magnitude)}</b>
                <span>{onde(s)}<small>{quando(s.hora)}{s.intensidade ? `, intensidade máxima ${s.intensidade}` : ""}</small></span>
                <span className="sm-ver" aria-hidden="true">
                  <svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 14.5s4.5-4.2 4.5-7.8a4.5 4.5 0 0 0-9 0c0 3.6 4.5 7.8 4.5 7.8Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><circle cx="8" cy="6.7" r="1.6" fill="currentColor" /></svg>
                </span>
                <span className="sr-only">Ver no mapa</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="sm-fonte">Fonte: IPMA, sismos localizados pela rede sísmica. Mapa: Natural Earth (domínio público).</p>
    </div>
  );
}
