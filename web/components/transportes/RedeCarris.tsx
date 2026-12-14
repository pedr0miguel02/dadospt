"use client";

/**
 * A rede da Carris Metropolitana num mapa: as paragens como uma constelação e o traçado de todas as linhas por cima,
 * com as cores da Carris Metropolitana. Ao abrir, as linhas desenham-se; uma linha procurada (ou escolhida nas listas)
 * fica sozinha, com as suas paragens; tocar numa paragem mostra as linhas que lá param.
 *
 * Desenho em canvas (13 000 paragens e 1 400 traçados); os números e as listas ficam em HTML.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { numero } from "@/lib/formato";
import { corInsignia, corSite, descodificar, type LinhaCarris, type MapaCarris, type ResumoCarris, type TracadosCarris } from "@/lib/transportesTipos";

const ZOOM_MAX = 40;
const ABERTURA = 1600; // ms para as linhas se desenharem ao abrir

interface Vista { s: number; tx: number; ty: number }
type Escolha = { tipo: "linha"; id: string } | { tipo: "paragem"; i: number } | null;

const pt = (a: string, b: string) => a.localeCompare(b, "pt-PT", { numeric: true });

export function RedeCarris({ resumo, dia, diaCurto }: { resumo: ResumoCarris; dia: string; diaCurto: string }) {
  const [mapa, setMapa] = useState<MapaCarris | null>(null);
  const [tracados, setTracados] = useState<TracadosCarris | null>(null);
  const [erro, setErro] = useState(false);
  const [nomes, setNomes] = useState<string[] | null>(null);
  const [procura, setProcura] = useState("");
  const [escolha, setEscolha] = useState<Escolha>(null);
  const [, setVersao] = useState(0);

  const canvas = useRef<HTMLCanvasElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const vista = useRef<Vista>({ s: 1, tx: 0, ty: 0 });
  const ajuste = useRef<Vista>({ s: 1, tx: 0, ty: 0 });
  const tamanho = useRef({ w: 0, h: 0, dpr: 1 });
  const camada = useRef<{ chave: string; c: HTMLCanvasElement } | null>(null);
  const escolhaRef = useRef<Escolha>(null);
  const inicio = useRef<number | null>(null);
  const pedido = useRef(0);
  const reduzido = useRef(false);
  escolhaRef.current = escolha;

  // --- Os dados (pedidos quando a página abre) ------------------------------------------------
  useEffect(() => {
    let vivo = true;
    reduzido.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    Promise.all([
      fetch("/dados/transportes/carris.json").then((r) => (r.ok ? r.json() : null)),
      fetch("/dados/transportes/carris-tracados.json").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([m, t]: [MapaCarris | null, TracadosCarris | null]) => {
        if (!vivo) return;
        if (!m || !t) { setErro(true); return; }
        setMapa(m); setTracados(t);
      })
      .catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, []);

  const base = useMemo(() => {
    if (!mapa || !tracados) return null;
    const [lon0, lat0, lon1, lat1] = mapa.caixa;
    const cosf = Math.cos((((lat0 + lat1) / 2) * Math.PI) / 180);
    const n = mapa.m.length;
    const xs = new Float32Array(n), ys = new Float32Array(n);
    for (let i = 0; i < n; i++) { xs[i] = mapa.xy[2 * i] * cosf; ys[i] = mapa.xy[2 * i + 1]; }
    const linhas = new Map<string, LinhaCarris>(mapa.linhas.map((l) => [l[0], l]));
    // Traçados em coordenadas do mapa; as linhas compridas por baixo, as curtas por cima
    const desenhos: { id: string; cor: string; pontos: Float32Array[]; x0: number; y0: number; x1: number; y1: number }[] = [];
    const linhasDaParagem: string[][] = Array.from({ length: n }, () => []);
    for (const [id, { t, p }] of Object.entries(tracados.linhas)) {
      const l = linhas.get(id);
      if (!l) continue;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const pontos = t.map((cod) => {
        const pts = descodificar(cod), a = new Float32Array(pts.length * 2);
        pts.forEach(([x, y], k) => {
          const X = x * cosf, Y = y;
          a[2 * k] = X; a[2 * k + 1] = Y;
          x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y);
        });
        return a;
      });
      for (const i of p) linhasDaParagem[i]?.push(id);
      desenhos.push({ id, cor: corSite(l[2]), pontos, x0, y0, x1, y1 });
    }
    desenhos.sort((a, b) => (linhas.get(b.id)![3] - linhas.get(a.id)![3]));
    for (const l of linhasDaParagem) l.sort(pt);
    const porId = new Map(desenhos.map((d) => [d.id, d]));
    // Centro e limites de cada município (para o nome no mapa e para aproximar)
    const mun = mapa.municipios.map(([codigo, nome, total]) => ({ codigo, nome, total, x: 0, y: 0, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }));
    for (let i = 0; i < n; i++) {
      const m = mun[mapa.m[i]];
      m.x += xs[i]; m.y += ys[i];
      m.x0 = Math.min(m.x0, xs[i]); m.y0 = Math.min(m.y0, ys[i]); m.x1 = Math.max(m.x1, xs[i]); m.y1 = Math.max(m.y1, ys[i]);
    }
    for (const m of mun) { m.x /= Math.max(1, m.total); m.y /= Math.max(1, m.total); }
    const largura = (lon1 - lon0) * mapa.passo * cosf, altura = (lat1 - lat0) * mapa.passo;
    return { xs, ys, n, linhas, desenhos, porId, linhasDaParagem, mun, largura, altura };
  }, [mapa, tracados]);

  // --- Desenho (só quando algo muda; nada se mexe sozinho fora da abertura) --------------------
  const desenhar = useCallback(() => {
    cancelAnimationFrame(pedido.current);
    pedido.current = requestAnimationFrame((t) => {
      const c = canvas.current, el = caixa.current;
      if (!c || !el || !base) return;
      const g = c.getContext("2d");
      if (!g) return;
      const { w, h, dpr } = tamanho.current, v = vista.current;
      const cs = getComputedStyle(el);
      const corParagem = cs.getPropertyValue("--tr-paragem").trim() || "#8f98a3";
      const corTexto = cs.getPropertyValue("--tinta-3").trim() || "#56606c";
      const corTinta = cs.getPropertyValue("--tinta").trim() || "#18202b";
      const corFundo = cs.getPropertyValue("--superficie").trim() || "#f8f9f8";
      const zoom = v.s / ajuste.current.s;
      const esc = escolhaRef.current;
      const realce = esc?.tipo === "linha" ? esc.id : null;
      // A abertura: as linhas desenham-se do princípio ao fim
      if (inicio.current === null) inicio.current = reduzido.current ? -ABERTURA : t;
      const progresso = Math.min(1, (t - inicio.current) / ABERTURA);
      const fundoPronto = progresso >= 1;

      const pintarFundo = (alvo: CanvasRenderingContext2D, fracao: number) => {
        alvo.setTransform(dpr, 0, 0, dpr, 0, 0);
        alvo.clearRect(0, 0, w, h);
        const lado = Math.min(2.4, 0.9 + zoom * 0.16);
        alvo.fillStyle = corParagem;
        alvo.globalAlpha = Math.min(0.85, 0.35 + zoom * 0.04);
        for (let i = 0; i < base.n; i++) {
          const x = base.xs[i] * v.s + v.tx, y = base.ys[i] * v.s + v.ty;
          if (x < -2 || y < -2 || x > w + 2 || y > h + 2) continue;
          alvo.fillRect(x - lado / 2, y - lado / 2, lado, lado);
        }
        alvo.lineJoin = "round"; alvo.lineCap = "round";
        alvo.lineWidth = Math.min(2.6, 0.7 + zoom * 0.12);
        alvo.globalAlpha = realce ? 0.22 : Math.min(0.7, 0.32 + zoom * 0.03);
        const e = 1 - (1 - fracao) ** 3;
        for (const d of base.desenhos) {
          if (d.x1 * v.s + v.tx < 0 || d.x0 * v.s + v.tx > w || d.y1 * v.s + v.ty < 0 || d.y0 * v.s + v.ty > h) continue;
          // Com uma linha escolhida, as outras ficam cinzentas, para ela se ver sozinha
          alvo.strokeStyle = realce ? corParagem : d.cor;
          alvo.beginPath();
          for (const a of d.pontos) {
            const fim = Math.max(2, Math.round((a.length / 2) * e));
            alvo.moveTo(a[0] * v.s + v.tx, a[1] * v.s + v.ty);
            for (let k = 1; k < fim; k++) alvo.lineTo(a[2 * k] * v.s + v.tx, a[2 * k + 1] * v.s + v.ty);
          }
          alvo.stroke();
        }
        // Os nomes dos municípios da AML, discretos, no centro das suas paragens
        alvo.globalAlpha = 0.85;
        alvo.font = `650 ${Math.round(Math.min(15, 10 + zoom))}px ${getComputedStyle(document.body).fontFamily}`;
        alvo.textAlign = "center"; alvo.lineWidth = 3; alvo.strokeStyle = corFundo; alvo.fillStyle = corTexto;
        for (const m of base.mun) {
          if (!m.nome || m.total < 50) continue;
          const x = m.x * v.s + v.tx, y = m.y * v.s + v.ty;
          if (x < 0 || y < 0 || x > w || y > h) continue;
          alvo.strokeText(m.nome, x, y); alvo.fillText(m.nome, x, y);
        }
        alvo.globalAlpha = 1;
      };

      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      if (!fundoPronto) {
        pintarFundo(g, progresso);
        desenhar();
        return;
      }
      const chave = `${w}x${h}x${dpr}|${v.s.toFixed(4)}|${v.tx.toFixed(1)}|${v.ty.toFixed(1)}|${corParagem}|${realce ? 1 : 0}`;
      if (camada.current?.chave !== chave) {
        const cc = camada.current?.c ?? document.createElement("canvas");
        cc.width = Math.round(w * dpr); cc.height = Math.round(h * dpr);
        pintarFundo(cc.getContext("2d")!, 1);
        camada.current = { chave, c: cc };
      }
      g.drawImage(camada.current.c, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      // A linha escolhida, por cima de tudo, com as suas paragens
      if (realce) {
        const d = base.porId.get(realce);
        if (d) {
          g.lineJoin = "round"; g.lineCap = "round";
          g.strokeStyle = corFundo; g.lineWidth = Math.min(9, 4 + zoom * 0.5);
          for (const pass of [0, 1]) {
            if (pass === 1) { g.strokeStyle = d.cor; g.lineWidth = Math.min(5.5, 2.4 + zoom * 0.35); }
            g.beginPath();
            for (const a of d.pontos) {
              g.moveTo(a[0] * v.s + v.tx, a[1] * v.s + v.ty);
              for (let k = 1; k < a.length / 2; k++) g.lineTo(a[2 * k] * v.s + v.tx, a[2 * k + 1] * v.s + v.ty);
            }
            g.stroke();
          }
          const r = Math.min(4.5, 2 + zoom * 0.25);
          g.fillStyle = corFundo; g.strokeStyle = d.cor; g.lineWidth = 1.6;
          for (const i of tracados?.linhas[realce]?.p ?? []) {
            const x = base.xs[i] * v.s + v.tx, y = base.ys[i] * v.s + v.ty;
            g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
          }
        }
      }
      if (esc?.tipo === "paragem") {
        const x = base.xs[esc.i] * v.s + v.tx, y = base.ys[esc.i] * v.s + v.ty;
        g.fillStyle = corTinta;
        g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI * 2); g.fill();
        g.strokeStyle = corTinta; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.stroke();
      }
    });
  }, [base, tracados]);

  const ajustar = useCallback(() => {
    const el = caixa.current, c = canvas.current;
    if (!el || !c || !base) return;
    const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const s = Math.min(w / base.largura, h / base.altura) * 0.97;
    const novo = { s, tx: (w - base.largura * s) / 2, ty: (h - base.altura * s) / 2 };
    const antes = ajuste.current, v = vista.current;
    if (tamanho.current.w && antes.s) {
      const f = v.s / antes.s;
      const cx = (tamanho.current.w / 2 - v.tx) / v.s, cy = (tamanho.current.h / 2 - v.ty) / v.s;
      vista.current = { s: novo.s * f, tx: w / 2 - cx * novo.s * f, ty: h / 2 - cy * novo.s * f };
    } else vista.current = novo;
    ajuste.current = novo;
    tamanho.current = { w, h, dpr };
    camada.current = null;
    desenhar();
  }, [base, desenhar]);

  useEffect(() => {
    if (!base) return;
    ajustar();
    const ro = new ResizeObserver(() => ajustar());
    if (caixa.current) ro.observe(caixa.current);
    const mo = new MutationObserver(() => { camada.current = null; desenhar(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { ro.disconnect(); mo.disconnect(); cancelAnimationFrame(pedido.current); };
  }, [base, ajustar, desenhar]);

  useEffect(() => { desenhar(); }, [escolha, desenhar]);

  // --- Mexer no mapa --------------------------------------------------------------------------
  const zoomEm = useCallback((f: number, px: number, py: number) => {
    const v = vista.current, s0 = ajuste.current.s;
    const s = Math.min(s0 * ZOOM_MAX, Math.max(s0, v.s * f));
    const k = s / v.s;
    vista.current = s === s0 ? { ...ajuste.current } : { s, tx: px - (px - v.tx) * k, ty: py - (py - v.ty) * k };
    desenhar();
  }, [desenhar]);

  const enquadrar = useCallback((x0: number, y0: number, x1: number, y1: number) => {
    const { w, h } = tamanho.current, s0 = ajuste.current.s;
    const s = Math.min(s0 * ZOOM_MAX, Math.max(s0, Math.min(w / (x1 - x0 + 60 / s0), h / (y1 - y0 + 60 / s0)) * 0.86));
    vista.current = { s, tx: w / 2 - ((x0 + x1) / 2) * s, ty: h / 2 - ((y0 + y1) / 2) * s };
    desenhar();
  }, [desenhar]);

  const tocar = useCallback((px: number, py: number) => {
    if (!base) return;
    const v = vista.current;
    let melhor = -1, dist = 14 * 14;
    for (let i = 0; i < base.n; i++) {
      const d2 = (base.xs[i] * v.s + v.tx - px) ** 2 + (base.ys[i] * v.s + v.ty - py) ** 2;
      if (d2 < dist) { dist = d2; melhor = i; }
    }
    if (melhor >= 0) { setEscolha({ tipo: "paragem", i: melhor }); return; }
    // Sem paragem perto: a linha mais perto (a menos de 8 px)
    let linha: string | null = null, dl = 8 * 8;
    for (const d of base.desenhos) {
      for (const a of d.pontos) {
        for (let k = 1; k < a.length / 2; k++) {
          const ax = a[2 * k - 2] * v.s + v.tx, ay = a[2 * k - 1] * v.s + v.ty, bx = a[2 * k] * v.s + v.tx, by = a[2 * k + 1] * v.s + v.ty;
          const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
          const u = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
          const d2 = (ax + u * dx - px) ** 2 + (ay + u * dy - py) ** 2;
          if (d2 < dl) { dl = d2; linha = d.id; }
        }
      }
    }
    setEscolha(linha ? { tipo: "linha", id: linha } : null);
    if (linha) setProcura(base.linhas.get(linha)?.[0] ?? "");
    else setProcura("");
  }, [base]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !base) return;
    const dedos = new Map<number, { x: number; y: number }>();
    let comeco: { x: number; y: number; t: number; mexeu: boolean } | null = null;
    let pinca: { d: number; mx: number; my: number } | null = null;
    const pos = (e: PointerEvent) => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const abaixo = (e: PointerEvent) => {
      const p = pos(e);
      dedos.set(e.pointerId, p);
      if (dedos.size === 1) comeco = { ...p, t: performance.now(), mexeu: false };
      if (dedos.size === 2) {
        const [a, b] = [...dedos.values()];
        pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        c.setPointerCapture(e.pointerId);
      }
      if (e.pointerType === "mouse") c.setPointerCapture(e.pointerId);
    };
    const mexer = (e: PointerEvent) => {
      if (!dedos.has(e.pointerId)) return;
      const antes = dedos.get(e.pointerId)!, p = pos(e);
      dedos.set(e.pointerId, p);
      if (dedos.size === 2 && pinca) {
        const [a, b] = [...dedos.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        vista.current = { ...vista.current, tx: vista.current.tx + mx - pinca.mx, ty: vista.current.ty + my - pinca.my };
        zoomEm(d / Math.max(1, pinca.d), mx, my);
        pinca = { d, mx, my };
        if (comeco) comeco.mexeu = true;
        return;
      }
      // Com um dedo, a página continua a deslizar na vertical (touch-action: pan-y); o rato arrasta o mapa
      if (e.pointerType !== "touch" || Math.abs(p.x - antes.x) > Math.abs(p.y - antes.y)) {
        vista.current = { ...vista.current, tx: vista.current.tx + p.x - antes.x, ty: vista.current.ty + (e.pointerType === "touch" ? 0 : p.y - antes.y) };
        desenhar();
      }
      if (comeco && Math.hypot(p.x - comeco.x, p.y - comeco.y) > 6) comeco.mexeu = true;
    };
    const acima = (e: PointerEvent) => {
      const p = dedos.get(e.pointerId);
      dedos.delete(e.pointerId);
      if (dedos.size < 2) pinca = null;
      if (e.type === "pointerup" && dedos.size === 0 && comeco && p && !comeco.mexeu && performance.now() - comeco.t < 500) tocar(p.x, p.y);
      if (dedos.size === 0) comeco = null;
    };
    const roda = (e: WheelEvent) => { e.preventDefault(); zoomEm(Math.exp(-e.deltaY * 0.0022), e.offsetX, e.offsetY); };
    const duplo = (e: MouseEvent) => zoomEm(2, e.offsetX, e.offsetY);
    c.addEventListener("pointerdown", abaixo);
    c.addEventListener("pointermove", mexer);
    c.addEventListener("pointerup", acima);
    c.addEventListener("pointercancel", acima);
    c.addEventListener("wheel", roda, { passive: false });
    c.addEventListener("dblclick", duplo);
    return () => {
      c.removeEventListener("pointerdown", abaixo);
      c.removeEventListener("pointermove", mexer);
      c.removeEventListener("pointerup", acima);
      c.removeEventListener("pointercancel", acima);
      c.removeEventListener("wheel", roda);
      c.removeEventListener("dblclick", duplo);
    };
  }, [base, zoomEm, tocar, desenhar]);

  const teclas = (e: React.KeyboardEvent) => {
    const { w, h } = tamanho.current;
    const mover = (dx: number, dy: number) => { vista.current = { ...vista.current, tx: vista.current.tx + dx, ty: vista.current.ty + dy }; desenhar(); };
    if (e.key === "+" || e.key === "=") zoomEm(1.5, w / 2, h / 2);
    else if (e.key === "-") zoomEm(1 / 1.5, w / 2, h / 2);
    else if (e.key === "ArrowLeft") mover(60, 0);
    else if (e.key === "ArrowRight") mover(-60, 0);
    else if (e.key === "ArrowUp") mover(0, 60);
    else if (e.key === "ArrowDown") mover(0, -60);
    else if (e.key === "0") { vista.current = { ...ajuste.current }; desenhar(); }
    else if (e.key === "Escape") { setEscolha(null); setProcura(""); }
    else return;
    e.preventDefault();
  };
  const zoomBotao = (f: number) => { const { w, h } = tamanho.current; if (f === 0) { vista.current = { ...ajuste.current }; desenhar(); } else zoomEm(f, w / 2, h / 2); };

  const verMapa = () => caixa.current?.scrollIntoView({ behavior: reduzido.current ? "auto" : "smooth", block: "center" });
  const escolherLinha = useCallback((id: string, rolar = false) => {
    setEscolha({ tipo: "linha", id });
    setProcura(base?.linhas.get(id)?.[0] ?? id);
    const d = base?.porId.get(id);
    if (d) enquadrar(d.x0, d.y0, d.x1, d.y1);
    if (rolar) verMapa();
  }, [base, enquadrar]);
  const escolherParagem = (i: number) => {
    if (!base) return;
    setEscolha({ tipo: "paragem", i });
    const x = base.xs[i], y = base.ys[i], r = 160;
    enquadrar(x - r, y - r, x + r, y + r);
    verMapa();
  };
  const escolherMunicipio = (i: number) => {
    if (!base) return;
    const m = base.mun[i];
    if (!m || !isFinite(m.x0)) return;
    setEscolha(null); setProcura("");
    enquadrar(m.x0, m.y0, m.x1, m.y1);
    verMapa();
  };

  // A linha escrita na procura
  const procurada = useMemo(() => {
    const q = procura.trim();
    if (!q || !mapa) return null;
    return mapa.linhas.find((l) => l[0] === q) ?? null;
  }, [procura, mapa]);
  useEffect(() => {
    if (!base) return;
    if (procurada && !(escolha?.tipo === "linha" && escolha.id === procurada[0])) escolherLinha(procurada[0]);
    if (!procura.trim() && escolha?.tipo === "linha") setEscolha(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [procurada, procura, base]);

  useEffect(() => {
    if (escolha?.tipo !== "paragem" || nomes) return;
    fetch("/dados/transportes/carris-paragens.json").then((r) => (r.ok ? r.json() : null)).then((j: { nomes: string[] } | null) => { if (j?.nomes) setNomes(j.nomes); setVersao((x) => x + 1); }).catch(() => {});
  }, [escolha, nomes]);

  const linhaEscolhida = escolha?.tipo === "linha" ? base?.linhas.get(escolha.id) ?? null : null;
  const municipiosDaLinha = useMemo(() => {
    if (!linhaEscolhida || !tracados || !mapa) return [];
    const nomesM = new Set<string>();
    for (const i of tracados.linhas[linhaEscolhida[0]]?.p ?? []) { const n = mapa.municipios[mapa.m[i]]?.[1]; if (n) nomesM.add(n); }
    return [...nomesM].sort(pt);
  }, [linhaEscolhida, tracados, mapa]);
  const paragemEscolhida = escolha?.tipo === "paragem" ? escolha.i : null;

  const cores = useMemo(() => new Map([...resumo.maisViagens, ...resumo.maisCompridas].map((l) => [l[0], l[2]])), [resumo]);
  const insignia = (id: string) => <b className="tr-insignia" style={{ background: corInsignia(base?.linhas.get(id)?.[2] ?? cores.get(id) ?? "#6b7684") }}>{id}</b>;

  return (
    <div className="tr">
      <section className="tr-agora" aria-label="A rede em números">
        <dl className="tr-contas">
          <div><dt>Linhas</dt><dd>{numero(resumo.linhas, 0)}</dd></div>
          <div><dt>Paragens</dt><dd>{numero(resumo.paragens, 0)}</dd></div>
          <div><dt>Municípios</dt><dd>{numero(resumo.municipios, 0)}</dd></div>
          <div><dt>Viagens marcadas {dia}</dt><dd>{numero(resumo.viagens, 0)}</dd></div>
        </dl>
      </section>

      <section className="tr-mapa-seccao" aria-labelledby="tr-mapa-t">
        <div className="tr-mapa-cabeca">
          <h2 id="tr-mapa-t" className="titulo-seccao">O mapa da rede</h2>
          <label className="tr-procura">
            <span>Linha</span>
            <input type="search" inputMode="numeric" placeholder="Ex.: 1604" value={procura} onChange={(e) => setProcura(e.target.value)} aria-describedby="tr-procura-ajuda" />
          </label>
        </div>
        <p id="tr-procura-ajuda" className="tr-procura-ajuda">
          {procura.trim() && !procurada
            ? "Não há nenhuma linha com esse número."
            : "Escreva o número de uma linha para a ver sozinha, com as suas paragens. Toque numa paragem para ver as linhas que lá param."}
        </p>
        <div
          className="tr-mapa"
          ref={caixa}
          tabIndex={0}
          role="application"
          aria-roledescription="mapa"
          aria-label={`Mapa da rede da Carris Metropolitana: ${numero(resumo.paragens, 0)} paragens e o traçado das ${numero(resumo.linhas, 0)} linhas. Setas para mover, mais e menos para aproximar, zero para ver tudo, Escape para limpar.`}
          onKeyDown={teclas}
        >
          <canvas ref={canvas} className="tr-canvas" />
          {!base && !erro && <div className="tr-a-carregar" aria-hidden="true" />}
          {erro && <p className="tr-erro">Não foi possível abrir o mapa. Recarregue a página para tentar de novo.</p>}
          <div className="tr-zoom">
            <button type="button" onClick={() => zoomBotao(1.6)} aria-label="Aproximar">+</button>
            <button type="button" onClick={() => zoomBotao(1 / 1.6)} aria-label="Afastar">−</button>
            <button type="button" onClick={() => zoomBotao(0)} aria-label="Ver a área toda"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg></button>
          </div>
          {linhaEscolhida && (
            <div className="tr-cartao" role="dialog" aria-label={`Linha ${linhaEscolhida[0]}`}>
              <button type="button" className="tr-cartao-fechar" onClick={() => { setEscolha(null); setProcura(""); }} aria-label="Fechar">×</button>
              <p className="tr-cartao-linha">{insignia(linhaEscolhida[0])}<span>{linhaEscolhida[1]}</span></p>
              <dl className="tr-cartao-numeros">
                <div><dt>Extensão</dt><dd>{numero(linhaEscolhida[3], 1)}{" "}km</dd></div>
                <div><dt>Paragens</dt><dd>{numero(linhaEscolhida[5], 0)}</dd></div>
                <div><dt>Viagens {diaCurto}</dt><dd>{numero(linhaEscolhida[4], 0)}</dd></div>
              </dl>
              {municipiosDaLinha.length > 0 && <p className="tr-cartao-meta">{municipiosDaLinha.join(", ")}</p>}
            </div>
          )}
          {paragemEscolhida !== null && base && mapa && (
            <div className="tr-cartao" role="dialog" aria-label="Paragem escolhida">
              <button type="button" className="tr-cartao-fechar" onClick={() => setEscolha(null)} aria-label="Fechar">×</button>
              <p className="tr-cartao-paragem">{nomes?.[paragemEscolhida] ?? resumo.paragensMaisLinhas.find((p) => p.i === paragemEscolhida)?.nome ?? "…"}</p>
              <p className="tr-cartao-meta">
                {mapa.municipios[mapa.m[paragemEscolhida]]?.[1]}
                {" · "}
                {base.linhasDaParagem[paragemEscolhida].length === 1 ? "1 linha para aqui" : `${numero(base.linhasDaParagem[paragemEscolhida].length, 0)} linhas param aqui`}
              </p>
              {base.linhasDaParagem[paragemEscolhida].length > 0 && (
                <ul className="tr-cartao-linhas">
                  {base.linhasDaParagem[paragemEscolhida].map((id) => (
                    <li key={id}><button type="button" onClick={() => escolherLinha(id)} title={base.linhas.get(id)?.[1]}>{insignia(id)}</button></li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <p className="tr-mapa-nota">Cada ponto cinzento é uma paragem; cada traço, uma linha, com a cor que a Carris Metropolitana lhe dá (as linhas rápidas, a laranja). No telemóvel, aproxime com dois dedos.</p>
      </section>

      <div className="tr-grelha">
        <section aria-labelledby="tr-viagens-t">
          <h2 id="tr-viagens-t" className="titulo-seccao">As linhas com mais viagens</h2>
          <p className="tr-sub">Viagens marcadas {dia}, nos dois sentidos.</p>
          <ol className="tr-linhas">
            {resumo.maisViagens.map((l) => (
              <li key={l[0]}>
                <button type="button" onClick={() => escolherLinha(l[0], true)} aria-pressed={escolha?.tipo === "linha" && escolha.id === l[0]}>
                  {insignia(l[0])}
                  <span className="tr-linha-nome">{l[1]}</span>
                  <span className="tr-linha-n">{numero(l[4], 0)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="tr-compridas-t">
          <h2 id="tr-compridas-t" className="titulo-seccao">As linhas mais compridas</h2>
          <p className="tr-sub">Extensão do percurso mais longo, em quilómetros.</p>
          <ol className="tr-linhas">
            {resumo.maisCompridas.map((l) => (
              <li key={l[0]}>
                <button type="button" onClick={() => escolherLinha(l[0], true)} aria-pressed={escolha?.tipo === "linha" && escolha.id === l[0]}>
                  {insignia(l[0])}
                  <span className="tr-linha-nome">{l[1]}</span>
                  <span className="tr-linha-n">{numero(l[3], 1)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="tr-paragens-t">
          <h2 id="tr-paragens-t" className="titulo-seccao">As paragens com mais linhas</h2>
          <p className="tr-sub">Quantas linhas param em cada uma.</p>
          <ol className="tr-linhas tr-paragens">
            {resumo.paragensMaisLinhas.map((p) => (
              <li key={p.i}>
                <button type="button" onClick={() => escolherParagem(p.i)} aria-pressed={paragemEscolhida === p.i}>
                  <span className="tr-paragem-nome"><b>{p.nome}</b><small>{p.municipio}</small></span>
                  <span className="tr-linha-n">{numero(p.linhas, 0)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="tr-mun-t">
          <h2 id="tr-mun-t" className="titulo-seccao">Por município</h2>
          <p className="tr-sub">Paragens e linhas que lá param. Toque num município para o ver no mapa.</p>
          <ol className="tr-municipios">
            <li className="tr-mun-cabeca" aria-hidden="true"><span /><span>Paragens</span><span>Linhas</span></li>
            {resumo.porMunicipio.map((m) => (
              <li key={m.i} style={{ "--p": `${(m.paragens / resumo.porMunicipio[0].paragens) * 100}%` } as React.CSSProperties}>
                <button type="button" onClick={() => escolherMunicipio(m.i)}>
                  <span className="tr-mun-nome">{m.nome}</span>
                  <span className="tr-mun-barra"><i aria-hidden="true" /><b>{numero(m.paragens, 0)}</b></span>
                  <span className="tr-mun-n">{numero(m.linhas, 0)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
