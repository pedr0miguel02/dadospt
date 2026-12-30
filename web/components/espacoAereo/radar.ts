/**
 * O mapa do espaço aéreo e, por baixo, o corte de perfil: dois desenhos com a mesma escala de lado a lado, para que cada avião fique
 * exatamente por baixo do lugar que tem no mapa. Tudo em Canvas; o React só trata da lista e dos botões (Radar.tsx).
 */
import { Frota, nomeDe, PE, type Aviao, type Linha, type NoAeroporto } from "./frota";
import { abrir, arco, paraLat, paraY, type FicheiroMapa, type Mapa, type Ponto } from "./geo";

export interface Lugar { nome: string; lon: number; lat: number; codigo?: string; ordem: number }
export interface Estado { fase: "espera" | "direto" | "falha"; lista: Aviao[]; hora: number }
interface Vista { x: number; y: number; k: number }

const MAX_K = 1400, TETO = 13_500, PEDE = 15_000;
const LETRA = '"Google Sans Flex Variable", "Google Sans Flex", system-ui, sans-serif';
/** O que o ficheiro do mapa cobre: a vista nunca sai daqui, para não se ver onde os países acabam. */
const BORDA = { o: -45.5, l: 2.5, n: paraY(48.6), s: paraY(13.4) };
/** Do mais baixo para o mais alto, em metros. */
export const FAIXAS = [{ ate: 3000, cor: "#ff9a3d" }, { ate: 6000, cor: "#ffbe3b" }, { ate: 9000, cor: "#ffdf85" }, { ate: Infinity, cor: "#fffaf0" }];
export const corDe = (altPes: number | null) => (altPes === null ? "#9fb6da" : FAIXAS.find((f) => altPes * PE < f.ate)!.cor);
export const VISTAS = {
  tudo: [-33.2, 29.4, -4.6, 44], continente: [-10.4, 36.5, -5.7, 42.6], madeira: [-18.6, 31.6, -14.8, 34.2], acores: [-32, 36, -24, 40.4],
} as const;
export type NomeVista = keyof typeof VISTAS;

/** Os aviões vistos de cima, virados para norte, num quadrado de vinte por vinte. */
const FORMAS: Record<Aviao["forma"], string> = {
  jato: "M0-10C.9-10 1.3-8.700 1.300-7.200V-3L9.600 3.300V5.100L1.300 2.500 1 7 3.700 9V10.300L0 9.400-3.700 10.300V9L-1 7-1.300 2.500-9.600 5.100V3.300L-1.300-3V-7.200C-1.300-8.700-.9-10 0-10Z",
  grande: "M0-10.500C1.200-10.500 1.700-9 1.700-7.400V-3.600L10.800 2.900V5L1.700 2.300 1.200 7 4.400 9.200V10.700L0 9.700-4.400 10.700V9.200L-1.200 7-1.700 2.300-10.800 5V2.900L-1.700-3.600V-7.400C-1.700-9-1.200-10.500 0-10.500Z",
  helice: "M0-8.600C.8-8.600 1.200-7.600 1.200-6.300V-3.800L9.700-3.100V-.9L1.200-.2 .8 5.600 3.600 6.500V8L0 7.500-3.600 8V6.500L-.8 5.600-1.200-.2-9.700-.9V-3.100L-1.200-3.800V-6.300C-1.200-7.600-.8-8.600 0-8.600Z",
  heli: "M0-5.200C1.700-5.200 2.300-3.600 2.300-1.700 2.300.2 1.500 1.300.7 1.900V7.500H2.500V8.900H-2.500V7.500H-.7V1.900C-1.500 1.300-2.300.2-2.300-1.700-2.300-3.600-1.700-5.200 0-5.200ZM-7.700-8.400-6.700-9.400 7.700 5 6.700 6ZM7.700-8.400 6.700-9.400-7.700 5-6.700 6Z",
};
/** E de lado, com o nariz para a direita. */
const LADO = "M9 0C9-1.100 6.900-1.900 5-1.900H-5.600L-8.300-5.600H-9.900L-8.900-1.200-9.200-.2C-9 .8-7 1.300-5 1.300H-1.600L-4.600 3.800H-2.700L2.300 1.300H5C7 1.300 9 1.100 9 0Z";

const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mil = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" });

export class Radar {
  private mapa: Mapa | null = null;
  private frota: Frota | null = null;
  private v: Vista = { x: -18, y: paraY(37.5), k: 28 };
  private W = 0; private H = 0; private HP = 0; private dpr = 1;
  private vista: NomeVista | null = "tudo";
  private vai: { de: Vista; para: Vista; t: number; dura: number } | null = null;
  private embalo: Ponto | null = null;
  private dedos = new Map<number, Ponto>(); private ultimo: { x: number; y: number; t: number; vx: number; vy: number } | null = null; private mexeu = 0;
  private alvo: Aviao | null = null; private eleito: string | null = null; private segue = false;
  private quadro = 0; private antes = 0; private relogio = 0; private aviso = 0; private morto = false; private pedindo: AbortController | null = null;
  private fase: Estado["fase"] = "espera"; private recebido = 0; private seguidas = 0;
  private readonly formas = Object.fromEntries(Object.entries(FORMAS).map(([k, d]) => [k, new Path2D(d)])) as Record<Aviao["forma"], Path2D>;
  private readonly lado = new Path2D(LADO);
  private readonly calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly olha: ResizeObserver;
  private readonly solta: (() => void)[] = [];

  constructor(private readonly tela: HTMLCanvasElement, private readonly corte: HTMLCanvasElement, private readonly lugares: Lugar[],
    private readonly diz: { estado: (e: Estado) => void; eleito: (id: string | null) => void; vista: (v: NomeVista | null) => void }) {
    this.olha = new ResizeObserver(() => this.medir());
    this.olha.observe(tela); this.olha.observe(corte);
    this.gestos();
    const visivel = () => { if (document.hidden) { clearTimeout(this.relogio); cancelAnimationFrame(this.quadro); this.quadro = 0; } else { this.arrancar(); this.pedir(); } };
    document.addEventListener("visibilitychange", visivel);
    this.solta.push(() => document.removeEventListener("visibilitychange", visivel));
  }

  async abrir(): Promise<void> {
    const r = await fetch("/mapas/espaco-aereo.json");
    if (!r.ok) throw new Error(String(r.status));
    const f = (await r.json()) as FicheiroMapa;
    if (this.morto) return;
    this.mapa = abrir(f); this.frota = new Frota(this.mapa);
    this.medir(); this.arrancar(); this.pedir();
  }

  fechar(): void {
    this.morto = true; cancelAnimationFrame(this.quadro); clearTimeout(this.relogio); this.pedindo?.abort(); this.olha.disconnect(); this.solta.forEach((f) => f());
  }

  private async pedir(): Promise<void> {
    clearTimeout(this.relogio);
    if (this.morto || document.hidden || !this.frota) return;
    this.pedindo?.abort();
    const c = (this.pedindo = new AbortController()), prazo = setTimeout(() => c.abort(), 25_000);
    try {
      const r = await fetch("/fonte/avioes.json", { signal: c.signal });
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { t: number; falha?: boolean; v: Linha[]; a?: Record<string, NoAeroporto> };
      if (d.falha) throw new Error("sem posições");
      if (this.morto) return;
      this.frota.receber(d.v, Number(r.headers.get("age")) || 0, performance.now(), d.a);
      this.fase = "direto"; this.recebido = performance.now(); this.seguidas = 0;
    } catch {
      if (this.morto || this.pedindo !== c) return;
      // Uma falha isolada não se nota: os aviões continuam a andar pelo último rumo
      if (++this.seguidas > 2 || this.fase === "espera") this.fase = "falha";
    } finally { clearTimeout(prazo); }
    this.avisar();
    this.relogio = window.setTimeout(() => this.pedir(), PEDE);
  }

  private avisar(): void {
    if (this.frota) this.diz.estado({ fase: this.fase, lista: this.frota.lista(), hora: this.recebido });
  }

  // Vista

  private medir(): void {
    const a = this.tela.getBoundingClientRect(), b = this.corte.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2.5);
    if (!a.width || !a.height) return;
    const primeira = !this.W;
    this.W = a.width; this.H = a.height; this.HP = b.height; this.dpr = dpr;
    this.tela.width = Math.round(a.width * dpr); this.tela.height = Math.round(a.height * dpr);
    this.corte.width = Math.round(b.width * dpr); this.corte.height = Math.round(b.height * dpr);
    if (this.vista && (primeira || !this.vai)) this.v = this.enquadrar(VISTAS[this.vista]);
    this.prender();
    if (this.mapa) this.desenhar(performance.now());
  }

  private enquadrar([o, s, l, n]: readonly [number, number, number, number]): Vista {
    const y0 = paraY(n), y1 = paraY(s);
    return { x: (o + l) / 2, y: (y0 + y1) / 2, k: lim(Math.min(this.W / (l - o), this.H / (y1 - y0)), this.minK(), MAX_K) };
  }

  private minK(): number { return Math.max(this.W / (BORDA.l - BORDA.o), this.H / (BORDA.s - BORDA.n)); }

  private ir(para: Vista, dura = 900): void {
    this.embalo = null;
    if (this.calmo) { this.v = para; this.vai = null; } else this.vai = { de: { ...this.v }, para, t: performance.now(), dura };
    this.arrancar();
  }

  ver(nome: NomeVista): void { this.segue = false; this.vista = nome; this.diz.vista(nome); if (this.W) this.ir(this.enquadrar(VISTAS[nome])); }

  aproximar(f: number, px = this.W / 2, py = this.H / 2, dura = 260): void {
    const base = this.vai?.para ?? this.v, k = lim(base.k * f, this.minK(), MAX_K), x = base.x + (px - this.W / 2) / base.k, y = base.y + (py - this.H / 2) / base.k;
    this.solto();
    const para = { x: x - (px - this.W / 2) / k, y: y - (py - this.H / 2) / k, k };
    if (dura) this.ir(para, dura); else { this.v = para; this.vai = null; this.arrancar(); }
  }

  /** O utilizador mexeu no mapa: deixa de estar numa das vistas prontas. */
  private solto(): void { if (this.vista) { this.vista = null; this.diz.vista(null); } }

  eleger(id: string | null, aproxima = false): void {
    this.eleito = id; this.segue = !!id && aproxima;
    const a = id ? this.frota?.todos.get(id) : null;
    if (a && aproxima) { this.solto(); this.ir({ x: a.lon, y: paraY(a.lat), k: Math.max(this.v.k, 90) }, 1000); }
    this.diz.eleito(id); this.arrancar();
  }

  private prender(): void {
    const w = this.W / 2 / this.v.k, h = this.H / 2 / this.v.k;
    this.v.x = lim(this.v.x, BORDA.o + w, BORDA.l - w); this.v.y = lim(this.v.y, BORDA.n + h, BORDA.s - h);
  }

  // Gestos

  private gestos(): void {
    const t = this.tela, onde = (e: PointerEvent | WheelEvent): Ponto => { const r = t.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const liga = <K extends keyof HTMLElementEventMap>(n: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(n, f, o); this.solta.push(() => t.removeEventListener(n, f, o)); };
    liga("pointerdown", (e) => {
      if (e.button) return;
      this.dedos.set(e.pointerId, onde(e)); t.setPointerCapture(e.pointerId); this.embalo = null; this.vai = null;
      if (this.dedos.size === 1) { this.mexeu = 0; const [x, y] = onde(e); this.ultimo = { x, y, t: e.timeStamp, vx: 0, vy: 0 }; }
    });
    liga("pointermove", (e) => {
      const p = onde(e), d = this.dedos.get(e.pointerId);
      if (!d) { if (e.pointerType === "mouse") { const a = this.perto(p, 16); if (a !== this.alvo) { this.alvo = a; t.style.cursor = a ? "pointer" : ""; } } return; }
      if (this.dedos.size === 1) {
        const dx = p[0] - d[0], dy = p[1] - d[1]; this.mexeu += Math.abs(dx) + Math.abs(dy);
        if (this.mexeu > 5) { this.segue = false; this.solto(); this.v.x -= dx / this.v.k; this.v.y -= dy / this.v.k; this.prender(); }
        const u = this.ultimo; if (u) { const dt = Math.max(1, e.timeStamp - u.t); this.ultimo = { x: p[0], y: p[1], t: e.timeStamp, vx: u.vx * 0.6 + (dx / dt) * 0.4, vy: u.vy * 0.6 + (dy / dt) * 0.4 }; }
      } else if (this.dedos.size === 2) {
        const [o] = [...this.dedos.entries()].filter(([i]) => i !== e.pointerId).map(([, q]) => q), antes = Math.hypot(d[0] - o[0], d[1] - o[1]), agora = Math.hypot(p[0] - o[0], p[1] - o[1]);
        this.mexeu = 99; this.segue = false; this.solto();
        this.v.x -= (p[0] - d[0]) / 2 / this.v.k; this.v.y -= (p[1] - d[1]) / 2 / this.v.k;
        this.aproximar(agora / Math.max(antes, 1), (p[0] + o[0]) / 2, (p[1] + o[1]) / 2, 0); this.prender();
      }
      this.dedos.set(e.pointerId, p); this.arrancar();
    });
    const larga = (e: PointerEvent) => {
      if (!this.dedos.delete(e.pointerId)) return;
      if (this.dedos.size) return;
      const u = this.ultimo; this.ultimo = null;
      if (e.type === "pointerup" && this.mexeu <= 5) { const a = this.perto(onde(e), e.pointerType === "touch" ? 30 : 16); this.segue = false; this.eleger(a?.id ?? null); return; }
      if (u && this.mexeu < 90 && !this.calmo && e.timeStamp - u.t < 60 && Math.hypot(u.vx, u.vy) > 0.05) this.embalo = [u.vx, u.vy];
      this.arrancar();
    };
    liga("pointerup", larga); liga("pointercancel", larga);
    liga("pointerleave", () => { this.alvo = null; });
    // A roda do rato só aproxima com Ctrl (ou o gesto de pinça do portátil) ou depois de um clique no mapa: antes disso, a página continua a andar
    liga("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey && document.activeElement !== t) return;
      e.preventDefault(); const [x, y] = onde(e), f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0018) * (e.deltaMode ? 24 : 1));
      this.segue = false; this.aproximar(f, x, y, 0); this.prender();
    }, { passive: false });
    liga("dblclick", (e) => { const r = t.getBoundingClientRect(); this.aproximar(2, e.clientX - r.left, e.clientY - r.top); });
    liga("keydown", (e) => {
      const p = 60 / this.v.k, m: Record<string, Ponto> = { ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p] };
      if (m[e.key]) { e.preventDefault(); this.segue = false; this.solto(); this.v.x += m[e.key][0]; this.v.y += m[e.key][1]; this.prender(); this.arrancar(); }
      else if (e.key === "+" || e.key === "=") this.aproximar(1.6); else if (e.key === "-") this.aproximar(1 / 1.6); else if (e.key === "Escape") this.eleger(null);
    });
    const c = this.corte, toca = (e: PointerEvent) => {
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let melhor: Aviao | null = null, d = 26;
      for (const a of this.frota?.todos.values() ?? []) { if (a.alt === null || !a.regiao) continue; const k = Math.hypot(this.px(a) - x, this.alto(a.alt * PE) - y); if (k < d) { d = k; melhor = a; } }
      this.segue = false; this.eleger(melhor?.id ?? null);
    };
    c.addEventListener("click", toca as EventListener); this.solta.push(() => c.removeEventListener("click", toca as EventListener));
  }

  private px(a: { lon: number }): number { return this.W / 2 + (a.lon - this.v.x) * this.v.k; }
  private py(a: { lat: number }): number { return this.H / 2 + (paraY(a.lat) - this.v.y) * this.v.k; }
  private alto(m: number): number { return this.HP - 6 - (Math.min(m, TETO) / TETO) * (this.HP - 18); }
  private perto([x, y]: Ponto, raio: number): Aviao | null {
    let melhor: Aviao | null = null, d = raio;
    for (const a of this.frota?.todos.values() ?? []) { const k = Math.hypot(this.px(a) - x, this.py(a) - y); if (!a.saiu && k < d) { d = k; melhor = a; } }
    return melhor;
  }

  // Desenho

  private arrancar(): void { if (!this.quadro && !this.morto && this.mapa && !document.hidden) { this.antes = performance.now(); this.quadro = requestAnimationFrame(this.passo); } }

  private readonly passo = (agora: number): void => {
    const dt = Math.min(100, agora - this.antes); this.antes = agora;
    this.quadro = requestAnimationFrame(this.passo);
    if (!this.frota || !this.W) return;
    this.frota.andar(agora, dt);
    const e = this.eleito ? this.frota.todos.get(this.eleito) : null;
    if (this.eleito && !e) this.eleger(null);
    if (this.vai) {
      const { de, para, t, dura } = this.vai, u = lim((agora - t) / dura, 0, 1), s = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      if (this.segue && e) { para.x = e.lon; para.y = paraY(e.lat); }
      const k = de.k * (para.k / de.k) ** s, q = Math.abs(para.k - de.k) < 1e-6 ? s : (1 / de.k - 1 / k) / (1 / de.k - 1 / para.k);
      this.v = { k, x: de.x + (para.x - de.x) * q, y: de.y + (para.y - de.y) * q };
      this.prender(); if (u >= 1) this.vai = null;
    } else if (this.segue && e) { this.v.x = e.lon; this.v.y = paraY(e.lat); this.prender(); }
    else if (this.embalo) {
      this.v.x -= (this.embalo[0] * dt) / this.v.k; this.v.y -= (this.embalo[1] * dt) / this.v.k; this.prender();
      const q = Math.exp(-dt / 260); this.embalo = [this.embalo[0] * q, this.embalo[1] * q];
      if (Math.hypot(...this.embalo) < 0.01) this.embalo = null;
    }
    this.desenhar(agora);
    if (agora - this.aviso > 1000) { this.aviso = agora; if (this.fase !== "espera") this.avisar(); }
  };

  private desenhar(agora: number): void {
    const g = this.tela.getContext("2d"), M = this.mapa;
    if (!g || !M || !this.frota) return;
    const { W, H, dpr } = this, { x, y, k } = this.v, tx = W / 2 - x * k, ty = H / 2 - y * k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mar = g.createLinearGradient(0, 0, 0, H); mar.addColorStop(0, "#0c2c5e"); mar.addColorStop(1, "#071d42"); g.fillStyle = mar; g.fillRect(0, 0, W, H);

    // Paralelos e meridianos
    const passo = k > 300 ? 1 : k > 60 ? 2 : k > 24 ? 5 : 10, o = x - W / 2 / k, l = x + W / 2 / k, n = paraLat(y - H / 2 / k), s = paraLat(y + H / 2 / k);
    g.beginPath();
    for (let a = Math.ceil(o / passo) * passo; a <= l; a += passo) { const q = Math.round(tx + a * k) + 0.5; g.moveTo(q, 0); g.lineTo(q, H); }
    for (let a = Math.ceil(s / passo) * passo; a <= n; a += passo) { const q = Math.round(ty + paraY(a) * k) + 0.5; g.moveTo(0, q); g.lineTo(W, q); }
    g.lineWidth = 1; g.strokeStyle = "rgb(255 255 255 / .055)"; g.stroke();

    // Em graus: as regiões, os países e, por cima, o limite das regiões
    g.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty); g.lineJoin = "round";
    g.fillStyle = "rgb(86 148 255 / .13)"; g.fill(M.regioes.lisboa.forma); g.fillStyle = "rgb(86 148 255 / .075)"; g.fill(M.regioes.santaMaria.forma);
    for (const p of M.paises) if (p.iso !== "PT") { g.fillStyle = "#17386b"; g.fill(p.forma); g.lineWidth = 0.8 / k; g.strokeStyle = "#28508c"; g.stroke(p.forma); }
    for (const p of M.paises) if (p.iso === "PT") { g.fillStyle = "#2d5ea6"; g.fill(p.forma); g.lineWidth = 1 / k; g.strokeStyle = "#6fa0e6"; g.stroke(p.forma); }
    g.setLineDash([7 / k, 5 / k]); g.lineWidth = 1.3 / k; g.strokeStyle = "rgb(150 192 255 / .75)"; g.stroke(M.regioes.santaMaria.forma); g.stroke(M.regioes.lisboa.forma); g.setLineDash([]);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const caixas: [number, number, number, number][] = [], cabe = (a: number, b: number, c: number, d: number) => {
      if (caixas.some((q) => a < q[2] && c > q[0] && b < q[3] && d > q[1])) return false; caixas.push([a, b, c, d]); return true; };
    // Os aviões ocupam o seu lugar antes dos nomes
    const vivos = [...this.frota.todos.values()], em = vivos.map((a) => [this.px(a), this.py(a)] as Ponto);
    for (const [q, w] of em) if (q > -20 && q < W + 20 && w > -20 && w < H + 20) caixas.push([q - 9, w - 9, q + 9, w + 9]);
    this.nomes(g, cabe);

    const e = this.eleito ? this.frota.todos.get(this.eleito) : null;
    if (e) { this.caminho(g, e); this.rasto(g, e, agora); }
    vivos.forEach((a, i) => { if (a !== e && a !== this.alvo) this.aviao(g, a, em[i], agora, false); });
    vivos.forEach((a, i) => { if (a === e || a === this.alvo) this.aviao(g, a, em[i], agora, true); });
    // Os nomes dos voos: sempre o do escolhido, os outros só onde cabem
    g.textAlign = "left"; g.textBaseline = "middle";
    const ordem = vivos.map((a, i) => [a, em[i]] as const).sort((p, q) => +(q[0] === e || q[0] === this.alvo) - +(p[0] === e || p[0] === this.alvo));
    for (const [a, [q, w]] of ordem) {
      const certo = a === e || a === this.alvo; if (!a.regiao && !certo) continue;
      if (q < -10 || q > W + 10 || w < -10 || w > H + 10) continue;
      const t = nomeDe(a); g.font = `${certo ? 660 : 540} ${certo ? 13.5 : 11.5}px ${LETRA}`;
      const c = g.measureText(t).width; let ax = q + 13; if (ax + c > W - 4) ax = q - 13 - c;
      if (certo) {
        const m = a.alt === null ? "" : `${mil((a.alt * PE) / 10) === "0" ? 0 : mil(Math.round((a.alt * PE) / 10) * 10)} m`; g.font = `500 11.5px ${LETRA}`; const cm = m ? g.measureText(m).width : 0, L = Math.max(c, cm) + 16;
        const bx = q + 13 + L > W - 4 ? q - 13 - L : q + 13, by = lim(w - 19, 4, H - 42); caixas.push([bx, by, bx + L, by + (m ? 38 : 24)]);
        g.fillStyle = "rgb(5 17 40 / .88)"; g.beginPath(); g.roundRect(bx, by, L, m ? 38 : 24, 8); g.fill();
        g.fillStyle = "#fff"; g.font = `660 13.5px ${LETRA}`; g.fillText(t, bx + 8, by + 12.5); if (m) { g.fillStyle = corDe(a.alt); g.font = `540 11.500px ${LETRA}`; g.fillText(m, bx + 8, by + 27.5); }
      } else if (cabe(ax - 2, w - 7, ax + c + 2, w + 7)) { g.globalAlpha = this.vigor(a, agora); g.fillStyle = "rgb(226 238 255 / .92)"; g.fillText(t, ax, w); g.globalAlpha = 1; }
    }
    this.perfil(agora, e);
  }

  private nomes(g: CanvasRenderingContext2D, cabe: (a: number, b: number, c: number, d: number) => boolean): void {
    const { W, H } = this, k = this.v.k;
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const [t, lon, lat] of [["REGIÃO DE LISBOA", -11.7, 40.6], ["REGIÃO DE SANTA MARIA", -22, 41.4]] as const) {
      if (k > 130) break;
      const q = this.px({ lon }), w = this.py({ lat }); g.font = `600 ${k < 20 ? 9.5 : 11}px ${LETRA}`; (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "1.2px";
      const [a, b] = [t.slice(0, 9), t.slice(10)], c = g.measureText(b).width / 2 + 4;
      if (q > c && q < W - c && w > 12 && w < H - 12 && cabe(q - c, w - 14, q + c, w + 14)) { g.fillStyle = "rgb(163 199 255 / .8)"; g.fillText(a, q, w - 7); g.fillText(b, q, w + 7); }
      (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
    }
    for (const p of this.lugares) {
      if (p.ordem > 1 && k < 60 || p.ordem > 2 && k < 170) continue;
      const q = this.px(p), w = this.py(p); if (q < -30 || q > W + 30 || w < -10 || w > H + 10) continue;
      if (p.codigo) {
        g.strokeStyle = "rgb(255 255 255 / .85)"; g.lineWidth = 1.4; g.beginPath(); g.arc(q, w, k < 60 ? 2.4 : 3.6, 0, 7); g.stroke();
      }
      if (p.ordem > 0 && k < 24) continue;
      const t = p.codigo && k >= 60 ? `${p.nome} · ${p.codigo}` : p.nome; g.font = `${p.codigo ? 560 : 480} ${k < 60 ? 11 : 12}px ${LETRA}`; const c = g.measureText(t).width / 2 + 3, d = p.codigo ? 12 : 0;
      if (cabe(q - c, w + d - 7, q + c, w + d + 7)) { g.fillStyle = p.codigo ? "rgb(255 255 255 / .82)" : "rgb(255 255 255 / .5)"; g.fillText(t, q, w + d); }
    }
  }

  private vigor(a: Aviao, agora: number): number {
    const entra = this.calmo ? 1 : lim((agora - a.nasceu) / 600, 0, 1), sai = a.saiu ? 1 - lim((agora - a.saiu) / 700, 0, 1) : 1;
    return entra * sai * (a.regiao ? 1 : 0.38);
  }

  private aviao(g: CanvasRenderingContext2D, a: Aviao, [x, y]: Ponto, agora: number, certo: boolean): void {
    if (x < -20 || x > this.W + 20 || y < -20 || y > this.H + 20) return;
    const cor = corDe(a.alt), f = lim(0.62 + Math.log2(this.v.k / 14) * 0.13, 0.6, 1.25) * (certo ? 1.3 : 1);
    g.save(); g.globalAlpha = this.vigor(a, agora); g.translate(x, y);
    if (certo) { g.strokeStyle = "rgb(255 255 255 / .9)"; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 13 * f, 0, 7); g.stroke(); g.fillStyle = "rgb(255 255 255 / .12)"; g.fill(); }
    // Para onde vai no próximo minuto
    if (a.nos && a.rumo0 !== null && this.v.k > 45 && a.regiao) {
      const r = (a.rumo * Math.PI) / 180, c = (a.nos / 60 / 60 / Math.cos((a.lat * Math.PI) / 180)) * this.v.k; g.strokeStyle = cor; g.globalAlpha *= 0.55; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(Math.sin(r) * 11 * f, -Math.cos(r) * 11 * f); g.lineTo(Math.sin(r) * (11 * f + c), -Math.cos(r) * (11 * f + c)); g.stroke(); g.globalAlpha = this.vigor(a, agora);
    }
    g.rotate((a.rumo * Math.PI) / 180); g.scale(f, f);
    g.lineWidth = 2.6 / f; g.strokeStyle = "rgb(4 16 38 / .75)"; g.stroke(this.formas[a.forma]); g.fillStyle = cor; g.fill(this.formas[a.forma]); g.restore();
  }

  /** O caminho mais curto desde o aeroporto de partida, a cheio, e até ao de chegada, a tracejado. */
  private caminho(g: CanvasRenderingContext2D, a: Aviao): void {
    if (!a.rota) return;
    const { de, para } = a.rota, linha = (p: Ponto, q: Ponto) => { g.beginPath(); arco(p, q).forEach(([lon, lat], i) => (i ? g.lineTo(this.px({ lon }), this.py({ lat })) : g.moveTo(this.px({ lon }), this.py({ lat })))); g.stroke(); };
    g.save(); g.lineWidth = 1.6; g.lineCap = "round"; g.strokeStyle = "rgb(255 255 255 / .34)"; linha([de[3], de[4]], [a.lon, a.lat]);
    g.setLineDash([2, 7]); g.lineWidth = 2.2; g.strokeStyle = "rgb(255 255 255 / .85)"; linha([a.lon, a.lat], [para[3], para[4]]); g.setLineDash([]);
    for (const p of [de, para]) { g.fillStyle = "#fff"; g.beginPath(); g.arc(this.px({ lon: p[3] }), this.py({ lat: p[4] }), 4, 0, 7); g.fill(); }
    g.restore();
  }

  private rasto(g: CanvasRenderingContext2D, a: Aviao, agora: number): void {
    const r = a.rasto; if (r.length < 6) return;
    g.lineWidth = 2; g.lineCap = "round"; g.strokeStyle = corDe(a.alt);
    for (let i = 3; i < r.length; i += 3) {
      g.globalAlpha = lim(1 - (agora - r[i + 2]) / 900_000, 0.12, 0.8); g.beginPath(); g.moveTo(this.px({ lon: r[i - 3] }), this.py({ lat: r[i - 2] })); g.lineTo(this.px({ lon: r[i] }), this.py({ lat: r[i + 1] })); g.stroke();
    }
    g.beginPath(); g.moveTo(this.px({ lon: r[r.length - 3] }), this.py({ lat: r[r.length - 2] })); g.lineTo(this.px(a), this.py(a)); g.stroke(); g.globalAlpha = 1;
  }

  /** O corte: a longitude é a do mapa de cima e a altura é a altitude. O relevo é o de Portugal, visto de sul. */
  private perfil(agora: number, e: Aviao | null | undefined): void {
    const g = this.corte.getContext("2d"), M = this.mapa; if (!g || !M || !this.frota || !this.HP) return;
    const { W, HP, dpr } = this, { x, k } = this.v, px = (lon: number) => W / 2 + (lon - x) * k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); const ceu = g.createLinearGradient(0, 0, 0, HP); ceu.addColorStop(0, "#061735"); ceu.addColorStop(1, "#103568"); g.fillStyle = ceu; g.fillRect(0, 0, W, HP);
    g.font = `500 10.5px ${LETRA}`; g.textAlign = "left"; g.lineWidth = 1;
    for (const m of [3000, 6000, 9000, 12000]) { const y = Math.round(this.alto(m)) + 0.5; g.strokeStyle = "rgb(255 255 255 / .1)"; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = "#3a6fbd";
    for (const [de, m] of M.relevo) {
      if (px((de + m.length) / 100) < 0 || px(de / 100) > W) continue;
      g.beginPath(); g.moveTo(px(de / 100), HP); const salta = Math.max(1, Math.floor(1 / (k / 100)));
      for (let i = 0; i < m.length; i += salta) { let a = 0; for (let j = i; j < Math.min(i + salta, m.length); j++) a = Math.max(a, m[j]); g.lineTo(px((de + i) / 100), this.alto(a)); }
      g.lineTo(px((de + m.length) / 100), HP); g.closePath(); g.fill();
    }
    g.fillStyle = "#3a6fbd"; g.fillRect(0, HP - 6, W, 0.6);
    const vivos = [...this.frota.todos.values()].filter((a) => a.alt !== null && a.regiao);
    for (const a of [...vivos.filter((q) => q !== e), ...(e && e.alt !== null ? [e] : [])]) {
      const q = px(a.lon), w = this.alto(a.alt! * PE); if (q < -12 || q > W + 12) continue;
      const leste = Math.sin((a.rumo * Math.PI) / 180) >= 0, sobe = lim((a.sobe ?? 0) / 2500, -1, 1) * 0.42, f = a === e || a === this.alvo ? 0.95 : 0.62;
      if (a === e) { g.strokeStyle = "rgb(255 255 255 / .5)"; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(q, 0); g.lineTo(q, w - 8); g.stroke(); g.setLineDash([]); }
      g.save(); g.globalAlpha = this.vigor(a, agora); g.translate(q, w); g.scale(leste ? 1 : -1, 1); g.rotate(-sobe); g.scale(f, f); g.fillStyle = corDe(a.alt); g.fill(this.lado); g.restore();
    }
    g.textBaseline = "middle";
    for (const m of [3000, 6000, 9000, 12000]) { const y = this.alto(m), t = `${mil(m)} m`; g.fillStyle = "rgb(7 26 58 / .82)"; g.beginPath(); g.roundRect(4, y - 7.5, g.measureText(t).width + 9, 15, 5); g.fill(); g.fillStyle = "rgb(208 225 255 / .92)"; g.fillText(t, 8.5, y + 0.5); }
  }
}
