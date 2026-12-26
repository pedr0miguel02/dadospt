"use client";

/**
 * Até onde se chega de transportes a partir de um ponto, no tempo que se quiser: a mancha cresce pelas linhas, do amarelo (perto) ao azul
 * (longe). O ponto arrasta-se no mapa, ou escolhe-se pelo nome, pela localização ou à sorte; a mancha volta a fazer-se logo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { numero } from "@/lib/formato";
import { METROS_POR_UNIDADE } from "@/lib/transportesTipos";

import { Campo } from "./Campo";
import { deGraus, nomeDoPonto, type DadosRegiao, type Lugar } from "./dadosRegiao";
import { chegadas, raioAPe, type Chegadas, type Grafo, type Ponto } from "./planeador";

import "@/app/historias/historias.css";

type PontoComNome = Ponto & { nome: string };
const MAX = 60, CORES = { terra: "#15397f", costa: "#2a55ab", linhas: "rgb(255 255 255 / 0.07)", longe: "#1f6cf5", meio: "#8db6fa", perto: "#ffc72e", fio: "#ffffff" };

/** Os troços de autocarro e de metro para desenhar; os que têm mais de um quilómetro seguem o traçado da linha, em vez de irem a direito. */
function fios(r: Chegadas, g: Grafo, d: DadosRegiao): Float32Array {
  const s: number[] = [], a = r.trocos, longe = 1000 / METROS_POR_UNIDADE;
  for (let k = 0, i = 0; k < a.length; k += 6, i++) {
    const p = r.via[i]; if (p < 0) continue;
    const [x0, y0, t0, x1, y1, t1] = a.subarray(k, k + 6);
    if (Math.hypot(x1 - x0, y1 - y0) > longe) {
      let melhor = longe / 2, fio: Float32Array | null = null, de = 0, ate = 0;
      for (const l of d.redes[g.pRede[p]].porId.get(g.pLinha[p])?.pontos ?? []) { let da = Infinity, db = Infinity, ia = 0, ib = 0; for (let j = 0; j < l.length; j += 2) { const qa = Math.hypot(l[j] - x0, l[j + 1] - y0), qb = Math.hypot(l[j] - x1, l[j + 1] - y1); if (qa < da) { da = qa; ia = j; } if (qb < db) { db = qb; ib = j; } } if (da + db < melhor && ia !== ib) { melhor = da + db; fio = l; de = ia; ate = ib; } }
      if (fio) { const passo = de < ate ? 2 : -2, n = Math.abs(ate - de) / 2; for (let j = 0; j < n; j++) { const q = de + j * passo; s.push(fio[q], fio[q + 1], t0 + ((t1 - t0) * j) / n, fio[q + passo], fio[q + passo + 1], t0 + ((t1 - t0) * (j + 1)) / n); } continue; }
    }
    s.push(x0, y0, t0, x1, y1, t1);
  }
  return Float32Array.from(s);
}

export function Alcance({ dados, erro, preparar, sugerir, pedirNomes, aoIr }: {
  dados: DadosRegiao | null; erro: boolean; preparar: (d: DadosRegiao) => Promise<Grafo>; sugerir: (t: string) => Lugar[]; pedirNomes: () => void; aoIr: (de: PontoComNome, para: PontoComNome) => void;
}) {
  const [grafo, setGrafo] = useState<Grafo | null>(null), [origem, setOrigem] = useState<PontoComNome | null>(null), [texto, setTexto] = useState(""), [tempo, setTempo] = useState(30), [aviso, setAviso] = useState(""), [falhou, setFalhou] = useState(false);
  const caixa = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), alfinete = useRef<HTMLButtonElement>(null), estado = useRef({ mostra: 0, alvo: 30, s: 0, x: 0, y: 0, w: 0, h: 0, arrasta: false, pedido: 0, ultimo: 0 }), origemRef = useRef<PontoComNome | null>(null), cheg = useRef<Chegadas | null>(null), acorda = useRef<() => void>(() => {}), visto = useRef(false);

  // As redes só se pedem quando o mapa está perto de aparecer
  useEffect(() => {
    setGrafo(null); setOrigem(null); origemRef.current = null; cheg.current = null; estado.current.s = 0; setTexto(""); setFalhou(false);
    const el = caixa.current; if (!dados || !el) return;
    let vivo = true;
    const o = new IntersectionObserver((e) => { if (!e[0].isIntersecting) return; o.disconnect(); preparar(dados).then((g) => { if (vivo) setGrafo(g); }).catch(() => { if (vivo) setFalhou(true); }); }, { rootMargin: "300px" });
    o.observe(el);
    return () => { vivo = false; o.disconnect(); };
  }, [dados, preparar]);

  const partir = useCallback((p: PontoComNome, doRato = false) => { origemRef.current = p; setOrigem(p); setTexto(p.nome); setAviso(""); if (!doRato) estado.current.mostra = 0; }, []);
  const famosos = useMemo(() => (dados ? [...dados.conhecidos].sort((a, b) => b.links - a.links).slice(0, 26) : []), [dados]);
  const sorte = useCallback(() => { const l = famosos.filter((c) => c.nome !== origemRef.current?.nome); if (l.length) partir(l[Math.floor(Math.random() * l.length)]); }, [famosos, partir]);
  useEffect(() => { if (grafo && !origemRef.current) sorte(); }, [grafo, sorte]);

  const res = useMemo(() => (grafo && origem ? chegadas(grafo, origem, MAX) : null), [grafo, origem]);
  const lugares = useMemo(() => (res && dados && origem ? dados.conhecidos.map((c) => ({ c, min: res.ate(c.x, c.y) })).filter((x) => x.min <= MAX && x.c.nome !== origem.nome).sort((a, b) => b.c.links - a.c.links) : []), [res, dados, origem]);
  const conta = useMemo(() => {
    if (!res || !grafo || !origem || !dados) return null;
    const metro = dados.redes.map((r) => r.modo === "metro"), estacoes = new Set<string>(); let paragens = 0, longe = -1, d = 0;
    for (let i = 0; i < grafo.n; i++) { if (res.t[i] > tempo) continue; const r = grafo.rede[i]; if (metro[r]) estacoes.add(dados.redes[r].nomes?.[grafo.local[i]] ?? String(i)); else paragens++; const q = (grafo.X[i] - origem.x) ** 2 + (grafo.Y[i] - origem.y) ** 2; if (q > d) { d = q; longe = i; } }
    return { paragens, estacoes: estacoes.size, longe: longe < 0 ? null : { nome: dados.redes[grafo.rede[longe]].onde?.(grafo.local[longe]) || dados.redes[grafo.rede[longe]].nomes?.[grafo.local[longe]] || "", km: (Math.sqrt(d) * METROS_POR_UNIDADE) / 1000 } };
  }, [res, grafo, origem, dados, tempo]);

  // O desenho
  useEffect(() => {
    const cv = tela.current, cx = caixa.current; if (!cv || !cx || !dados) return;
    const ctx = cv.getContext("2d")!, e = estado.current, parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches; cheg.current = res; e.alvo = tempo; const traco = res && grafo ? fios(res, grafo, dados) : new Float32Array(0);
    if (parado) e.mostra = tempo;
    const fontes = getComputedStyle(cx).fontFamily;
    const alvoCamara = () => {
      const o = origemRef.current, g = grafo; let x0 = dados.x0, y0 = dados.y0, x1 = dados.x1, y1 = dados.y1;
      if (o && g && cheg.current) { const r0 = raioAPe(e.alvo, true); x0 = o.x - r0; x1 = o.x + r0; y0 = o.y - r0; y1 = o.y + r0; const { t } = cheg.current; for (let i = 0; i < g.n; i++) if (t[i] <= e.alvo) { x0 = Math.min(x0, g.X[i]); x1 = Math.max(x1, g.X[i]); y0 = Math.min(y0, g.Y[i]); y1 = Math.max(y1, g.Y[i]); } }
      const m = 34, s = Math.min((e.w - 2 * m) / Math.max(1, x1 - x0), (e.h - 2 * m - 20) / Math.max(1, y1 - y0)); return { s, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    };
    const passo = (agora: number) => {
      const dt = Math.min(48, agora - (e.ultimo || agora - 16)) / 1000; e.ultimo = agora;
      const c = alvoCamara(); let mexe = false;
      if (!e.s || parado) { e.s = c.s; e.x = c.x; e.y = c.y; }
      else if (!e.arrasta) { const k = 1 - Math.exp(-dt * 4.2), ls = Math.log(c.s / e.s); e.s *= Math.exp(ls * k); e.x += (c.x - e.x) * k; e.y += (c.y - e.y) * k; if (Math.abs(ls) > 0.002 || Math.hypot(c.x - e.x, c.y - e.y) * e.s > 0.4) mexe = true; }
      if (e.mostra !== e.alvo && cheg.current) { const falta = e.alvo - e.mostra, v = Math.max(Math.abs(falta) * 2.6, 9) * dt; e.mostra = Math.abs(falta) <= v || e.arrasta ? e.alvo : e.mostra + Math.sign(falta) * v; mexe = true; }
      pinta();
      if (mexe) e.pedido = requestAnimationFrame(passo); else { e.pedido = 0; e.ultimo = 0; }
    };
    const pinta = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1), { w, h, s } = e, mundo = () => ctx.setTransform(s * dpr, 0, 0, s * dpr, (w / 2 - e.x * s) * dpr, (h / 2 - e.y * s) * dpr);
      const o = origemRef.current, r = cheg.current, g = grafo, T = e.mostra;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); mundo();
      ctx.fillStyle = CORES.terra; ctx.fill(dados.terra);
      const x0 = e.x - w / 2 / s, x1 = e.x + w / 2 / s, y0 = e.y - h / 2 / s, y1 = e.y + h / 2 / s;
      if (o && r && g && T > 0.2) {
        // A mancha: à volta de cada paragem, o que ainda se anda a pé com os minutos que sobram; só em terra
        ctx.globalCompositeOperation = "source-atop";
        for (const [f, cor] of [[1, CORES.longe], [0.667, CORES.meio], [0.334, CORES.perto]] as const) {
          const lim = T * f; ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(o.x, o.y, raioAPe(lim, true), 0, 7); ctx.fill();
          for (let i = 0; i < g.n; i++) { if (r.t[i] >= lim) continue; const x = g.X[i], y = g.Y[i], q = raioAPe(lim - r.t[i]); if (x + q < x0 || x - q > x1 || y + q < y0 || y - q > y1) continue; ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fill(); }
        }
        ctx.globalCompositeOperation = "source-over";
      }
      ctx.lineWidth = 1 / s; ctx.strokeStyle = CORES.costa; ctx.stroke(dados.limites);
      ctx.strokeStyle = CORES.linhas; ctx.lineWidth = 1.1 / s; for (const rede of dados.redes) for (const d of rede.desenhos) if (d.caminho && d.x1 > x0 && d.x0 < x1 && d.y1 > y0 && d.y0 < y1) ctx.stroke(d.caminho);
      if (r && T > 0.2) {
        // Os caminhos, a crescerem com o tempo
        ctx.strokeStyle = CORES.fio; ctx.lineCap = "round"; ctx.lineWidth = Math.min(2, 1 + s * 1.5) / s; ctx.beginPath(); const a = traco;
        for (let k = 0; k < a.length; k += 6) { if (a[k + 2] >= T) continue; const f = Math.min(1, (T - a[k + 2]) / Math.max(0.01, a[k + 5] - a[k + 2])); ctx.moveTo(a[k], a[k + 1]); ctx.lineTo(a[k] + (a[k + 3] - a[k]) * f, a[k + 1] + (a[k + 4] - a[k + 1]) * f); }
        ctx.globalAlpha = 0.75; ctx.stroke(); ctx.globalAlpha = 1;
      }
      // Os nomes: os locais de interesse a que se chega, sem se taparem
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const px = (x: number, y: number): [number, number] => [(x - e.x) * s + w / 2, (y - e.y) * s + h / 2], ocupado: [number, number, number, number][] = [];
      if (o) { const [a, b] = px(o.x, o.y); ocupado.push([a - 24, b - 52, a + 24, b + 10]); if (alfinete.current && !e.arrasta) alfinete.current.style.transform = `translate(${a}px, ${b}px)`; }
      const cabe = (q: [number, number, number, number]) => q[0] > 6 && q[2] < w - 6 && q[1] > 6 && q[3] < h - 6 && ocupado.every((k) => q[2] < k[0] || q[0] > k[2] || q[3] < k[1] || q[1] > k[3]);
      ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      const escreve = (nome: string, x: number, y: number, ponto: boolean) => {
        const tam = ponto ? 13 : 14; ctx.font = `${ponto ? 620 : 600} ${tam}px ${fontes}`; const l = ctx.measureText(nome).width, [a, b] = px(x, y);
        for (const lado of ponto ? [1, -1] : [0]) { const q: [number, number, number, number] = ponto ? (lado > 0 ? [a - 5, b - 10, a + 11 + l, b + 10] : [a - 11 - l, b - 10, a + 5, b + 10]) : [a - l / 2 - 4, b - 11, a + l / 2 + 4, b + 11]; if (!cabe(q)) continue; ocupado.push(q); ctx.textAlign = ponto ? (lado > 0 ? "left" : "right") : "center"; const xt = ponto ? a + lado * 9 : a; ctx.strokeStyle = "rgb(8 22 58 / 0.82)"; ctx.lineWidth = 4; ctx.strokeText(nome, xt, b); ctx.fillStyle = ponto ? "#fff" : "#c3d3f5"; ctx.fillText(nome, xt, b); if (ponto) { ctx.beginPath(); ctx.arc(a, b, 4, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = "#0b2257"; ctx.stroke(); } return true; }
        return false;
      };
      let postos = 0; const maximo = w < 480 ? 7 : 15;
      for (const { c, min } of lugares) { if (postos >= maximo) break; if (min <= T && escreve(c.nome, c.x, c.y, true)) postos++; }
      for (const m of dados.municipios) escreve(m.nome, m.x, m.y, false);
    };
    acorda.current = () => { if (!e.pedido && e.w) { e.ultimo = 0; e.pedido = requestAnimationFrame(passo); } };
    const ro = new ResizeObserver(() => { const b = cx.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); if (!b.width) return; const mudou = Math.abs(b.width - e.w) > 1 || Math.abs(b.height - e.h) > 1; if (mudou) e.s = 0; e.w = b.width; e.h = b.height; if (cv.width !== Math.round(b.width * dpr) || cv.height !== Math.round(b.height * dpr)) { cv.width = Math.round(b.width * dpr); cv.height = Math.round(b.height * dpr); } acorda.current(); });
    ro.observe(cx);
    // A mancha só começa a crescer quando se vê
    const io = new IntersectionObserver((x) => { if (x[0].isIntersecting && !visto.current && cheg.current) { visto.current = true; e.mostra = 0; acorda.current(); } }, { threshold: 0.4 }); io.observe(cx);
    acorda.current();
    return () => { cancelAnimationFrame(e.pedido); e.pedido = 0; ro.disconnect(); io.disconnect(); acorda.current = () => {}; };
  }, [dados, grafo, res, tempo, lugares]);

  const noMapa = (ev: { clientX: number; clientY: number }): Ponto | null => { const e = estado.current, b = caixa.current?.getBoundingClientRect(); return b && e.s ? { x: (ev.clientX - b.left - e.w / 2) / e.s + e.x, y: (ev.clientY - b.top - e.h / 2) / e.s + e.y } : null; };
  const largar = (p: Ponto) => { if (dados) partir({ ...p, nome: nomeDoPonto(dados, p.x, p.y) }, true); };
  const moverPor = (dx: number, dy: number) => { const o = origemRef.current; if (o) largar({ x: o.x + dx, y: o.y + dy }); };
  const localizar = () => {
    if (!dados || !navigator.geolocation) { setAviso("Este navegador não indica a localização."); return; }
    setAviso("A obter a localização…");
    navigator.geolocation.getCurrentPosition((pos) => { const p = deGraus(dados, pos.coords.longitude, pos.coords.latitude); if (p) partir({ ...p, nome: "A minha localização" }); else setAviso("A sua localização fica fora deste mapa."); }, () => setAviso("Não foi possível obter a localização."), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  };
  const dentro = lugares.filter((l) => l.min <= tempo), pronto = !!conta && !!origem;

  return (
    <section className="tr-alcance" data-fundo="marinho" aria-labelledby="tr-alcance-t">
      <div className="tr-alcance-texto">
        <h2 id="tr-alcance-t">Área acessível em<Info sobre="o cálculo"><Ler>O marcador é o ponto de partida. A amarelo está a área acessível em 10 minutos e, a azul cada vez mais escuro, a acessível em mais tempo. Arraste o marcador ou mude os minutos.</Ler>O cálculo inclui o percurso a pé até à paragem, a espera média (metade do intervalo entre viagens de cada percurso, em 16 horas de serviço), a viagem, até dois transbordos e o percurso a pé final. Os tempos de viagem e o número de viagens são os dos planos publicados pelos operadores, num dia útil; a pé, é considerada a distância em linha reta mais 25 %, a 4,7 km/h. O resultado é aproximado, porque depende dos horários e do trânsito.{dados?.regiao === "lisboa" ? " Não inclui a Carris (os autocarros e os elétricos da cidade de Lisboa), os comboios nem os barcos. Por isso, em Lisboa, a área acessível é maior do que a apresentada." : " Não inclui os comboios nem outras empresas de autocarros."}</Info> <strong>{tempo} minutos</strong></h2>
        <label className="tr-alcance-tempo" data-sem-imagem><span>10 min</span><input type="range" min={10} max={MAX} step={5} value={tempo} aria-label="Minutos" aria-valuetext={`${tempo} minutos`} onChange={(e) => setTempo(Number(e.target.value))} /><span>60 min</span></label>
        <div className="tr-alcance-de">
          <Campo qual="origem" dica="Ponto de partida" valor={texto} aoMudar={setTexto} aoEscolher={(l) => partir({ x: l.x, y: l.y, nome: l.nome })} sugerir={sugerir} aoFoco={pedirNomes} />
          <div data-sem-imagem><button type="button" onClick={localizar}>Localização atual</button><button type="button" onClick={sorte} disabled={!grafo}>Outro local</button></div>
          {aviso && <p role="status">{aviso}</p>}
        </div>
        <dl data-pronto={pronto ? "" : undefined}>
          <div><dd>{conta ? <Rolo texto={numero(conta.paragens, 0)} sempre /> : " "}</dd><dt>paragens de autocarro</dt></div>
          <div><dd>{conta ? <Rolo texto={numero(conta.estacoes, 0)} sempre /> : " "}</dd><dt>estações de metro</dt></div>
          <div><dd>{conta ? <Rolo texto={numero(dentro.length, 0)} sempre /> : " "}</dd><dt>locais de interesse</dt></div>
          <div><dd>{conta?.longe ? <Rolo texto={`${numero(conta.longe.km, 1)} km`} sempre /> : " "}</dd><dt>{conta?.longe ? `até à paragem mais longe (${conta.longe.nome})` : "a paragem mais longe"}</dt></div>
        </dl>
        {pronto && dentro.length > 0 && <ul aria-label="Locais acessíveis" data-sem-imagem>{dentro.slice(0, 9).map(({ c, min }) => <li key={`${c.nome}${c.x}`}><button type="button" onClick={() => aoIr(origem, { x: c.x, y: c.y, nome: c.nome })} title="Ver o percurso">{c.nome}<small>{numero(Math.max(1, min), 0)} min</small></button></li>)}</ul>}
      </div>
      <div className="tr-alcance-mapa" ref={caixa} onClick={(e) => { if ((e.target as HTMLElement).tagName !== "CANVAS") return; const p = noMapa(e); if (p && grafo && dados) partir({ ...p, nome: nomeDoPonto(dados, p.x, p.y) }); }}>
        <canvas ref={tela} role="img" aria-label={conta && origem ? `A partir de ${origem.nome}, em ${tempo} minutos: ${numero(conta.paragens, 0)} paragens e ${numero(conta.estacoes, 0)} estações` : "Mapa"} />
        {(erro || falhou) && <p className="tr-erro">Não foi possível carregar o mapa. Tente novamente dentro de alguns minutos.</p>}
        <button ref={alfinete} type="button" className="tr-alfinete" data-visivel={origem ? "" : undefined} aria-label={`Ponto de partida: ${origem?.nome ?? ""}. Use as setas para o mover.`}
          onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); estado.current.arrasta = true; }}
          onPointerMove={(e) => { if (!estado.current.arrasta) return; const p = noMapa(e), b = caixa.current!.getBoundingClientRect(); if (!p) return; e.currentTarget.style.transform = `translate(${e.clientX - b.left}px, ${e.clientY - b.top}px)`; origemRef.current = { ...p, nome: origemRef.current?.nome ?? "" }; largar(p); }}
          onPointerUp={() => { estado.current.arrasta = false; acorda.current(); }} onPointerCancel={() => { estado.current.arrasta = false; acorda.current(); }}
          onKeyDown={(e) => { const d = { ArrowUp: [0, -18], ArrowDown: [0, 18], ArrowLeft: [-18, 0], ArrowRight: [18, 0] }[e.key]; if (d) { e.preventDefault(); moverPor(d[0], d[1]); } }}>
          <svg width="44" height="54" viewBox="0 0 44 54" aria-hidden="true"><path d="M22 52C22 52 41 34.5 41 20.5A19 19 0 0 0 3 20.5C3 34.5 22 52 22 52Z" /><circle cx="22" cy="20.5" r="7.5" /></svg>
        </button>
        <p className="tr-alcance-legenda"><span><i style={{ background: CORES.perto }} />até {Math.round(tempo / 3)} min</span><span><i style={{ background: CORES.meio }} />{Math.round((tempo * 2) / 3)} min</span><span><i style={{ background: CORES.longe }} />{tempo} min</span></p>
      </div>
      <p className="tr-alcance-dica">Arraste o marcador ou toque no mapa para mudar o ponto de partida.</p>
    </section>
  );
}
