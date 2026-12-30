"use client";

/**
 * O mapa dos transportes do país, em canvas: estradas, ferrovia, metro e aeroportos, com os comboios e os metros no sítio
 * onde o horário os põe a cada hora.
 *
 * O mapa todo desenha-se numa camada guardada. Enquanto se arrasta ou aproxima, mexe-se a imagem já feita (rápido no
 * telemóvel) e só se volta a desenhar quando o mapa para. Os comboios, a escolha e os realces desenham-se por cima, a cada
 * imagem. Um dedo arrasta (com inércia), dois aproximam, dois toques seguidos aproximam.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

import { METROS_POR_UNIDADE, SERVICOS, type AeroportoMapa, type ClasseEstrada } from "@/lib/transportesTipos";

import { inteira, posicao, type Caixa, type Dados, type Rede, type Traco, type Viagem } from "./dadosRedes";

export type Camada = "comboio" | "metro" | ClasseEstrada | "portagens" | "radares" | "projeto" | "aeroportos";
export type Escolha =
  | { tipo: "estrada"; i: number; troco?: number }
  | { tipo: "linha"; i: number }
  | { tipo: "estacao"; i: number }
  | { tipo: "comboio"; v: Viagem }
  | { tipo: "aeroporto"; i: number }
  | { tipo: "radar"; i: number }
  | { tipo: "metroLinha"; k: number }
  | { tipo: "metroEstacao"; rede: number; i: number }
  | null;

export interface ControloMapa { enquadrar: (c: Caixa, animar?: boolean, folga?: number) => void; verTudo: () => void; redesenhar: () => void }

interface Vista { s: number; tx: number; ty: number }
interface Props {
  dados: Dados | null;
  detalhe: boolean;
  pedirDetalhe: () => void;
  erro: boolean;
  camadas: Record<Camada, boolean>;
  aeroportos: AeroportoMapa[];
  /** Comboios num dia útil em cada estação: as maiores aparecem primeiro. */
  peso: Map<number, number>;
  redes: Rede[];
  viagens: Viagem[];
  /** O minuto do dia que o mapa mostra; muda sem passar pelo React. */
  minuto: React.RefObject<number>;
  aAndar: boolean;
  escolha: Escolha;
  aoEscolher: (e: Escolha) => void;
  /** Espaço tapado pela ficha, em píxeis: à direita e em baixo */
  tapado: { direita: number; baixo: number };
  rotulo: string;
  children?: React.ReactNode;
}

const MARGEM = 0.25, MPP_MINIMO = 7, DETALHE = 170;
const FUNDO: ClasseEstrada[] = ["ER", "EN", "IC", "IP", "A"];
const AVIAO = "M0-10c1 0 1.7 1.3 1.7 3v3.3L10 1.8v2.4L1.7 1.7v4.1L4.3 7.900v1.700L0 8.300l-4.300 1.300V7.900l2.600-2.100V1.700L-10 4.200V1.800l8.300-5.500V-7c0-1.700.700-3 1.700-3z";

/** A espessura de cada traço, em píxeis, conforme a escala. */
const grossura = (c: ClasseEstrada | "fer" | "metro", mpp: number) => { const z = Math.max(0.6, 800 / mpp); return { A: 1.9 * z ** 0.3, IP: 1.4 * z ** 0.31, IC: 1.15 * z ** 0.33, EN: 0.62 * z ** 0.42, ER: 0.5 * z ** 0.43, fer: 1.5 * z ** 0.24, metro: 1.5 * z ** 0.32 }[c]; };

interface Cores { mar: string; terra: string; espanha: string; costa: string; limite: string; A: string; IP: string; IC: string; EN: string; ER: string; portagem: string; portagemTinta: string; radar: string; fer: string; comboio: string; urbano: string; longo: string; aviao: string; aviaoTinta: string; placa: string; placaTinta: string; placaIP: string; placaA: string; tinta: string; tinta2: string; tinta3: string; fundo: string; letra: string }
function lerCores(el: HTMLElement): Cores {
  const cs = getComputedStyle(el), v = (n: string) => cs.getPropertyValue(n).trim() || "#888";
  return {
    mar: v("--tr-mar"), terra: v("--tr-terra"), espanha: v("--tr-espanha"), costa: v("--tr-costa"), limite: v("--tr-limite"), A: v("--tr-a"), IP: v("--tr-ip"), IC: v("--tr-ic"), EN: v("--tr-en"), ER: v("--tr-er"),
    portagem: v("--tr-portagem"), portagemTinta: v("--tr-portagem-tinta"), radar: v("--tr-radar"), fer: v("--tr-fer"), comboio: v("--tr-comboio"), urbano: v("--tr-urbano"), longo: v("--tr-longo"), aviao: v("--tr-aviao"), aviaoTinta: v("--tr-aviao-tinta"), placa: v("--tr-placa"), placaTinta: v("--tr-placa-tinta"), placaIP: v("--tr-placa-ip"), placaA: v("--tr-placa-a"),
    tinta: v("--tinta"), tinta2: v("--tinta-2"), tinta3: v("--tinta-3"), fundo: v("--pedra"), letra: getComputedStyle(document.body).fontFamily,
  };
}

/** O ponto a uma certa distância ao longo de um traço. */
function pontoEm(t: Traco, alvo: number): [number, number] {
  let s = 0;
  const { p } = t;
  for (let k = 2; k < p.length; k += 2) {
    const d = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
    if (s + d >= alvo && d > 0) { const f = (alvo - s) / d; return [p[k - 2] + (p[k] - p[k - 2]) * f, p[k - 1] + (p[k + 1] - p[k - 1]) * f]; }
    s += d;
  }
  return [p[p.length - 2], p[p.length - 1]];
}

export const MapaRedes = forwardRef<ControloMapa, Props>(function MapaRedes(props, ref) {
  const { dados, detalhe, pedirDetalhe, erro, camadas, aeroportos, peso, redes, viagens, minuto, aAndar, escolha, aoEscolher, tapado, rotulo, children } = props;
  const canvas = useRef<HTMLCanvasElement>(null), caixa = useRef<HTMLDivElement>(null);
  const vista = useRef<Vista>({ s: 1, tx: 0, ty: 0 }), ajuste = useRef<Vista>({ s: 1, tx: 0, ty: 0 }), tamanho = useRef({ w: 0, h: 0, dpr: 1 });
  const camada = useRef<{ c: HTMLCanvasElement; nomes: HTMLCanvasElement; v: Vista; chave: string } | null>(null), anterior = useRef<{ c: HTMLCanvasElement; nomes: HTMLCanvasElement; v: Vista; t0: number } | null>(null);
  const pedido = useRef(0), interagir = useRef(0), refazer = useRef<ReturnType<typeof setTimeout> | null>(null), animacao = useRef(0), reduzido = useRef(false), aVista = useRef(true);
  const coresGuardadas = useRef<Cores | null>(null), realce = useRef({ t0: 0, chave: "" });
  const estado = useRef(props);
  estado.current = props;
  const [pronto, setPronto] = useState(false);
  const aviao = useRef<Path2D | null>(null), rolou = useRef(0);

  // --- As camadas guardadas: o mapa (g) e, por cima dos comboios, os nomes, as placas e os aviões (gn) --------------------------------------------------------------------
  const pintar = useCallback((g: CanvasRenderingContext2D, gn: CanvasRenderingContext2D, v: Vista, w: number, h: number, dpr: number, cores: Cores, M: number) => {
    if (!dados) return;
    const { camadas: cam, aeroportos: aer, peso: pes } = estado.current, mpp = METROS_POR_UNIDADE / v.s, perto = mpp < DETALHE && detalhe;
    const noMapa = () => g.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.tx, dpr * v.ty), noEcra = () => g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (x: number) => x * v.s + v.tx, Y = (y: number) => y * v.s + v.ty;
    const dentro = (c: Caixa) => !(X(c.x1) < -4 || X(c.x0) > w + 4 || Y(c.y1) < -4 || Y(c.y0) > h + 4);
    noEcra(); g.globalAlpha = 1;
    g.fillStyle = cores.mar; g.fillRect(0, 0, w, h);
    noMapa(); g.lineJoin = "round"; g.lineCap = "round";
    g.fillStyle = cores.espanha; g.fill(dados.espanha, "evenodd");
    g.strokeStyle = cores.costa; g.lineWidth = 5 / v.s; g.globalAlpha = 0.28; g.stroke(dados.terra); g.globalAlpha = 1;
    g.fillStyle = cores.terra; g.fill(dados.terra, "evenodd");
    g.lineWidth = 0.9 / v.s; g.stroke(dados.terra);
    if (mpp < 420) { g.strokeStyle = cores.limite; g.lineWidth = 0.8 / v.s; g.globalAlpha = Math.min(0.9, 60 / mpp + 0.25); g.setLineDash([4 / v.s, 3 / v.s]); g.stroke(dados.limites); g.setLineDash([]); g.globalAlpha = 1; }
    // As molduras das ilhas
    g.strokeStyle = cores.costa; g.lineWidth = 1 / v.s; g.globalAlpha = 0.8;
    for (const [x, y, l, a] of dados.pais.molduras) { g.beginPath(); g.roundRect(x, y, l, a, 260); g.stroke(); }
    g.globalAlpha = 1;

    // Estradas: das menores para as autoestradas
    const nasIlhas = cam.EN || cam.A;
    if (nasIlhas) { g.strokeStyle = cores.EN; g.lineWidth = Math.max(0.7, grossura("EN", mpp)) / v.s; g.stroke(dados.ilhas.outra); g.lineWidth = Math.max(1.5, grossura("IC", mpp)) / v.s; g.strokeStyle = cores.IC; g.stroke(dados.ilhas.larga); }
    for (const c of FUNDO) {
      if (!cam[c]) continue;
      const larg = grossura(c, mpp), margem = c === "A" || c === "IP" || c === "IC";
      const vs = perto ? dados.vias.filter((x) => x.e.c === c && x.detalhe).flatMap((x) => x.detalhe!.filter(dentro)) : null;
      const todos = (f: (d: Path2D) => void) => { if (vs) for (const t of vs) f(t.d); else f(dados.juntas[c]); };
      if (margem && mpp < 700) { g.strokeStyle = cores.terra; g.lineWidth = (larg + 2.2) / v.s; todos((d) => g.stroke(d)); }
      g.strokeStyle = cores[c]; g.lineWidth = larg / v.s; g.globalAlpha = c === "ER" ? Math.min(1, 0.6 + 40 / mpp) : c === "EN" ? Math.min(1, 0.75 + 40 / mpp) : 1;
      todos((d) => g.stroke(d));
      g.globalAlpha = 1;
    }
    if (cam.projeto) {
      g.setLineDash([5 / v.s, 4 / v.s]);
      for (const x of dados.vias) { const ts = (perto && x.detalheFalta) || x.geralFalta; if (!ts.length || !cam[x.e.c]) continue; g.strokeStyle = cores[x.e.c]; g.lineWidth = Math.max(1.3, grossura(x.e.c, mpp) * 0.8) / v.s; for (const t of ts) if (dentro(t)) g.stroke(t.d); }
      g.setLineDash([]);
    }
    if (cam.portagens && cam.A) { g.lineCap = "butt"; g.strokeStyle = cores.portagem; g.lineWidth = Math.max(0.8, grossura("A", mpp) * 0.42) / v.s; g.stroke(dados.desenhoPortagens); g.lineCap = "round"; }

    // Ferrovia: as linhas só de mercadorias mais finas
    if (cam.comboio) {
      const larg = grossura("fer", mpp);
      for (const passo of [0, 1]) for (const l of dados.linhas) {
        if (!dentro(l.caixa)) continue;
        g.strokeStyle = passo ? cores.fer : cores.terra; g.lineWidth = (l.passageiros ? larg : larg * 0.55) / v.s + (passo ? 0 : 2 / v.s);
        for (const t of l.tracos) g.stroke(t.d);
      }
    }
    if (cam.metro && mpp < 330) {
      const larg = grossura("metro", mpp);
      for (const passo of [0, 1]) for (const l of dados.linhasMetro) { g.strokeStyle = passo ? dados.metros[l.rede].linhas[l.i].cor : cores.terra; g.lineWidth = (larg + (passo ? 0 : 2)) / v.s; for (const t of l.tracos) if (dentro(t)) g.stroke(t.d); }
    }

    // Tudo o que tem tamanho fixo no ecrã
    noEcra();
    gn.setTransform(dpr, 0, 0, dpr, 0, 0); gn.clearRect(0, 0, w, h); gn.lineJoin = "round"; gn.lineCap = "round";
    const ocupados: number[][] = [], escritos = new Set<string>(), livre = (a: number, b: number, c: number, d: number) => { for (const o of ocupados) if (a < o[2] && c > o[0] && b < o[3] && d > o[1]) return false; return true; };
    const escrever = (texto: string, x: number, y: number, tam: number, pesoLetra: number, cor: string, alinhar: "center" | "left" | "right" = "center") => {
      gn.font = `${pesoLetra} ${tam}px ${cores.letra}`;
      const m = gn.measureText(texto).width, x0 = alinhar === "center" ? x - m / 2 : alinhar === "right" ? x - m : x;
      if (x0 < 3 || x0 + m > w - 3 || (x > M && x0 < M + 4) || (x < w - M && x0 + m > w - M - 4) || y - tam < 3 || y + tam * 0.3 > h - 3 || !livre(x0 - 4, y - tam * 0.85, x0 + m + 4, y + tam * 0.35)) return false;
      ocupados.push([x0 - 4, y - tam * 0.85, x0 + m + 4, y + tam * 0.35]); escritos.add(texto);
      gn.textAlign = "left"; gn.lineWidth = 3.4; gn.strokeStyle = cores.terra; gn.fillStyle = cor; gn.strokeText(texto, x0, y); gn.fillText(texto, x0, y);
      return true;
    };
    const bola = (x: number, y: number, r: number, dentroCor: string, fora: string, esp: number) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = dentroCor; g.fill(); g.lineWidth = esp; g.strokeStyle = fora; g.stroke(); };

    // Estações
    const nomes: [string, number, number, number][] = [];
    if (cam.comboio) {
      const r = mpp > 260 ? 1.9 : mpp > 90 ? 2.6 : mpp > 30 ? 3.6 : 4.8, minimo = mpp > 700 ? 1e9 : mpp > 420 ? 120 : mpp > 260 ? 40 : mpp > 170 ? 12 : 0;
      dados.ferrovia.estacoes.forEach(([nome, ex, ey], i) => {
        const n = pes.get(i) ?? 0;
        if (n < minimo || (mpp > 40 && !n)) return;
        const x = X(ex), y = Y(ey);
        if (x < -9 || y < -9 || x > w + 9 || y > h + 9) return;
        bola(x, y, r, cores.fundo, cores.fer, mpp > 260 ? 1.2 : 1.7);
        nomes.push([nome, x + r + 4, y + 4, n]);
      });
    }
    if (cam.metro && mpp < 80) dados.metros.forEach((m, k) => { const cor = new Map<number, string>(); for (const l of m.linhas) for (const e of l.estacoes) cor.set(e, cor.has(e) ? cores.tinta : l.cor); m.estacoes.forEach(([nome, ex, ey], i) => { const x = X(ex), y = Y(ey); if (x < -9 || y < -9 || x > w + 9 || y > h + 9) return; const r = mpp > 35 ? 2.4 : mpp > 16 ? 3.4 : 4.4; bola(x, y, r, cores.fundo, cor.get(i) ?? cores.tinta, 1.7); if (mpp < 26) nomes.push([nome, x + r + 4, y + 4, 30 + k / 9]); }); });

    // Onde se paga (praças e pórticos) e os radares: de longe um ponto; de perto o símbolo do euro e o sinal com o limite de velocidade
    const visivel = (x: number, y: number) => x > -14 && y > -14 && x < w + 14 && y < h + 14;
    if (cam.portagens && cam.A && mpp < 420) {
      const r = mpp > 150 ? 3 : mpp > 55 ? 5 : 7.5;
      for (const [px, py, portico] of dados.pracas) {
        const x = X(px), y = Y(py);
        if (!visivel(x, y)) continue;
        gn.beginPath(); gn.roundRect(x - r, y - r, 2 * r, 2 * r, r * 0.42); gn.fillStyle = cores.portagem; gn.fill(); gn.lineWidth = r > 4 ? 1.6 : 1.1; gn.strokeStyle = cores.fundo; gn.stroke();
        if (r > 4) { gn.font = `760 ${r * 1.55}px ${cores.letra}`; gn.textAlign = "center"; gn.fillStyle = cores.portagemTinta; gn.fillText("€", x, y + r * 0.56); if (portico && r > 6) gn.fillRect(x - r * 0.6, y - r * 0.82, r * 1.2, 1.3); ocupados.push([x - r - 2, y - r - 2, x + r + 2, y + r + 2]); }
      }
    }
    if (cam.radares) {
      const r = mpp > 700 ? 2.5 : mpp > 330 ? 3.4 : mpp > 130 ? 5.4 : 9.5, postos: [number, number][] = [];
      for (const [rx, ry, limite, , via] of dados.radares) {
        const x = X(rx), y = Y(ry);
        // Dois sinais quase no mesmo sítio leem-se como um; separam-se quando o mapa se aproxima
        if (!cam[dados.vias[via].e.c] || !visivel(x, y) || postos.some(([a, b]) => Math.hypot(a - x, b - y) < r * 1.35)) continue;
        postos.push([x, y]);
        gn.beginPath(); gn.arc(x, y, r + 1, 0, Math.PI * 2); gn.fillStyle = cores.fundo; gn.fill();
        gn.beginPath(); gn.arc(x, y, r, 0, Math.PI * 2); gn.fillStyle = cores.radar; gn.fill();
        gn.beginPath(); gn.arc(x, y, r * (r > 6 ? 0.74 : 0.5), 0, Math.PI * 2); gn.fillStyle = "#fff"; gn.fill();
        if (r > 6) { if (limite) { gn.font = `740 ${limite > 99 ? 7.6 : 9}px ${cores.letra}`; gn.textAlign = "center"; gn.fillStyle = "#15171c"; gn.fillText(String(limite), x, y + 3.1); } ocupados.push([x - r - 2, y - r - 2, x + r + 2, y + r + 2]); }
      }
    }
    gn.textAlign = "left";

    // Aeroportos: um avião em cada um, maior onde há mais passageiros
    if (cam.aeroportos) {
      const f = Math.min(1.35, Math.max(1, (700 / mpp) ** 0.16));
      for (const a of [...aer].reverse()) {
        const x = X(a.x), y = Y(a.y), n = a.anos[a.anos.length - 1], r = f * (a.aerodromo || n < 2e4 ? 6.5 : n < 5e5 ? 8 : n < 4e6 ? 10 : n < 1.2e7 ? 12 : 14);
        if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
        gn.beginPath(); gn.arc(x, y, r, 0, Math.PI * 2); gn.fillStyle = cores.aviao; gn.fill(); gn.lineWidth = 1.6; gn.strokeStyle = cores.fundo; gn.stroke();
        gn.save(); gn.translate(x, y); gn.rotate(Math.PI / 4); gn.scale(r / 14.5, r / 14.5); gn.fillStyle = cores.aviaoTinta; gn.fill((aviao.current ??= new Path2D(AVIAO))); gn.restore();
        ocupados.push([x - r - 2, y - r - 2, x + r + 2, y + r + 2]);
      }
    }

    // Nomes das cidades, placas das estradas e nomes das estações, sem se taparem
    // (uma cidade com um aeroporto em cima leva o nome ao lado)
    const cidade = (nome: string, x: number, y: number, tam: number, p: number, cor: string, ilha: boolean) => { if (ilha) for (const d of [10, 17, 24]) if (escrever(nome, x, y + d + 6, tam, p, cor) || escrever(nome, x + d, y + 4, tam, p, cor, "left") || escrever(nome, x - d, y + 4, tam, p, cor, "right")) return; for (const d of [0, 11, 18, 25, 32]) if (escrever(nome, x, y - 7 - d, tam, p, cor) || (d && (escrever(nome, x - d, y + 4, tam, p, cor, "right") || escrever(nome, x + d, y + 4, tam, p, cor, "left") || escrever(nome, x, y + d + 8, tam, p, cor)))) return; };
    for (const [nome, cx, cy, nivel] of dados.pais.cidades) if (nivel === 1 && mpp > 30) cidade(nome, X(cx), Y(cy), mpp > 500 ? 12.5 : 14, 660, cores.tinta, cx < dados.pais.continente[0]);
    const placas = (c: ClasseEstrada) => {
      if (!cam[c]) return;
      const espaco = (c === "A" ? 230 : c === "IP" ? 210 : 190) / v.s, tam = mpp > 500 ? 9.5 : 10.5, clara = c !== "A" && c !== "IP";
      for (const x of [...dados.vias].filter((q) => q.e.c === c && q.e.n.length < 9 && (q.geral.length || q.detalhe?.length)).sort((a, b) => b.e.km - a.e.km)) {
        const ts = (perto && x.detalhe) || x.geral, maior = Math.max(...ts.map((t) => t.comp));
        gn.font = `680 ${tam}px ${cores.letra}`;
        const m = gn.measureText(x.e.n).width / 2 + 4, a = tam / 2 + 2.6, postas: [number, number][] = [];
        for (const t of ts) {
          if (!dentro(t) || t.comp < Math.min(maior, 40 / v.s) || t.comp < 20 / v.s) continue;
          const n = Math.min(60, Math.max(1, Math.round(t.comp / espaco)));
          for (let k = 0; k < n; k++) for (const desvio of [0, 0.14, -0.14, 0.28, -0.28]) {
            const [px, py] = pontoEm(t, ((k + 0.5 + desvio) / n) * t.comp), sx = X(px), sy = Y(py);
            if (sx < 16 || sy < 10 || sx > w - 16 || sy > h - 10 || !livre(sx - m - 2, sy - a - 2, sx + m + 2, sy + a + 2) || postas.some(([ax, ay]) => Math.hypot(ax - sx, ay - sy) < 110)) continue;
            postas.push([sx, sy]);
            ocupados.push([sx - m - 2, sy - a - 2, sx + m + 2, sy + a + 2]);
            gn.beginPath(); gn.roundRect(sx - m, sy - a, 2 * m, 2 * a, 3); gn.fillStyle = c === "A" ? cores.placaA : c === "IP" ? cores.placaIP : cores.placa; gn.fill();
            gn.lineWidth = 1; gn.strokeStyle = clara ? cores.placaTinta : cores.fundo; gn.stroke();
            gn.fillStyle = clara ? cores.placaTinta : "#fff"; gn.textAlign = "center"; gn.fillText(x.e.n, sx, sy + tam * 0.36);
            break;
          }
        }
      }
      gn.textAlign = "left";
    };
    if (mpp < 1300) placas("A");
    nomes.sort((a, b) => b[3] - a[3]);
    if (mpp < 95) for (const [nome, x, y] of nomes.slice(0, 260)) escrever(nome, x, y, 11.5, 600, cores.tinta2, "left");
    for (const [nome, cx, cy, nivel] of dados.pais.cidades) if (nivel !== 1 && mpp < 620) escrever(nome, X(cx), Y(cy) - 6, 12, 580, cores.tinta2);
    if (mpp < 640) placas("IP");
    if (mpp < 520) placas("IC");
    if (mpp < 330) for (const [nome, cx, cy, area] of dados.pais.concelhos) if (area > mpp * 1.1 && !escritos.has(nome)) escrever(nome, X(cx), Y(cy), 11.5, 520, cores.tinta3);
    if (mpp < 210) placas("EN");
    if (mpp < 150) placas("ER");
    if (mpp >= 95 && mpp < 200) for (const [nome, x, y, n] of nomes.slice(0, 80)) if (n > mpp / 2) escrever(nome, x, y, 11, 580, cores.tinta2, "left");
  }, [dados, detalhe]);

  // --- Por cima: a escolha e os comboios --------------------------------------------------------------------
  const pintarPorCima = useCallback((g: CanvasRenderingContext2D, v: Vista, w: number, h: number, dpr: number, cores: Cores, agora: number, final: boolean) => {
    if (!dados) return;
    const { escolha: esc, camadas: cam, redes: rs, viagens: vs, minuto: min, aeroportos: aer } = estado.current, m = min.current, mpp = METROS_POR_UNIDADE / v.s;
    const f = reduzido.current ? 1 : Math.min(1, (agora - realce.current.t0) / 900), sai = 1 - (1 - f) ** 3, X = (x: number) => x * v.s + v.tx, Y = (y: number) => y * v.s + v.ty;
    const noMapa = () => g.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.tx, dpr * v.ty), noEcra = () => g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.lineJoin = "round"; g.lineCap = "round";
    const pulsar = (x: number, y: number, r: number, cor: string) => { noEcra(); const u = reduzido.current ? 0.4 : (agora % 1800) / 1800; g.beginPath(); g.arc(X(x), Y(y), r + 14 * u, 0, Math.PI * 2); g.globalAlpha = 0.7 * (1 - u); g.lineWidth = 2.5; g.strokeStyle = cor; g.stroke(); g.globalAlpha = 1; g.beginPath(); g.arc(X(x), Y(y), r, 0, Math.PI * 2); g.lineWidth = 2.5; g.stroke(); };
    const ponto = (x: number, y: number, r: number, dentroCor: string, fora: string, esp: number) => { g.beginPath(); g.arc(X(x), Y(y), r, 0, Math.PI * 2); g.fillStyle = dentroCor; g.fill(); if (esp) { g.lineWidth = esp; g.strokeStyle = fora; g.stroke(); } };
    // O traço escolhido cresce ao longo da estrada e o resto do mapa fica mais claro
    const acender = (ts: Traco[], cor: string, larg: number, borda = cores.fundo, cresce = true) => {
      noMapa();
      for (const passo of [0, 1]) { g.strokeStyle = passo ? cor : borda; g.lineWidth = (larg + (passo ? 0 : 3.4)) / v.s; for (const t of ts) { if (cresce && sai < 1) g.setLineDash([Math.max(0.01, t.comp * sai), t.comp * 2 + 9]); g.stroke(t.d); } g.setLineDash([]); }
    };
    if (!final) {
    if (esc && esc.tipo !== "estacao" && esc.tipo !== "aeroporto" && esc.tipo !== "metroEstacao" && esc.tipo !== "radar") { noEcra(); g.globalAlpha = 0.62 * sai; g.fillStyle = cores.terra; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    if (esc?.tipo === "estrada") {
      const perto = mpp < DETALHE, r = inteira(dados, esc.i), membros = r.p.m.map((i) => dados.vias[i]), via = membros[0], larg = Math.max(3.6, grossura(via.e.c, mpp) * 1.35), cor = via.e.c === "EN" || via.e.c === "ER" ? cores.tinta : cores[via.e.c];
      const falta = membros.flatMap((v) => (perto && v.detalheFalta) || v.geralFalta), [outros, ligacoes] = (perto && r.detalhe) || [r.outros, r.ligacoes];
      if (falta.length) { noMapa(); g.setLineDash([6 / v.s, 5 / v.s]); g.strokeStyle = cores[via.e.c]; g.lineWidth = Math.max(2, larg * 0.6) / v.s; for (const t of falta) g.stroke(t.d); g.setLineDash([]); }
      if (ligacoes.length) { g.globalAlpha = 0.45 * sai; acender(ligacoes, cor, larg * 0.8, cores.fundo, false); g.globalAlpha = 1; }
      acender([...membros.flatMap((v) => (perto && v.detalhe) || v.geral), ...outros], cor, larg);
      const ps = dados.portagens.filter((p) => p.estrada === via.e.n && p.traco);
      if (ps.length) { noMapa(); g.lineCap = "butt"; g.globalAlpha = sai; for (const p of ps) { const este = p.i === esc.troco; g.strokeStyle = cores.portagem; g.lineWidth = (este ? larg + 3 : larg * 0.42) / v.s; g.stroke(p.traco!.d); } g.globalAlpha = 1; g.lineCap = "round"; }
    }
    if (esc?.tipo === "linha") acender(dados.linhas[esc.i].tracos, cores.fer, Math.max(3.4, grossura("fer", mpp) * 1.4));
    if (esc?.tipo === "metroLinha") { const l = dados.linhasMetro[esc.k]; acender(l.tracos, dados.metros[l.rede].linhas[l.i].cor, Math.max(4, grossura("metro", mpp) * 1.3)); noEcra(); if (mpp < 80) for (const e of dados.metros[l.rede].linhas[l.i].estacoes) { const [, x, y] = dados.metros[l.rede].estacoes[e]; ponto(x, y, 4, cores.fundo, dados.metros[l.rede].linhas[l.i].cor, 2); } }
    if (esc?.tipo === "comboio") {
      const r = rs[esc.v.rede];
      if (r) {
        const { seq, tipo } = r.percursos[esc.v.p], cor = r.chave === "comboios" ? cores.fer : dados.metros.find((x) => x.chave === r.chave)?.linhas[tipo].cor ?? cores.fer;
        noMapa();
        for (const passo of [0, 1]) { g.beginPath(); for (let i = 0; i + 1 < seq.length; i++) { const { p } = r.entre(tipo, seq[i], seq[i + 1]); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); } g.globalAlpha = passo ? sai : 1; g.strokeStyle = passo ? cor : cores.fundo; g.lineWidth = (passo ? 4 : 7) / v.s; g.stroke(); }
        g.globalAlpha = 1; noEcra();
        for (const e of seq) ponto(r.estacoes[e][1], r.estacoes[e][2], mpp > 260 ? 2.6 : 4, cores.fundo, cor, mpp > 260 ? 1.6 : 2);
      }
    }

    // Os comboios e os metros a esta hora
    noEcra();
    const soEsta = esc?.tipo === "comboio" ? esc.v : null, linhaMetro = esc?.tipo === "metroLinha" ? dados.linhasMetro[esc.k] : null;
    for (const vg of vs) {
      if (vg.t0 > m) break;
      if (vg.t1 < m) continue;
      const r = rs[vg.rede], doMetro = r.chave !== "comboios";
      if (doMetro ? !cam.metro || mpp > 200 : !cam.comboio) continue;
      if (soEsta || (linhaMetro && !(doMetro && dados.metros[linhaMetro.rede].chave === r.chave && r.percursos[vg.p].tipo === linhaMetro.i)) || esc?.tipo === "estrada") continue;
      const q = posicao(r, vg, m);
      if (!q) continue;
      const x = X(q.x), y = Y(q.y);
      if (x < -12 || y < -12 || x > w + 12 || y > h + 12) continue;
      if (doMetro) { const cor = dados.metros.find((z) => z.chave === r.chave)!.linhas[r.percursos[vg.p].tipo].cor, t = mpp > 90 ? 2.2 : mpp > 30 ? 3 : 4.2; g.beginPath(); g.arc(x, y, t + 1.3, 0, Math.PI * 2); g.fillStyle = cores.fundo; g.fill(); g.beginPath(); g.arc(x, y, t, 0, Math.PI * 2); g.fillStyle = cor; g.fill(); continue; }
      desenharComboio(g, x, y, q.dx, q.dy, SERVICOS[["AP", "IC", "IR", "R", "U", "F"][r.percursos[vg.p].tipo]].grupo, mpp, cores, q.parado);
    }
    return;
    }
    // Por cima dos nomes, o que está escolhido
    noEcra();
    const soEsta = esc?.tipo === "comboio" ? esc.v : null;
    if (soEsta) { const r = rs[soEsta.rede], q = r && posicao(r, soEsta, m); if (q) { pulsar(q.x, q.y, 9, cores.tinta); desenharComboio(g, X(q.x), Y(q.y), q.dx, q.dy, "longo", Math.min(mpp, 90), cores, q.parado); } }
    if (esc?.tipo === "estacao") { const e = dados.ferrovia.estacoes[esc.i]; ponto(e[1], e[2], 5.5, cores.fundo, cores.fer, 3); pulsar(e[1], e[2], 10, cores.fer); }
    if (esc?.tipo === "metroEstacao") { const e = dados.metros[esc.rede].estacoes[esc.i]; pulsar(e[1], e[2], 9, cores.tinta); }
    if (esc?.tipo === "aeroporto") { const a = aer[esc.i]; pulsar(a.x, a.y, 19, cores.aviao); }
    if (esc?.tipo === "radar") pulsar(dados.radares[esc.i][0], dados.radares[esc.i][1], 14, cores.radar);
  }, [dados]);

  // --- Compor -------------------------------------------------------------------------------------------------
  const fazerImagem = useCallback((agora: number) => {
    const c = canvas.current, el = caixa.current;
    if (!c || !el || !dados) return;
    const g = c.getContext("2d"), { w, h, dpr } = tamanho.current, v = vista.current;
    if (!g || !w || !h) return;
    const cores = (coresGuardadas.current ??= lerCores(el)), { camadas: cam } = estado.current;
    const mpp = METROS_POR_UNIDADE / v.s;
    if (mpp < DETALHE * 1.15 && !detalhe) pedirDetalhe();
    const chave = `${w}x${h}x${dpr}|${cores.terra}|${cores.mar}|${detalhe}|${Object.values(cam).map(Number).join("")}`, atual = camada.current;
    const igual = atual && atual.chave === chave && atual.v.s === v.s && atual.v.tx === v.tx && atual.v.ty === v.ty, k = atual ? v.s / atual.v.s : 1, M = Math.round(Math.max(w, h) * MARGEM);
    if (!igual && (interagir.current === 0 || !atual || atual.chave !== chave || k > 2.6 || k < 0.4)) {
      // Quando se liga ou desliga uma camada, a imagem nova aparece por cima da antiga
      if (atual && atual.chave !== chave && !reduzido.current) anterior.current = { c: atual.c, nomes: atual.nomes, v: atual.v, t0: agora };
      const mesma = atual?.chave === chave, cc = mesma ? atual!.c : document.createElement("canvas"), cn = mesma ? atual!.nomes : document.createElement("canvas"), W = Math.round((w + 2 * M) * dpr), H = Math.round((h + 2 * M) * dpr);
      for (const q of [cc, cn]) if (q.width !== W || q.height !== H) { q.width = W; q.height = H; }
      pintar(cc.getContext("2d")!, cn.getContext("2d")!, { s: v.s, tx: v.tx + M, ty: v.ty + M }, w + 2 * M, h + 2 * M, dpr, cores, M);
      camada.current = { c: cc, nomes: cn, v: { ...v }, chave };
    } else if (!igual) {
      if (refazer.current) clearTimeout(refazer.current);
      refazer.current = setTimeout(() => { refazer.current = null; if (interagir.current === 0) desenhar(); }, 130);
    }
    const por = (im: { v: Vista }, folha: HTMLCanvasElement, alfa: number) => { const kk = v.s / im.v.s; g.setTransform(kk, 0, 0, kk, dpr * (v.tx - kk * (M + im.v.tx)), dpr * (v.ty - kk * (M + im.v.ty))); g.globalAlpha = alfa; g.drawImage(folha, 0, 0); g.globalAlpha = 1; };
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = cores.mar; g.fillRect(0, 0, c.width, c.height);
    const a = anterior.current, passou = a ? (agora - a.t0) / 320 : 1, nova = camada.current!, tipo = estado.current.escolha?.tipo, nomes = tipo === "estrada" || tipo === "linha" || tipo === "comboio" || tipo === "metroLinha" ? 0.55 : 1;
    if (a && passou < 1) { por(a, a.c, 1); por(nova, nova.c, passou); desenhar(); } else { anterior.current = null; por(nova, nova.c, 1); }
    pintarPorCima(g, v, w, h, dpr, cores, agora, false);
    if (anterior.current) por(anterior.current, anterior.current.nomes, nomes * (1 - passou));
    por(nova, nova.nomes, nomes * Math.min(1, passou));
    pintarPorCima(g, v, w, h, dpr, cores, agora, true);
    if (!reduzido.current && agora - realce.current.t0 < 950) desenhar();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, detalhe, pintar, pintarPorCima, pedirDetalhe]);
  const desenhar = useCallback(() => { cancelAnimationFrame(pedido.current); pedido.current = requestAnimationFrame((t) => fazerImagem(t)); }, [fazerImagem]);

  // --- Tamanho e enquadramento ----------------------------------------------------------------------------------
  const limitar = useCallback((v: Vista): Vista => {
    if (!dados) return v;
    const { w, h } = tamanho.current, s = Math.min(METROS_POR_UNIDADE / MPP_MINIMO, Math.max(ajuste.current.s, v.s)), k = s / v.s;
    const tx = w / 2 - (w / 2 - v.tx) * k, ty = h / 2 - (h / 2 - v.ty) * k, cx = Math.min(dados.pais.largura, Math.max(0, (w / 2 - tx) / s)), cy = Math.min(dados.pais.altura, Math.max(0, (h / 2 - ty) / s));
    return { s, tx: w / 2 - cx * s, ty: h / 2 - cy * s };
  }, [dados]);
  const alvoDe = useCallback((c: Caixa, folga = 0.8): Vista => {
    const { w, h } = tamanho.current, { direita, baixo } = estado.current.tapado, W = Math.max(120, w - direita), H = Math.max(120, h - baixo);
    const s = Math.min(METROS_POR_UNIDADE / 14, Math.min(W / Math.max(60, c.x1 - c.x0), H / Math.max(60, c.y1 - c.y0)) * folga);
    return { s, tx: W / 2 - ((c.x0 + c.x1) / 2) * s, ty: H / 2 - ((c.y0 + c.y1) / 2) * s };
  }, []);
  const animarPara = useCallback((alvo: Vista, ms = 700) => {
    cancelAnimationFrame(animacao.current);
    const v0 = { ...vista.current };
    if (reduzido.current || ms <= 0) { vista.current = alvo; desenhar(); return; }
    const { w, h } = tamanho.current, c0 = { x: (w / 2 - v0.tx) / v0.s, y: (h / 2 - v0.ty) / v0.s }, c1 = { x: (w / 2 - alvo.tx) / alvo.s, y: (h / 2 - alvo.ty) / alvo.s }, t0 = performance.now();
    interagir.current++;
    const passo = (t: number) => {
      const u = Math.min(1, (t - t0) / ms), e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, s = Math.exp(Math.log(v0.s) + (Math.log(alvo.s) - Math.log(v0.s)) * e);
      // O centro anda ao ritmo da escala, para não fugir quando se aproxima muito
      const f = Math.abs(alvo.s / v0.s - 1) < 0.02 ? e : (1 / v0.s - 1 / s) / (1 / v0.s - 1 / alvo.s), cx = c0.x + (c1.x - c0.x) * f, cy = c0.y + (c1.y - c0.y) * f;
      vista.current = { s, tx: w / 2 - cx * s, ty: h / 2 - cy * s };
      if (u < 1) { fazerImagem(t); animacao.current = requestAnimationFrame(passo); } else { interagir.current = Math.max(0, interagir.current - 1); animacao.current = 0; vista.current = alvo; desenhar(); }
    };
    animacao.current = requestAnimationFrame(passo);
  }, [desenhar, fazerImagem]);
  const ajustar = useCallback(() => {
    const el = caixa.current, c = canvas.current;
    if (!el || !c || !dados) return;
    const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    const antes = tamanho.current;
    if (antes.w === w && antes.h === h && antes.dpr === dpr) return;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); tamanho.current = { w, h, dpr };
    const { largura: L, altura: A } = dados.pais, s = Math.min(w / L, h / A), tudo = { s, tx: (w - L * s) / 2, ty: (h - A * s) / 2 }, v = vista.current, estava = antes.w && Math.abs(v.s / ajuste.current.s - 1) < 0.01;
    ajuste.current = tudo;
    if (antes.w && !estava) { const cx = (antes.w / 2 - v.tx) / v.s, cy = (antes.h / 2 - v.ty) / v.s; vista.current = limitar({ s: v.s, tx: w / 2 - cx * v.s, ty: h / 2 - cy * v.s }); } else vista.current = tudo;
    camada.current = null; anterior.current = null;
    desenhar();
  }, [dados, desenhar, limitar]);

  useEffect(() => { reduzido.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }, []);
  useEffect(() => {
    if (!dados || !caixa.current) return;
    ajustar();
    setPronto(true);
    const el = caixa.current, ro = new ResizeObserver(() => ajustar()), tema = () => { coresGuardadas.current = null; camada.current = null; desenhar(); }, mo = new MutationObserver(tema), mq = window.matchMedia("(prefers-color-scheme: dark)");
    const io = new IntersectionObserver(([e]) => { aVista.current = e.isIntersecting; if (e.isIntersecting) desenhar(); });
    ro.observe(el); io.observe(el); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); mq.addEventListener("change", tema);
    document.fonts?.ready.then(() => { camada.current = null; desenhar(); });
    return () => { ro.disconnect(); mo.disconnect(); io.disconnect(); mq.removeEventListener("change", tema); cancelAnimationFrame(pedido.current); cancelAnimationFrame(animacao.current); };
  }, [dados, ajustar, desenhar]);

  const chaveEscolha = escolha ? (escolha.tipo === "comboio" ? `c${escolha.v.rede}-${escolha.v.p}-${escolha.v.t0}` : JSON.stringify({ ...escolha, troco: undefined })) : "";
  useEffect(() => { if (realce.current.chave !== chaveEscolha) realce.current = { chave: chaveEscolha, t0: performance.now() }; desenhar(); }, [chaveEscolha, escolha, camadas, viagens, redes, detalhe, desenhar]);

  // Os comboios: a cada imagem quando o tempo anda depressa, duas vezes por segundo em tempo real; os pulsos da escolha também
  useEffect(() => {
    if (!dados) return;
    let vivo = true, ultimo = 0;
    const passo = (t: number) => {
      if (!vivo) return;
      const e = estado.current.escolha, pulsa = !reduzido.current && !!e && ["estacao", "aeroporto", "metroEstacao", "comboio", "radar"].includes(e.tipo), cada = aAndar ? 0 : pulsa ? 33 : 500;
      if (aVista.current && !document.hidden && t - ultimo >= cada && interagir.current === 0) { ultimo = t; fazerImagem(t); }
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
    return () => { vivo = false; };
  }, [dados, aAndar, fazerImagem]);

  useImperativeHandle(ref, () => ({ enquadrar: (c, animar = true, folga) => animarPara(limitar(alvoDe(c, folga)), animar ? 700 : 0), verTudo: () => animarPara({ ...ajuste.current }), redesenhar: desenhar }), [animarPara, limitar, alvoDe, desenhar]);

  // --- Tocar -------------------------------------------------------------------------------------------------------
  const tocar = useCallback((px: number, py: number, grosso: boolean) => {
    if (!dados) return;
    const { camadas: cam, aeroportos: aer, redes: rs, viagens: vs, minuto: min, peso: pes } = estado.current, v = vista.current, mpp = METROS_POR_UNIDADE / v.s, X = (x: number) => x * v.s + v.tx, Y = (y: number) => y * v.s + v.ty, folga = grosso ? 1.35 : 1;
    let melhor: Escolha = null, dist = Infinity;
    const ver = (x: number, y: number, raio: number, prefere: number, e: () => Escolha) => { const d = Math.hypot(X(x) - px, Y(y) - py); if (d < raio * folga && d * prefere < dist) { dist = d * prefere; melhor = e(); } };
    if (cam.aeroportos) aer.forEach((a, i) => ver(a.x, a.y, 17, 0.6, () => ({ tipo: "aeroporto", i })));
    if (cam.radares && mpp < 900) dados.radares.forEach(([x, y, , , via], i) => { if (cam[dados.vias[via].e.c]) ver(x, y, mpp > 330 ? 8 : 13, 0.7, () => ({ tipo: "radar", i })); });
    if (cam.portagens && cam.A && mpp < 300) dados.pracas.forEach(([x, y, , troco]) => ver(x, y, mpp > 150 ? 8 : 12, 0.75, () => ({ tipo: "estrada", i: dados.vias.findIndex((q) => q.e.n === dados.portagens[troco].estrada), troco })));
    if (mpp < 420) for (const vg of vs) { if (vg.t0 > min.current) break; if (vg.t1 < min.current) continue; const r = rs[vg.rede], metro = r.chave !== "comboios"; if (metro ? !cam.metro || mpp > 60 : !cam.comboio) continue; const q = posicao(r, vg, min.current); if (q) ver(q.x, q.y, 11, 0.8, () => ({ tipo: "comboio", v: vg })); }
    if (cam.comboio) dados.ferrovia.estacoes.forEach(([, x, y], i) => { const n = pes.get(i) ?? 0; if (n >= (mpp > 700 ? 1e9 : mpp > 420 ? 120 : mpp > 260 ? 40 : mpp > 170 ? 12 : 0) && (n || mpp < 40)) ver(x, y, 13, 1, () => ({ tipo: "estacao", i })); });
    if (cam.metro && mpp < 80) dados.metros.forEach((m, rede) => m.estacoes.forEach(([, x, y], i) => ver(x, y, 13, 1, () => ({ tipo: "metroEstacao", rede, i }))));
    if (melhor) { aoEscolher(melhor); return; }
    let dl = 11 * folga;
    const linha = (ts: Traco[], pesoLinha: number, e: () => Escolha) => {
      for (const t of ts) {
        if (X(t.x1) < px - 16 || X(t.x0) > px + 16 || Y(t.y1) < py - 16 || Y(t.y0) > py + 16) continue;
        for (let k = 2; k < t.p.length; k += 2) {
          const ax = X(t.p[k - 2]), ay = Y(t.p[k - 1]), bx = X(t.p[k]), by = Y(t.p[k + 1]);
          if ((ax < px - 16 && bx < px - 16) || (ax > px + 16 && bx > px + 16) || (ay < py - 16 && by < py - 16) || (ay > py + 16 && by > py + 16)) continue;
          const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, u = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0, d = Math.hypot(ax + u * dx - px, ay + u * dy - py) * pesoLinha;
          if (d < dl) { dl = d; melhor = e(); }
        }
      }
    };
    for (const x of dados.vias) if (cam[x.e.c]) { const p = { A: 0.7, IP: 0.8, IC: 0.85, EN: 1.1, ER: 1.2 }[x.e.c], ts = (mpp < DETALHE && x.detalhe) || x.geral; linha(ts, p, () => ({ tipo: "estrada", i: x.i })); if (cam.projeto) linha(x.geralFalta, p * 1.1, () => ({ tipo: "estrada", i: x.i })); }
    if (cam.comboio) dados.linhas.forEach((l, i) => linha(l.tracos, 0.75, () => ({ tipo: "linha", i })));
    if (cam.metro && mpp < 330) dados.linhasMetro.forEach((l, k) => linha(l.tracos, 0.6, () => ({ tipo: "metroLinha", k })));
    const m = melhor as Escolha;
    // Num troço com portagem, a ficha abre já nesse sublanço
    if (m?.tipo === "estrada") {
      let dt = 14, troco: number | undefined;
      for (const p of dados.portagens) { if (p.estrada !== dados.vias[m.i].e.n || !p.traco) continue; for (let k = 0; k < p.traco.p.length; k += 2) { const d = Math.hypot(X(p.traco.p[k]) - px, Y(p.traco.p[k + 1]) - py); if (d < dt) { dt = d; troco = p.i; } } }
      aoEscolher({ ...m, troco });
    } else aoEscolher(m);
  }, [dados, aoEscolher]);

  const zoomEm = useCallback((f: number, px: number, py: number) => { const v = vista.current, s = Math.min(METROS_POR_UNIDADE / MPP_MINIMO, Math.max(ajuste.current.s, v.s * f)), k = s / v.s; vista.current = limitar({ s, tx: px - (px - v.tx) * k, ty: py - (py - v.ty) * k }); desenhar(); }, [desenhar, limitar]);
  const zoomAnimado = useCallback((f: number, px: number, py: number) => { const v = vista.current, s = Math.min(METROS_POR_UNIDADE / MPP_MINIMO, Math.max(ajuste.current.s, v.s * f)), k = s / v.s; animarPara(limitar({ s, tx: px - (px - v.tx) * k, ty: py - (py - v.ty) * k }), 320); }, [animarPara, limitar]);

  // --- Gestos -------------------------------------------------------------------------------------------------------
  useEffect(() => {
    const c = canvas.current;
    if (!c || !dados) return;
    const dedos = new Map<number, { x: number; y: number }>();
    let comeco: { x: number; y: number; t: number; mexeu: boolean } | null = null, pinca: { d: number; mx: number; my: number } | null = null, historico: { x: number; y: number; t: number }[] = [], ultimoToque = { t: 0, x: 0, y: 0 }, inercia = 0;
    const pos = (e: PointerEvent | MouseEvent) => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const pararInercia = () => { if (inercia) { cancelAnimationFrame(inercia); inercia = 0; interagir.current = Math.max(0, interagir.current - 1); } };
    const pararAnimacao = () => { if (animacao.current) { cancelAnimationFrame(animacao.current); animacao.current = 0; interagir.current = Math.max(0, interagir.current - 1); } };
    const abaixo = (e: PointerEvent) => {
      pararInercia(); pararAnimacao();
      const p = pos(e);
      if (dedos.size === 0) interagir.current++;
      dedos.set(e.pointerId, p); c.setPointerCapture(e.pointerId);
      if (dedos.size === 1) { comeco = { ...p, t: performance.now(), mexeu: false }; historico = [{ ...p, t: performance.now() }]; }
      if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; if (comeco) comeco.mexeu = true; }
    };
    const mexer = (e: PointerEvent) => {
      if (!dedos.has(e.pointerId)) return;
      const antes = dedos.get(e.pointerId)!, p = pos(e);
      dedos.set(e.pointerId, p);
      if (dedos.size >= 2 && pinca) { const [a, b] = [...dedos.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; vista.current = { ...vista.current, tx: vista.current.tx + mx - pinca.mx, ty: vista.current.ty + my - pinca.my }; zoomEm(d / Math.max(1, pinca.d), mx, my); pinca = { d, mx, my }; return; }
      if (comeco && Math.hypot(p.x - comeco.x, p.y - comeco.y) > 7) comeco.mexeu = true;
      if (comeco && !comeco.mexeu) return;
      vista.current = limitar({ ...vista.current, tx: vista.current.tx + p.x - antes.x, ty: vista.current.ty + p.y - antes.y });
      const t = performance.now(); historico.push({ ...p, t }); historico = historico.filter((x) => t - x.t < 90);
      desenhar();
    };
    const acima = (e: PointerEvent) => {
      if (!dedos.has(e.pointerId)) return;
      const p = dedos.get(e.pointerId)!;
      dedos.delete(e.pointerId);
      if (dedos.size < 2) pinca = null;
      if (dedos.size === 1) { comeco = null; historico = []; return; }
      if (dedos.size > 0) return;
      interagir.current = Math.max(0, interagir.current - 1);
      const agora = performance.now();
      if (e.type === "pointerup" && comeco && !comeco.mexeu && agora - comeco.t < 500) {
        if (e.pointerType === "touch" && agora - ultimoToque.t < 320 && Math.hypot(p.x - ultimoToque.x, p.y - ultimoToque.y) < 30) { ultimoToque = { t: 0, x: 0, y: 0 }; zoomAnimado(2.2, p.x, p.y); } else { ultimoToque = { t: agora, x: p.x, y: p.y }; tocar(p.x, p.y, e.pointerType !== "mouse"); }
      } else if (comeco?.mexeu && historico.length >= 2 && !reduzido.current) {
        const a = historico[0], b = historico[historico.length - 1], dt = Math.max(1, b.t - a.t);
        let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
        if (Math.hypot(vx, vy) > 0.25) {
          interagir.current++;
          let t0 = performance.now();
          const passo = (t: number) => { const d = Math.min(32, t - t0); t0 = t; vista.current = limitar({ ...vista.current, tx: vista.current.tx + vx * d, ty: vista.current.ty + vy * d }); const f = 0.9955 ** d; vx *= f; vy *= f; fazerImagem(t); if (Math.hypot(vx, vy) > 0.02) inercia = requestAnimationFrame(passo); else { inercia = 0; interagir.current = Math.max(0, interagir.current - 1); desenhar(); } };
          inercia = requestAnimationFrame(passo);
        }
      }
      comeco = null; desenhar();
    };
    // A roda só aproxima com o rato em cima do mapa e a página parada, para não prender quem está a descer a página
    let rodaAntes = 0;
    const roda = (e: WheelEvent) => {
      const agora = performance.now(), noMeio = Math.abs(vista.current.s / ajuste.current.s - 1) > 0.02;
      if (!e.ctrlKey && !noMeio && e.deltaY > 0) return;
      if (!e.ctrlKey && agora - rolou.current < 260 && agora - rodaAntes > 400) return;
      rodaAntes = agora; e.preventDefault(); pararAnimacao();
      const p = pos(e); zoomEm(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022)), p.x, p.y);
      interagir.current++; setTimeout(() => { interagir.current = Math.max(0, interagir.current - 1); desenhar(); }, 160);
    };
    const duplo = (e: MouseEvent) => { const p = pos(e); zoomAnimado(2.2, p.x, p.y); };
    const rolar = () => { rolou.current = performance.now(); };
    c.addEventListener("pointerdown", abaixo); c.addEventListener("pointermove", mexer); c.addEventListener("pointerup", acima); c.addEventListener("pointercancel", acima); c.addEventListener("wheel", roda, { passive: false }); c.addEventListener("dblclick", duplo); window.addEventListener("scroll", rolar, { passive: true });
    return () => { pararInercia(); c.removeEventListener("pointerdown", abaixo); c.removeEventListener("pointermove", mexer); c.removeEventListener("pointerup", acima); c.removeEventListener("pointercancel", acima); c.removeEventListener("wheel", roda); c.removeEventListener("dblclick", duplo); window.removeEventListener("scroll", rolar); interagir.current = 0; };
  }, [dados, zoomEm, zoomAnimado, tocar, desenhar, fazerImagem, limitar]);

  const teclas = (e: React.KeyboardEvent) => {
    if (e.target !== caixa.current) return;
    const { w, h } = tamanho.current, mover = (dx: number, dy: number) => { vista.current = limitar({ ...vista.current, tx: vista.current.tx + dx, ty: vista.current.ty + dy }); desenhar(); };
    if (e.key === "+" || e.key === "=") zoomAnimado(1.6, w / 2, h / 2);
    else if (e.key === "-") zoomAnimado(1 / 1.6, w / 2, h / 2);
    else if (e.key === "ArrowLeft") mover(80, 0); else if (e.key === "ArrowRight") mover(-80, 0); else if (e.key === "ArrowUp") mover(0, 80); else if (e.key === "ArrowDown") mover(0, -80);
    else if (e.key === "0") animarPara({ ...ajuste.current });
    else if (e.key === "Escape") aoEscolher(null);
    else return;
    e.preventDefault();
  };
  const meio = (f: number) => { const { w, h } = tamanho.current; zoomAnimado(f, (w - tapado.direita) / 2, (h - tapado.baixo) / 2); };

  return (
    <div className="tr-mapa" ref={caixa} tabIndex={0} role="application" aria-roledescription="mapa" aria-label={rotulo} onKeyDown={teclas}>
      <canvas ref={canvas} className="tr-canvas" data-pronto={pronto || undefined} />
      {!pronto && !erro && <div className="tr-a-carregar" aria-hidden="true"><i /><i /><i /></div>}
      {erro && <p className="tr-erro">Não foi possível abrir o mapa. Atualize a página para tentar novamente.</p>}
      <div className="tr-zoom">
        <button type="button" onClick={() => meio(1.8)} aria-label="Aproximar"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg></button>
        <button type="button" onClick={() => meio(1 / 1.8)} aria-label="Afastar"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h10" /></svg></button>
        <button type="button" onClick={() => { aoEscolher(null); animarPara({ ...ajuste.current }); }} aria-label="Ver o país todo"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2.500 6V2.500H6M10 2.500h3.500V6M13.500 10v3.500H10M6 13.500H2.500V10" /></svg></button>
      </div>
      {children}
    </div>
  );
});

/** Um comboio: cheio, para não se confundir com as estações, com a cor do serviço. Os de longo curso são maiores. Quando anda, aponta para onde vai. */
function desenharComboio(g: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, grupo: "longo" | "regional" | "urbano", mpp: number, cores: Cores, parado: boolean) {
  const z = mpp > 700 ? 0.8 : mpp > 260 ? 1 : mpp > 90 ? 1.3 : 1.75, r = (grupo === "longo" ? 3.9 : grupo === "regional" ? 3.3 : 2.8) * z, bico = parado ? 1 : 2.1;
  const corpo = (f: number) => { g.beginPath(); g.arc(x, y, r + f, 0, Math.PI * 2); if (!parado) { const q = r + f; g.moveTo(x + dx * (r * bico + f), y + dy * (r * bico + f)); g.lineTo(x - dy * q * 0.95, y + dx * q * 0.95); g.lineTo(x + dy * q * 0.95, y - dx * q * 0.95); g.closePath(); } g.fill(); };
  g.fillStyle = cores.fundo; corpo(1.5);
  g.fillStyle = grupo === "longo" ? cores.longo : grupo === "regional" ? cores.comboio : cores.urbano; corpo(0);
}
