"use client";

/**
 * Aproximar e afastar um mapa desenhado em SVG. Botões + e −, Ctrl (ou ⌘) com a roda do rato, beliscar no trackpad
 * e no ecrã tátil, duplo clique ou dois toques para aproximar, e arrastar quando o mapa está aproximado (com
 * inércia). Sem modificador, a roda continua a descer a página e aparece um aviso a explicar como aproximar.
 *
 * Só se mexe no viewBox (sem voltar a desenhar o React). Três variáveis CSS acompanham a aproximação: --zoom-k (quanto
 * está aproximado), --zoom-p (os pontos crescem menos do que o mapa, para os que estão juntos se separarem) e --zoom-t
 * (nomes e caixas ficam do mesmo tamanho no ecrã). Os nomes dos lugares (por exemplo, os concelhos) aparecem à
 * medida que há espaço para eles.
 */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

/** x, y, largura e altura no desenho. */
export type Caixa = readonly [number, number, number, number];

/** Nome de um lugar: posição, espaço à volta (raio, nas unidades do desenho) e se aparece antes dos outros. */
export interface Lugar { nome: string; x: number; y: number; r: number; principal?: boolean }

interface Vista { x: number; y: number; w: number; h: number }

const EXPOENTE_PONTOS = 0.65; // no ecrã, um ponto cresce k^0,35 quando o mapa cresce k
const DEGRAU = 0.12; // durante um gesto, o tamanho dos pontos muda aos degraus de log(k)
const PASSO_BOTAO = 1.8;
const LETRA_LUGAR = 10.5; // píxeis
const LETRA_PRINCIPAL = 11.5;

const ContextoZoom = createContext<(() => Vista & { k: number }) | null>(null);

/** A vista atual do mapa (para quem desenha dicas por cima e precisa de saber o que está à vista). */
export function useVistaMapa() {
  return useContext(ContextoZoom);
}

const limitarNum = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const r3 = (v: number) => Math.round(v * 1000) / 1000;

function lerCaixa(v: Caixa | string): Vista {
  const [x, y, w, h] = typeof v === "string" ? v.trim().split(/[\s,]+/).map(Number) : v;
  return { x, y, w, h };
}

export function MapaZoom({
  vista,
  foco = null,
  max = 8,
  maxFoco = 5,
  lugares,
  classeCaixa,
  porCima,
  children,
  ...svg
}: {
  vista: Caixa | string;
  /** Caixa a enquadrar; ao mudar, o mapa vai até lá (null volta ao mapa todo). */
  foco?: Caixa | null;
  max?: number;
  /** Aproximação máxima ao enquadrar uma caixa pequena (um ponto, um concelho pequeno). */
  maxFoco?: number;
  lugares?: Lugar[];
  classeCaixa?: string;
  /** O que se desenha por cima dos nomes dos lugares. */
  porCima?: React.ReactNode;
  children: React.ReactNode;
} & Omit<React.SVGProps<SVGSVGElement>, "viewBox" | "ref" | "children">) {
  const chaveVista = typeof vista === "string" ? vista : vista.join(" ");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const base = useMemo(() => lerCaixa(vista), [chaveVista]);
  const caixa = useRef<HTMLDivElement>(null);
  const desenho = useRef<SVGSVGElement>(null);
  const atual = useRef<Vista>({ ...base });
  const animacao = useRef(0);
  const [estado, setEstado] = useState({ zoom: false, max: false });
  const estadoRef = useRef(estado);
  const [ppu, setPpu] = useState(1);
  const [aviso, setAviso] = useState({ texto: "", visivel: false });
  const avisos = useRef(0);
  const relogioAviso = useRef<number | null>(null);

  const reduzido = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /*
   * Mudar uma variável CSS no desenho todo obriga o navegador a rever o estilo de todos os pontos (milhares, no mapa
   * dos combustíveis): demasiado para cada imagem de um gesto. Por isso, durante o gesto, os pontos só mudam de
   * tamanho aos degraus (de 12 em 12 %, nem se nota) e acertam quando o mapa para. Os nomes, que são poucos, têm
   * as variáveis no seu grupo e acompanham cada imagem.
   */
  const grupoNomes = useRef<SVGGElement | null>(null);
  const kRaiz = useRef(1);
  const relogioAssentar = useRef<number | null>(null);
  const pintarRaiz = useCallback((k: number, exato: boolean) => {
    const s = desenho.current;
    if (!s) return;
    const kq = exato ? k : Math.exp(Math.round(Math.log(k) / DEGRAU) * DEGRAU);
    if (Math.abs(kq / kRaiz.current - 1) < 0.002) return;
    kRaiz.current = kq;
    s.style.setProperty("--zoom-p", (kq ** -EXPOENTE_PONTOS).toFixed(4));
    s.style.setProperty("--zoom-t", (1 / kq).toFixed(4));
  }, []);
  const kNomes = useRef(0);
  const pintarNomes = useCallback((k: number, sempre = false) => {
    const g = grupoNomes.current;
    if (!g || (!sempre && Math.abs(k / kNomes.current - 1) < 0.0005)) return; // a arrastar, o k não muda
    kNomes.current = k;
    g.style.setProperty("--zoom-k", k.toFixed(4));
    g.style.setProperty("--zoom-t", (1 / k).toFixed(4));
  }, []);

  const refNomes = useCallback((g: SVGGElement | null) => {
    grupoNomes.current = g;
    if (g) pintarNomes(base.w / atual.current.w, true);
  }, [base, pintarNomes]);

  const aplicar = useCallback((v: Vista) => {
    atual.current = v;
    const s = desenho.current;
    if (!s) return;
    s.setAttribute("viewBox", `${r3(v.x)} ${r3(v.y)} ${r3(v.w)} ${r3(v.h)}`);
    const k = base.w / v.w;
    pintarNomes(k);
    pintarRaiz(k, false);
    if (relogioAssentar.current) window.clearTimeout(relogioAssentar.current);
    relogioAssentar.current = window.setTimeout(() => { relogioAssentar.current = null; pintarRaiz(base.w / atual.current.w, true); }, 140);
    const novo = { zoom: k > 1.01, max: k >= max * 0.99 };
    const e = estadoRef.current;
    if (novo.zoom !== e.zoom || novo.max !== e.max) {
      estadoRef.current = novo;
      setEstado(novo);
    }
  }, [base, max, pintarNomes, pintarRaiz]);

  /** Mantém a vista dentro do desenho e entre o mapa todo e a aproximação máxima. */
  const limitar = useCallback((v: Vista): Vista => {
    const w = limitarNum(v.w, base.w / max, base.w);
    const h = (w * base.h) / base.w;
    const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    return {
      x: limitarNum(cx - w / 2, base.x, base.x + base.w - w),
      y: limitarNum(cy - h / 2, base.y, base.y + base.h - h),
      w,
      h,
    };
  }, [base, max]);

  /** Aproximar f vezes à volta do ponto (px, py) do desenho, que fica no mesmo sítio do ecrã. */
  const zoomEm = useCallback((f: number, px: number, py: number, v: Vista = atual.current): Vista => {
    const w = limitarNum(v.w / f, base.w / max, base.w);
    const g = w / v.w;
    return limitar({ x: px - (px - v.x) * g, y: py - (py - v.y) * g, w, h: v.h * g });
  }, [base, max, limitar]);

  const paraDesenho = useCallback((cx: number, cy: number) => {
    const s = desenho.current;
    const m = s?.getScreenCTM();
    if (!s || !m) return null;
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }, []);
  const pxPorUnidade = () => desenho.current?.getScreenCTM()?.a || 1;

  const animarPara = useCallback((alvo: Vista, ms = 340) => {
    cancelAnimationFrame(animacao.current);
    const v0 = { ...atual.current };
    if (reduzido() || ms <= 0) { aplicar(alvo); return; }
    const c0 = { x: v0.x + v0.w / 2, y: v0.y + v0.h / 2 }, c1 = { x: alvo.x + alvo.w / 2, y: alvo.y + alvo.h / 2 };
    const t0 = performance.now();
    const passo = (t: number) => {
      const u = Math.min(1, (t - t0) / ms), e = 1 - (1 - u) ** 3;
      const w = Math.exp(Math.log(v0.w) + (Math.log(alvo.w) - Math.log(v0.w)) * e);
      const h = (w * base.h) / base.w;
      const cx = c0.x + (c1.x - c0.x) * e, cy = c0.y + (c1.y - c0.y) * e;
      aplicar(u < 1 ? { x: cx - w / 2, y: cy - h / 2, w, h } : alvo);
      if (u < 1) animacao.current = requestAnimationFrame(passo);
    };
    animacao.current = requestAnimationFrame(passo);
  }, [aplicar, base]);

  /** Aproximar com animação, com o ponto (px, py) parado no ecrã durante todo o movimento. */
  const animarZoom = useCallback((f: number, px: number, py: number, ms = 300) => {
    cancelAnimationFrame(animacao.current);
    const v0 = { ...atual.current };
    const alvo = zoomEm(f, px, py, v0);
    if (reduzido()) { aplicar(alvo); return; }
    const t0 = performance.now();
    const passo = (t: number) => {
      const u = Math.min(1, (t - t0) / ms), e = 1 - (1 - u) ** 3;
      const w = Math.exp(Math.log(v0.w) + (Math.log(alvo.w) - Math.log(v0.w)) * e);
      const g = w / v0.w;
      aplicar(u < 1 ? limitar({ x: px - (px - v0.x) * g, y: py - (py - v0.y) * g, w, h: v0.h * g }) : alvo);
      if (u < 1) animacao.current = requestAnimationFrame(passo);
    };
    animacao.current = requestAnimationFrame(passo);
  }, [aplicar, limitar, zoomEm]);

  const zoomCentro = useCallback((f: number) => {
    const v = atual.current;
    animarZoom(f, v.x + v.w / 2, v.y + v.h / 2);
  }, [animarZoom]);
  const verTudo = useCallback(() => animarPara({ ...base }, 420), [animarPara, base]);

  // Vista nova (outro enquadramento): volta ao mapa todo
  useLayoutEffect(() => {
    cancelAnimationFrame(animacao.current);
    aplicar({ ...base });
  }, [base, aplicar]);

  // Tamanho no ecrã: para os nomes saberem quanto ocupam
  useEffect(() => {
    const s = desenho.current;
    if (!s) return;
    const medir = () => {
      const r = s.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const v = Math.min(r.width / base.w, r.height / base.h);
      s.style.setProperty("--zoom-ppu", v.toFixed(4));
      setPpu((antes) => (Math.abs(antes - v) > 0.02 ? v : antes));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(s);
    return () => ro.disconnect();
  }, [base]);

  // Enquadrar a caixa pedida (um concelho, os pontos perto de quem vê)
  const chaveFoco = foco ? foco.map((v) => v.toFixed(2)).join(" ") : "";
  const primeiroFoco = useRef(true);
  useEffect(() => {
    const primeiro = primeiroFoco.current;
    primeiroFoco.current = false;
    if (!foco) { if (!primeiro) verTudo(); return; }
    const [x, y, w0, h0] = foco;
    const aspeto = base.w / base.h;
    const w = Math.max(w0 * 1.35, h0 * 1.35 * aspeto, base.w / Math.min(max, maxFoco));
    animarPara(limitar({ x: x + w0 / 2 - w / 2, y: y + h0 / 2 - w / aspeto / 2, w, h: w / aspeto }), primeiro ? 0 : 560);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveFoco]);

  const avisar = useCallback(() => {
    if (avisos.current >= 3 && !relogioAviso.current) return;
    if (!relogioAviso.current) avisos.current++;
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    setAviso({ texto: mac ? "Para aproximar o mapa, use ⌘ com a roda do rato ou afaste dois dedos no trackpad" : "Para aproximar o mapa, use Ctrl com a roda do rato", visivel: true });
    if (relogioAviso.current) window.clearTimeout(relogioAviso.current);
    relogioAviso.current = window.setTimeout(() => { setAviso((a) => ({ ...a, visivel: false })); relogioAviso.current = null; }, 1600);
  }, []);
  useEffect(() => () => {
    if (relogioAviso.current) window.clearTimeout(relogioAviso.current);
    if (relogioAssentar.current) window.clearTimeout(relogioAssentar.current);
    cancelAnimationFrame(animacao.current);
  }, []);

  // --- Gestos ---------------------------------------------------------------------------------------------------
  useEffect(() => {
    const s = desenho.current;
    if (!s) return;
    const dedos = new Map<number, { x: number; y: number }>();
    let inicio: { x: number; y: number; t: number; id: number; tipo: string } | null = null;
    let arrastou = false;
    let capturado: number | null = null;
    let pinca: { d: number; mx: number; my: number } | null = null;
    let historico: { x: number; y: number; t: number }[] = [];
    let ultimoToque = { t: 0, x: 0, y: 0 };
    let inercia = 0;
    let engolirClique = false;
    let gesto: { v0: Vista; p: { x: number; y: number } } | null = null;

    const parar = () => { cancelAnimationFrame(animacao.current); cancelAnimationFrame(inercia); inercia = 0; };
    const distancia = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    const largar = () => {
      if (capturado !== null) { try { s.releasePointerCapture(capturado); } catch { /* já largado */ } capturado = null; }
      caixa.current?.removeAttribute("data-arrastar");
    };

    const abaixo = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      parar();
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (dedos.size === 1) {
        inicio = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, tipo: e.pointerType };
        arrastou = false;
        historico = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
      } else if (dedos.size === 2) {
        const [a, b] = [...dedos.values()];
        pinca = { d: Math.max(1, distancia(a, b)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        arrastou = true;
      }
    };

    const mexer = (e: PointerEvent) => {
      const dedo = dedos.get(e.pointerId);
      if (!dedo) return;
      const antes = { x: dedo.x, y: dedo.y };
      dedo.x = e.clientX;
      dedo.y = e.clientY;
      if (dedos.size >= 2 && pinca) {
        const [a, b] = [...dedos.values()];
        const d = Math.max(1, distancia(a, b)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const P = paraDesenho(pinca.mx, pinca.my), Q = paraDesenho(mx, my);
        if (P && Q) {
          // O ponto que estava debaixo dos dedos continua debaixo dos dedos, com a nova distância entre eles
          const v = atual.current;
          const w = limitarNum((v.w * pinca.d) / d, base.w / max, base.w);
          const g = w / v.w;
          aplicar(limitar({ x: Q.x - (Q.x - v.x) * g + (P.x - Q.x), y: Q.y - (Q.y - v.y) * g + (P.y - Q.y), w, h: v.h * g }));
        }
        pinca = { d, mx, my };
        return;
      }
      if (!inicio || e.pointerId !== inicio.id) return;
      if (!arrastou) {
        if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < (e.pointerType === "mouse" ? 4 : 8)) return;
        if (!estadoRef.current.zoom) { inicio = null; return; } // com o mapa todo à vista, não há para onde arrastar
        arrastou = true;
        try { s.setPointerCapture(e.pointerId); capturado = e.pointerId; } catch { /* sem captura */ }
        caixa.current?.setAttribute("data-arrastar", "");
      }
      const k = pxPorUnidade();
      const v = atual.current;
      aplicar(limitar({ ...v, x: v.x - (e.clientX - antes.x) / k, y: v.y - (e.clientY - antes.y) / k }));
      const t = performance.now();
      historico.push({ x: e.clientX, y: e.clientY, t });
      historico = historico.filter((h) => t - h.t < 100);
    };

    const acima = (e: PointerEvent) => {
      const dedo = dedos.get(e.pointerId);
      if (!dedo) return;
      dedos.delete(e.pointerId);
      if (capturado === e.pointerId) largar();
      if (dedos.size === 1) {
        // Fim do beliscar: o dedo que fica continua a arrastar, sem saltos
        pinca = null;
        const [[id, p]] = [...dedos.entries()];
        inicio = { x: p.x, y: p.y, t: performance.now(), id, tipo: e.pointerType };
        arrastou = true;
        historico = [];
        return;
      }
      if (dedos.size > 0) return;
      pinca = null;
      largar();
      const agora = performance.now();
      if (arrastou) {
        engolirClique = true;
        window.setTimeout(() => { engolirClique = false; }, 0);
        // Inércia: o mapa continua com a velocidade do dedo e trava devagar
        const a = historico[0], b = historico[historico.length - 1];
        if (e.type === "pointerup" && a && b && b !== a && agora - b.t < 80 && !reduzido()) {
          const dt = Math.max(16, b.t - a.t);
          let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
          if (Math.hypot(vx, vy) > 0.3) {
            let t0 = performance.now();
            const passo = (t: number) => {
              const d = Math.min(32, t - t0);
              t0 = t;
              const k = pxPorUnidade(), v = atual.current;
              aplicar(limitar({ ...v, x: v.x - (vx * d) / k, y: v.y - (vy * d) / k }));
              const f = Math.pow(0.9955, d);
              vx *= f;
              vy *= f;
              inercia = Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(passo) : 0;
            };
            inercia = requestAnimationFrame(passo);
          }
        }
      } else if (e.type === "pointerup" && inicio && inicio.tipo !== "mouse" && agora - inicio.t < 300) {
        // Dois toques seguidos no mesmo sítio: aproximar
        if (agora - ultimoToque.t < 320 && Math.hypot(dedo.x - ultimoToque.x, dedo.y - ultimoToque.y) < 30) {
          ultimoToque = { t: 0, x: 0, y: 0 };
          const p = paraDesenho(dedo.x, dedo.y);
          if (p) animarZoom(2, p.x, p.y);
        } else ultimoToque = { t: agora, x: dedo.x, y: dedo.y };
      }
      inicio = null;
      arrastou = false;
    };

    // Depois de arrastar, o clique que o navegador ainda manda não escolhe nada
    const clique = (e: MouseEvent) => { if (engolirClique) { e.stopPropagation(); e.preventDefault(); } };

    const duplo = (e: MouseEvent) => {
      const p = paraDesenho(e.clientX, e.clientY);
      if (!p) return;
      e.preventDefault();
      animarZoom(e.shiftKey ? 1 / 2 : 2, p.x, p.y);
    };

    const roda = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) { avisar(); return; }
      e.preventDefault();
      parar();
      const dy = limitarNum(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), -50, 50);
      const p = paraDesenho(e.clientX, e.clientY);
      if (p) aplicar(zoomEm(Math.exp(-dy * 0.01), p.x, p.y));
    };

    // Ecrã tátil: com dois dedos o gesto é do mapa e não da página (com um dedo e o mapa aproximado, o CSS já
    // impede a página de se mexer; cancelar o toque aqui impediria o clique num ponto)
    const toque = (e: TouchEvent) => {
      if (e.cancelable && e.touches.length >= 2) e.preventDefault();
    };

    // Safari no Mac: beliscar no trackpad chega como «gesture»
    type Gesto = UIEvent & { scale: number; clientX: number; clientY: number };
    const gestoInicio = (ev: Event) => {
      ev.preventDefault();
      if (dedos.size >= 2) return;
      const e = ev as Gesto;
      parar();
      const p = paraDesenho(e.clientX, e.clientY);
      gesto = p ? { v0: { ...atual.current }, p } : null;
    };
    const gestoMudar = (ev: Event) => {
      ev.preventDefault();
      const e = ev as Gesto;
      if (!gesto || dedos.size >= 2 || !e.scale) return;
      aplicar(zoomEm(e.scale, gesto.p.x, gesto.p.y, gesto.v0));
    };
    const gestoFim = (ev: Event) => { ev.preventDefault(); gesto = null; };

    s.addEventListener("pointerdown", abaixo);
    s.addEventListener("pointermove", mexer);
    s.addEventListener("pointerup", acima);
    s.addEventListener("pointercancel", acima);
    s.addEventListener("click", clique, true);
    s.addEventListener("dblclick", duplo);
    s.addEventListener("wheel", roda, { passive: false });
    s.addEventListener("touchstart", toque, { passive: false });
    s.addEventListener("touchmove", toque, { passive: false });
    s.addEventListener("gesturestart", gestoInicio);
    s.addEventListener("gesturechange", gestoMudar);
    s.addEventListener("gestureend", gestoFim);
    return () => {
      parar();
      largar();
      s.removeEventListener("pointerdown", abaixo);
      s.removeEventListener("pointermove", mexer);
      s.removeEventListener("pointerup", acima);
      s.removeEventListener("pointercancel", acima);
      s.removeEventListener("click", clique, true);
      s.removeEventListener("dblclick", duplo);
      s.removeEventListener("wheel", roda);
      s.removeEventListener("touchstart", toque);
      s.removeEventListener("touchmove", toque);
      s.removeEventListener("gesturestart", gestoInicio);
      s.removeEventListener("gesturechange", gestoMudar);
      s.removeEventListener("gestureend", gestoFim);
    };
  }, [aplicar, limitar, zoomEm, animarZoom, paraDesenho, avisar, base, max]);

  const teclas = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input, textarea, select")) return;
    const v = atual.current;
    const mover = (fx: number, fy: number) => animarPara(limitar({ ...v, x: v.x + v.w * fx, y: v.y + v.h * fy }), 220);
    if (e.key === "+" || e.key === "=") zoomCentro(PASSO_BOTAO);
    else if (e.key === "-" || e.key === "_") zoomCentro(1 / PASSO_BOTAO);
    else if (e.key === "0") verTudo();
    else if (estadoRef.current.zoom && e.key === "ArrowLeft") mover(-0.2, 0);
    else if (estadoRef.current.zoom && e.key === "ArrowRight") mover(0.2, 0);
    else if (estadoRef.current.zoom && e.key === "ArrowUp") mover(0, -0.2);
    else if (estadoRef.current.zoom && e.key === "ArrowDown") mover(0, 0.2);
    else return;
    e.preventDefault();
  };

  const lerVista = useCallback(() => ({ ...atual.current, k: base.w / atual.current.w }), [base]);

  // Os nomes: cada um aparece quando o espaço à volta (no ecrã) chega para ele
  const nomes = useMemo(() => {
    if (!lugares?.length) return null;
    return lugares.map((l) => {
      const letra = l.principal ? LETRA_PRINCIPAL : LETRA_LUGAR;
      const largura = l.nome.length * letra * 0.55;
      const espaco = Math.max(0.1, 2 * l.r * ppu);
      const kmin = Math.max(l.principal ? 1.5 : 2, (largura * 0.85) / espaco);
      return { ...l, kmin: Math.round(kmin * 100) / 100 };
    }).filter((l) => l.kmin <= max);
  }, [lugares, ppu, max]);

  return (
    <ContextoZoom.Provider value={lerVista}>
      <div ref={caixa} className={`mapa-zoom${classeCaixa ? ` ${classeCaixa}` : ""}`} data-zoom={estado.zoom || undefined} onKeyDown={teclas}>
        <svg ref={desenho} viewBox={`${base.x} ${base.y} ${base.w} ${base.h}`} {...svg} className={`mapa-zoom-svg${svg.className ? ` ${svg.className}` : ""}`}>
          {children}
          {nomes && (
            <g className="mapa-zoom-lugares" aria-hidden="true"
              ref={refNomes}>
              {nomes.map((l) => (
                <g key={`${l.nome}-${l.x}`} transform={`translate(${l.x} ${l.y})`} className="mapa-zoom-lugar" data-principal={l.principal || undefined}
                  style={{ "--zoom-kmin": l.kmin } as React.CSSProperties}>
                  <text className="mapa-zoom-fixo">{l.nome}</text>
                </g>
              ))}
            </g>
          )}
          {porCima}
        </svg>
        <div className="mapa-zoom-botoes" role="group" aria-label="Aproximar ou afastar o mapa">
          {estado.zoom && (
            <button type="button" className="mapa-zoom-tudo" onClick={verTudo} aria-label="Ver o mapa todo" title="Ver o mapa todo">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
            </button>
          )}
          <button type="button" onClick={() => zoomCentro(PASSO_BOTAO)} disabled={estado.max} aria-label="Aproximar" title="Aproximar">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2.5v11M2.5 8h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
          <button type="button" onClick={() => zoomCentro(1 / PASSO_BOTAO)} disabled={!estado.zoom} aria-label="Afastar" title="Afastar">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2.5 8h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>
        <p className="mapa-zoom-aviso" data-visivel={aviso.visivel || undefined} aria-hidden="true">{aviso.texto}</p>
      </div>
    </ContextoZoom.Provider>
  );
}
