"use client";

/**
 * O mapa do tempo: temperatura do ar, do solo e do mar, vento, rajadas, chuva, nuvens, pressão e ondas, de três em três horas (previsão
 * aberta do ECMWF), e as nuvens vistas do satélite (EUMETSAT). O valor aparece junto ao cursor; carregar num ponto abre o tempo desse
 * lugar. Aproxima-se com os botões, com Ctrl e a roda, ou com dois dedos.
 */
import type { EstacoesMapa } from "@/lib/estacoes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CAMADAS, deOnde, type IdCamada, legenda } from "./camadas";
import { type Campo, type Indice, lerCampo, lerDesenho, lerIndice } from "./dados";
import { type Estacao, LIMITES, Motor, QUADROS } from "./motor";
import "./mapa.css";

const FUSO = "Europe/Lisbon";
const fHora = new Intl.DateTimeFormat("pt-PT", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
const fDia = new Intl.DateTimeFormat("pt-PT", { timeZone: FUSO, weekday: "long", day: "numeric" });
const fDiaCurto = new Intl.DateTimeFormat("pt-PT", { timeZone: FUSO, weekday: "short", day: "numeric" });
const fSo = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });
const MEIA_HORA = 1800e3;
const IMAGENS = 13;

export interface PontoMapa { lat: number; lon: number; nome: string }

function imagemSatelite(t: number) {
  const { oeste, este, sul, norte } = LIMITES;
  return `https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&layers=mtg_fd:rgb_geocolour&styles=&crs=EPSG:4326&bbox=${sul},${oeste},${norte},${este}&width=1500&height=1150&format=image/jpeg&time=${new Date(t).toISOString()}`;
}

export function MapaMeteo({ estacoes, ponto, onPonto, inicial = "ar", baixo = false }: {
  estacoes?: EstacoesMapa | null;
  ponto?: PontoMapa | null;
  onPonto?: (p: PontoMapa) => void;
  inicial?: IdCamada;
  /** Mais baixo, para as páginas em que o mapa não é a peça principal. */
  baixo?: boolean;
}) {
  const [id, setId] = useState<IdCamada>(inicial);
  const [ix, setIx] = useState<Indice | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [hora, setHora] = useState(0);
  const [andar, setAndar] = useState(false);
  const [medido, setMedido] = useState(false);
  const [cheio, setCheio] = useState(false);
  const [limites, setLimites] = useState({ min: true, max: false, perto: false });
  const [satelite, setSatelite] = useState<{ tempos: number[]; k: number } | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLDivElement>(null);
  const fundo = useRef<HTMLCanvasElement>(null), linhas = useRef<HTMLCanvasElement>(null), tracos = useRef<HTMLCanvasElement>(null);
  const balao = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const cursor = useRef<[number, number] | null>(null);
  const camada = CAMADAS.find((c) => c.id === id)!;

  // Só começa quando o mapa se aproxima do ecrã
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    let vivo = true;
    const obs = new IntersectionObserver(([e]) => {
      if (motor.current) motor.current.parado = !e.isIntersecting;
      if (!e.isIntersecting || !vivo || motor.current) return;
      vivo = false;
      Promise.all([lerIndice(), lerDesenho()]).then(([i, d]) => {
        if (!fundo.current || !linhas.current || !tracos.current || !tela.current) return;
        const m = new Motor(i, d, fundo.current, linhas.current, tracos.current);
        motor.current = m;
        const r = tela.current.getBoundingClientRect();
        m.margens = window.matchMedia("(min-width: 800px)").matches ? [150, 6, 60, 118] : [26, 82, 6, 6];
        m.redimensionar(r.width, r.height);
        // Num ecrã ao alto (telemóvel ou tablet) o país inteiro deixava o continente cortado
        m.enquadrar(r.width < 700 || r.width / r.height < 1.3 ? QUADROS.continente : QUADROS.tudo, false);
        m.aoMudar = () => {
          const novo = { min: m.s <= m.minimo * 1.02, max: m.s >= m.maximo * 0.98, perto: m.s > m.base * 1.08 };
          setLimites((a) => (a.min === novo.min && a.max === novo.max && a.perto === novo.perto ? a : novo));
        };
        m.aoMudar();
        const agora = Date.now(), t0 = Date.parse(i.horas[0]);
        const t = Math.min(i.horas.length - 1, Math.max(0, (agora - t0) / 10800e3));
        m.t = t;
        setHora(t); setIx(i);
      }).catch(() => setFalhou(true));
    }, { rootMargin: "300px" });
    obs.observe(el);
    return () => { obs.disconnect(); };
  }, []);
  useEffect(() => () => { motor.current?.fechar(); motor.current = null; }, []);

  useEffect(() => {
    if (!tela.current) return;
    const ro = new ResizeObserver(([e]) => motor.current?.redimensionar(e.contentRect.width, e.contentRect.height));
    ro.observe(tela.current);
    return () => ro.disconnect();
  }, []);

  // O campo da camada escolhida
  useEffect(() => {
    if (!ix) return;
    let vivo = true;
    const m = motor.current!;
    const ler = async () => {
      if (id === "satelite") { m.definir(camada, null, null, null); setPronto(true); return; }
      if (id === "vento") {
        const [u, v] = await Promise.all([lerCampo(ix, "vento_u"), lerCampo(ix, "vento_v")]);
        if (vivo) m.definir(camada, u, u, v);
      } else if (id === "ondas") {
        const [o, d] = await Promise.all([lerCampo(ix, "ondas"), lerCampo(ix, "ondas_dir")]);
        const u = new Float32Array(o.length), v = new Float32Array(o.length);
        for (let i = 0; i < o.length; i++) { const r = (d[i] * Math.PI) / 180, k = 6 + o[i]; u[i] = -Math.sin(r) * k; v[i] = -Math.cos(r) * k; }
        if (vivo) m.definir(camada, o, u, v);
      } else {
        const c: Campo = await lerCampo(ix, camada.campo!);
        if (vivo) m.definir(camada, c, null, null);
      }
      if (vivo) setPronto(true);
    };
    ler().catch(() => { if (vivo) setFalhou(true); });
    return () => { vivo = false; };
  }, [ix, id, camada]);

  // As estações por cima do mapa (só nas grandezas que elas medem)
  const mede = id === "ar" || id === "vento" || id === "chuva";
  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    m.estacoes = medido && mede && estacoes
      ? estacoes.lista.flatMap((e): Estacao[] => { const v = id === "ar" ? e.ar : id === "vento" ? e.vento : e.chuva; return v === null ? [] : [{ nome: e.nome, lat: e.lat, lon: e.lon, v }]; })
      : null;
    m.tocar();
  }, [medido, mede, id, estacoes, ix]);
  useEffect(() => { const m = motor.current; if (m) { m.marca = ponto ? { lat: ponto.lat, lon: ponto.lon } : null; m.tocar(); } }, [ponto, ix]);

  // As imagens do satélite: a mais recente primeiro, e as outras a seguir
  const imagens = useRef(new Map<number, HTMLImageElement>());
  useEffect(() => {
    if (id !== "satelite") return;
    const ult = Math.floor((Date.now() - 40 * 60e3) / MEIA_HORA) * MEIA_HORA;
    const tempos = Array.from({ length: IMAGENS }, (_, i) => ult - (IMAGENS - 1 - i) * MEIA_HORA);
    setSatelite({ tempos, k: IMAGENS - 1 });
    const pedir = (i: number) => {
      if (i < 0) return;
      const t = tempos[i];
      if (imagens.current.has(t)) { pedir(i - 1); return; }
      const im = new Image();
      im.onload = () => { if (motor.current && !motor.current.imagem) motor.current.imagem = im; motor.current?.tocar(); pedir(i - 1); };
      im.onerror = () => pedir(i - 1);
      im.src = imagemSatelite(t);
      imagens.current.set(t, im);
    };
    pedir(IMAGENS - 1);
  }, [id]);
  useEffect(() => {
    if (!satelite || !motor.current) return;
    const im = imagens.current.get(satelite.tempos[satelite.k]);
    if (im?.complete && im.naturalWidth) { motor.current.imagem = im; motor.current.tocar(); }
  }, [satelite]);

  const atualizarBalao = useCallback(() => {
    const el = balao.current, m = motor.current, p = cursor.current;
    if (!el || !m) return;
    const l = p && !m.estacoes ? m.ler(p[0], p[1]) : null;
    let texto: [string, string] | null = null;
    if (l && camada.id !== "satelite") {
      const v = l.v.toFixed(camada.casas).replace(".", ",").replace("-", "−");
      texto = [`${v} ${camada.unidade}${l.dir !== null ? `, ${deOnde(l.dir)}` : ""}`, l.lugar ?? ""];
    } else if (p && m.estacoes) {
      let perto: Estacao | null = null, d = 26;
      for (const e of m.estacoes) { const q = Math.hypot(m.px(e.lon) - p[0], m.py(e.lat) - p[1]); if (q < d) { d = q; perto = e; } }
      if (perto) texto = [`${String(perto.v.toFixed(1)).replace(".", ",").replace("-", "−")} ${camada.unidade}`, perto.nome];
    }
    if (!texto || !p) { el.removeAttribute("data-visivel"); return; }
    el.firstElementChild!.textContent = texto[0]; el.lastElementChild!.textContent = texto[1];
    el.setAttribute("data-visivel", "");
    const w = el.offsetWidth, x = Math.min(m.w - w - 6, Math.max(6, p[0] - w / 2));
    el.style.transform = `translate(${x}px, ${p[1] < 74 ? p[1] + 22 : p[1] - el.offsetHeight - 14}px)`;
  }, [camada]);

  const irPara = useCallback((t: number) => { motor.current?.definirHora(t); setHora(t); atualizarBalao(); }, [atualizarBalao]);

  // A andar: um dia em pouco mais de cinco segundos
  useEffect(() => {
    if (!andar || !ix) return;
    let antes = performance.now(), q = 0;
    if (id === "satelite") {
      const r = window.setInterval(() => setSatelite((s) => (s ? { ...s, k: (s.k + 1) % s.tempos.length } : s)), 420);
      return () => window.clearInterval(r);
    }
    let t = motor.current?.t ?? 0;
    const passo = (a: number) => {
      t += ((a - antes) / 1000) * 1.5; antes = a;
      if (t >= ix.horas.length - 1) t = 0;
      irPara(t);
      q = requestAnimationFrame(passo);
    };
    q = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(q);
  }, [andar, ix, id, irPara]);

  // Rato, dedos e teclado
  const dedos = useRef(new Map<number, [number, number]>());
  const gesto = useRef<{ mexeu: boolean; hist: [number, number, number][]; d: number }>({ mexeu: false, hist: [], d: 0 });
  const local = (e: { clientX: number; clientY: number }): [number, number] => { const r = tela.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const baixar = (e: React.PointerEvent) => {
    if (e.button) return;
    motor.current?.parar();
    dedos.current.set(e.pointerId, local(e));
    gesto.current = { mexeu: dedos.current.size > 1, hist: [[...local(e), performance.now()]], d: distancia() };
    if (e.pointerType === "mouse") tela.current!.setPointerCapture(e.pointerId);
  };
  const distancia = () => { const p = [...dedos.current.values()]; return p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0; };
  const mexer = (e: React.PointerEvent) => {
    const m = motor.current, p = local(e);
    if (!m) return;
    const antes = dedos.current.get(e.pointerId);
    if (!antes) { if (e.pointerType === "mouse") { cursor.current = p; atualizarBalao(); } return; }
    const g = gesto.current;
    if (!g.mexeu && Math.hypot(p[0] - g.hist[0][0], p[1] - g.hist[0][1]) < 5) return;
    if (!g.mexeu) { g.mexeu = true; if (e.pointerType !== "mouse") tela.current!.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, p); return; }
    dedos.current.set(e.pointerId, p);
    cursor.current = null; atualizarBalao();
    if (dedos.current.size > 1) {
      const d = distancia(), c = [...dedos.current.values()], cx = (c[0][0] + c[1][0]) / 2, cy = (c[0][1] + c[1][1]) / 2;
      m.arrastar((p[0] - antes[0]) / 2, (p[1] - antes[1]) / 2);
      if (g.d > 0 && d > 0) m.aproximar(d / g.d, cx, cy);
      g.d = d;
      return;
    }
    m.arrastar(p[0] - antes[0], p[1] - antes[1]);
    g.hist.push([p[0], p[1], performance.now()]);
    if (g.hist.length > 6) g.hist.shift();
  };
  const largar = (e: React.PointerEvent) => {
    const m = motor.current, g = gesto.current, era = dedos.current.delete(e.pointerId);
    if (!m || !era) return;
    if (g.mexeu) {
      const a = g.hist[0], b = g.hist[g.hist.length - 1], dt = b[2] - a[2];
      if (!dedos.current.size && dt > 0 && performance.now() - b[2] < 60) m.largar((b[0] - a[0]) / dt, (b[1] - a[1]) / dt);
      g.d = distancia();
      return;
    }
    const p = local(e);
    cursor.current = p; atualizarBalao();
    if (e.type === "pointerup" && onPonto) {
      const [lat, lon] = m.geo(p[0], p[1]);
      onPonto({ lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000, nome: m.lugarPerto(lat, lon) ?? "" });
    }
  };
  useEffect(() => {
    const el = tela.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey && !document.fullscreenElement) return;
      e.preventDefault();
      const [x, y] = local(e);
      motor.current?.aproximar(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey && Math.abs(e.deltaY) < 40 ? 0.012 : 0.006)), x, y);
      atualizarBalao();
    };
    // Com o mapa afastado, o dedo desce a página; aproximado, arrasta o mapa
    const toque = (e: TouchEvent) => { if (e.touches.length > 1 || limitesRef.current.perto) e.preventDefault(); };
    el.addEventListener("wheel", roda, { passive: false });
    el.addEventListener("touchmove", toque, { passive: false });
    return () => { el.removeEventListener("wheel", roda); el.removeEventListener("touchmove", toque); };
  }, [atualizarBalao]);
  const limitesRef = useRef(limites);
  limitesRef.current = limites;
  const teclas = (e: React.KeyboardEvent) => {
    const m = motor.current;
    if (!m || e.target !== tela.current) return;
    const p = 70, a: Record<string, () => void> = {
      ArrowLeft: () => m.arrastar(p, 0), ArrowRight: () => m.arrastar(-p, 0), ArrowUp: () => m.arrastar(0, p), ArrowDown: () => m.arrastar(0, -p),
      "+": () => m.aproximar(1.6, undefined, undefined, 260), "-": () => m.aproximar(1 / 1.6, undefined, undefined, 260),
    };
    if (a[e.key]) { e.preventDefault(); a[e.key](); }
  };
  useEffect(() => { const f = () => setCheio(document.fullscreenElement === raiz.current); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  const ecraInteiro = () => { if (document.fullscreenElement) document.exitFullscreen(); else raiz.current?.requestFullscreen?.().catch(() => undefined); };

  const dias = useMemo(() => {
    if (!ix) return [];
    const n = ix.horas.length - 1, out: { x: number; nome: string }[] = [];
    let ant = "";
    ix.horas.forEach((h, i) => { const d = fSo.format(new Date(h)); if (d !== ant) { out.push({ x: (i / n) * 100, nome: fDiaCurto.format(new Date(h)).replace(".", "") }); ant = d; } });
    // O primeiro dia só leva nome se couber antes do segundo
    return (out.length > 1 && out[1].x < 17 ? out.slice(1) : out).filter((d) => d.x < 90);
  }, [ix]);
  const instante = ix ? (id === "satelite" && satelite ? satelite.tempos[satelite.k] : Date.parse(ix.horas[0]) + hora * 10800e3) : null;
  const mostrado = instante === null ? null : new Date(id === "satelite" ? instante : Math.round(instante / 900e3) * 900e3);
  const leg = camada.escala.length ? legenda(camada) : null;
  const n = ix ? ix.horas.length - 1 : 1;

  return (
    <div className="mm" ref={raiz} data-pronto={pronto || undefined} data-falhou={falhou || undefined} data-cheio={cheio || undefined} data-baixo={baixo || undefined} data-camada={id} data-sem-movimento>
      <div ref={tela} className="mm-tela" data-perto={limites.perto || undefined} tabIndex={0} role="application" aria-label={`Mapa do tempo: ${camada.nome}. ${camada.explica} Setas para mover, mais e menos para aproximar.`}
        onPointerDown={baixar} onPointerMove={mexer} onPointerUp={largar} onPointerCancel={largar} onKeyDown={teclas}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") { cursor.current = null; atualizarBalao(); } }}
        onDoubleClick={(e) => { const [x, y] = local(e); motor.current?.aproximar(2, x, y, 320); }}>
        <canvas ref={fundo} aria-hidden="true" /><canvas ref={tracos} aria-hidden="true" /><canvas ref={linhas} aria-hidden="true" />
        <div ref={balao} className="mm-balao" role="status"><b /><span /></div>
      </div>
      {!pronto && <p className="mm-espera" role="status">{falhou ? "Não foi possível carregar o mapa do tempo. As estações, a previsão e os avisos estão mais abaixo." : "A abrir o mapa do tempo"}</p>}

      <div className="mm-camadas" role="radiogroup" aria-label="O que o mapa mostra">
        {CAMADAS.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={c.id === id} onClick={() => { setId(c.id); if (c.id === "satelite" || id === "satelite") setAndar(false); }}>
            <IconeCamada id={c.id} /><span>{c.nome}</span>
          </button>
        ))}
      </div>

      <div className="mm-lado">
        <div role="group" aria-label="Aproximar">
          <button type="button" aria-label="Aproximar" disabled={limites.max} onClick={() => motor.current?.aproximar(1.8, undefined, undefined, 340)}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 2.5v11M2.5 8h11" /></svg></button>
          <button type="button" aria-label="Afastar" disabled={limites.min} onClick={() => motor.current?.aproximar(1 / 1.8, undefined, undefined, 340)}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2.5 8h11" /></svg></button>
          <button type="button" className="mm-inteiro" aria-label={cheio ? "Sair do ecrã inteiro" : "Ecrã inteiro"} onClick={ecraInteiro}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d={cheio ? "M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" : "M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4"} /></svg></button>
        </div>
      </div>
      <div className="mm-topo">
      <div className="mm-regioes" role="group" aria-label="Ir para">
        {([["tudo", "Portugal"], ["continente", "Continente"], ["madeira", "Madeira"], ["acores", "Açores"]] as const).map(([q, nome]) => <button key={q} type="button" onClick={() => motor.current?.enquadrar(QUADROS[q])}>{nome}</button>)}
      </div>
        {mede && estacoes && (
          <button type="button" className="mm-medido" aria-pressed={medido} onClick={() => setMedido((a) => !a)}>
            Medido nas estações às {fHora.format(new Date(estacoes.hora)).replace(":00", "h")}
          </button>
        )}
        <p className="mm-explica">{camada.explica}</p>
      </div>

      <div className="mm-painel">
        <p className="mm-quando">{mostrado ? <><b>{fHora.format(mostrado)}</b> {fDia.format(mostrado)}</> : " "}</p>
        <div className="mm-tempo">
          <button type="button" className="mm-andar" aria-label={andar ? "Parar" : "Animar o mapa"} onClick={() => setAndar((a) => !a)}>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">{andar ? <path d="M6 4h3v12H6zM11 4h3v12h-3z" /> : <path d="M6 3.5v13l11-6.500z" />}</svg>
          </button>
          {id === "satelite" && satelite ? (
            <div className="mm-regua">
              <input type="range" min={0} max={satelite.tempos.length - 1} step={1} value={satelite.k} aria-label="Hora da imagem" aria-valuetext={mostrado ? `${fHora.format(mostrado)}, ${fDia.format(mostrado)}` : undefined}
                style={{ "--p": `${(satelite.k / (satelite.tempos.length - 1)) * 100}%` } as React.CSSProperties} onChange={(e) => { setAndar(false); setSatelite({ ...satelite, k: Number(e.target.value) }); }} />
              <div className="mm-dias" aria-hidden="true">{satelite.tempos.map((t, i) => (i % 4 === 0 ? <span key={t} style={{ left: `${(i / (satelite.tempos.length - 1)) * 100}%` }}>{fHora.format(new Date(t))}</span> : null))}</div>
            </div>
          ) : (
            <div className="mm-regua">
              <input type="range" min={0} max={n} step={0.02} value={hora} disabled={!ix} aria-label="Hora do mapa" aria-valuetext={mostrado ? `${fHora.format(mostrado)}, ${fDia.format(mostrado)}` : undefined}
                style={{ "--p": `${(hora / n) * 100}%` } as React.CSSProperties}
                onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 / 3 : e.key === "ArrowLeft" ? -1 / 3 : 0; if (d) { e.preventDefault(); irPara(Math.min(n, Math.max(0, hora + d))); } }}
                onChange={(e) => { setAndar(false); irPara(Number(e.target.value)); }} />
              <div className="mm-dias" aria-hidden="true">{dias.map((d, i) => <span key={d.x} className="mm-dia" style={{ left: `${d.x}%`, width: `${(dias[i + 1]?.x ?? 100) - d.x}%` }}><b>{d.nome}</b><i>{d.nome.split(",")[0]}</i></span>)}</div>
            </div>
          )}
        </div>
        {leg && (
          <div className="mm-legenda" aria-hidden="true">
            <i style={{ background: leg.fundo }} />
            <div>{leg.marcas.map((x) => <span key={x.v} style={{ left: `${x.x * 100}%` }}>{String(x.v).replace(".", ",").replace("-", "−")}</span>)}</div>
            <small>{camada.unidade}</small>
          </div>
        )}
      </div>
      <p className="mm-fonte">{id === "satelite" ? <>Imagem: <a href="https://view.eumetsat.int/" rel="noopener">EUMETSAT</a></> : <>Previsão: <a href="https://www.ecmwf.int/en/forecasts/datasets/open-data" rel="noopener">ECMWF</a>, CC BY 4.0{ix ? `, corrida das ${fHora.format(new Date(ix.corrida)).replace(":00", "h")}` : ""}</>}</p>
    </div>
  );
}

function IconeCamada({ id }: { id: IdCamada }) {
  const d: Record<IdCamada, React.ReactNode> = {
    ar: <><path d="M10 11.500V4a2 2 0 0 1 4 0v7.500a4.500 4.500 0 1 1-4 0z" /><path d="M12 8v8" /></>,
    terra: <><path d="M2.500 19h19M5 19l5-8 3.500 5 2-3L19.500 19" /></>,
    mar: <><path d="M2.500 9c2 0 2-1.600 4.700-1.600S9.900 9 12 9s2-1.600 4.800-1.600S19.500 9 21.500 9M2.500 14c2 0 2-1.600 4.700-1.600S9.900 14 12 14s2-1.600 4.800-1.600 2.700 1.600 4.700 1.600M2.500 19c2 0 2-1.600 4.700-1.600S9.900 19 12 19s2-1.600 4.800-1.600 2.700 1.600 4.700 1.600" /></>,
    vento: <><path d="M3 9h11a2.700 2.700 0 1 0-2.500-3.700M3 13h15.500a2.700 2.700 0 1 1-2.500 3.700M3 17h7" /></>,
    rajada: <><path d="M4 6h9M2.500 10h13.500M6 14h13M3.500 18h8" /><path d="M16 7l3.500 3-3.500 3" /></>,
    chuva: <><path d="M7 14.500h10a4 4 0 0 0 .3-8A6 6 0 0 0 6 7.800 3.500 3.500 0 0 0 7 14.500zM8.500 17.500 7.500 20M12.500 17.500l-1 2.500M16.500 17.500l-1 2.500" /></>,
    nuvens: <path d="M6.500 18h10.500a4.500 4.500 0 0 0 .4-9A6.500 6.500 0 0 0 5 10.300 4 4 0 0 0 6.500 18z" />,
    pressao: <><circle cx="12" cy="12" r="3" /><path d="M12 5.500c5 0 7.500 2.600 7.500 6.500S16 18.500 12 18.500 4.500 16 4.500 12 7 5.500 12 5.500M12 2.500c3 0 5.500.6 7.500 2.300M4.500 19.200c2 1.700 4.500 2.300 7.500 2.300" /></>,
    ondas: <path d="M2.500 18.500c5 0 4.500-11 11-11 4 0 6 2.800 6 5.200 0 2-1.500 3.300-3.200 3.300-1.600 0-2.600-1.100-2.600-2.400M2.500 21h19" />,
    satelite: <><path d="m9 9 6 6M10.500 7.500l6 6-3 3-6-6zM5 5l3.500 3.500M3 9l4-6M15.500 15.500 19 19M17 21l4-6" /></>,
  };
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d[id]}</svg>;
}
