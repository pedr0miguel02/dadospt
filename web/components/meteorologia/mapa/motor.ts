/**
 * O desenho do mapa do tempo, em três telas sobrepostas: a cor do campo, as linhas da costa com os valores dos lugares, e os traços
 * que andam com o vento ou com a ondulação. Trata também de aproximar, arrastar (com inércia) e ler o valor num ponto.
 */
import { type Camada, cor, tabela } from "./camadas";
import { type Campo, type Desenho, fatia, type Indice, noPonto } from "./dados";

/** A longitude encolhe com a latitude; ao meio do mapa (38,5° N) um grau de longitude é 0,78 do de latitude. */
export const ENCOLHE = Math.cos((38.5 * Math.PI) / 180);
export const LIMITES = { oeste: -34, este: -4, sul: 28, norte: 46 };
export type Quadro = readonly [oeste: number, sul: number, este: number, norte: number];
export const QUADROS: Record<"tudo" | "continente" | "madeira" | "acores", Quadro> = {
  tudo: [-31.9, 32.1, -5.7, 42.7], continente: [-10.4, 36.7, -5.7, 42.4], madeira: [-17.75, 32.2, -15.7, 33.35], acores: [-31.7, 36.5, -24.6, 40.1],
};
export interface Estacao { nome: string; lat: number; lon: number; v: number; rumo?: number | null }
export interface Leitura { lat: number; lon: number; v: number; dir: number | null; lugar: string | null }

const NO_MAR: [string, number, number][] = [
  ["Viana do Castelo", 41.6, -9.3], ["Leixões", 41.1, -9.4], ["Nazaré", 39.7, -9.7], ["Cabo Raso", 38.7, -10], ["Sines", 37.9, -9.4], ["Sagres", 36.7, -9.1],
  ["Faro", 36.7, -7.9], ["Funchal", 32.4, -16.9], ["Porto Santo", 33.3, -16.2], ["Ponta Delgada", 37.4, -25.8], ["Angra do Heroísmo", 38.4, -27.2], ["Horta", 38.6, -29.1],
  ["Flores", 39.4, -31.6],
];
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Motor {
  w = 1; h = 1; dpr = 1;
  /** Centro (graus) e píxeis por grau de latitude. */
  lon = -14; lat = 38; s = 40;
  t = 0;
  camada: Camada | null = null;
  estacoes: Estacao[] | null = null;
  marca: { lat: number; lon: number } | null = null;
  imagem: HTMLImageElement | null = null;
  parado = false;
  reduzido = false;
  /** O que os comandos tapam de cada lado (esquerda, cima, direita, baixo), para enquadrar no que fica à vista. */
  margens: [number, number, number, number] = [0, 0, 0, 0];
  aoMudar: (() => void) | null = null;

  private campo: Campo | null = null;
  private cu: Campo | null = null;
  private cv: Campo | null = null;
  private f: Float32Array | null = null;
  private fu: Float32Array | null = null;
  private fv: Float32Array | null = null;
  private fT = -1;
  private tab: ReturnType<typeof tabela> | null = null;
  private pequena = document.createElement("canvas");
  private terra: Path2D | null = null;
  private portugal: Path2D | null = null;
  private sujo = true;
  private quadro = 0;
  private voo: { de: [number, number, number]; ate: [number, number, number]; t0: number; dur: number } | null = null;
  private inercia: [number, number] | null = null;
  private pts: Float32Array = new Float32Array(0);
  private ultimoToque = 0;
  /** A escala do último enquadramento: acima dela, o dedo arrasta o mapa em vez de descer a página. */
  base = 0;
  private prova = document.createElement("canvas").getContext("2d")!;

  constructor(private ix: Indice, private desenho: Desenho, private fundo: HTMLCanvasElement, private linhas: HTMLCanvasElement, private tracos: HTMLCanvasElement) {
    this.reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const caminho = (rs: number[][]) => {
      const p = new Path2D();
      for (const r of rs) {
        for (let i = 0; i < r.length; i += 2) (i ? p.lineTo : p.moveTo).call(p, r[i] * ENCOLHE, -r[i + 1]);
        p.closePath();
      }
      return p;
    };
    this.portugal = caminho(desenho.portugal);
    this.terra = caminho([...desenho.portugal, ...desenho.outros]);
    this.quadro = requestAnimationFrame(this.passo);
  }

  fechar() { cancelAnimationFrame(this.quadro); }

  definir(c: Camada, campo: Campo | null, u: Campo | null, v: Campo | null) {
    this.camada = c; this.campo = campo; this.cu = u; this.cv = v; this.fT = -1;
    this.tab = c.escala.length ? tabela(c) : null;
    this.limparTracos();
    this.sujo = true;
  }
  tocar() { this.sujo = true; }
  definirHora(t: number) { if (t !== this.t) { this.t = t; this.sujo = true; } }

  redimensionar(w: number, h: number) {
    if (!w || !h) return;
    this.w = w; this.h = h; this.dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const [c, k] of [[this.fundo, 1], [this.linhas, this.dpr], [this.tracos, 1]] as const) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    const n = this.reduzido ? 0 : Math.round(limitar((w * h) / 620, 420, 2600));
    this.pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) this.nascer(i, true);
    this.acertar();
    this.sujo = true;
  }
  get minimo() { return Math.max(this.w / ((LIMITES.este - LIMITES.oeste) * ENCOLHE), this.h / (LIMITES.norte - LIMITES.sul)); }
  get maximo() { return Math.max(this.minimo * 4, 520); }
  private acertar() {
    this.s = limitar(this.s, this.minimo, this.maximo);
    const mw = this.w / 2 / this.s / ENCOLHE, mh = this.h / 2 / this.s;
    this.lon = limitar(this.lon, LIMITES.oeste + mw, LIMITES.este - mw);
    this.lat = limitar(this.lat, LIMITES.sul + mh, LIMITES.norte - mh);
  }
  px(lon: number) { return this.w / 2 + (lon - this.lon) * ENCOLHE * this.s; }
  py(lat: number) { return this.h / 2 - (lat - this.lat) * this.s; }
  geo(x: number, y: number): [number, number] { return [this.lat - (y - this.h / 2) / this.s, this.lon + (x - this.w / 2) / this.s / ENCOLHE]; }

  enquadrar(q: Quadro, anima = true) {
    const [e, c, d, b] = this.margens;
    const s = limitar(Math.min((this.w - e - d) / ((q[2] - q[0]) * ENCOLHE), (this.h - c - b) / (q[3] - q[1])) * 0.97, this.minimo, this.maximo);
    this.base = s;
    this.ir((q[0] + q[2]) / 2 - (e - d) / 2 / s / ENCOLHE, (q[1] + q[3]) / 2 - (b - c) / 2 / s, s, anima ? 700 : 0);
  }
  private ir(lon: number, lat: number, s: number, dur: number) {
    const antes: [number, number, number] = [this.lon, this.lat, this.s];
    [this.lon, this.lat, this.s] = [lon, lat, s];
    this.acertar();
    const ate: [number, number, number] = [this.lon, this.lat, this.s];
    this.inercia = null;
    if (dur && !this.reduzido) { [this.lon, this.lat, this.s] = antes; this.voo = { de: antes, ate, t0: performance.now(), dur }; } else this.voo = null;
    this.sujo = true; this.limparTracos(); this.aoMudar?.();
  }
  /** Aproxima (f > 1) ou afasta, com o ponto (x, y) quieto. */
  aproximar(f: number, x = this.w / 2, y = this.h / 2, dur = 0) {
    const base = this.voo ? this.voo.ate[2] : this.s;
    const s = limitar(base * f, this.minimo, this.maximo), [la, lo] = this.geo(x, y), k = this.s / s;
    this.ir(lo + (this.lon - lo) * k, la + (this.lat - la) * k, s, dur);
  }
  arrastar(dx: number, dy: number) {
    this.voo = null; this.inercia = null;
    this.lon -= dx / this.s / ENCOLHE; this.lat += dy / this.s;
    this.acertar(); this.sujo = true; this.limparTracos(); this.aoMudar?.();
  }
  largar(vx: number, vy: number) { if (!this.reduzido && Math.hypot(vx, vy) > 0.15) this.inercia = [vx, vy]; }
  parar() { this.voo = null; this.inercia = null; }

  /** O valor no ponto do ecrã. */
  ler(x: number, y: number): Leitura | null {
    const [lat, lon] = this.geo(x, y);
    return this.lerEm(lat, lon);
  }
  /** O concelho mais perto, até uns 18 quilómetros. */
  lugarPerto(lat: number, lon: number): string | null {
    let lugar: string | null = null, perto = 0.16;
    for (const l of this.desenho.lugares) {
      const d = Math.hypot(l[2] - lat, (l[3] - lon) * ENCOLHE);
      if (d < perto) { perto = d; lugar = l[1]; }
    }
    return lugar;
  }
  emTerra(lat: number, lon: number) { return this.prova.isPointInPath(this.terra!, lon * ENCOLHE, -lat, "evenodd"); }
  lerEm(lat: number, lon: number): Leitura | null {
    if (!this.camada || !this.f) return null;
    // Nas camadas só do mar ou só da terra, o que está tapado não tem valor
    if (this.camada.tapa && this.emTerra(lat, lon) === (this.camada.tapa === "terra")) return null;
    this.prepararFatias();
    let v = noPonto(this.f, this.ix, lat, lon) * this.camada.fator, dir: number | null = null;
    if (this.fu && this.fv) {
      const u = noPonto(this.fu, this.ix, lat, lon), w = noPonto(this.fv, this.ix, lat, lon);
      if (this.camada.id === "vento") v = Math.hypot(u, w) * this.camada.fator;
      if (Math.hypot(u, w) > 0.01) dir = ((Math.atan2(-u, -w) * 180) / Math.PI + 360) % 360;
    }
    return Number.isNaN(v) ? null : { lat, lon, v, dir, lugar: this.camada.tapa === "terra" ? null : this.lugarPerto(lat, lon) };
  }

  private prepararFatias() {
    if (this.fT === this.t || !this.campo) return;
    this.f = fatia(this.campo, this.ix, this.t, this.f ?? undefined);
    this.fu = this.cu ? fatia(this.cu, this.ix, this.t, this.fu ?? undefined) : null;
    this.fv = this.cv ? fatia(this.cv, this.ix, this.t, this.fv ?? undefined) : null;
    if (this.camada?.id === "vento" && this.fu && this.fv) for (let i = 0; i < this.f.length; i++) this.f[i] = Math.hypot(this.fu[i], this.fv[i]);
    this.fT = this.t;
  }

  private passo = (agora: number) => {
    this.quadro = requestAnimationFrame(this.passo);
    const dt = Math.min(40, agora - this.ultimoToque); this.ultimoToque = agora;
    if (this.voo) {
      const k = Math.min(1, (agora - this.voo.t0) / this.voo.dur), e = 1 - (1 - k) ** 4, { de, ate } = this.voo;
      this.s = de[2] * (ate[2] / de[2]) ** e;
      // O centro acompanha a escala, para o caminho não fazer curvas
      const q = Math.abs(ate[2] / de[2] - 1) < 0.001 ? e : (1 / this.s - 1 / de[2]) / (1 / ate[2] - 1 / de[2]);
      this.lon = de[0] + (ate[0] - de[0]) * q; this.lat = de[1] + (ate[1] - de[1]) * q;
      this.sujo = true; this.limparTracos();
      if (k >= 1) this.voo = null;
      this.aoMudar?.();
    } else if (this.inercia) {
      const [vx, vy] = this.inercia, trava = Math.exp(-dt / 240);
      this.lon -= (vx * dt) / this.s / ENCOLHE; this.lat += (vy * dt) / this.s;
      this.acertar();
      this.inercia = Math.hypot(vx, vy) < 0.02 ? null : [vx * trava, vy * trava];
      this.sujo = true; this.limparTracos(); this.aoMudar?.();
    }
    if (this.parado) return;
    if (this.sujo) { this.sujo = false; this.prepararFatias(); this.pintarFundo(); this.pintarLinhas(); }
    if (this.fu && !this.reduzido && this.camada) this.pintarTracos();
  };

  private transformar(c: CanvasRenderingContext2D, k: number) {
    c.setTransform(k * this.s, 0, 0, k * this.s, k * (this.w / 2 - this.lon * ENCOLHE * this.s), k * (this.h / 2 + this.lat * this.s));
  }

  private pintarFundo() {
    const c = this.fundo.getContext("2d")!, cam = this.camada;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = cam?.id === "satelite" ? "#0b1320" : cam?.id === "nuvens" ? "#8fbbe4" : "#dbe6ef";
    c.fillRect(0, 0, this.w, this.h);
    if (cam?.id === "satelite") {
      if (this.imagem?.complete && this.imagem.naturalWidth) {
        c.imageSmoothingQuality = "high";
        c.drawImage(this.imagem, this.px(LIMITES.oeste), this.py(LIMITES.norte), (LIMITES.este - LIMITES.oeste) * ENCOLHE * this.s, (LIMITES.norte - LIMITES.sul) * this.s);
      }
      return;
    }
    if (cam && (cam.id === "chuva" || cam.id === "nuvens")) {
      this.transformar(c, 1); c.fillStyle = cam.id === "nuvens" ? "#8fb48f" : "#f1efe8"; c.fill(this.terra!, "evenodd"); c.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (!cam || !this.f || !this.tab) return;
    const q = this.w < 700 ? 3 : 4, W = Math.ceil(this.w / q) + 1, H = Math.ceil(this.h / q) + 1;
    if (this.pequena.width !== W || this.pequena.height !== H) { this.pequena.width = W; this.pequena.height = H; }
    const pc = this.pequena.getContext("2d")!, img = pc.createImageData(W, H), px = new Uint32Array(img.data.buffer);
    const { nx, ny, oeste, norte, passo } = this.ix.grelha, f = this.f, { t, min, k } = this.tab, fator = cam.fator, raiz = cam.id === "chuva", N = t.length - 1;
    const xi = new Int32Array(W), xf = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      const g = limitar((this.lon + ((x + 0.5) * q - this.w / 2) / this.s / ENCOLHE - oeste) / passo, 0, nx - 1.001);
      xi[x] = g | 0; xf[x] = g - xi[x];
    }
    for (let y = 0, p = 0; y < H; y++) {
      const g = limitar((norte - (this.lat - ((y + 0.5) * q - this.h / 2) / this.s)) / passo, 0, ny - 1.001), y0 = g | 0, fy = g - y0, l0 = y0 * nx, l1 = l0 + nx;
      for (let x = 0; x < W; x++, p++) {
        const i = xi[x], a = xf[x];
        const v = ((f[l0 + i] * (1 - a) + f[l0 + i + 1] * a) * (1 - fy) + (f[l1 + i] * (1 - a) + f[l1 + i + 1] * a) * fy) * fator;
        let n = (v - min) * k;
        if (raiz) n = Math.sqrt(Math.max(0, n) * N);
        px[p] = t[n <= 0 || n !== n ? 0 : n >= N ? N : n | 0];
      }
    }
    pc.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    c.drawImage(this.pequena, 0, 0, W * q, H * q);
  }

  private pintarLinhas() {
    const c = this.linhas.getContext("2d")!, k = this.dpr, cam = this.camada, sat = cam?.id === "satelite";
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.linhas.width, this.linhas.height);
    this.transformar(c, k);
    if (cam?.tapa === "terra") { c.fillStyle = "#e9e8e2"; c.fill(this.terra!, "evenodd"); }
    if (cam?.tapa === "mar") {
      const p = new Path2D(); p.rect(-60, -80, 80, 80); p.addPath(this.terra!);
      c.fillStyle = "#dbe6ef"; c.fill(p, "evenodd");
    }
    c.lineJoin = "round";
    c.strokeStyle = sat ? "rgb(120 200 255 / 0.55)" : "rgb(16 28 48 / 0.42)"; c.lineWidth = 0.8 / this.s; c.stroke(this.terra!);
    c.strokeStyle = sat ? "rgb(150 215 255 / 0.95)" : "rgb(14 24 42 / 0.9)"; c.lineWidth = 1.35 / this.s; c.stroke(this.portugal!);
    c.setTransform(k, 0, 0, k, 0, 0);
    if (cam?.id === "pressao") this.isobaras(c);
    if (this.reduzido && this.fu) this.setas(c);
    this.valores(c);
    if (this.marca) {
      const x = this.px(this.marca.lon), y = this.py(this.marca.lat);
      c.beginPath(); c.arc(x, y, 8, 0, 7); c.fillStyle = "#fff"; c.fill(); c.beginPath(); c.arc(x, y, 5, 0, 7); c.fillStyle = "#1c3fae"; c.fill();
    }
  }

  /** Os valores nos lugares (ou nas estações): primeiro os principais, e só onde há espaço. */
  private valores(c: CanvasRenderingContext2D) {
    const cam = this.camada;
    if (!cam) return;
    const sat = cam.id === "satelite";
    if (!sat && !this.f) return;
    const caixas: [number, number, number, number][] = [];
    const cabe = (x: number, y: number, w: number, h: number) => {
      if (x - w / 2 < 4 || x + w / 2 > this.w - 4 || y - h / 2 < 4 || y + h / 2 > this.h - 4) return false;
      for (const b of caixas) if (Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < (b[3] + h) / 2) return false;
      caixas.push([x, y, w, h]); return true;
    };
    if (this.marca) caixas.push([this.px(this.marca.lon), this.py(this.marca.lat), 22, 22]);
    const familia = getComputedStyle(this.linhas).fontFamily, perto = this.s > 78;
    const fmt = (v: number) => v.toFixed(cam.id === "chuva" && v >= 10 ? 0 : cam.casas).replace(".", ",").replace(/^-(0(,0)?)$/, "$1").replace("-", "−");
    const pontos: { nome: string; lat: number; lon: number; v?: number }[] = this.estacoes
      ? this.estacoes
      : cam.tapa === "terra" ? NO_MAR.map(([nome, lat, lon]) => ({ nome, lat, lon })) : [...this.desenho.lugares].sort((a, b) => b[4] - a[4]).map((l) => ({ nome: l[1], lat: l[2], lon: l[3] }));
    const maximo = this.w < 700 ? 34 : 90;
    let n = 0;
    c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    for (const p of pontos) {
      if (n >= maximo) break;
      // Um valor meio tapado pela lista das camadas chega-se um pouco para a direita
      const x0 = this.px(p.lon), y = this.py(p.lat), m0 = this.margens[0], x = m0 > 100 && x0 > m0 - 24 && x0 < m0 + 4 ? m0 + 4 : x0;
      if (x < -20 || y < -20 || x > this.w + 20 || y > this.h + 20) continue;
      if (sat) {
        if (!cabe(x, y, p.nome.length * 7 + 14, 26)) continue;
        c.font = `600 12px ${familia}`; c.lineWidth = 3; c.strokeStyle = "rgb(6 14 26 / 0.8)"; c.strokeText(p.nome, x, y); c.fillStyle = "#e8f4ff"; c.fillText(p.nome, x, y); n++;
        continue;
      }
      const v = p.v ?? this.lerEm(p.lat, p.lon)?.v;
      if (v === undefined || Number.isNaN(v)) continue;
      if (cam.id === "chuva" && v < 0.1 && !this.estacoes) continue;
      const t = fmt(v), comNome = perto && !this.estacoes, largura = Math.max(t.length * 9 + 12, comNome ? p.nome.length * 6.4 + 12 : 0);
      if (!cabe(x, y, largura, comNome ? 40 : 26)) continue;
      const [r, g, b, a] = cor(cam.escala, v), luz = a < 130 ? 220 : r * 0.3 + g * 0.59 + b * 0.11, claro = luz < 128 && !cam.tapa;
      const tinta = claro ? "#fff" : "#101c30", halo = claro ? "rgb(12 20 36 / 0.5)" : "rgb(255 255 255 / 0.82)";
      if (this.estacoes) {
        c.beginPath(); c.roundRect(x - largura / 2, y - 11, largura, 22, 11); c.fillStyle = `rgb(${r} ${g} ${b})`; c.fill(); c.lineWidth = 1.6; c.strokeStyle = "#fff"; c.stroke();
        c.font = `740 13px ${familia}`; c.fillStyle = tinta; c.fillText(t, x, y + 0.5); n++;
        continue;
      }
      c.strokeStyle = halo; c.fillStyle = tinta;
      c.font = `760 ${comNome ? 17 : 15}px ${familia}`; c.lineWidth = 3.4; c.strokeText(t, x, y - (comNome ? 7 : 0)); c.fillText(t, x, y - (comNome ? 7 : 0));
      if (comNome) { c.font = `560 11.5px ${familia}`; c.lineWidth = 3; c.strokeText(p.nome, x, y + 10); c.fillText(p.nome, x, y + 10); }
      n++;
    }
  }

  /** Linhas de igual pressão, de 4 em 4 hPa, com o valor, e os centros de alta (A) e baixa (B) pressão. */
  private isobaras(c: CanvasRenderingContext2D) {
    if (!this.f) return;
    const { nx, ny, oeste, norte, passo } = this.ix.grelha, f = this.f;
    const X = (g: number) => this.px(oeste + g * passo), Y = (g: number) => this.py(norte - g * passo);
    let lo = Infinity, hi = -Infinity;
    for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const familia = getComputedStyle(this.linhas).fontFamily;
    const rotulos: [number, number, string][] = [];
    for (let p = Math.ceil(lo / 4) * 4; p <= hi; p += 4) {
      c.beginPath();
      let conta = 0;
      for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
        const a = f[y * nx + x], b = f[y * nx + x + 1], d = f[(y + 1) * nx + x], e = f[(y + 1) * nx + x + 1];
        const s: [number, number][] = [];
        if ((a < p) !== (b < p)) s.push([x + (p - a) / (b - a), y]);
        if ((b < p) !== (e < p)) s.push([x + 1, y + (p - b) / (e - b)]);
        if ((d < p) !== (e < p)) s.push([x + (p - d) / (e - d), y + 1]);
        if ((a < p) !== (d < p)) s.push([x, y + (p - a) / (d - a)]);
        for (let i = 0; i + 1 < s.length; i += 2) {
          const x1 = X(s[i][0]), y1 = Y(s[i][1]);
          c.moveTo(x1, y1); c.lineTo(X(s[i + 1][0]), Y(s[i + 1][1]));
          if (x1 > 40 && x1 < this.w - 40 && y1 > 40 && y1 < this.h - 40 && conta++ % 46 === 20) rotulos.push([x1, y1, String(p)]);
        }
      }
      c.strokeStyle = "rgb(20 24 40 / 0.62)"; c.lineWidth = p % 20 === 0 ? 1.8 : 1; c.stroke();
    }
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = `640 11.5px ${familia}`;
    for (const [x, y, t] of rotulos) { c.lineWidth = 4; c.strokeStyle = "rgb(255 255 255 / 0.85)"; c.strokeText(t, x, y); c.fillStyle = "#1a2136"; c.fillText(t, x, y); }
    const R = 9;
    for (let y = 2; y < ny - 2; y++) for (let x = 2; x < nx - 2; x++) {
      const v = f[y * nx + x];
      let alto = true, baixo = true;
      for (let b = Math.max(0, y - R); b <= Math.min(ny - 1, y + R) && (alto || baixo); b++) for (let a = Math.max(0, x - R); a <= Math.min(nx - 1, x + R); a++) {
        const q = f[b * nx + a];
        if (a === x && b === y) continue;
        if (q >= v) alto = false;
        if (q <= v) baixo = false;
        if (!alto && !baixo) break;
      }
      if (!alto && !baixo) continue;
      const px = X(x), py = Y(y);
      c.font = `820 34px ${familia}`; c.lineWidth = 5; c.strokeStyle = "rgb(255 255 255 / 0.9)"; c.strokeText(alto ? "A" : "B", px, py); c.fillStyle = alto ? "#8a4310" : "#4b2a8c"; c.fillText(alto ? "A" : "B", px, py);
      c.font = `700 12.5px ${familia}`; c.lineWidth = 4; c.strokeText(v.toFixed(0), px, py + 25); c.fillText(v.toFixed(0), px, py + 25);
    }
  }

  /** Sem movimento (para quem o pede): setas paradas em vez dos traços. */
  private setas(c: CanvasRenderingContext2D) {
    c.strokeStyle = "rgb(16 28 48 / 0.6)"; c.lineWidth = 1.3;
    for (let y = 24; y < this.h; y += 46) for (let x = 24; x < this.w; x += 46) {
      const [la, lo] = this.geo(x, y), u = noPonto(this.fu!, this.ix, la, lo), v = noPonto(this.fv!, this.ix, la, lo), m = Math.hypot(u, v);
      if (!(m > 0.2)) continue;
      const a = Math.atan2(-v, u), L = limitar(m * 1.4, 6, 18), ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
      c.beginPath(); c.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L); c.lineTo(ex, ey);
      c.lineTo(ex - 5 * Math.cos(a - 0.5), ey - 5 * Math.sin(a - 0.5)); c.moveTo(ex, ey); c.lineTo(ex - 5 * Math.cos(a + 0.5), ey - 5 * Math.sin(a + 0.5)); c.stroke();
    }
  }

  private limparTracos() { const c = this.tracos.getContext("2d")!; c.clearRect(0, 0, this.tracos.width, this.tracos.height); }
  private nascer(i: number, idade = false) {
    this.pts[i * 3] = Math.random() * this.w; this.pts[i * 3 + 1] = Math.random() * this.h; this.pts[i * 3 + 2] = idade ? Math.random() * 110 : 50 + Math.random() * 70;
  }
  private pintarTracos() {
    const c = this.tracos.getContext("2d")!, cam = this.camada!, n = this.pts.length / 3, ondas = cam.id === "ondas";
    c.globalCompositeOperation = "destination-in"; c.fillStyle = "rgb(0 0 0 / 0.935)"; c.fillRect(0, 0, this.w, this.h); c.globalCompositeOperation = "source-over";
    const vel = 0.11 * Math.sqrt(this.s / 60) * (ondas ? 0.55 : 1), escuros = new Path2D(), claros = new Path2D(), limiar = ondas ? 4 : 13;
    const g = this.ix.grelha, u = this.fu!, v = this.fv!;
    for (let i = 0; i < n; i++) {
      const x = this.pts[i * 3], y = this.pts[i * 3 + 1];
      if ((this.pts[i * 3 + 2] -= 1) < 0 || x < 0 || y < 0 || x > this.w || y > this.h) { this.nascer(i); continue; }
      const gx = limitar(Math.round((this.lon + (x - this.w / 2) / this.s / ENCOLHE - g.oeste) / g.passo), 0, g.nx - 1), gy = limitar(Math.round((g.norte - (this.lat - (y - this.h / 2) / this.s)) / g.passo), 0, g.ny - 1), k = gy * g.nx + gx;
      const du = u[k], dv = v[k];
      if (du !== du) { this.nascer(i); continue; }
      const nx = x + du * vel, ny = y - dv * vel, forte = ondas ? this.f![k] > limiar : du * du + dv * dv > limiar * limiar;
      const p = forte ? claros : escuros;
      p.moveTo(x, y); p.lineTo(nx, ny);
      this.pts[i * 3] = nx; this.pts[i * 3 + 1] = ny;
    }
    c.lineWidth = 1.35; c.lineCap = "round";
    c.strokeStyle = "rgb(20 36 66 / 0.62)"; c.stroke(escuros);
    c.strokeStyle = "rgb(255 255 255 / 0.85)"; c.stroke(claros);
  }
}
