"use client";

/**
 * O mapa das redes de uma região: a terra e a água, os limites e os nomes dos municípios e das freguesias, o traçado
 * de todas as linhas (os autocarros finos, o metro por cima, mais grosso), as paragens e as estações, e os nomes das
 * paragens quando se aproxima. Por cima, a linha ou a paragem escolhida e o caminho calculado.
 *
 * Desenho em canvas, numa camada guardada: enquanto se arrasta ou aproxima, mexe-se a imagem já desenhada (rápido
 * no telemóvel) e só se volta a desenhar tudo quando o mapa para. Um dedo arrasta (com inércia), dois aproximam,
 * dois toques seguidos aproximam; um toque longo (ou o botão direito) escolhe a partida ou a chegada.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

import { METROS_POR_UNIDADE } from "@/lib/transportesTipos";

import type { DadosRegiao } from "./dadosRegiao";
import type { Grafo, Opcao, Ponto } from "./planeador";

export type Escolha = { tipo: "linha"; rede: number; id: string } | { tipo: "paragem"; rede: number; i: number } | { tipo: "lugar"; i: number } | null;
export type QualPonto = "origem" | "destino";

export interface ControloMapa {
  enquadrar: (x0: number, y0: number, x1: number, y1: number, animar?: boolean) => void;
  verTudo: () => void;
  ecraInteiro: () => void;
}

interface Vista { s: number; tx: number; ty: number }

interface Props {
  dados: DadosRegiao | null;
  erro: boolean;
  escolha: Escolha;
  aoEscolher: (e: Escolha) => void;
  grafo: Grafo | null;
  opcao: Opcao | null;
  origem: Ponto | null;
  destino: Ponto | null;
  aEscolher: QualPonto | null;
  aoPonto: (qual: QualPonto, p: Ponto) => void;
  pedirNomes: () => void;
  rotulo: string;
  emEcraInteiro: boolean;
  mudarEcraInteiro: (v: boolean) => void;
  children?: React.ReactNode;
}

const MARGEM = 0.3; // da camada guardada, à volta do ecrã, para se ver o mapa ao arrastar
const MPP_MINIMO = 1.3; // metros por píxel com o mapa todo aproximado

/** Os lugares conhecidos aparecem ao aproximar; mais afastado, só os mais conhecidos. */
const lugarVisivel = (links: number, mpp: number) => mpp < 5 || (mpp < 15 && links >= 4) || (mpp < 40 && links >= 12);

interface Cores { mar: string; terra: string; costa: string; limite: string; paragem: string; lugar: string; tinta: string; tinta2: string; tinta3: string; fundo: string; letra: string }

function lerCores(el: HTMLElement): Cores {
  const cs = getComputedStyle(el);
  const v = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
  return {
    mar: v("--tr-mar", "#d6e3e9"), terra: v("--tr-terra", "#f6f6f2"), costa: v("--tr-costa", "#b9c9d1"), limite: v("--tr-limite", "#c3c8cc"),
    paragem: v("--tr-paragem", "#8f98a3"), lugar: v("--tr-lugar", "#6a4c93"), tinta: v("--tinta", "#18202b"), tinta2: v("--tinta-2", "#3c4652"), tinta3: v("--tinta-3", "#56606c"),
    fundo: v("--superficie", "#ffffff"), letra: getComputedStyle(document.body).fontFamily,
  };
}

/** O troço de um traçado entre dois pontos (os vértices mais perto de cada um), ou nada se o traçado não passa lá. */
function troco(pontos: Float32Array[], ax: number, ay: number, bx: number, by: number): Float32Array | null {
  let melhor: Float32Array | null = null, erro = Infinity;
  for (const a of pontos) {
    let ia = -1, da = Infinity, ib = -1, db = Infinity;
    for (let k = 0; k < a.length; k += 2) {
      const d1 = (a[k] - ax) ** 2 + (a[k + 1] - ay) ** 2, d2 = (a[k] - bx) ** 2 + (a[k + 1] - by) ** 2;
      if (d1 < da) { da = d1; ia = k; }
      if (d2 < db) { db = d2; ib = k; }
    }
    if (ia < 0 || ib <= ia || da > 225 || db > 225) continue; // a mais de ~170 m do traçado, ou ao contrário
    if (da + db < erro) { erro = da + db; melhor = a.subarray(ia, ib + 2); }
  }
  return melhor;
}

export const MapaTransportes = forwardRef<ControloMapa, Props>(function MapaTransportes(props, ref) {
  const { dados, erro, escolha, aoEscolher, grafo, opcao, origem, destino, aEscolher, aoPonto, pedirNomes, rotulo, emEcraInteiro, mudarEcraInteiro, children } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const vista = useRef<Vista>({ s: 1, tx: 0, ty: 0 });
  const ajuste = useRef<Vista>({ s: 1, tx: 0, ty: 0 });
  const tamanho = useRef({ w: 0, h: 0, dpr: 1 });
  const camada = useRef<{ c: HTMLCanvasElement; v: Vista; chave: string } | null>(null);
  const pedido = useRef(0);
  const interagir = useRef(0); // dedos no ecrã + animações a correr
  const refazer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animacao = useRef(0);
  const reduzido = useRef(false);
  const estado = useRef({ escolha, opcao, origem, destino, grafo, aEscolher });
  estado.current = { escolha, opcao, origem, destino, grafo, aEscolher };
  const [menu, setMenu] = useState<{ x: number; y: number; p: Ponto } | null>(null);
  const [aCarregar, setACarregar] = useState(true);

  // --- A camada guardada: o mapa todo -------------------------------------------------------------
  const pintar = useCallback((g: CanvasRenderingContext2D, v: Vista, w: number, h: number, dpr: number, cores: Cores) => {
    if (!dados) return;
    const mpp = METROS_POR_UNIDADE / v.s;
    const realce = estado.current.escolha?.tipo === "linha" || !!estado.current.opcao;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = cores.mar;
    g.fillRect(0, 0, w, h);
    // Terra, costa e limites dos municípios (em coordenadas do mapa)
    g.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.tx, dpr * v.ty);
    g.fillStyle = cores.terra;
    g.fill(dados.terra, "evenodd");
    g.lineJoin = "round"; g.lineCap = "round";
    g.strokeStyle = cores.costa; g.lineWidth = 0.9 / v.s;
    g.stroke(dados.terra);
    g.strokeStyle = cores.limite; g.lineWidth = (mpp < 30 ? 1.3 : 1) / v.s;
    g.setLineDash([4 / v.s, 3 / v.s]);
    g.stroke(dados.limites);
    g.setLineDash([]);
    const visivel = (d: { x0: number; y0: number; x1: number; y1: number }) =>
      !(d.x1 * v.s + v.tx < 0 || d.x0 * v.s + v.tx > w || d.y1 * v.s + v.ty < 0 || d.y0 * v.s + v.ty > h);
    // Autocarros: traços finos, com a cor da linha (cinzentos quando há uma linha ou um caminho escolhido)
    for (const r of dados.redes) {
      if (r.modo !== "autocarro") continue;
      g.lineWidth = Math.min(3, Math.max(0.6, 0.5 + 18 / mpp)) / v.s;
      g.globalAlpha = realce ? 0.25 : Math.min(0.75, 0.35 + 6 / mpp);
      for (const d of r.desenhos) {
        if (!visivel(d) || !d.caminho) continue;
        g.strokeStyle = realce ? cores.paragem : d.cor;
        g.stroke(d.caminho);
      }
    }
    g.globalAlpha = 1;
    // Metro: traços grossos, com uma margem da cor da terra
    for (const r of dados.redes) {
      if (r.modo !== "metro") continue;
      const largura = Math.min(7, Math.max(2.2, 1.6 + 40 / mpp));
      g.globalAlpha = realce ? 0.35 : 1;
      for (const pass of [0, 1]) {
        for (const d of r.desenhos) {
          if (!visivel(d) || !d.caminho) continue;
          g.strokeStyle = pass === 0 ? (!realce && d.borda ? d.borda : cores.terra) : realce ? cores.paragem : d.cor;
          g.lineWidth = (pass === 0 ? largura + (!realce && d.borda ? 1.8 : 2.4) : largura) / v.s;
          g.stroke(d.caminho);
        }
      }
      g.globalAlpha = 1;
    }
    // Paragens (em píxeis)
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lado = mpp > 80 ? 1.1 : mpp > 30 ? 1.6 : mpp > 10 ? 2.4 : mpp > 4 ? 3.2 : 4.2;
    for (const r of dados.redes) {
      if (r.modo !== "autocarro") continue;
      g.fillStyle = cores.paragem;
      g.globalAlpha = Math.min(0.9, 0.35 + 8 / mpp);
      for (let i = 0; i < r.n; i++) {
        const x = r.X[i] * v.s + v.tx, y = r.Y[i] * v.s + v.ty;
        if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
        g.fillRect(x - lado / 2, y - lado / 2, lado, lado);
      }
    }
    g.globalAlpha = 1;
    const raio = mpp > 60 ? 2.2 : mpp > 20 ? 3.2 : mpp > 6 ? 4.4 : 5.6;
    for (const r of dados.redes) {
      if (r.modo !== "metro" || mpp > 75) continue; // afastado, o metro vê-se só pelas linhas
      g.lineWidth = mpp > 60 ? 1.2 : 1.8;
      g.strokeStyle = cores.tinta; g.fillStyle = cores.fundo;
      for (let i = 0; i < r.n; i++) {
        const x = r.X[i] * v.s + v.tx, y = r.Y[i] * v.s + v.ty;
        if (x < -8 || y < -8 || x > w + 8 || y > h + 8) continue;
        g.beginPath(); g.arc(x, y, raio, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    }

    // Lugares conhecidos: um quadrado pequeno
    const ladoL = mpp > 15 ? 7 : 9;
    for (const c of dados.conhecidos) {
      if (!lugarVisivel(c.links, mpp)) continue;
      const x = c.x * v.s + v.tx, y = c.y * v.s + v.ty;
      if (x < -10 || y < -10 || x > w + 10 || y > h + 10) continue;
      g.beginPath(); g.roundRect(x - ladoL / 2, y - ladoL / 2, ladoL, ladoL, 2);
      g.fillStyle = cores.lugar; g.fill(); g.lineWidth = 1.5; g.strokeStyle = cores.fundo; g.stroke();
    }

    // Nomes: municípios, estações, lugares conhecidos, freguesias e, bem perto, as paragens; sem se sobreporem
    const ocupados: [number, number, number, number][] = [];
    const livre = (x0: number, y0: number, x1: number, y1: number) => {
      for (const [a, b, c, d] of ocupados) if (x0 < c && x1 > a && y0 < d && y1 > b) return false;
      return true;
    };
    const escrever = (texto: string, x: number, y: number, tam: number, peso: number, cor: string, alinhar: "center" | "left", halo: string) => {
      g.font = `${peso} ${tam}px ${cores.letra}`;
      const m = g.measureText(texto).width;
      const x0 = alinhar === "center" ? x - m / 2 : x, y0 = y - tam * 0.8;
      if (x0 < 2 || x0 + m > w - 2 || y0 < 2 || y + tam * 0.3 > h - 2) return false;
      if (!livre(x0 - 3, y0 - 2, x0 + m + 3, y + tam * 0.35 + 2)) return false;
      ocupados.push([x0 - 3, y0 - 2, x0 + m + 3, y + tam * 0.35 + 2]);
      g.textAlign = alinhar; g.lineWidth = 3.2; g.lineJoin = "round"; g.strokeStyle = halo; g.fillStyle = cor;
      g.strokeText(texto, x, y); g.fillText(texto, x, y);
      return true;
    };
    // As estações ocupam o seu lugar primeiro (os nomes não ficam por cima delas)
    for (const r of dados.redes) {
      if (r.modo !== "metro" || mpp > 75) continue;
      for (let i = 0; i < r.n; i++) {
        const x = r.X[i] * v.s + v.tx, y = r.Y[i] * v.s + v.ty;
        ocupados.push([x - raio - 1, y - raio - 1, x + raio + 1, y + raio + 1]);
      }
    }
    for (const c of dados.conhecidos) {
      if (!lugarVisivel(c.links, mpp)) continue;
      const x = c.x * v.s + v.tx, y = c.y * v.s + v.ty;
      ocupados.push([x - ladoL / 2 - 1, y - ladoL / 2 - 1, x + ladoL / 2 + 1, y + ladoL / 2 + 1]);
    }
    const municipios = dados.municipios.filter((m) => m.area > (mpp > 70 ? 40 : 0));
    for (const m of municipios) escrever(m.nome, m.x * v.s + v.tx, m.y * v.s + v.ty, mpp > 60 ? 12 : 13.5, 700, cores.tinta2, "center", cores.terra);
    if (mpp < 32) {
      for (const r of dados.redes) {
        if (r.modo !== "metro" || !r.nomes) continue;
        const ordem = [...r.nomes.keys()].sort((a, b) => r.nLinhas[b] - r.nLinhas[a]);
        for (const i of ordem) {
          if (!r.nomes[i]) continue;
          escrever(r.nomes[i], r.X[i] * v.s + v.tx + raio + 4, r.Y[i] * v.s + v.ty + 4, 12, 650, cores.tinta, "left", cores.terra);
        }
      }
    }
    if (mpp < 25) {
      for (const c of dados.conhecidos) {
        if (!lugarVisivel(c.links, mpp)) continue;
        escrever(c.nome, c.x * v.s + v.tx + ladoL / 2 + 4, c.y * v.s + v.ty + 4, 11.5, 650, cores.lugar, "left", cores.terra);
      }
    }
    if (mpp < 40) {
      for (const f of dados.freguesias) {
        if (mpp > 18 && f.area < 4) continue;
        escrever(f.nome.length > 34 ? `${f.nome.slice(0, 32)}…` : f.nome, f.x * v.s + v.tx, f.y * v.s + v.ty, 11.5, 550, cores.tinta3, "center", cores.terra);
      }
    }
    if (mpp < 4.5) {
      let faltam = false;
      for (const r of dados.redes) {
        if (r.modo !== "autocarro") continue;
        if (!r.nomes) { faltam = true; continue; }
        const vistos: number[] = [];
        for (let i = 0; i < r.n; i++) {
          const x = r.X[i] * v.s + v.tx, y = r.Y[i] * v.s + v.ty;
          if (x > -20 && y > -20 && x < w + 20 && y < h + 20 && r.nomes[i]) vistos.push(i);
        }
        vistos.sort((a, b) => r.nLinhas[b] - r.nLinhas[a]);
        for (const i of vistos.slice(0, 400)) escrever(r.nomes[i], r.X[i] * v.s + v.tx + lado + 3, r.Y[i] * v.s + v.ty + 3.5, 10.5, 550, cores.tinta2, "left", cores.terra);
      }
      if (faltam) pedirNomes();
    }
  }, [dados, pedirNomes]);

  // --- Por cima: a escolha e o caminho (desenhados a cada imagem) ----------------------------------
  const pintarPorCima = useCallback((g: CanvasRenderingContext2D, v: Vista, dpr: number, cores: Cores) => {
    if (!dados) return;
    const { escolha: esc, opcao: op, origem: o, destino: d, grafo: gr } = estado.current;
    const mpp = METROS_POR_UNIDADE / v.s;
    const traco = (a: Float32Array, cor: string, largura: number, casca: string | null, tracejado = false) => {
      g.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.tx, dpr * v.ty);
      g.lineJoin = "round"; g.lineCap = "round";
      const p = new Path2D();
      p.moveTo(a[0], a[1]);
      for (let k = 2; k < a.length; k += 2) p.lineTo(a[k], a[k + 1]);
      if (casca) { g.strokeStyle = casca; g.lineWidth = (largura + 3.5) / v.s; g.setLineDash([]); g.stroke(p); }
      g.strokeStyle = cor; g.lineWidth = largura / v.s;
      g.setLineDash(tracejado ? [1 / v.s, 5 / v.s] : []);
      g.stroke(p);
      g.setLineDash([]);
    };
    const circulo = (x: number, y: number, r: number, enchimento: string, contorno: string, larg = 2) => {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.beginPath(); g.arc(x * v.s + v.tx, y * v.s + v.ty, r, 0, Math.PI * 2);
      g.fillStyle = enchimento; g.fill(); g.lineWidth = larg; g.strokeStyle = contorno; g.stroke();
    };
    if (esc?.tipo === "linha") {
      const r = dados.redes[esc.rede], dz = r?.porId.get(esc.id);
      if (r && dz) {
        const larg = r.modo === "metro" ? Math.min(8, Math.max(3.5, 2 + 40 / mpp)) : Math.min(5.5, Math.max(2.4, 1.5 + 20 / mpp));
        for (const a of dz.pontos) traco(a, dz.cor, larg, dz.borda ?? cores.fundo);
        const rr = Math.min(5, Math.max(2.6, 2 + 12 / mpp));
        for (const i of r.paragensDaLinha.get(esc.id) ?? []) circulo(r.X[i], r.Y[i], rr, cores.fundo, dz.cor, 1.6);
      }
    }
    if (esc?.tipo === "lugar") {
      const c = dados.conhecidos[esc.i];
      if (c) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.beginPath(); g.arc(c.x * v.s + v.tx, c.y * v.s + v.ty, 11, 0, Math.PI * 2);
        g.lineWidth = 2.5; g.strokeStyle = cores.lugar; g.stroke();
      }
    }
    if (esc?.tipo === "paragem") {
      const r = dados.redes[esc.rede];
      if (r) {
        circulo(r.X[esc.i], r.Y[esc.i], 4.5, cores.tinta, cores.tinta, 1);
        g.beginPath(); g.arc(r.X[esc.i] * v.s + v.tx, r.Y[esc.i] * v.s + v.ty, 11, 0, Math.PI * 2);
        g.lineWidth = 2; g.strokeStyle = cores.tinta; g.stroke();
      }
    }
    if (op && gr) {
      for (const t of op.trocos) {
        if (t.tipo === "pe") {
          traco(Float32Array.of(t.de.x, t.de.y, t.para.x, t.para.y), cores.tinta2, 3, null, true);
          continue;
        }
        const r = dados.redes[t.rede], dz = r?.porId.get(t.linha), seq = gr.pSeq[t.percurso];
        const a = seq[t.embarque], b = seq[t.saida];
        const cor = dz?.cor ?? cores.tinta, casca = dz?.borda ?? cores.fundo;
        const parte = dz ? troco(dz.pontos, gr.X[a], gr.Y[a], gr.X[b], gr.Y[b]) : null;
        let linha = parte;
        if (!linha) {
          const k = t.saida - t.embarque + 1;
          linha = new Float32Array(k * 2);
          for (let j = 0; j < k; j++) { linha[2 * j] = gr.X[seq[t.embarque + j]]; linha[2 * j + 1] = gr.Y[seq[t.embarque + j]]; }
        }
        traco(linha, cor, r?.modo === "metro" ? 6 : 5, casca);
        for (let j = t.embarque + 1; j < t.saida; j++) circulo(gr.X[seq[j]], gr.Y[seq[j]], 2.4, cores.fundo, cor, 1.4);
      }
      for (const t of op.trocos) {
        if (t.tipo !== "linha") continue;
        const seq = gr.pSeq[t.percurso], cor = dados.redes[t.rede]?.porId.get(t.linha)?.cor ?? cores.tinta;
        for (const j of [t.embarque, t.saida]) circulo(gr.X[seq[j]], gr.Y[seq[j]], 5.5, cores.fundo, cor, 3);
      }
    }
    if (o) { circulo(o.x, o.y, 8, cores.fundo, cores.tinta, 3); circulo(o.x, o.y, 3.2, cores.tinta, cores.tinta, 1); }
    if (d) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const x = d.x * v.s + v.tx, y = d.y * v.s + v.ty;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 11, y - 14, x - 9, y - 27, x, y - 27); g.bezierCurveTo(x + 9, y - 27, x + 11, y - 14, x, y);
      g.fillStyle = cores.tinta; g.fill(); g.lineWidth = 2; g.strokeStyle = cores.fundo; g.stroke();
      g.beginPath(); g.arc(x, y - 18, 3.4, 0, Math.PI * 2); g.fillStyle = cores.fundo; g.fill();
    }
  }, [dados]);

  // --- Compor: a camada guardada (mexida, se a vista mudou) e o que vai por cima --------------------
  const desenhar = useCallback(() => {
    cancelAnimationFrame(pedido.current);
    pedido.current = requestAnimationFrame(() => {
      const c = canvas.current, el = caixa.current;
      if (!c || !el || !dados) return;
      const g = c.getContext("2d");
      if (!g) return;
      const { w, h, dpr } = tamanho.current, v = vista.current;
      if (!w || !h) return;
      const cores = lerCores(el);
      const realce = estado.current.escolha?.tipo === "linha" || !!estado.current.opcao;
      const chave = `${w}x${h}x${dpr}|${cores.terra}|${cores.mar}|${realce ? 1 : 0}|${dados.redes.map((r) => (r.nomes ? 1 : 0)).join("")}`;
      const atual = camada.current;
      const igual = atual && atual.chave === chave && atual.v.s === v.s && atual.v.tx === v.tx && atual.v.ty === v.ty;
      const k = atual ? v.s / atual.v.s : 1;
      if (!igual && (interagir.current === 0 || !atual || atual.chave !== chave || k > 2.5 || k < 0.4)) {
        const m = Math.round(Math.max(w, h) * MARGEM);
        const cc = atual?.c ?? document.createElement("canvas");
        cc.width = Math.round((w + 2 * m) * dpr); cc.height = Math.round((h + 2 * m) * dpr);
        const gc = cc.getContext("2d")!;
        const vc = { s: v.s, tx: v.tx + m, ty: v.ty + m };
        pintar(gc, vc, w + 2 * m, h + 2 * m, dpr, cores);
        camada.current = { c: cc, v: { ...v }, chave };
      } else if (!igual) {
        if (refazer.current) clearTimeout(refazer.current);
        refazer.current = setTimeout(() => { refazer.current = null; if (interagir.current === 0) desenhar(); }, 140);
      }
      const cam = camada.current!;
      const m = Math.round(Math.max(w, h) * MARGEM);
      const kk = v.s / cam.v.s;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = cores.mar;
      g.fillRect(0, 0, c.width, c.height);
      g.setTransform(kk, 0, 0, kk, dpr * (v.tx - kk * (m + cam.v.tx)), dpr * (v.ty - kk * (m + cam.v.ty)));
      g.drawImage(cam.c, 0, 0);
      pintarPorCima(g, v, dpr, cores);
    });
  }, [dados, pintar, pintarPorCima]);

  // --- Tamanho e enquadramento ----------------------------------------------------------------------
  const limitar = useCallback((v: Vista): Vista => {
    if (!dados) return v;
    const { w, h } = tamanho.current;
    let { s, tx, ty } = v;
    const s2 = Math.min(METROS_POR_UNIDADE / MPP_MINIMO, Math.max(ajuste.current.s, s));
    if (s2 !== s) { const k = s2 / s; tx = w / 2 - (w / 2 - tx) * k; ty = h / 2 - (h / 2 - ty) * k; s = s2; }
    const cx = Math.min(dados.largura, Math.max(0, (w / 2 - tx) / s)), cy = Math.min(dados.altura, Math.max(0, (h / 2 - ty) / s));
    return { s, tx: w / 2 - cx * s, ty: h / 2 - cy * s };
  }, [dados]);

  const alvoDe = useCallback((x0: number, y0: number, x1: number, y1: number): Vista => {
    const { w, h } = tamanho.current;
    const s = Math.min(METROS_POR_UNIDADE / MPP_MINIMO, Math.min(w / Math.max(1, x1 - x0), h / Math.max(1, y1 - y0)) * 0.84);
    return { s, tx: w / 2 - ((x0 + x1) / 2) * s, ty: h / 2 - ((y0 + y1) / 2) * s };
  }, []);

  const animarPara = useCallback((alvo: Vista, ms = 460) => {
    cancelAnimationFrame(animacao.current);
    const v0 = { ...vista.current };
    if (reduzido.current || ms <= 0) { vista.current = alvo; desenhar(); return; }
    const { w, h } = tamanho.current;
    const c0 = { x: (w / 2 - v0.tx) / v0.s, y: (h / 2 - v0.ty) / v0.s }, c1 = { x: (w / 2 - alvo.tx) / alvo.s, y: (h / 2 - alvo.ty) / alvo.s };
    const t0 = performance.now();
    interagir.current++;
    const passo = (t: number) => {
      const u = Math.min(1, (t - t0) / ms), e = 1 - (1 - u) ** 3;
      const s = Math.exp(Math.log(v0.s) + (Math.log(alvo.s) - Math.log(v0.s)) * e);
      const cx = c0.x + (c1.x - c0.x) * e, cy = c0.y + (c1.y - c0.y) * e;
      vista.current = { s, tx: w / 2 - cx * s, ty: h / 2 - cy * s };
      if (u < 1) { desenhar(); animacao.current = requestAnimationFrame(passo); }
      else { interagir.current = Math.max(0, interagir.current - 1); vista.current = alvo; desenhar(); }
    };
    animacao.current = requestAnimationFrame(passo);
  }, [desenhar]);

  const ajustar = useCallback(() => {
    const el = caixa.current, c = canvas.current;
    if (!el || !c || !dados) return;
    const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const antes = tamanho.current;
    tamanho.current = { w, h, dpr };
    const novo = alvoDe(dados.x0, dados.y0, dados.x1, dados.y1);
    const v = vista.current;
    if (antes.w && ajuste.current.s && camada.current) {
      const cx = (antes.w / 2 - v.tx) / v.s, cy = (antes.h / 2 - v.ty) / v.s;
      vista.current = { s: v.s, tx: w / 2 - cx * v.s, ty: h / 2 - cy * v.s };
    } else vista.current = novo;
    ajuste.current = novo;
    camada.current = null;
    desenhar();
  }, [dados, alvoDe, desenhar]);

  useEffect(() => {
    reduzido.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    if (!dados) return;
    camada.current = null;
    tamanho.current = { w: 0, h: 0, dpr: 1 };
    ajustar();
    setACarregar(false);
    const ro = new ResizeObserver(() => ajustar());
    if (caixa.current) ro.observe(caixa.current);
    const mo = new MutationObserver(() => { camada.current = null; desenhar(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { ro.disconnect(); mo.disconnect(); cancelAnimationFrame(pedido.current); cancelAnimationFrame(animacao.current); };
  }, [dados, ajustar, desenhar]);

  useEffect(() => { desenhar(); }, [escolha, opcao, origem, destino, grafo, desenhar]);

  useImperativeHandle(ref, () => ({
    enquadrar: (x0, y0, x1, y1, animar = true) => animarPara(limitar(alvoDe(x0, y0, x1, y1)), animar ? 460 : 0),
    verTudo: () => animarPara({ ...ajuste.current }),
    ecraInteiro: () => mudarEcraInteiro(!emEcraInteiro),
  }), [animarPara, limitar, alvoDe, mudarEcraInteiro, emEcraInteiro]);

  // --- Tocar: paragem, linha ou ponto -----------------------------------------------------------------
  const tocar = useCallback((px: number, py: number) => {
    if (!dados) return;
    const v = vista.current;
    const qual = estado.current.aEscolher;
    if (qual) { aoPonto(qual, { x: (px - v.tx) / v.s, y: (py - v.ty) / v.s }); return; }
    setMenu(null);
    const mpp = METROS_POR_UNIDADE / v.s;
    let lugar = -1, dlug = 14 * 14;
    dados.conhecidos.forEach((c, i) => {
      if (!lugarVisivel(c.links, mpp)) return;
      const d2 = (c.x * v.s + v.tx - px) ** 2 + (c.y * v.s + v.ty - py) ** 2;
      if (d2 < dlug) { dlug = d2; lugar = i; }
    });
    if (lugar >= 0) { aoEscolher({ tipo: "lugar", i: lugar }); return; }
    // Estações primeiro (mais fáceis de acertar), depois paragens
    let melhor: { rede: number; i: number } | null = null, dist = Infinity;
    dados.redes.forEach((r, ri) => {
      const lim = (r.modo === "metro" ? 18 : 13) ** 2;
      for (let i = 0; i < r.n; i++) {
        const d2 = (r.X[i] * v.s + v.tx - px) ** 2 + (r.Y[i] * v.s + v.ty - py) ** 2;
        const peso = r.modo === "metro" ? d2 * 0.5 : d2;
        if (d2 < lim && peso < dist) { dist = peso; melhor = { rede: ri, i }; }
      }
    });
    if (melhor) { aoEscolher({ tipo: "paragem", ...(melhor as { rede: number; i: number }) }); return; }
    let linha: { rede: number; id: string } | null = null, dl = 9 * 9;
    dados.redes.forEach((r, ri) => {
      for (const d of r.desenhos) {
        for (const a of d.pontos) {
          for (let k = 2; k < a.length; k += 2) {
            const ax = a[k - 2] * v.s + v.tx, ay = a[k - 1] * v.s + v.ty, bx = a[k] * v.s + v.tx, by = a[k + 1] * v.s + v.ty;
            if ((ax < px - 12 && bx < px - 12) || (ax > px + 12 && bx > px + 12) || (ay < py - 12 && by < py - 12) || (ay > py + 12 && by > py + 12)) continue;
            const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
            const u = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
            const d2 = ((ax + u * dx - px) ** 2 + (ay + u * dy - py) ** 2) * (r.modo === "metro" ? 0.6 : 1);
            if (d2 < dl) { dl = d2; linha = { rede: ri, id: d.id }; }
          }
        }
      }
    });
    aoEscolher(linha ? { tipo: "linha", ...(linha as { rede: number; id: string }) } : null);
  }, [dados, aoEscolher, aoPonto]);

  const zoomEm = useCallback((f: number, px: number, py: number) => {
    const v = vista.current;
    const s = Math.min(METROS_POR_UNIDADE / MPP_MINIMO, Math.max(ajuste.current.s, v.s * f));
    const k = s / v.s;
    vista.current = limitar({ s, tx: px - (px - v.tx) * k, ty: py - (py - v.ty) * k });
    desenhar();
  }, [desenhar, limitar]);

  const zoomAnimado = useCallback((f: number, px: number, py: number) => {
    const v = vista.current;
    const s = Math.min(METROS_POR_UNIDADE / MPP_MINIMO, Math.max(ajuste.current.s, v.s * f));
    const k = s / v.s;
    animarPara(limitar({ s, tx: px - (px - v.tx) * k, ty: py - (py - v.ty) * k }), 300);
  }, [animarPara, limitar]);

  // --- Gestos ----------------------------------------------------------------------------------------
  useEffect(() => {
    const c = canvas.current;
    if (!c || !dados) return;
    const dedos = new Map<number, { x: number; y: number }>();
    let comeco: { x: number; y: number; t: number; mexeu: boolean } | null = null;
    let pinca: { d: number; mx: number; my: number } | null = null;
    let historico: { x: number; y: number; t: number }[] = [];
    let ultimoToque = { t: 0, x: 0, y: 0 };
    let longo: ReturnType<typeof setTimeout> | null = null;
    let inercia = 0;
    const pos = (e: PointerEvent | MouseEvent) => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const pararInercia = () => { if (inercia) { cancelAnimationFrame(inercia); inercia = 0; interagir.current = Math.max(0, interagir.current - 1); } };
    const abaixo = (e: PointerEvent) => {
      pararInercia();
      cancelAnimationFrame(animacao.current);
      const p = pos(e);
      if (dedos.size === 0) interagir.current++;
      dedos.set(e.pointerId, p);
      c.setPointerCapture(e.pointerId);
      if (dedos.size === 1) {
        comeco = { ...p, t: performance.now(), mexeu: false };
        historico = [{ ...p, t: performance.now() }];
        if (longo) clearTimeout(longo);
        longo = setTimeout(() => {
          if (comeco && !comeco.mexeu && dedos.size === 1) {
            const v = vista.current;
            setMenu({ x: comeco.x, y: comeco.y, p: { x: (comeco.x - v.tx) / v.s, y: (comeco.y - v.ty) / v.s } });
            comeco = null;
          }
        }, 550);
      }
      if (dedos.size === 2) {
        const [a, b] = [...dedos.values()];
        pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        if (comeco) comeco.mexeu = true;
      }
    };
    const mexer = (e: PointerEvent) => {
      if (!dedos.has(e.pointerId)) return;
      const antes = dedos.get(e.pointerId)!, p = pos(e);
      dedos.set(e.pointerId, p);
      if (dedos.size >= 2 && pinca) {
        const [a, b] = [...dedos.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        vista.current = { ...vista.current, tx: vista.current.tx + mx - pinca.mx, ty: vista.current.ty + my - pinca.my };
        zoomEm(d / Math.max(1, pinca.d), mx, my);
        pinca = { d, mx, my };
        return;
      }
      if (comeco && Math.hypot(p.x - comeco.x, p.y - comeco.y) > 7) comeco.mexeu = true;
      if (comeco && !comeco.mexeu) return;
      vista.current = limitar({ ...vista.current, tx: vista.current.tx + p.x - antes.x, ty: vista.current.ty + p.y - antes.y });
      const t = performance.now();
      historico.push({ ...p, t });
      historico = historico.filter((h) => t - h.t < 90);
      desenhar();
    };
    const acima = (e: PointerEvent) => {
      if (!dedos.has(e.pointerId)) return;
      const p = dedos.get(e.pointerId)!;
      dedos.delete(e.pointerId);
      if (longo) { clearTimeout(longo); longo = null; }
      if (dedos.size < 2) pinca = null;
      if (dedos.size === 1) { comeco = null; historico = []; return; }
      if (dedos.size > 0) return;
      interagir.current = Math.max(0, interagir.current - 1);
      const agora = performance.now();
      if (e.type === "pointerup" && comeco && !comeco.mexeu && agora - comeco.t < 450) {
        // Dois toques seguidos (no ecrã tátil): aproximar
        if (e.pointerType === "touch" && agora - ultimoToque.t < 320 && Math.hypot(p.x - ultimoToque.x, p.y - ultimoToque.y) < 30) {
          ultimoToque = { t: 0, x: 0, y: 0 };
          zoomAnimado(2, p.x, p.y);
        } else {
          ultimoToque = { t: agora, x: p.x, y: p.y };
          tocar(p.x, p.y);
        }
      } else if (comeco?.mexeu && historico.length >= 2) {
        // Inércia: o mapa continua com a velocidade do dedo e trava devagar
        const a = historico[0], b = historico[historico.length - 1], dt = Math.max(1, b.t - a.t);
        let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
        if (!reduzido.current && Math.hypot(vx, vy) > 0.25) {
          interagir.current++;
          let t0 = performance.now();
          const passo = (t: number) => {
            const d = Math.min(32, t - t0); t0 = t;
            vista.current = limitar({ ...vista.current, tx: vista.current.tx + vx * d, ty: vista.current.ty + vy * d });
            const f = Math.pow(0.9955, d); vx *= f; vy *= f;
            desenhar();
            if (Math.hypot(vx, vy) > 0.02) inercia = requestAnimationFrame(passo);
            else { inercia = 0; interagir.current = Math.max(0, interagir.current - 1); desenhar(); }
          };
          inercia = requestAnimationFrame(passo);
        }
      }
      comeco = null;
      desenhar();
    };
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      const p = pos(e);
      zoomEm(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022)), p.x, p.y);
      interagir.current++;
      setTimeout(() => { interagir.current = Math.max(0, interagir.current - 1); desenhar(); }, 160);
    };
    const duplo = (e: MouseEvent) => { const p = pos(e); zoomAnimado(2, p.x, p.y); };
    const contexto = (e: MouseEvent) => {
      e.preventDefault();
      const p = pos(e), v = vista.current;
      setMenu({ x: p.x, y: p.y, p: { x: (p.x - v.tx) / v.s, y: (p.y - v.ty) / v.s } });
    };
    c.addEventListener("pointerdown", abaixo);
    c.addEventListener("pointermove", mexer);
    c.addEventListener("pointerup", acima);
    c.addEventListener("pointercancel", acima);
    c.addEventListener("wheel", roda, { passive: false });
    c.addEventListener("dblclick", duplo);
    c.addEventListener("contextmenu", contexto);
    return () => {
      pararInercia();
      if (longo) clearTimeout(longo);
      c.removeEventListener("pointerdown", abaixo);
      c.removeEventListener("pointermove", mexer);
      c.removeEventListener("pointerup", acima);
      c.removeEventListener("pointercancel", acima);
      c.removeEventListener("wheel", roda);
      c.removeEventListener("dblclick", duplo);
      c.removeEventListener("contextmenu", contexto);
      interagir.current = 0;
    };
  }, [dados, zoomEm, zoomAnimado, tocar, desenhar, limitar]);

  const teclas = (e: React.KeyboardEvent) => {
    if (e.target !== caixa.current) return;
    const { w, h } = tamanho.current;
    const mover = (dx: number, dy: number) => { vista.current = limitar({ ...vista.current, tx: vista.current.tx + dx, ty: vista.current.ty + dy }); desenhar(); };
    if (e.key === "+" || e.key === "=") zoomAnimado(1.6, w / 2, h / 2);
    else if (e.key === "-") zoomAnimado(1 / 1.6, w / 2, h / 2);
    else if (e.key === "ArrowLeft") mover(80, 0);
    else if (e.key === "ArrowRight") mover(-80, 0);
    else if (e.key === "ArrowUp") mover(0, 80);
    else if (e.key === "ArrowDown") mover(0, -80);
    else if (e.key === "0") animarPara({ ...ajuste.current });
    else if (e.key === "Escape") { if (emEcraInteiro) mudarEcraInteiro(false); else { aoEscolher(null); setMenu(null); } }
    else return;
    e.preventDefault();
  };

  return (
    <div
      className={`tr-mapa${aEscolher ? " tr-mapa-escolher" : ""}`}
      ref={caixa}
      tabIndex={0}
      role="application"
      aria-roledescription="mapa"
      aria-label={rotulo}
      onKeyDown={teclas}
    >
      <canvas ref={canvas} className="tr-canvas" />
      {aCarregar && !erro && <div className="tr-a-carregar" aria-hidden="true" />}
      {erro && <p className="tr-erro">Não foi possível abrir o mapa. Recarregue a página para tentar de novo.</p>}
      <div className="tr-zoom">
        <button type="button" onClick={() => { const { w, h } = tamanho.current; zoomAnimado(1.7, w / 2, h / 2); }} aria-label="Aproximar">+</button>
        <button type="button" onClick={() => { const { w, h } = tamanho.current; zoomAnimado(1 / 1.7, w / 2, h / 2); }} aria-label="Afastar">−</button>
        <button type="button" onClick={() => animarPara({ ...ajuste.current })} aria-label="Ver a área toda">
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        </button>
      </div>
      <button type="button" className="tr-ecra" onClick={() => mudarEcraInteiro(!emEcraInteiro)} aria-pressed={emEcraInteiro} aria-label={emEcraInteiro ? "Sair do ecrã inteiro" : "Ver o mapa no ecrã inteiro"}>
        {emEcraInteiro
          ? <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M6 2v4H2M10 2v4h4M14 10h-4v4M2 10h4v4" fill="none" stroke="currentColor" strokeWidth="1.7" /></svg>
          : <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.7" /></svg>}
      </button>
      {menu && (
        <div className="tr-menu" style={{ left: Math.min(menu.x, (tamanho.current.w || 300) - 190), top: Math.min(menu.y + 8, (tamanho.current.h || 300) - 100) }} role="menu" aria-label="Este ponto">
          <button type="button" role="menuitem" onClick={() => { aoPonto("origem", menu.p); setMenu(null); }}>Partir daqui</button>
          <button type="button" role="menuitem" onClick={() => { aoPonto("destino", menu.p); setMenu(null); }}>Chegar aqui</button>
          <button type="button" role="menuitem" className="tr-menu-fechar" onClick={() => setMenu(null)} aria-label="Fechar">×</button>
        </div>
      )}
      {children}
    </div>
  );
});
